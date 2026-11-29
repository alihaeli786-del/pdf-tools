"use client";
import { CmsText, CmsBody, CmsFaq } from "@/lib/toolijo-editorial/Slots";


import { useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import {
  Document,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from "docx";
import {
  FileText,
  Upload,
  X,
  FileType2,
  Download,
  LayoutTemplate,
  AlignLeft,
  Check,
} from "lucide-react";

type ConversionMode =
  | "layout"
  | "readability";

type TextPart = {
  text: string;
  x: number;
  y: number;
  fontSize: number;
};

type TextLine = {
  y: number;
  parts: TextPart[];
};

const NO_TEXT_MESSAGE = "No selectable text found. This converter does not include OCR. Use a text-based PDF.";
const faqItems = [
  {
    "question": "How do I convert PDF to Word online?",
    "answer": "To convert PDF to Word, upload one text-based PDF and choose Keep layout or Optimize for legibility. Click Convert to Word, wait for processing to finish and choose Download Word. Open the DOCX file to check its text and layout before making further edits."
  },
  {
    "question": "What happens when converting PDF to Word?",
    "answer": "Toolijo reads selectable text stored in the PDF and writes it into an editable DOCX file. It does not change the original PDF. Pictures, table borders, exact fonts and complex page design are not rebuilt, so review the downloaded document before using it."
  },
  {
    "question": "Which conversion mode should I choose?",
    "answer": "Optimize for legibility groups extracted words into readable lines and paragraphs. Keep layout places the text in editable lines near its PDF positions. Use the mode that suits how you want to edit the result, and check the reading order in either mode."
  },
  {
    "question": "Will the converted Word document be editable?",
    "answer": "Yes. The DOCX contains extracted text that you can edit in a compatible Word processor. Keep layout uses positioned lines; Optimize for legibility uses paragraphs. Some PDF line breaks and spacing may need manual cleanup."
  },
  {
    "question": "Does this convert every page of a multipage PDF?",
    "answer": "Both modes process all pages in the uploaded PDF. The preview shows the first page to help identify your file. Optimize for legibility inserts breaks between source pages, while Keep layout creates sections using the PDF page sizes. Pages without selectable text do not provide editable content."
  },
  {
    "question": "Can I convert a scanned PDF to Word with OCR?",
    "answer": "This version does not perform OCR. It needs selectable text already stored in the PDF. An image-only scan cannot be read as words here, and a file with no selectable text will not produce a download. A scan with an existing text layer may work depending on that layer."
  },
  {
    "question": "Can I convert PDF to Word without changing the formatting?",
    "answer": "Keep layout attempts to retain text positions and source page dimensions. It does not guarantee an exact copy of the PDF design. Fonts, colours, graphics, table borders and complex layouts can differ or be absent. Check the downloaded document in the application where you plan to use it."
  },
  {
    "question": "Is the output DOC or DOCX?",
    "answer": "The converter downloads a DOCX file using the uploaded PDF base filename. It does not export the older DOC format. Open the result in Microsoft Word or another application that supports DOCX, then edit and save it there."
  },
  {
    "question": "Are PDF tables and pictures copied into Word?",
    "answer": "The converter works with text. Words inside a text-based table can be extracted, but the result is not a recreated native Word table. Pictures and original graphics are not copied. If you need table values in spreadsheet cells, use PDF to Excel instead."
  },
  {
    "question": "Can I convert a password-protected PDF?",
    "answer": "This converter has no password-entry or decryption step. Use an unlocked copy that you are permitted to process. Encrypted, damaged or unsupported PDFs may fail to open or convert."
  },
  {
    "question": "Is the Toolijo converter free without an account?",
    "answer": "Yes. Toolijo lets you convert one PDF at a time without signing up, entering an email address or paying for the current converter. PDF reading and DOCX creation run in your browser. Processing time depends on the document and the resources available on your device."
  }
];
const webAppSchema = {
  "@context": "https://schema.org", "@type": "WebApplication",
  name: "Toolijo PDF to Word Converter", url: "https://toolijo.com/converting-pdf-to-word",
  description: "Converting PDF to Word is free with Toolijo. Turn selectable PDF text into an editable DOCX in your browser without an account or server upload.", applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any", isAccessibleForFree: true,
  provider: { "@type": "Organization", name: "Toolijo", url: "https://toolijo.com" },
};
const faqSchema = {
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faqItems.map((item) => ({
    "@type": "Question", name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export default function PdfToWordPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const resultSectionRef = useRef<HTMLDivElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const [previewUrl, setPreviewUrl] =
    useState<string | null>(null);

  const [converting, setConverting] =
    useState(false);

  const [progress, setProgress] = useState(0);

  const [downloadUrl, setDownloadUrl] =
    useState<string | null>(null);

  const [conversionMode, setConversionMode] =
    useState<ConversionMode>("readability");

  const clearResult = () => {
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
    }

    setDownloadUrl(null);
    setProgress(0);
  };

  const createPdfPreview = async (
    selectedFile: File
  ) => {
    const pdfjsLib = await import("pdfjs-dist");

    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "/pdf.worker.min.mjs";

    const arrayBuffer =
      await selectedFile.arrayBuffer();

    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
    });

    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);

    const viewport = page.getViewport({
      scale: 1.3,
    });

    const canvas =
      document.createElement("canvas");

    const context =
      canvas.getContext("2d");

    if (!context) return null;

    canvas.width =
      Math.ceil(viewport.width);

    canvas.height =
      Math.ceil(viewport.height);

    const renderTask = page.render({
      canvas,
      canvasContext: context,
      viewport,
    });

    await renderTask.promise;

    return canvas.toDataURL(
      "image/jpeg",
      0.92
    );
  };

  const loadPdf = async (
    selectedFile: File
  ) => {
    try {
      setLoading(true);
      clearResult();

      const bytes =
        await selectedFile.arrayBuffer();

      const pdf =
        await PDFDocument.load(bytes);

      const preview =
        await createPdfPreview(selectedFile);

      setFile(selectedFile);
      setPageCount(pdf.getPageCount());
      setPreviewUrl(preview);
      setConversionMode("readability");
    } catch (error) {
      console.error(
        "PDF to Word load error:",
        error
      );

      alert("Unable to open this PDF.");
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (
    selectedFile?: File
  ) => {
    if (!selectedFile || loading || converting) return;

    if (
      selectedFile.type !==
      "application/pdf"
    ) {
      alert("Please choose a PDF file.");
      return;
    }

    loadPdf(selectedFile);
  };

  const resetTool = () => {
    clearResult();

    setFile(null);
    setPageCount(0);
    setPreviewUrl(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const convertKeepLayout = async () => {
    if (!file || loading || converting) return;
    try {
      setConverting(true);
      clearResult();
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
      const pdf = await loadingTask.promise;
      const sections: { properties: { page: { size: { width: number; height: number }; margin: { top: number; right: number; bottom: number; left: number; header: number; footer: number; gutter: number } } }; children: Paragraph[] }[] = [];
      let extractedTextItems = 0;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const pdfPage = await pdf.getPage(pageNumber);
        const viewport = pdfPage.getViewport({ scale: 1 });
        const textContent = await pdfPage.getTextContent();
        const parts: TextPart[] = [];
        for (const item of textContent.items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const transformed = pdfjsLib.Util.transform(viewport.transform, item.transform);
          const fontSize = Math.max(8, Math.min(36, Math.sqrt(transformed[2] * transformed[2] + transformed[3] * transformed[3]) || 11));
          parts.push({ text: item.str, x: transformed[4], y: transformed[5], fontSize });
        }
        extractedTextItems += parts.length;
        const lines: TextLine[] = [];
        for (const part of [...parts].sort((a, b) => Math.abs(a.y - b.y) > 3 ? a.y - b.y : a.x - b.x)) {
          let line = lines.find((candidate) => Math.abs(candidate.y - part.y) <= 3);
          if (!line) { line = { y: part.y, parts: [] }; lines.push(line); }
          line.parts.push(part);
        }
        lines.sort((a, b) => a.y - b.y);
        const children: Paragraph[] = [];
        const verticalScale = 0.86;
        let previousBottom = 0;
        for (const line of lines) {
          line.parts.sort((a, b) => a.x - b.x);
          const firstX = Math.max(0, line.parts[0]?.x || 0);
          const maxFont = Math.max(...line.parts.map((part) => part.fontSize));
          const runs: TextRun[] = [];
          line.parts.forEach((part, index) => {
            const previous = line.parts[index - 1];
            let prefix = "";
            if (previous) {
              const estimatedWidth = previous.text.length * previous.fontSize * 0.45;
              const gap = part.x - (previous.x + estimatedWidth);
              if (gap > 2) prefix = " ".repeat(Math.min(40, Math.max(1, Math.round(gap / Math.max(2.5, part.fontSize * 0.28)))));
            }
            runs.push(new TextRun({ text: prefix + part.text, size: Math.round(part.fontSize * 2), font: "Arial" }));
          });
          const top = Math.max(0, line.y - maxFont) * verticalScale;
          const before = Math.max(0, Math.round((top - previousBottom) * 20));
          children.push(new Paragraph({ children: runs, indent: { left: Math.round(firstX * 20) }, spacing: { before, after: 0, line: Math.round(maxFont * 24) } }));
          previousBottom = top + maxFont * 1.2;
        }
        if (children.length === 0) children.push(new Paragraph(""));
        sections.push({ properties: { page: { size: { width: Math.round(viewport.width * 20), height: Math.round(viewport.height * 20) }, margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0, gutter: 0 } } }, children });
        setProgress(Math.round((pageNumber / pdf.numPages) * 100));
      }
      if (extractedTextItems === 0) throw new Error(NO_TEXT_MESSAGE);
      const document = new Document({ sections });
      const blob = await Packer.toBlob(document);
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setProgress(100);
      setTimeout(() => resultSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    } catch (error) {
      console.error("Keep Layout conversion error:", error);
      alert(error instanceof Error && error.message === NO_TEXT_MESSAGE ? NO_TEXT_MESSAGE : "Unable to convert this PDF using Keep Layout mode.");
    } finally {
      setConverting(false);
    }
  };

  const convertToWord = async () => {
    if (!file || loading || converting) return;

    if (conversionMode === "layout") {
      await convertKeepLayout();
      return;
    }

    try {
      setConverting(true);
      clearResult();

      const pdfjsLib =
        await import("pdfjs-dist");

      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "/pdf.worker.min.mjs";

      const arrayBuffer =
        await file.arrayBuffer();

      const loadingTask =
        pdfjsLib.getDocument({
          data: new Uint8Array(
            arrayBuffer
          ),
        });

      const pdf =
        await loadingTask.promise;

      const wordChildren: Paragraph[] = [];
      let extractedTextItems = 0;

      for (
        let pageNumber = 1;
        pageNumber <= pdf.numPages;
        pageNumber++
      ) {
        const page =
          await pdf.getPage(pageNumber);

        const textContent =
          await page.getTextContent();

        const parts: TextPart[] = [];

        for (
          const item of textContent.items
        ) {
          if (!("str" in item)) {
            continue;
          }

          if (!item.str.trim()) {
            continue;
          }

          const transform =
            item.transform;

          const fontSize =
            Math.max(
              8,
              Math.min(
                36,
                Math.abs(transform[3]) ||
                  Math.abs(transform[0]) ||
                  11
              )
            );

          parts.push({
            text: item.str,
            x: transform[4],
            y: transform[5],
            fontSize,
          });
        }

        extractedTextItems += parts.length;
        const lines: TextLine[] = [];

        const sortedParts = [...parts].sort(
          (a, b) => {
            const yDifference =
              b.y - a.y;

            if (
              Math.abs(yDifference) >
              3
            ) {
              return yDifference;
            }

            return a.x - b.x;
          }
        );

        for (
          const part of sortedParts
        ) {
          let targetLine =
            lines.find(
              (line) =>
                Math.abs(
                  line.y - part.y
                ) <= 3
            );

          if (!targetLine) {
            targetLine = {
              y: part.y,
              parts: [],
            };

            lines.push(targetLine);
          }

          targetLine.parts.push(part);
        }

        lines.sort(
          (a, b) => b.y - a.y
        );

        for (const line of lines) {
          line.parts.sort(
            (a, b) => a.x - b.x
          );

          const runs: TextRun[] = [];

          line.parts.forEach(
            (part, index) => {
              const previous =
                line.parts[index - 1];

              let prefix = "";

              if (previous) {
                const estimatedPreviousWidth =
                  previous.text.length *
                  previous.fontSize *
                  0.45;

                const gap =
                  part.x -
                  (previous.x +
                    estimatedPreviousWidth);

                if (gap > 2) {
                  prefix = " ";
                }
              }

              runs.push(
                new TextRun({
                  text:
                    prefix +
                    part.text,
                  size:
                    Math.round(
                      part.fontSize * 2
                    ),
                  font: "Arial",
                })
              );
            }
          );

          wordChildren.push(
            new Paragraph({
              children: runs,
              spacing: {
                after: 60,
              },
            })
          );
        }

        if (
          pageNumber <
          pdf.numPages
        ) {
          wordChildren.push(
            new Paragraph({
              children: [
                new PageBreak(),
              ],
            })
          );
        }

        setProgress(
          Math.round(
            (pageNumber /
              pdf.numPages) *
              100
          )
        );
      }

      if (extractedTextItems === 0) {
        throw new Error(NO_TEXT_MESSAGE);
      }

      const document =
        new Document({
          sections: [
            {
              properties: {},
              children: wordChildren,
            },
          ],
        });

      const blob =
        await Packer.toBlob(
          document
        );

      const url =
        URL.createObjectURL(blob);

      setDownloadUrl(url);
      setProgress(100);

      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 150);
    } catch (error) {
      console.error(
        "PDF to Word conversion error:",
        error
      );

      alert(
        error instanceof Error && error.message === NO_TEXT_MESSAGE
          ? NO_TEXT_MESSAGE
          : "Unable to convert this PDF to Word."
      );
    } finally {
      setConverting(false);
    }
  };

  const wordFileName = file
    ? `${
        file.name.replace(
          /\.pdf$/i,
          ""
        )
      }.docx`
    : "converted.docx";

  return (
    <main className="min-h-screen bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema).replace(/</g, "\\u003c") }} />
      <CmsFaq><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} /></CmsFaq>
      <section className="mx-auto max-w-[1500px] px-5 py-10">

        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
            PDF Tool
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-900 md:text-5xl"><CmsText field="title">
            Converting PDF to Word – Free Online Converter
          </CmsText></h1>

          <p className="mt-4 text-lg text-slate-600"><CmsText field="intro">
            Converting PDF to Word with Toolijo turns selectable text from your document into an editable DOCX. Choose readable paragraphs or positioned lines, then download the result free without an account or a conversion-server upload.
          </CmsText></p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          disabled={loading || converting}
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
                  <FileType2 size={28} />
                </div>

                <h2 className="mt-7 text-3xl font-bold tracking-tight text-slate-950">
                  Convert PDF to Word
                </h2>

                <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-slate-500">
                  Upload a text-based PDF and convert its
                  content into an editable DOCX document.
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
                  disabled={loading || converting}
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
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">

            {/* FILE BAR */}
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">

              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <FileText size={22} />
                </div>

                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-950">
                    {file.name}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {pageCount}{" "}
                    {pageCount === 1
                      ? "page"
                      : "pages"}{" "}
                    |{" "}
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={resetTool}
                disabled={converting}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <X size={16} />
                Remove
              </button>
            </div>

            {/* CONVERSION MODE */}
            <div className="mt-6 rounded-[24px] border border-slate-200 bg-slate-50/70 p-5 md:p-6">

              <div className="text-center">
                <h2 className="text-lg font-bold text-slate-950">
                  Choose conversion mode
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Select how you want the Word document to be created.
                </p>
              </div>

              <div className="mx-auto mt-6 grid max-w-3xl gap-4 md:grid-cols-2">

                {/* KEEP LAYOUT */}
                <button
                  type="button"
                  disabled={converting}
                  aria-pressed={conversionMode === "layout"}
                  onClick={() => {
                    clearResult();
                    setConversionMode("layout");
                  }}
                  className={`group relative rounded-[22px] border-2 p-6 text-left transition duration-200 ${
                    conversionMode === "layout"
                      ? "border-blue-600 bg-blue-50 shadow-[0_12px_30px_rgba(37,99,235,0.12)]"
                      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                  }`}
                >
                  {conversionMode === "layout" && (
                    <div className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white">
                      <Check size={16} strokeWidth={3} />
                    </div>
                  )}

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                      conversionMode === "layout"
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-700 group-hover:bg-blue-50 group-hover:text-blue-600"
                    }`}
                  >
                    <LayoutTemplate size={23} />
                  </div>

                  <h3 className="mt-5 text-lg font-bold text-slate-950">
                    Keep layout
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Place extracted text in editable lines
                    near its original PDF positions. Review the
                    result before editing in Word.
                  </p>

                  <div className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-600">
                    Best for invoices & positioned text
                    <span>{"\u2192"}</span>
                  </div>
                </button>

                {/* READABILITY */}
                <button
                  type="button"
                  disabled={converting}
                  aria-pressed={conversionMode === "readability"}
                  onClick={() => {
                    clearResult();
                    setConversionMode("readability");
                  }}
                  className={`group relative rounded-[22px] border-2 p-6 text-left transition duration-200 ${
                    conversionMode === "readability"
                      ? "border-blue-600 bg-blue-50 shadow-[0_12px_30px_rgba(37,99,235,0.12)]"
                      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                  }`}
                >
                  {conversionMode === "readability" && (
                    <div className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white">
                      <Check size={16} strokeWidth={3} />
                    </div>
                  )}

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                      conversionMode === "readability"
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-700 group-hover:bg-blue-50 group-hover:text-blue-600"
                    }`}
                  >
                    <AlignLeft size={23} />
                  </div>

                  <h3 className="mt-5 text-lg font-bold text-slate-950">
                    Optimize for legibility
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Group extracted words into readable lines
                    and paragraphs. Review line breaks and
                    reading order before editing in Word.
                  </p>

                  <div className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-600">
                    Best for editing
                    <span>{"\u2192"}</span>
                  </div>
                </button>
              </div>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-500">This converter reads selectable PDF text and does not include OCR. Images and original table borders are not recreated in the Word file.</p>
            {/* PREVIEW */}
            <div className="mt-6 overflow-hidden rounded-[24px] border border-slate-200 bg-slate-100/80">

              <div className="border-b border-slate-200 bg-white px-5 py-4">
                <p className="font-bold text-slate-950">
                  PDF preview
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Page 1 of {pageCount}
                </p>
              </div>

              <div className="flex min-h-[620px] items-center justify-center p-6">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="PDF preview"
                    draggable={false}
                    className="block max-h-[580px] max-w-full bg-white object-contain shadow-[0_18px_45px_rgba(15,23,42,0.15)]"
                  />
                ) : (
                  <p className="text-sm text-slate-400">
                    Loading preview...
                  </p>
                )}
              </div>
            </div>

            {/* CONVERT ACTION */}
            <div className="sticky bottom-4 z-40 mt-6 rounded-[24px] border border-slate-200 bg-white/95 px-5 py-4 shadow-[0_14px_45px_rgba(15,23,42,0.16)] backdrop-blur-md md:px-8">

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                <div>
                  <p className="font-bold text-slate-950">
                    Ready to convert
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {conversionMode === "layout"
                      ? "Preserve the original PDF layout as closely as possible."
                      : `Convert all ${pageCount} ${
                          pageCount === 1 ? "page" : "pages"
                        } into clean editable Word content.`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={convertToWord}
                  disabled={converting}
                  className="group inline-flex min-w-[230px] items-center justify-center rounded-2xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_28px_rgba(37,99,235,0.28)] transition hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {converting ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Converting {progress}%
                    </span>
                  ) : (
                    <span className="flex items-center gap-3">
                      Convert to Word
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15">
                        {"\u2192"}
                      </span>
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* DOWNLOAD */}
            {downloadUrl && (
              <div
                ref={resultSectionRef}
                className="mt-6 rounded-[24px] border border-emerald-200 bg-emerald-50 p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                  <div>
                    <p className="font-bold text-slate-950">
                      Your Word document is ready
                    </p>

                    <p className="mt-1 text-sm text-slate-600">
                      PDF text was converted into an editable DOCX file.
                    </p>
                  </div>

                  <a
                    href={downloadUrl}
                    download={wordFileName}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(5,150,105,0.22)] transition hover:-translate-y-0.5 hover:bg-emerald-700"
                  >
                    <Download size={18} />
                    Download Word
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        <CmsBody><section className="mx-auto mt-16 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="word-steps">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="word-steps" className="text-3xl font-bold tracking-tight text-slate-950">How to Convert PDF to Word Online</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Upload a text-based document, decide how its words should be arranged and review the downloaded DOCX.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-bold text-slate-950">1. Upload a PDF with selectable text</h3><p className="mt-3 text-sm leading-6 text-slate-600">Choose one PDF or drag it into the upload area. Check the first-page preview and page count. Use an unlocked document that contains readable text.</p></div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-bold text-slate-950">2. Choose how to arrange the words</h3><p className="mt-3 text-sm leading-6 text-slate-600">Select Optimize for legibility for paragraphs, or Keep layout for positioned lines. Changing the mode clears the previous download so you can create a matching result.</p></div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-bold text-slate-950">3. Convert and download DOCX</h3><p className="mt-3 text-sm leading-6 text-slate-600">Click Convert to Word and wait for processing to finish. Choose Download Word, open the DOCX and review the text before editing or sharing it.</p></div>
          </div>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="Editable Word conversion and DOCX output">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm"><h2 className="text-2xl font-bold tracking-tight text-slate-950">What happens when converting PDF to Word?</h2><p className="mt-4 text-base leading-7 text-slate-600">Toolijo reads selectable text from a report, letter or other PDF and writes those words into a Word document you can revise in a compatible editor. The original PDF remains unchanged.</p><p className="mt-4 text-base leading-7 text-slate-600">PDF files store words at page positions rather than as the original document structure. Check line breaks, reading order, names and punctuation after conversion, especially when the source has columns or tightly spaced text.</p></div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm"><h2 className="text-2xl font-bold tracking-tight text-slate-950">PDF to DOCX with editable text</h2><p className="mt-4 text-base leading-7 text-slate-600">The output is a DOCX file with the same base filename as your PDF. It contains extracted text rather than page screenshots, so you can select words and make changes in a DOCX-compatible application.</p><p className="mt-4 text-base leading-7 text-slate-600">Keep your PDF as a reference while reviewing the new document. Conversion does not recreate the source application file, its embedded pictures or every formatting detail.</p></div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm md:p-8" aria-labelledby="word-modes">
          <h2 id="word-modes" className="text-2xl font-bold tracking-tight text-slate-950">Choose readable paragraphs or positioned text</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="text-lg font-bold text-slate-950">Optimize for legibility</h3><p className="mt-3 text-sm leading-6 text-slate-600">Groups words from each source page into lines and paragraphs, with page breaks between source pages. This gives you text to read and edit. Some original line breaks can remain and may need joining.</p></div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="text-lg font-bold text-slate-950">Keep layout</h3><p className="mt-3 text-sm leading-6 text-slate-600">Uses editable lines, left indents and vertical spacing to approximate the original PDF text positions on source-sized pages. Complex columns and spacing can still need cleanup.</p></div>
          </div>
          <p className="mt-5 text-sm leading-6 text-slate-600">Neither mode rebuilds pictures, page decoration or native Word tables. For supported table data in spreadsheet cells, open <a href="/convert-pdf-to-excel" className="font-semibold text-blue-700 underline underline-offset-2">PDF to Excel</a>.</p>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="Multipage documents and conversion review">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm"><h2 className="text-2xl font-bold tracking-tight text-slate-950">Work with a multipage PDF</h2><p className="mt-4 text-base leading-7 text-slate-600">Both conversion modes process every PDF page. The first-page preview helps identify your upload; it does not limit conversion to page one.</p><p className="mt-4 text-base leading-7 text-slate-600">Headers, footers and page numbers stored as text may become part of the output. Review them along with the main content. A page containing only a scan or photograph has no selectable text to extract.</p></div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm"><h2 className="text-2xl font-bold tracking-tight text-slate-950">Check formatting in your Word document</h2><p className="mt-4 text-base leading-7 text-slate-600">Compare the DOCX with the original PDF after downloading. Look for line wrapping, text-box placement, reading order and the correct characters in names, dates and numbers.</p><p className="mt-4 text-base leading-7 text-slate-600">The converter uses replacement fonts and focuses on text. Original colours, graphics and table borders are not recreated. Complex pages may need more cleanup in your Word processor.</p></div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-blue-100 bg-blue-50 p-7" aria-labelledby="word-browser">
          <h2 id="word-browser" className="text-2xl font-bold tracking-tight text-slate-950">Is the Toolijo PDF to Word converter free?</h2><p className="mt-4 text-base leading-7 text-slate-600">Yes. Use the current converter without paying, creating an account or entering an email address. PDF reading and DOCX creation run on your device in the browser, one document at a time.</p><p className="mt-4 text-base leading-7 text-slate-600">Processing time depends on the number of pages, their text content and your available memory. This version has no OCR or password-entry step, so start with an unlocked PDF that already contains selectable text.</p>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="word-faq">
          <div className="mx-auto max-w-3xl text-center"><h2 id="word-faq" className="text-3xl font-bold tracking-tight text-slate-950">PDF to Word FAQ</h2><p className="mt-3 text-base leading-7 text-slate-600">Help with editable DOCX files, conversion modes and source document limits.</p></div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">{faqItems.map((item)=>(<div key={item.question} className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="text-base font-bold text-slate-950">{item.question}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p></div>))}</div>
        </section></CmsBody>
      </section>
    </main>
  );
}
