"use client";
import { CmsText, CmsBody, CmsFaq } from "@/lib/toolijo-editorial/Slots";


import { useEffect, useRef, useState } from "react";
import {
  Upload,
  FileText,
  Download,
  Trash2,
  Images,
  Loader2,
  ShieldCheck,
  Archive,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import JSZip from "jszip";

type ConvertedPage = {
  pageNumber: number;
  url: string;
  blob: Blob;
  width: number;
  height: number;
};

const faqItems = [
  {
    "question": "How can I convert PDF to JPG for free?",
    "answer": "Open Toolijo, select your document, choose Standard, High or Maximum quality, and click Convert PDF to JPG. When processing finishes, download one page or all images in a ZIP file. The tool is free to use and does not require an account."
  },
  {
    "question": "Can I convert every page of a PDF into JPG images?",
    "answer": "Yes. Toolijo processes the document in page order and creates one JPG image for each page. You can save a particular page on its own or download the complete numbered set in one ZIP file. The original document remains unchanged."
  },
  {
    "question": "Do I need to install software?",
    "answer": "No. The converter works in a supported web browser, so there is no desktop program or browser extension to install. Open the page, select the document, choose a quality setting and start the conversion from the same screen."
  },
  {
    "question": "Will converting a PDF affect image quality?",
    "answer": "The selected setting controls the balance between detail and file size. Standard favors smaller files, High provides a practical balance, and Maximum renders more detail with larger output. No setting can restore detail that is missing from the source document."
  },
  {
    "question": "Can I download JPG images individually?",
    "answer": "Yes. Every converted page appears on its own result card with a JPG download button. Save only the pages you need, or choose Download All ZIP to keep the complete page set without downloading each image separately."
  },
  {
    "question": "Can I use a PDF for JPG conversion without uploading it to a server?",
    "answer": "Yes. Toolijo performs the current conversion in your browser rather than sending the document to a conversion server. The browser still needs to load the page resources, and you should use a trusted, updated device and browser when handling sensitive documents."
  },
  {
    "question": "Can scanned PDF pages be converted into JPG images?",
    "answer": "Yes. A scanned page can be rendered as a JPG because the converter preserves what is visibly shown on the page. It does not run OCR, so writing remains part of the image and does not become editable or searchable text."
  }
];
const webAppSchema = {
  "@context": "https://schema.org", "@type": "WebApplication",
  name: "Toolijo PDF Format to JPG Converter", url: "https://toolijo.com/pdf-format-to-jpg",
  description: "Convert PDF to JPG online for free. Change PDF format to JPG in your browser, choose image quality, and download each page as an image.", applicationCategory: "UtilitiesApplication",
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

export default function PdfToJpgPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<ConvertedPage[]>([]);
  const [converting, setConverting] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [quality, setQuality] = useState("high");
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      pages.forEach((page) => URL.revokeObjectURL(page.url));
    };
  }, [pages]);

  const clearPages = () => {
    pages.forEach((page) => URL.revokeObjectURL(page.url));
    setPages([]);
  };

  const handleFile = async (selectedFile?: File) => {
    if (!selectedFile || converting || downloadingZip) return;

    if (
      selectedFile.type !== "application/pdf" &&
      !/\.pdf$/i.test(selectedFile.name)
    ) {
      setError("Please select a PDF file.");
      return;
    }

    clearPages();
    setFile(selectedFile);
    setError("");
  };

  const convertPdf = async () => {
    if (!file || converting || downloadingZip) return;

    try {
      setConverting(true);
      setError("");
      clearPages();

      const pdfjsLib = await import("pdfjs-dist");

      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "/pdf.worker.min.mjs";

      const bytes = new Uint8Array(
        await file.arrayBuffer()
      );

      const pdf = await pdfjsLib.getDocument({
        data: bytes,
      }).promise;

      const renderScale =
        quality === "maximum"
          ? 3
          : quality === "high"
            ? 2
            : 1.5;

      const jpegQuality =
        quality === "maximum"
          ? 0.98
          : quality === "high"
            ? 0.92
            : 0.82;

      const convertedPages: ConvertedPage[] = [];

      for (
        let pageNumber = 1;
        pageNumber <= pdf.numPages;
        pageNumber += 1
      ) {
        const page = await pdf.getPage(pageNumber);

        const viewport = page.getViewport({
          scale: renderScale,
        });

        const canvas = document.createElement("canvas");

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error(
            `Unable to render page ${pageNumber}.`
          );
        }

        context.fillStyle = "#ffffff";
        context.fillRect(
          0,
          0,
          canvas.width,
          canvas.height
        );

        await page.render({
          canvas,
          canvasContext: context,
          viewport,
        }).promise;

        const blob = await new Promise<Blob>(
          (resolve, reject) => {
            canvas.toBlob(
              (result) => {
                if (result) {
                  resolve(result);
                } else {
                  reject(
                    new Error(
                      `Unable to convert page ${pageNumber}.`
                    )
                  );
                }
              },
              "image/jpeg",
              jpegQuality
            );
          }
        );

        convertedPages.push({
          pageNumber,
          blob,
          url: URL.createObjectURL(blob),
          width: canvas.width,
          height: canvas.height,
        });

        page.cleanup();
      }

      setPages(convertedPages);
    } catch (err) {
      console.error(err);
      setError(
        "Unable to convert this PDF. Please try another file."
      );
    } finally {
      setConverting(false);
    }
  };

  const downloadPage = (page: ConvertedPage) => {
    const link = document.createElement("a");

    const baseName =
      file?.name.replace(/\.pdf$/i, "") || "pdf";

    link.href = page.url;
    link.download =
      `${baseName}-page-${page.pageNumber}.jpg`;

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const downloadAll = async () => {
    if (!file || pages.length === 0 || converting || downloadingZip) return;

    try {
      setDownloadingZip(true);

      const zip = new JSZip();

      const baseName =
        file.name.replace(/\.pdf$/i, "") || "pdf";

      pages.forEach((page) => {
        zip.file(
          `${baseName}-page-${page.pageNumber}.jpg`,
          page.blob
        );
      });

      const zipBlob = await zip.generateAsync({
        type: "blob",
      });

      const url = URL.createObjectURL(zipBlob);

      const link = document.createElement("a");

      link.href = url;
      link.download = `${baseName}-jpg-images.zip`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setError("Unable to create ZIP file.");
    } finally {
      setDownloadingZip(false);
    }
  };

  const resetTool = () => {
    clearPages();
    setFile(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const fileSize =
    file && file.size > 0
      ? file.size >= 1024 * 1024
        ? `${(file.size / 1024 / 1024).toFixed(2)} MB`
        : `${(file.size / 1024).toFixed(0)} KB`
      : "";

  return (
    <main className="min-h-screen bg-[#f8fafc]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema).replace(/</g, "\\u003c") }} />
      <CmsFaq><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} /></CmsFaq>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-200/60">
              <Images size={30} />
            </div>

            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
              <Sparkles size={14} />
              Fast browser conversion
            </div>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl"><CmsText field="title">
              PDF Format to JPG – PDF to JPG
            </CmsText></h1>

            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg"><CmsText field="intro">
              Toolijo lets you change PDF format to JPG directly in your browser. Select a document, choose a quality setting, and convert PDF to JPG without creating an account. Each page becomes a separate image that you can download alone or with the full set in a ZIP file.
            </CmsText></p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              disabled={converting || downloadingZip}
              className="hidden"
              onChange={(event) =>
                handleFile(event.target.files?.[0])
              }
            />

            {!file ? (
              <button
                type="button"
                onClick={() =>
                  fileInputRef.current?.click()
                }
                className="group flex min-h-[330px] w-full flex-col items-center justify-center rounded-[22px] border-2 border-dashed border-blue-200 bg-gradient-to-b from-blue-50/70 to-white px-6 text-center transition hover:border-blue-400 hover:from-blue-50"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-200 transition group-hover:-translate-y-1">
                  <Upload size={28} />
                </div>

                <h2 className="mt-6 text-2xl font-bold text-slate-900">
                  Upload your PDF
                </h2>

                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                  Choose a PDF and we will convert every
                  page into a separate JPG image.
                </p>

                <span className="mt-6 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm">
                  Select PDF file
                </span>

                <span className="mt-4 text-xs text-slate-400">
                  Your file stays in your browser
                </span>
              </button>
            ) : (
              <>
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                      <FileText size={26} />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-slate-900">
                        {file.name}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {fileSize}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={resetTool}
                    disabled={converting || downloadingZip}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 size={16} />
                    Remove
                  </button>
                </div>

                {pages.length === 0 && (
                  <div className="mt-6">
                    <p className="mb-3 text-sm font-bold text-slate-900">
                      Select image quality
                    </p>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => setQuality("standard")}
                        disabled={converting}
                        aria-pressed={quality === "standard"}
                        aria-label="Standard quality"
                        className={`rounded-2xl border p-4 text-left transition ${
                          quality === "standard"
                            ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <p className="font-semibold text-slate-900">
                          Standard
                        </p>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          Smaller JPG files
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setQuality("high")}
                        disabled={converting}
                        aria-pressed={quality === "high"}
                        aria-label="High quality"
                        className={`relative rounded-2xl border p-4 text-left transition ${
                          quality === "high"
                            ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <span className="absolute right-3 top-3 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          BEST
                        </span>

                        <p className="font-semibold text-slate-900">
                          High
                        </p>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          Recommended quality
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setQuality("maximum")}
                        disabled={converting}
                        aria-pressed={quality === "maximum"}
                        aria-label="Maximum quality"
                        className={`rounded-2xl border p-4 text-left transition ${
                          quality === "maximum"
                            ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <p className="font-semibold text-slate-900">
                          Maximum
                        </p>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          Highest resolution
                        </p>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={convertPdf}
                      disabled={converting}
                      className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {converting ? (
                        <>
                          <Loader2
                            size={19}
                            className="animate-spin"
                          />
                          Converting PDF...
                        </>
                      ) : (
                        <>
                          <Images size={19} />
                          Convert PDF to JPG
                        </>
                      )}
                    </button>
                  </div>
                )}

                {converting && (
                  <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50/60 p-6 text-center">
                    <Loader2
                      size={30}
                      className="mx-auto animate-spin text-blue-600"
                    />

                    <p className="mt-3 font-semibold text-slate-900">
                      Converting your PDF
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      Please wait while we create your JPG images.
                    </p>
                  </div>
                )}
              </>
            )}

            {error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {error}
              </div>
            )}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <CheckCircle2
                size={20}
                className="text-blue-600"
              />
              <p className="mt-3 text-sm font-bold text-slate-900">
                High-quality images
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Crisp JPG output with selectable quality.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <Archive
                size={20}
                className="text-blue-600"
              />
              <p className="mt-3 text-sm font-bold text-slate-900">
                One-click ZIP
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Download every converted page together.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <ShieldCheck
                size={20}
                className="text-blue-600"
              />
              <p className="mt-3 text-sm font-bold text-slate-900">
                Browser processing
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Conversion happens locally on your device.
              </p>
            </div>
          </div>
        </div>

        {pages.length > 0 && (
          <section className="mt-14">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  <CheckCircle2 size={14} />
                  Conversion complete
                </div>

                <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                  Converted JPG images
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {pages.length}{" "}
                  {pages.length === 1
                    ? "page converted"
                    : "pages converted"}
                </p>
              </div>

              <button
                type="button"
                onClick={downloadAll}
                disabled={downloadingZip}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700 disabled:opacity-60"
              >
                {downloadingZip ? (
                  <Loader2
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Archive size={17} />
                )}

                Download All ZIP
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {pages.map((page) => (
                <article
                  key={page.pageNumber}
                  className="group overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="flex h-[360px] items-center justify-center bg-slate-100 p-5">
                    <img
                      src={page.url}
                      alt={page.pageNumber === 1 ? "PDF format to JPG conversion preview" : `Converted JPG preview for PDF page ${page.pageNumber}`}
                      className="max-h-full max-w-full object-contain shadow-md"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4">
                    <div>
                      <p className="font-bold text-slate-900">
                        Page {page.pageNumber}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {page.width} × {page.height}px
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => downloadPage(page)}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Download size={15} />
                      JPG
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={resetTool}
                disabled={converting || downloadingZip}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                Convert another PDF
              </button>
            </div>
          </section>
        )}

        <div className="mx-auto mt-14 max-w-3xl rounded-2xl border border-slate-200 bg-white px-6 py-5 text-center shadow-sm">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-slate-900">
            <ShieldCheck size={18} className="text-emerald-600" />
            Processed in your browser
          </div>

          <p className="mx-auto mt-2 max-w-xl text-xs leading-5 text-slate-500">
            Your PDF is processed locally in your browser.
            Your documents are not uploaded to a conversion server.
          </p>
        </div>

        <CmsBody><section className="mx-auto mt-16 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-black tracking-[-0.03em] text-slate-950 md:text-4xl">How to Convert PDF to JPG Online</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">You can convert PDF to JPG in three steps. The converter keeps the process on one page and gives you a separate image for every document page.</p>
          </div>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-black text-slate-950">1. Select and upload a PDF</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Choose the document from your device. Toolijo reads it locally in the browser and displays the available conversion controls.</p>
            </li>
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-black text-slate-950">2. Choose the JPG quality</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Select Standard for smaller files, High for a balanced result, or Maximum when visible page detail matters most.</p>
            </li>
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-black text-slate-950">3. Convert and download</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Click Convert PDF to JPG, then download an individual page or save all converted images together in a ZIP file.</p>
            </li>
          </ol>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm" aria-labelledby="jpg-benefits">
          <h2 id="jpg-benefits" className="text-2xl font-black tracking-[-0.02em] text-slate-950">Why Use Toolijo for PDF Format to JPG Conversion?</h2>
          <p className="mt-3 max-w-4xl text-base leading-7 text-slate-600">Toolijo keeps the conversion controls simple and close to the upload area. It is designed for visitors who need page images without an account, a software installation or a server upload step.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-black text-slate-950">Free browser tool</h3><p className="mt-2 text-sm leading-6 text-slate-600">Use the current converter without paying or creating an account.</p></li>
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-black text-slate-950">Three quality choices</h3><p className="mt-2 text-sm leading-6 text-slate-600">Choose Standard, High or Maximum according to the detail and file size you need.</p></li>
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-black text-slate-950">One image per page</h3><p className="mt-2 text-sm leading-6 text-slate-600">Keep multipage documents in order with a separate numbered JPG for every page.</p></li>
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-black text-slate-950">Individual downloads</h3><p className="mt-2 text-sm leading-6 text-slate-600">Save only the page images you need from their result cards.</p></li>
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-black text-slate-950">Complete ZIP download</h3><p className="mt-2 text-sm leading-6 text-slate-600">Package every converted page together when you want the full set.</p></li>
            <li className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-black text-slate-950">Local conversion</h3><p className="mt-2 text-sm leading-6 text-slate-600">The current tool processes the document in your browser instead of sending it to a conversion server.</p></li>
          </ul>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm" aria-labelledby="jpg-process">
          <h2 id="jpg-process" className="text-2xl font-black tracking-[-0.02em] text-slate-950">How Does PDF to JPG Conversion Work?</h2>
          <p className="mt-3 text-base leading-7 text-slate-600">The browser renders each document page and saves its visible appearance as a separate JPG image. Text, pictures, colors and page decoration are preserved visually, while the source document itself remains unchanged.</p>
          <p className="mt-4 text-base leading-7 text-slate-600">The downloaded result is an image, not an editable text document. Writing on a normal or scanned page becomes part of the picture, so this process does not recognize, translate or turn the words into editable text.</p>
          <p className="mt-4 text-base leading-7 text-slate-600">Higher quality settings render more image detail and normally create larger dimensions and files. JPG does not support transparency, so transparent parts of a page are placed on a white background in the downloaded result.</p>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm" aria-labelledby="jpg-quality">
          <h2 id="jpg-quality" className="text-2xl font-black tracking-[-0.02em] text-slate-950">Choosing the Right JPG Image Quality</h2>
          <p className="mt-3 max-w-4xl text-base leading-7 text-slate-600">Choose a setting according to how you plan to use the images. Smaller output is easier to store and share, while additional detail can be useful for fine text or graphics.</p>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-slate-100 text-slate-950">
                <tr><th className="px-5 py-4 font-black">Setting</th><th className="px-5 py-4 font-black">Best for</th><th className="px-5 py-4 font-black">Output trade-off</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-600">
                <tr><th scope="row" className="px-5 py-4 font-black text-slate-950">Standard</th><td className="px-5 py-4">Quick sharing and smaller image files</td><td className="px-5 py-4">Less rendered detail and lower file size</td></tr>
                <tr className="bg-blue-50/50"><th scope="row" className="px-5 py-4 font-black text-slate-950">High</th><td className="px-5 py-4">Everyday reading, saving and reuse</td><td className="px-5 py-4">Balanced detail and file size</td></tr>
                <tr><th scope="row" className="px-5 py-4 font-black text-slate-950">Maximum</th><td className="px-5 py-4">Small writing or detailed page graphics</td><td className="px-5 py-4">More detail with larger files and higher memory use</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-600">Actual image dimensions depend on the source page. A higher setting cannot recreate detail that is missing or blurred in the original document.</p>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm" aria-labelledby="jpg-safety">
          <h2 id="jpg-safety" className="text-2xl font-black tracking-[-0.02em] text-slate-950">Is It Safe to Convert PDF to JPG With Toolijo?</h2>
          <p className="mt-3 text-base leading-7 text-slate-600">The current Toolijo converter processes your selected document locally in the browser and does not upload it to a conversion server. This limits the need to transfer the document during conversion, while the browser still downloads the website code required to run the tool.</p>
          <p className="mt-4 text-base leading-7 text-slate-600">No online workflow can promise absolute security. Use a trusted device, keep your browser updated and follow your organization’s rules before working with confidential or regulated documents.</p>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-blue-100 bg-blue-50 p-7" aria-labelledby="jpg-related">
          <h2 id="jpg-related" className="text-2xl font-black tracking-[-0.02em] text-slate-950">Continue Working With Your Images</h2>
          <p className="mt-3 text-base leading-7 text-slate-600">After downloading, use <a href="/compress-image" className="font-bold text-blue-700 underline underline-offset-2">Compress Image</a> when you need a smaller file. Use <a href="/jpg-to-pdf" className="font-bold text-blue-700 underline underline-offset-2">JPG to PDF</a> to combine pictures into a document, or <a href="/image-converter" className="font-bold text-blue-700 underline underline-offset-2">Image Converter</a> when you need a different image format.</p>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="jpg-faq">
          <div className="mx-auto max-w-3xl text-center"><h2 id="jpg-faq" className="text-3xl font-black tracking-[-0.03em] text-slate-950">Common Questions About Converting PDF to JPG</h2><p className="mt-3 text-base leading-7 text-slate-600">Direct answers about page output, image quality, downloads and browser processing.</p></div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">{faqItems.map((item)=>(<div key={item.question} className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="text-base font-black text-slate-950">{item.question}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p></div>))}</div>
        </section></CmsBody>

      </section>
    </main>
  );
}
