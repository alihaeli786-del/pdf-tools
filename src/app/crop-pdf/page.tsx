"use client";
import { CmsText, CmsBody, CmsFaq } from "@/lib/toolijo-editorial/Slots";


import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";
import { FileText, Upload, X, Crop, RotateCcw, Move, Download } from "lucide-react";
import { clamp, moveSelection, resizeSelection, selectionToCropBox, validSelection } from "./crop-utils";
import type { CropSelection, ResizeHandle } from "./crop-utils";
import { detectPixelBounds, paddedSelection, parsePageRange } from "./auto-crop";
import type { PageDetection } from "./auto-crop";

type ApplyScope = "selected" | "all" | "range";
type CropSnapshot = {
  pageSelections: Record<number, CropSelection>;
  allSelection: CropSelection | null;
  applyScope: ApplyScope;
  rangeInput: string;
  label: string;
};

type Interaction = {
  mode: "create" | "move" | "resize";
  pointerId: number;
  pageNumber: number;
  startX: number;
  startY: number;
  original: CropSelection;
  handle?: ResizeHandle;
};

export default function CropPdfPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<Interaction | null>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const documentVersionRef = useRef(0);
  const renderVersionRef = useRef(0);
  const revisionRef = useRef(0);
  const resultUrlRef = useRef<string | null>(null);
  const autoRunRef = useRef(0);
  const autoTaskRef = useRef<RenderTask | null>(null);
  const detectionCacheRef = useRef(new Map<number, PageDetection>());
  const selectionRef = useRef<CropSelection | null>(null);
  const interactionSnapshotRef = useRef<CropSnapshot | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [pageSelections, setPageSelections] = useState<Record<number, CropSelection>>({});
  const [allSelection, setAllSelection] = useState<CropSelection | null>(null);
  const [applyScope, setApplyScope] = useState<ApplyScope>("selected");
  const [rangeInput, setRangeInput] = useState("");
  const [autoRangeInput, setAutoRangeInput] = useState("");
  const [autoTarget, setAutoTarget] = useState<"all" | "current" | "range">("all");
  const [paddingInput, setPaddingInput] = useState("8");
  const [autoProcessing, setAutoProcessing] = useState(false);
  const [autoProgress, setAutoProgress] = useState<{ done: number; total: number } | null>(null);
  const [autoMessage, setAutoMessage] = useState("");
  const [autoError, setAutoError] = useState("");
  const [history, setHistory] = useState<CropSnapshot[]>([]);
  const [processing, setProcessing] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const rangeResult = useMemo(() => parsePageRange(rangeInput, pageCount), [rangeInput, pageCount]);
  const autoRangeResult = useMemo(() => parsePageRange(autoRangeInput, pageCount), [autoRangeInput, pageCount]);
  const currentInRange = applyScope !== "range" || rangeResult.pages.includes(currentPage);
  const selection = applyScope === "selected" ? pageSelections[currentPage] ?? null : currentInRange ? allSelection : null;
  const croppedPageNumbers = Object.keys(pageSelections)
    .map(Number).filter((number) => validSelection(pageSelections[number])).sort((a, b) => a - b);
  const canExport = applyScope === "selected" ? croppedPageNumbers.length > 0 : validSelection(allSelection) && (applyScope !== "range" || (!rangeResult.error && rangeResult.pages.length > 0));
  const busy = processing || autoProcessing || loading;

  useEffect(() => { selectionRef.current = selection; }, [selection]);

  useEffect(() => () => {
    documentVersionRef.current++;
    renderVersionRef.current++;
    renderTaskRef.current?.cancel();
    autoRunRef.current++;
    autoTaskRef.current?.cancel();
    const task = loadingTaskRef.current;
    loadingTaskRef.current = null;
    pdfRef.current = null;
    if (task) void task.destroy().catch(() => {});
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
  }, []);

  const clearResult = () => {
    revisionRef.current++;
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = null;
    setDownloadUrl(null);
  };

  const setSelection = (next: CropSelection | null) => {
    clearResult();
    selectionRef.current = next;
    if (applyScope !== "selected") { setAllSelection(next); return; }
    setPageSelections((previous) => {
      const result = { ...previous };
      if (next) result[currentPage] = next;
      else delete result[currentPage];
      return result;
    });
  };

  const snapshot = (label: string): CropSnapshot => ({
    pageSelections: { ...pageSelections }, allSelection: allSelection ? { ...allSelection } : null,
    applyScope, rangeInput, label,
  });

  const remember = (entry: CropSnapshot) => setHistory((previous) => [...previous.slice(-19), entry]);

  const restore = (entry: CropSnapshot) => {
    clearResult();
    setPageSelections({ ...entry.pageSelections });
    setAllSelection(entry.allSelection ? { ...entry.allSelection } : null);
    setApplyScope(entry.applyScope);
    setRangeInput(entry.rangeInput);
    setAutoMessage("");
    setAutoError("");
  };

  const undoCrop = () => {
    if (busy || !history.length) return;
    const entry = history[history.length - 1];
    restore(entry);
    setHistory((previous) => previous.slice(0, -1));
  };

  const cancelAutoCrop = () => {
    autoRunRef.current++;
    autoTaskRef.current?.cancel();
    autoTaskRef.current = null;
    setAutoProcessing(false);
    setAutoProgress(null);
    setAutoMessage("Auto-crop cancelled. Crop boxes were not changed.");
  };

  const releaseInteraction = () => {
    const interaction = interactionRef.current;
    interactionRef.current = null;
    interactionSnapshotRef.current = null;
    if (interaction && previewRef.current?.hasPointerCapture(interaction.pointerId)) {
      previewRef.current.releasePointerCapture(interaction.pointerId);
    }
  };

  const closeDocument = () => {
    autoRunRef.current++;
    autoTaskRef.current?.cancel();
    autoTaskRef.current = null;
    detectionCacheRef.current.clear();
    renderVersionRef.current++;
    renderTaskRef.current?.cancel();
    renderTaskRef.current = null;
    const task = loadingTaskRef.current;
    loadingTaskRef.current = null;
    pdfRef.current = null;
    if (task) void task.destroy().catch(() => {});
  };

  const renderPage = async (pdf: PDFDocumentProxy, pageNumber: number, documentVersion: number) => {
    const requestVersion = ++renderVersionRef.current;
    renderTaskRef.current?.cancel();
    renderTaskRef.current = null;
    setPreviewLoading(true);
    setPreviewUrl(null);
    setPreviewError("");
    try {
      const page = await pdf.getPage(pageNumber);
      if (requestVersion !== renderVersionRef.current || documentVersion !== documentVersionRef.current) return;
      const natural = page.getViewport({ scale: 1 });
      const scale = Math.min(1.6, 1400 / Math.max(natural.width, natural.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) throw new Error("A canvas preview is unavailable in this browser.");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const task = page.render({ canvas, canvasContext: context, viewport });
      renderTaskRef.current = task;
      await task.promise;
      if (requestVersion !== renderVersionRef.current || documentVersion !== documentVersionRef.current) return;
      setPreviewUrl(canvas.toDataURL("image/jpeg", 0.94));
    } catch (error) {
      if (requestVersion !== renderVersionRef.current || documentVersion !== documentVersionRef.current) return;
      console.error("PDF preview error:", error);
      setPreviewError("Unable to display this page. Try another page or reopen the PDF.");
    } finally {
      if (requestVersion === renderVersionRef.current && documentVersion === documentVersionRef.current) {
        renderTaskRef.current = null;
        setPreviewLoading(false);
      }
    }
  };

  const loadPdf = async (selectedFile: File) => {
    const documentVersion = ++documentVersionRef.current;
    releaseInteraction();
    closeDocument();
    clearResult();
    setFile(null);
    setPageSelections({});
    setAllSelection(null);
    setHistory([]);
    setAutoProcessing(false);
    setAutoProgress(null);
    setAutoMessage("");
    setAutoError("");
    setAutoTarget("all");
    setAutoRangeInput("");
    setRangeInput("");
    setPageCount(0);
    setCurrentPage(1);
    setPageInput("1");
    setApplyScope("selected");
    setPreviewUrl(null);
    setPreviewError("");
    setLoading(true);
    setProcessing(false);
    try {
      const bytes = await selectedFile.arrayBuffer();
      await PDFDocument.load(bytes);
      const pdfjsLib = await import("pdfjs-dist");
      if (documentVersion !== documentVersionRef.current) return;
      pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const task = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
      loadingTaskRef.current = task;
      const pdf = await task.promise;
      if (documentVersion !== documentVersionRef.current) return;
      pdfRef.current = pdf;
      setFile(selectedFile);
      setPageCount(pdf.numPages);
      const fullRange = pdf.numPages === 1 ? "1" : `1-${pdf.numPages}`;
      setRangeInput(fullRange);
      setAutoRangeInput(fullRange);
      await renderPage(pdf, 1, documentVersion);
    } catch (error) {
      if (documentVersion !== documentVersionRef.current) return;
      console.error("PDF load error:", error);
      closeDocument();
      alert("Unable to open this PDF. Use a valid, unencrypted PDF file.");
    } finally {
      if (documentVersion === documentVersionRef.current) setLoading(false);
    }
  };

  const handleFile = (selectedFile?: File) => {
    if (!selectedFile || busy) return;
    if (selectedFile.type !== "application/pdf" && !/\.pdf$/i.test(selectedFile.name)) {
      alert("Please choose a PDF file.");
      return;
    }
    void loadPdf(selectedFile);
  };

  const resetSelection = () => {
    if (busy || !selection) return;
    remember(snapshot("clear crop"));
    releaseInteraction();
    setSelection(null);
    setAutoMessage("");
  };

  const resetTool = () => {
    documentVersionRef.current++;
    releaseInteraction();
    closeDocument();
    clearResult();
    setFile(null);
    setPageCount(0);
    setCurrentPage(1);
    setPageInput("1");
    setPageSelections({});
    setAllSelection(null);
    setHistory([]);
    setAutoProcessing(false);
    setAutoProgress(null);
    setAutoMessage("");
    setAutoError("");
    setAutoTarget("all");
    setAutoRangeInput("");
    setRangeInput("");
    setPreviewUrl(null);
    setPreviewError("");
    setLoading(false);
    setPreviewLoading(false);
    setProcessing(false);
    setApplyScope("selected");
    if (inputRef.current) inputRef.current.value = "";
  };

  const goToPage = (number: number) => {
    if (processing || loading || !pdfRef.current) return;
    const next = clamp(Math.trunc(number), 1, pageCount);
    if (!Number.isFinite(next)) { setPageInput(String(currentPage)); return; }
    setPageInput(String(next));
    if (next === currentPage) return;
    releaseInteraction();
    clearResult();
    setCurrentPage(next);
    void renderPage(pdfRef.current, next, documentVersionRef.current);
  };

  const getPoint = (event: ReactPointerEvent) => {
    const rect = previewRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: clamp((event.clientX - rect.left) / rect.width * 100, 0, 100),
      y: clamp((event.clientY - rect.top) / rect.height * 100, 0, 100),
    };
  };

  const startInteraction = (event: ReactPointerEvent<HTMLDivElement>, mode: Interaction["mode"], handle?: ResizeHandle) => {
    // Stop the selection/handle pointer event before it can start a new crop on the page.
    event.stopPropagation();
    if (event.button !== 0 || !event.isPrimary || busy || previewLoading || !currentInRange || interactionRef.current) return;
    if (mode !== "create" && !selection) return;
    event.preventDefault();
    const point = getPoint(event);
    const original = selection ?? { x: point.x, y: point.y, width: 0, height: 0 };
    clearResult();
    interactionSnapshotRef.current = snapshot(mode === "create" ? "draw crop" : mode === "move" ? "move crop" : "resize crop");
    setAutoMessage("");
    interactionRef.current = {
      mode, pointerId: event.pointerId, pageNumber: currentPage,
      startX: point.x, startY: point.y, original: { ...original }, handle,
    };
    if (mode === "create") setSelection({ x: point.x, y: point.y, width: 0, height: 0 });
    try { previewRef.current?.setPointerCapture(event.pointerId); } catch { /* Continue while the pointer remains over the preview. */ }
  };

  const beginCreate = (event: ReactPointerEvent<HTMLDivElement>) => startInteraction(event, "create");
  const beginMove = (event: ReactPointerEvent<HTMLDivElement>) => startInteraction(event, "move");
  const beginResize = (event: ReactPointerEvent<HTMLDivElement>, handle: ResizeHandle) => startInteraction(event, "resize", handle);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId || interaction.pageNumber !== currentPage) return;
    const point = getPoint(event);
    const start = { x: interaction.startX, y: interaction.startY };
    if (interaction.mode === "create") {
      setSelection({ x: Math.min(start.x, point.x), y: Math.min(start.y, point.y), width: Math.abs(point.x - start.x), height: Math.abs(point.y - start.y) });
    } else if (interaction.mode === "move") {
      setSelection(moveSelection(interaction.original, start, point));
    } else if (interaction.handle) {
      setSelection(resizeSelection(interaction.original, interaction.handle, point));
    }
  };

  const finishInteraction = (event: ReactPointerEvent<HTMLDivElement>) => {
    const interaction = interactionRef.current;
    const entry = interactionSnapshotRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    const current = selectionRef.current;
    releaseInteraction();
    if (!entry) return;
    if (event.type === "pointercancel" || event.type === "lostpointercapture") { restore(entry); return; }
    const next = validSelection(current) ? current : null;
    if (!next) setSelection(null);
    const previous = entry.applyScope === "selected" ? entry.pageSelections[interaction.pageNumber] ?? null : entry.allSelection;
    if (JSON.stringify(previous) !== JSON.stringify(next)) remember(entry);
  };

  const moveWithKeyboard = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!selection || busy || previewLoading || event.target !== event.currentTarget) return;
    const step = event.shiftKey ? 5 : 1;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = moveSelection(selection, { x: 0, y: 0 }, { x: delta[0], y: delta[1] });
    if (JSON.stringify(next) === JSON.stringify(selection)) return;
    remember(snapshot("move crop"));
    setSelection(next);
    setAutoMessage("");
  };

  const cropPdf = async () => {
    const pdfPreview = pdfRef.current;
    if (!file || !pdfPreview || !canExport || busy || previewLoading) return;
    clearResult();
    const revision = revisionRef.current;
    const documentVersion = documentVersionRef.current;
    const targets = applyScope === "selected"
      ? croppedPageNumbers.map((pageNumber) => ({ pageNumber, selection: pageSelections[pageNumber] }))
      : (applyScope === "range" ? rangeResult.pages : Array.from({ length: pageCount }, (_, index) => index + 1))
        .map((pageNumber) => ({ pageNumber, selection: allSelection! }));
    setProcessing(true);
    try {
      const pdf = await PDFDocument.load(await file.arrayBuffer());
      for (const target of targets) {
        if (revision !== revisionRef.current || documentVersion !== documentVersionRef.current) return;
        const previewPage = await pdfPreview.getPage(target.pageNumber);
        const box = selectionToCropBox(previewPage.getViewport({ scale: 1 }), target.selection);
        pdf.getPage(target.pageNumber - 1).setCropBox(box.x, box.y, box.width, box.height);
      }
      const result = await pdf.save();
      if (revision !== revisionRef.current || documentVersion !== documentVersionRef.current) return;
      const buffer = new ArrayBuffer(result.byteLength);
      new Uint8Array(buffer).set(result);
      const url = URL.createObjectURL(new Blob([buffer], { type: "application/pdf" }));
      resultUrlRef.current = url;
      setDownloadUrl(url);
    } catch (error) {
      if (documentVersion !== documentVersionRef.current || revision !== revisionRef.current) return;
      console.error("Crop PDF error:", error);
      alert("Unable to crop this PDF. Reopen it and try again.");
    } finally {
      if (documentVersion === documentVersionRef.current) setProcessing(false);
    }
  };

  const autoCropPages = async () => {
    const pdf = pdfRef.current;
    if (!pdf || busy || previewLoading) return;
    const padding = Number(paddingInput);
    if (!paddingInput.trim() || !Number.isFinite(padding) || padding < 0 || padding > 72) {
      setAutoError("Choose padding between 0 and 72 pt."); return;
    }
    if (autoTarget === "range" && autoRangeResult.error) { setAutoError(autoRangeResult.error); return; }
    const targets = autoTarget === "current" ? [currentPage] : autoTarget === "range" ? autoRangeResult.pages : Array.from({ length: pageCount }, (_, index) => index + 1);
    if (!targets.length) return;
    const entry = snapshot("auto-crop");
    const run = ++autoRunRef.current;
    const version = documentVersionRef.current;
    const next = { ...pageSelections };
    let cropped = 0;
    clearResult();
    setAutoError("");
    setAutoMessage("");
    setAutoProcessing(true);
    setAutoProgress({ done: 0, total: targets.length });
    try {
      for (let index = 0; index < targets.length; index++) {
        if (run !== autoRunRef.current || version !== documentVersionRef.current) return;
        const pageNumber = targets[index];
        let detection = detectionCacheRef.current.get(pageNumber);
        if (!detection) {
          const page = await pdf.getPage(pageNumber);
          if (run !== autoRunRef.current || version !== documentVersionRef.current) return;
          const natural = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: Math.min(2, 1400 / Math.max(natural.width, natural.height)) });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Margin detection is unavailable in this browser.");
          try {
            const task = page.render({ canvas, canvasContext: context, viewport, background: "rgb(255,255,255)" });
            autoTaskRef.current = task;
            await task.promise;
            if (run !== autoRunRef.current || version !== documentVersionRef.current) return;
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
            detection = { bounds: detectPixelBounds(pixels.data, pixels.width, pixels.height), sampleWidth: pixels.width, sampleHeight: pixels.height, pageWidth: natural.width, pageHeight: natural.height };
            detectionCacheRef.current.set(pageNumber, detection);
          } finally {
            canvas.width = 0;
            canvas.height = 0;
            if (version === documentVersionRef.current) page.cleanup();
          }
        }
        const crop = paddedSelection(detection, padding);
        if (crop) { next[pageNumber] = crop; cropped++; }
        else delete next[pageNumber];
        setAutoProgress({ done: index + 1, total: targets.length });
        // Let progress, navigation and Cancel respond even when page detections are cached.
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      if (run !== autoRunRef.current || version !== documentVersionRef.current) return;
      if (JSON.stringify(entry.pageSelections) !== JSON.stringify(next) || entry.applyScope !== "selected") remember(entry);
      setPageSelections(next);
      setApplyScope("selected");
      clearResult();
      setAutoMessage(`Auto-crop ready: ${cropped} ${cropped === 1 ? "page has" : "pages have"} a suggested crop; ${targets.length - cropped} unchanged. Review the boxes before downloading.`);
    } catch (error) {
      if (run !== autoRunRef.current || version !== documentVersionRef.current) return;
      console.error("Auto-crop error:", error);
      setAutoError("Auto-crop could not finish. Crop boxes were not changed. Try a smaller page range or crop manually.");
    } finally {
      if (run === autoRunRef.current && version === documentVersionRef.current) {
        autoTaskRef.current = null;
        setAutoProcessing(false);
        setAutoProgress(null);
      }
    }
  };

  const cropValues = selection ? {
    left: selection.x, top: selection.y,
    right: Math.max(0, 100 - selection.x - selection.width),
    bottom: Math.max(0, 100 - selection.y - selection.height),
  } : null;

  const handles: { id: ResizeHandle; className: string; cursor: string }[] = [
    { id: "nw", className: "-left-2 -top-2", cursor: "nwse-resize" },
    { id: "n", className: "left-1/2 -top-2 -translate-x-1/2", cursor: "ns-resize" },
    { id: "ne", className: "-right-2 -top-2", cursor: "nesw-resize" },
    { id: "e", className: "-right-2 top-1/2 -translate-y-1/2", cursor: "ew-resize" },
    { id: "se", className: "-right-2 -bottom-2", cursor: "nwse-resize" },
    { id: "s", className: "left-1/2 -bottom-2 -translate-x-1/2", cursor: "ns-resize" },
    { id: "sw", className: "-left-2 -bottom-2", cursor: "nesw-resize" },
    { id: "w", className: "-left-2 top-1/2 -translate-y-1/2", cursor: "ew-resize" },
  ];

  const faqItems = [
    {
      "question": "How do I crop PDF file pages online?",
      "answer": "Upload a PDF, then either draw a crop box or choose Auto-crop white margins. Use the page controls to review the result. Selected pages exports saved individual crops, All pages shares one box across the document, and Page range shares one box across the page numbers you enter. Click Crop PDF to create the download."
    },
    {
      "question": "How can I trim white margins from PDF pages?",
      "answer": "Choose All pages, Current page or Page range under Auto-crop white margins. Set the padding and click Auto-crop pages. The tool estimates a separate content boundary for each chosen page and saves suggested crop boxes. Review them before exporting, especially around faint writing, footnotes and page numbers."
    },
    {
      "question": "Can I crop individual pages of a PDF?",
      "answer": "Yes. Choose Selected pages and use the page controls to visit any page. Each page keeps its own crop box as you move between pages. Draw a box only on the pages you want to change. Crop PDF exports those saved crops together, and pages without a crop stay unchanged."
    },
    {
      "question": "Does All pages use the same crop on every page?",
      "answer": "All pages uses one shared crop box at the same relative position and proportions on every page. You can navigate through the pages to preview and adjust this shared box. Physical crop sizes can differ when source page sizes differ. Saved individual crops remain available if you return to Selected pages."
    },
    {
      "question": "Can I crop a range such as pages 2-100?",
      "answer": "Yes. Page range shares one crop box across a range such as 2-100 or a list such as 1,3-5. Pages outside that range keep their original visible area in that export mode. Auto-crop also has its own Page range setting for detecting individual crop boxes only on the pages you choose. Other saved individual crops are kept."
    },
    {
      "question": "Can I change the automatic crop padding or undo it?",
      "answer": "Choose padding from 0 to 72 pt before running Auto-crop pages. The default is 8 pt. Change it and run Auto-crop again to update the suggested boxes. Undo restores the previous crop settings; it also works for completed manual crop changes. Changing a crop clears the old download until you export again."
    },
    {
      "question": "What happens to blank pages or pages without white margins?",
      "answer": "Auto-crop leaves blank pages and pages with no detected trimmable white margin at their original visible area. It replaces saved individual crops only on the chosen pages and keeps other saved crops. You can cancel analysis before it finishes; incomplete results are not applied. Use manual controls if the suggestions do not suit the page."
    },
    {
      "question": "Does cropping keep the original text and image quality?",
      "answer": "The crop changes the visible page area without turning the exported PDF pages into new images. It does not intentionally resample the original images. Existing selectable text remains text; a scanned page remains a scan. Review the downloaded PDF in your usual reader."
    },
    {
      "question": "Will cropping make my PDF file smaller?",
      "answer": "Cropping reduces the visible page area, but content outside that area can remain stored in the PDF. This tool does not compress the document, so a smaller file size is not guaranteed. The saved file size may change when the PDF is rewritten."
    },
    {
      "question": "Does cropping permanently remove content outside the box?",
      "answer": "No. Content outside the crop box can remain in the file and may be recoverable or included in text extraction. Do not use cropping to hide confidential details. Use a dedicated redaction workflow when information must be permanently removed."
    },
    {
      "question": "Can I crop a scanned PDF?",
      "answer": "Yes, if the PDF opens successfully in the editor. Select the area of the scanned page you want to display and apply the crop. Cropping does not recognize the words in a scan or turn them into editable text."
    },
    {
      "question": "Why will a password-protected PDF not open?",
      "answer": "The current editor has no password-entry option, so encrypted PDFs may not open. If you have permission to edit the document, use an accessible, unencrypted copy. A damaged or unsupported PDF can also fail to load."
    },
    {
      "question": "Is the PDF cropper free, and where is my file processed?",
      "answer": "The current PDF cropper is free to use without an account. PDF previewing and cropping run in your browser, and the crop operation does not upload your document to a processing server. The page and its required scripts still need to load."
    }
  ];

  const webAppSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Toolijo Free PDF Cropper",
    "url": "https://toolijo.com/crop-pdf",
    "description": "Crop PDF pages online with a free PDF cropper. Trim white margins, crop individual pages or ranges, preview changes and download your updated PDF.",
    "applicationCategory": "UtilitiesApplication",
    "operatingSystem": "Web",
    "isAccessibleForFree": true
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <main className="min-h-screen bg-[#f7f8fc]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema).replace(/</g, "\\u003c") }} />
      <CmsFaq><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} /></CmsFaq>
      <section className={file ? "mx-auto max-w-[1800px] px-3 py-5 sm:px-5" : "mx-auto max-w-[1500px] px-5 py-10"}>

        <div className="mx-auto max-w-3xl text-center">
          {!file && <div className="mb-4 inline-flex rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
            PDF Tool
          </div>}

          <h1 className={file ? "text-xl font-bold tracking-tight text-slate-900 sm:text-2xl md:text-3xl" : "text-4xl font-bold tracking-tight text-slate-900 md:text-5xl"}><CmsText field="title">
            Crop PDF – Free PDF Cropper
          </CmsText></h1>

          <p className={file ? "sr-only" : "mt-4 text-lg text-slate-600"}><CmsText field="intro">
            Crop PDF pages online with Toolijo&apos;s free PDF cropper. Upload a document, trim white margins automatically or draw and move the crop box yourself. Apply the crop to selected pages, all pages or a page range, review the result and download the updated PDF. Processing runs in your browser.
          </CmsText></p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(event) =>
            handleFile(
              event.target.files?.[0]
            )
          }
        />

        {!file ? (
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">

            <div className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-white px-6 py-16 shadow-[0_20px_70px_rgba(15,23,42,0.08)] md:px-12 md:py-20">

              <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-blue-100/50 blur-3xl" />

              <div className="pointer-events-none absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-violet-100/50 blur-3xl" />

              <div className="relative mx-auto max-w-3xl text-center">

                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-lg">
                  <FileText size={28} />
                </div>

                <h2 className="mt-7 text-3xl font-bold tracking-tight text-slate-950">
                  Select the area you want to keep
                </h2>

                <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-slate-500">
                  Upload your PDF and draw a crop area directly
                  over the document.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    inputRef.current?.click()
                  }
                  onDragOver={(event) =>
                    event.preventDefault()
                  }
                  onDrop={(event) => {
                    event.preventDefault();

                    handleFile(
                      event.dataTransfer
                        .files?.[0]
                    );
                  }}
                  className="group mx-auto mt-8 flex min-h-[190px] w-full max-w-2xl flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-blue-200 bg-blue-50/40 px-6 transition hover:border-blue-500 hover:bg-blue-50"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md transition group-hover:-translate-y-1">
                    <Upload size={25} />
                  </div>

                  <span className="mt-5 text-lg font-bold text-slate-900">
                    {loading
                      ? "Opening PDF..."
                      : "Choose PDF file"}
                  </span>

                  <span className="mt-1 text-sm text-slate-500">
                    or drag and drop it here
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-3xl border border-slate-200 bg-white p-3 shadow-[0_18px_55px_rgba(15,23,42,0.07)] sm:p-4">
            <div className="mb-4 flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <FileText size={22} className="shrink-0 text-blue-600" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-950" title={file.name}>{file.name}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{pageCount} {pageCount === 1 ? "page" : "pages"} | {(file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              </div>
              <button type="button" onClick={resetTool} className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                <X size={15} />Remove
              </button>
            </div>

            <div data-testid="crop-workspace" className="grid items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)_220px] xl:grid-cols-[240px_minmax(0,1fr)_240px] 2xl:grid-cols-[256px_minmax(0,1fr)_256px]">
              <section data-testid="crop-workspace-preview" aria-label="PDF preview" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-start-2 lg:row-start-1">

                <div className="border-b border-slate-200 bg-slate-50 p-3">
                  <h2 className="sr-only">Interactive crop preview</h2>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label="Previous page" disabled={currentPage <= 1 || loading || processing} onClick={() => goToPage(currentPage - 1)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm font-semibold sm:px-3 text-slate-700 disabled:opacity-40"><span className="hidden sm:inline">Previous</span><span aria-hidden="true" className="sm:hidden">←</span></button>
                      <button type="button" aria-label="Next page" disabled={currentPage >= pageCount || loading || processing} onClick={() => goToPage(currentPage + 1)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm font-semibold sm:px-3 text-slate-700 disabled:opacity-40"><span className="hidden sm:inline">Next</span><span aria-hidden="true" className="sm:hidden">→</span></button>
                    </div>
                    <form className="flex items-center gap-1.5 text-sm text-slate-600" onSubmit={(event) => { event.preventDefault(); goToPage(Number(pageInput)); }}>
                      <label htmlFor="crop-page-number" className="sr-only font-semibold sm:not-sr-only">Page</label>
                      <input id="crop-page-number" type="number" min={1} max={pageCount} step={1} required value={pageInput} onChange={(event) => setPageInput(event.target.value)} onBlur={() => { if (!pageInput) setPageInput(String(currentPage)); }} disabled={loading || processing} className="w-12 rounded-lg sm:w-16 border border-slate-200 bg-white px-2 py-2 text-center text-slate-900" />
                      <span>of {pageCount}</span>
                      <button type="submit" disabled={loading || processing} className="rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white disabled:opacity-40">Go</button>
                    </form>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-600" aria-live="polite">
                    {applyScope !== "selected" ? applyScope === "all" ? "One shared crop box applies to every page. Navigate to check how it fits." : rangeResult.error || `One shared crop applies to ${rangeResult.pages.length} pages in your range.` : croppedPageNumbers.length ? `Saved crops on pages ${croppedPageNumbers.slice(0, 12).join(", ")}${croppedPageNumbers.length > 12 ? ` and ${croppedPageNumbers.length - 12} more` : ""}. Other pages stay unchanged.` : "Each page can have its own crop. Pages without a box stay unchanged."}
                  </p>
                  {applyScope === "range" && !rangeResult.error && !currentInRange && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                      <span>This page is outside your crop range and will stay unchanged.</span>
                      <button type="button" disabled={busy} onClick={() => goToPage(rangeResult.pages[0])} className="font-bold underline underline-offset-2">View first page in range</button>
                    </div>
                  )}
                </div>

                <div className="flex min-h-[260px] items-center justify-center bg-[#eef1f6] p-3 sm:p-4">

                  {previewUrl ? (
                    <div
                      ref={previewRef}
                      data-testid="crop-preview"
                      onLostPointerCapture={finishInteraction}
                      onPointerDown={beginCreate}
                      onPointerMove={
                        handlePointerMove
                      }
                      onPointerUp={
                        finishInteraction
                      }
                      onPointerCancel={
                        finishInteraction
                      }
                      className="relative inline-block max-w-full touch-none select-none overflow-hidden bg-white shadow-[0_24px_60px_rgba(15,23,42,0.20)] ring-1 ring-slate-900/5"
                      style={{
                        cursor: currentInRange && !busy ? "crosshair" : "default",
                      }}
                    >
                      <img
                        src={previewUrl}
                        alt={`PDF page ${currentPage} preview`}
                        draggable={false}
                        className="pointer-events-none block max-w-full select-none object-contain"
                        style={{ maxHeight: "clamp(260px, calc(100dvh - 310px), 760px)" }}
                      />

                      {selection && (
                        <div
                          onPointerDown={beginMove}
                          onKeyDown={moveWithKeyboard}
                          tabIndex={0}
                          role="group"
                          aria-label={`Crop selection on page ${currentPage}. Drag to move or use arrow keys.`}
                          data-testid="crop-selection"
                          className="absolute cursor-move border-2 border-blue-500 outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                          style={{
                            left: `${selection.x}%`,
                            top: `${selection.y}%`,
                            width: `${selection.width}%`,
                            height: `${selection.height}%`,
                            boxShadow:
                              "0 0 0 9999px rgba(15,23,42,0.48)",
                          }}
                        >
                          {handles.map(
                            (
                              handle
                            ) => (
                              <div
                                key={handle.id}
                                data-testid={`crop-handle-${handle.id}`}
                                onPointerDown={(
                                  event
                                ) =>
                                  beginResize(
                                    event,
                                    handle.id
                                  )
                                }
                                className={`absolute z-20 h-4 w-4 rounded-[3px] border-2 border-white bg-blue-600 shadow-md ${handle.className}`}
                                style={{
                                  cursor:
                                    handle.cursor,
                                }}
                              />
                            )
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">
                      {previewLoading ? "Loading page preview..." : previewError || "Loading preview..."}
                    </p>
                  )}
                </div>

                <div className="border-t border-slate-200 bg-white px-3 py-2 text-center text-xs text-slate-500">
                  The clear area will be visible in the cropped PDF.
                  Content outside it may remain in the file.
                </div>
              </section>

              <aside data-testid="crop-workspace-left" aria-label="Automatic crop settings" className="min-w-0 lg:col-start-1 lg:row-start-1 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-190px)] lg:overflow-y-auto">
                <section className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4" aria-labelledby="auto-crop-heading">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 id="auto-crop-heading" className="text-base font-bold text-slate-950">Auto-crop white margins</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">Suggest a separate crop for each chosen page.</p>
                </div>
              </div>
              <div className="mt-4 grid gap-4">
                <div>
                  <label htmlFor="auto-crop-target" className="block text-sm font-semibold text-slate-700">Pages to auto-crop</label>
                  <select id="auto-crop-target" value={autoTarget} onChange={(event) => { setAutoTarget(event.target.value as "all" | "current" | "range"); setAutoError(""); }} disabled={busy} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900">
                    <option value="all">All pages</option>
                    <option value="current">Current page</option>
                    <option value="range">Page range</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="auto-crop-padding" className="block text-sm font-semibold text-slate-700">Padding (pt)</label>
                  <input id="auto-crop-padding" type="number" min={0} max={72} step={.5} value={paddingInput} onChange={(event) => { setPaddingInput(event.target.value); setAutoError(""); }} disabled={busy} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900" />
                </div>
                <button type="button" onClick={autoCropPages} disabled={busy || previewLoading} className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-50">{autoProcessing ? "Analysing pages..." : "Auto-crop pages"}</button>
              </div>
              {autoTarget === "range" && (
                <div className="mt-4">
                  <label htmlFor="auto-crop-range" className="block text-sm font-semibold text-slate-700">Pages to analyse</label>
                  <input id="auto-crop-range" type="text" value={autoRangeInput} onChange={(event) => { setAutoRangeInput(event.target.value); setAutoError(""); }} placeholder="2-100 or 1,3-5" disabled={busy} aria-describedby="auto-range-help" aria-invalid={!!autoRangeResult.error} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900" />
                  <p id="auto-range-help" className="mt-2 text-xs text-slate-600">{autoRangeResult.error || `${autoRangeResult.pages.length} pages will be analysed. Other saved crops are kept.`}</p>
                </div>
              )}
              <details className="mt-3 text-xs leading-5 text-slate-600">
                <summary className="cursor-pointer font-semibold text-slate-700">Padding and review tips</summary>
                <p className="mt-2">Padding adds space around detected content. Change it and run Auto-crop again to update the boxes. Review faint writing, footnotes and page numbers.</p>
              </details>
              {autoProgress && (
                <div className="mt-4 rounded-xl border border-blue-100 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p role="status" className="text-sm font-semibold text-slate-700">Analysing {autoProgress.done} of {autoProgress.total} pages...</p>
                    <button type="button" onClick={cancelAutoCrop} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">Cancel auto-crop</button>
                  </div>
                  <progress aria-label="Auto-crop progress" value={autoProgress.done} max={autoProgress.total} className="mt-3 h-2 w-full accent-blue-600" />
                </div>
              )}
              {autoMessage && <p role="status" className="mt-4 text-sm leading-6 text-slate-700">{autoMessage}</p>}
              {autoError && <p role="alert" className="mt-4 text-sm leading-6 text-red-700">{autoError}</p>}
            </section>
              </aside>

              <aside data-testid="crop-workspace-right" aria-label="Apply and export crop" className="min-w-0 space-y-4 lg:col-start-3 lg:row-start-1 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-190px)] lg:overflow-y-auto">
                <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-labelledby="crop-export-heading">
                  <h2 id="crop-export-heading" className="font-bold text-slate-950">Apply crop to</h2>
                  <div className="mt-3 grid gap-1 rounded-xl bg-slate-100 p-1" aria-label="Crop page scope">
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={applyScope === "selected"}
                      onClick={() => {
                        if (applyScope === "selected") return;
                        releaseInteraction();
                        clearResult();
                        setApplyScope("selected");
                      }}
                      className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                        applyScope === "selected"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-slate-500"
                      }`}
                    >
                      Selected pages
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={applyScope === "all"}
                      onClick={() => {
                        if (applyScope === "all") return;
                        releaseInteraction();
                        clearResult();
                        setAllSelection(selection ?? allSelection ?? pageSelections[croppedPageNumbers[0]] ?? null);
                        setApplyScope("all");
                      }}
                      className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                        applyScope === "all"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-slate-500"
                      }`}
                    >
                      All pages
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={applyScope === "range"}
                      onClick={() => {
                        if (applyScope === "range") return;
                        releaseInteraction();
                        clearResult();
                        setAllSelection(selection ?? allSelection ?? pageSelections[croppedPageNumbers[0]] ?? null);
                        setApplyScope("range");
                      }}
                      className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${applyScope === "range" ? "bg-white text-blue-600 shadow-sm" : "text-slate-500"}`}
                    >Page range</button>
                  </div>
                  {applyScope === "range" && (
              <section className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3" aria-labelledby="shared-crop-range-label">
                <label id="shared-crop-range-label" htmlFor="shared-crop-range" className="block text-sm font-bold text-slate-900">Pages for shared crop</label>
                <input id="shared-crop-range" type="text" value={rangeInput} onChange={(event) => { setRangeInput(event.target.value); clearResult(); }} disabled={busy} placeholder="2-100 or 1,3-5" aria-invalid={!!rangeResult.error} aria-describedby="shared-range-help" className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900" />
                <p id="shared-range-help" className={`mt-2 text-xs leading-5 ${rangeResult.error ? "text-red-700" : "text-slate-600"}`}>{rangeResult.error || `One shared crop will be applied to these ${rangeResult.pages.length} pages. Pages outside the range keep their original visible area.`}</p>
              </section>
            )}
                  <p className="mt-3 text-sm font-semibold text-slate-900">{canExport ? "Crop area ready" : "Select an area to crop"}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {applyScope !== "selected" ? applyScope === "all" ? "The shared crop will be applied to all pages." : rangeResult.error || `The shared crop will be applied to ${rangeResult.pages.length} pages.` : `${croppedPageNumbers.length} ${croppedPageNumbers.length === 1 ? "page has" : "pages have"} a saved crop. Other pages stay unchanged.`}
                  </p>
                  <button type="button" onClick={undoCrop} disabled={!history.length || busy} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40">
                  <RotateCcw size={16} />
                  {history.length ? `Undo ${history[history.length - 1].label}` : "Undo crop"}
                </button>
                  <button
                    type="button"
                    onClick={cropPdf}
                    disabled={
                      !canExport || busy || previewLoading
                    }
                    className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-7 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(37,99,235,0.25)] transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {processing
                      ? "Cropping..."
                      : "Crop PDF →"}
                  </button>
                  {downloadUrl && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="flex flex-col gap-3">

                  <div>
                    <p className="font-bold text-slate-950">
                      Your cropped PDF is ready
                    </p>

                    <p className="mt-1 text-sm text-slate-600">
                      The selected crop area was applied successfully.
                    </p>
                  </div>

                  <a
                    href={downloadUrl}
                    download={`cropped-${file.name}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-3 text-sm font-bold whitespace-nowrap text-white transition hover:bg-emerald-700"
                  >
                    <Download size={18} />
                    Download PDF
                  </a>
                </div>
              </div>
            )}
                </section>
                <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-label="Manual crop controls">

                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Crop size={19} />
                  </div>

                  <div>
                    <h2 className="font-bold text-slate-950">
                      Crop area
                    </h2>

                    <p className="text-sm text-slate-500">
                      Draw directly on the page.
                    </p>
                  </div>
                </div>

                {!selection ? (
                  <div className="mt-3 rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-4 text-center">
                    <p className="text-sm font-bold text-slate-900">
                      No crop selected
                    </p>

                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      Click and drag over the PDF to select the
                      area you want to keep.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {cropValues &&
                        [
                          [
                            "Top",
                            cropValues.top,
                          ],
                          [
                            "Right",
                            cropValues.right,
                          ],
                          [
                            "Bottom",
                            cropValues.bottom,
                          ],
                          [
                            "Left",
                            cropValues.left,
                          ],
                        ].map(
                          ([label, value]) => (
                            <div
                              key={String(
                                label
                              )}
                              className="rounded-xl bg-slate-50 px-2 py-2 text-center"
                            >
                              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                {String(
                                  label
                                )}
                              </p>

                              <p className="mt-1 text-sm font-bold text-slate-900">
                                {Number(
                                  value
                                ).toFixed(
                                  1
                                )}
                                %
                              </p>
                            </div>
                          )
                        )}
                    </div>

                    <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Move size={16} className="text-blue-600" />
                        <p className="text-sm font-bold text-slate-900">Drag inside the box to move</p>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-slate-500">Resize with the handles. Focus the box and use arrow keys to nudge it.</p>
                    </div>

                    <button
                      type="button"
                      onClick={resetSelection}
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      <RotateCcw size={16} />
                      {applyScope !== "selected" ? "Clear shared crop" : "Clear this page crop"}
                    </button>
                  </>
                )}
                
              </section>
              </aside>
            </div>
          </div>
        )}

        <CmsBody><section className="mx-auto mt-16 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="crop-pdf-steps">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="crop-pdf-steps" className="text-3xl font-black tracking-tight text-slate-950 md:text-4xl">How to Crop PDF File Pages Online</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Select the visible page area, choose where to apply it, then save and review the PDF.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">1. Open your PDF file</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Choose one PDF or drop it into the upload area. Use Previous, Next or the page number box to open any page in the document.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">2. Draw and adjust the crop box</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Use Auto-crop white margins for suggested page-specific boxes, or drag over the preview to draw your own. Move a box by dragging inside it and resize with the handles. Review each changed page before exporting.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">3. Apply the crop and download</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Selected pages exports saved individual crops. All pages shares one box across the document; Page range shares it across the pages you enter. Click Crop PDF, then Download PDF. Use Undo to restore earlier crop settings, and export again after making changes.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="PDF cropping options">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Use the PDF Cropper to Trim Margins Visually</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Bring the visible page edges closer to a paragraph, diagram or scanned document. Draw the box around the content you need, leaving room for any headings, notes and page numbers you want to display.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">The Top, Right, Bottom and Left values show the selected margins as percentages. Adjust them by dragging the box handles. Use Clear selection to start over.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Crop individual pages, all pages or a page range</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Selected pages saves a separate crop for each page you edit. Move between pages to adjust their boxes, then export the saved crops together. Pages without a crop keep their existing visible area.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">All pages displays one shared box on every page. Page range applies that shared box only to page numbers such as 2-100 or 1,3-5. Both use the same relative position and proportions. Check how the box fits different page sizes, orientations and layouts before exporting.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm" aria-labelledby="automatic-pdf-margins">
          <h2 id="automatic-pdf-margins" className="text-2xl font-bold tracking-tight text-slate-950">Auto-crop white margins with padding</h2>
          <p className="mt-4 text-base leading-7 text-slate-600">When pages have different content positions, Auto-crop estimates a separate crop for each chosen page. Select all pages, the current page or a page range. Padding adds space around the detected content; the default is 8 pt and you can choose from 0 to 72 pt.</p>
          <p className="mt-4 text-base leading-7 text-slate-600">Blank pages and pages without a detected trimmable margin stay at their original visible area. Suggestions work best with clear white margins. Review faint writing, footnotes and page numbers in the preview, then adjust any box manually if needed. Auto-crop does not add OCR to scanned pages.</p>
          <p className="mt-4 text-base leading-7 text-slate-600">Analysis shows progress and can be cancelled before suggestions are applied. Undo restores previous crop settings. Auto-crop updates only the chosen pages and keeps other saved individual crops; export the reviewed boxes with Selected pages.</p>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-blue-100 bg-blue-50 p-7" aria-labelledby="crop-pdf-output">
          <h2 id="crop-pdf-output" className="text-2xl font-bold tracking-tight text-slate-950">What happens to the cropped content?</h2>
          <p className="mt-4 text-base leading-7 text-slate-700">Cropping changes the visible page boundary. Text and images outside that boundary can remain stored in the PDF. Use a dedicated redaction workflow if confidential information must be permanently removed.</p>
          <p className="mt-4 text-base leading-7 text-slate-700">The result stays a PDF with the same number of pages. Cropping does not add text recognition to scans or compress the document, so it does not guarantee a smaller file size.</p>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="Working with your PDF">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Browser processing and PDF output</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">PDF previewing and cropping run on your device in the browser. The crop operation does not send your document to a processing server. Larger or more complex PDFs may take longer, depending on your device.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Download the result as a separate file named with a cropped- prefix. Keep the original PDF so you can return to it and choose a different visible area later.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Cropping a page or separating pages?</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Use this PDF cropper to change the visible area within a page. To save selected pages as a separate PDF, use <a href="/split-pdf" className="font-semibold text-blue-700 underline underline-offset-4">Split PDF</a>.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">For a JPG, PNG or WebP picture, use <a href="/crop-image" className="font-semibold text-blue-700 underline underline-offset-4">Crop Image</a> to work directly with the image file.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="crop-pdf-faq">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="crop-pdf-faq" className="text-3xl font-bold tracking-tight text-slate-950">Crop PDF FAQ</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Help with PDF margins, page selection and the downloaded result.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {faqItems.map((item) => (
              <div key={item.question} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <h3 className="text-lg font-bold text-slate-950">{item.question}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p>
              </div>
            ))}
          </div>
        </section></CmsBody>

      </section>
    </main>
  );
}
