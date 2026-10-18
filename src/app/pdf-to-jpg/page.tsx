"use client";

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
    "question": "How do I convert PDF to JPG online?",
    "answer": "Choose one PDF, select Standard, High or Maximum quality and click Convert PDF to JPG. When every page is ready, download a single JPG from its page card or choose Download All ZIP to save all converted pages together."
  },
  {
    "question": "Does the converter turn every PDF page into a JPG?",
    "answer": "Yes. The converter processes every page in order and creates one JPG file per page. A two-page PDF creates two images, and the ZIP contains the same set of numbered JPG files."
  },
  {
    "question": "Can I convert a scanned PDF to JPG?",
    "answer": "Yes. This tool renders the visible page, so a scanned page can be converted without OCR. The result is a JPG image; words in that image are not converted into editable or searchable text."
  },
  {
    "question": "What do Standard, High and Maximum quality change?",
    "answer": "The settings change the render scale and JPEG quality. Standard creates smaller dimensions, High is the recommended balance and Maximum creates the largest dimensions. Actual pixel size depends on the dimensions of each PDF page."
  },
  {
    "question": "Can I download one page instead of the complete PDF?",
    "answer": "Yes. After conversion, each page card has its own JPG button. You can download only the page you need, or use Download All ZIP for every converted page."
  },
  {
    "question": "Are JPG and JPEG the same output format here?",
    "answer": "JPG and JPEG refer to the same image format. This converter saves each result with the .jpg filename extension and uses JPEG image encoding."
  },
  {
    "question": "What happens to transparent areas in a PDF page?",
    "answer": "Each PDF page is rendered onto a white background before JPG encoding. JPG does not support transparency, so transparent page areas appear white in the downloaded image."
  },
  {
    "question": "Is there a fixed PDF file size or page limit?",
    "answer": "This version does not set a coded file-size or page-count limit. Large documents and Maximum quality need more browser memory and processing time, so the practical limit depends on your device and browser."
  },
  {
    "question": "Can it open a password-protected PDF?",
    "answer": "There is no password-entry or decryption step in this converter. Use an unlocked PDF that you are permitted to process. Encrypted, damaged or unsupported documents can fail to open."
  },
  {
    "question": "Is this PDF to JPG converter free and browser-based?",
    "answer": "The current converter is free to use without an account. PDF rendering, JPG creation and ZIP packaging run in your browser, and the tool does not send the document to a conversion server."
  }
];
const webAppSchema = {
  "@context": "https://schema.org", "@type": "WebApplication",
  name: "Toolijo PDF to JPG Converter", url: "https://toolijo.com/pdf-to-jpg",
  description: "Convert PDF pages to JPG images online for free. Choose Standard, High or Maximum quality, download each JPG or save every page together in a ZIP.", applicationCategory: "UtilitiesApplication",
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} />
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

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              PDF to JPG Converter - Convert PDF Pages to Images
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              Convert every PDF page to a JPG image online for free. Choose Standard, High or Maximum quality, then download one JPG or all pages in a ZIP.
            </p>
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
                Private conversion
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Processing happens directly in your browser.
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
                      alt={`PDF page ${page.pageNumber}`}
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
            Private & secure
          </div>

          <p className="mx-auto mt-2 max-w-xl text-xs leading-5 text-slate-500">
            Your PDF is processed locally in your browser.
            Your documents are not uploaded to a conversion server.
          </p>
        </div>

        <section className="mx-auto mt-16 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-black tracking-[-0.03em] text-slate-950 md:text-4xl">How to convert PDF to JPG online</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Upload a PDF, choose the image quality, convert each page to JPG, then download individual images or all pages together in a ZIP file.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-black text-slate-950">1. Upload your PDF</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Choose a PDF file and open it in the converter directly in your browser.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-black text-slate-950">2. Choose image quality</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Select Standard, High or Maximum quality depending on the balance you want between image detail and file size.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-black text-slate-950">3. Download the JPG images</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Download converted pages one by one or save all JPG images together in a ZIP file.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl grid gap-6 md:grid-cols-2">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-[-0.02em] text-slate-950">Convert every PDF page to JPG</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Each PDF page is converted into a separate JPG image, making it easy to reuse pages in presentations, websites or other projects.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-[-0.02em] text-slate-950">Private browser-based conversion</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Your PDF is processed locally in your browser and does not need to be uploaded to a remote conversion server.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="PDF document and PDF image conversion">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-[-0.02em] text-slate-950">Convert a PDF document to JPG images</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Turn a report, form, presentation or scanned PDF into numbered JPG files. The converter renders the complete visible page, including text, pictures and page decoration, rather than extracting only the words.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Each source page becomes a separate image in the original page order. Your PDF remains unchanged while the browser creates new JPG files.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-[-0.02em] text-slate-950">PDF to image converter for every page</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Use the individual JPG button when you need one page. Use Download All ZIP when you want the complete set without clicking every page separately.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Files are named from the PDF filename and page number, which helps keep multipage documents in sequence after download.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm" aria-labelledby="jpg-quality">
          <h2 id="jpg-quality" className="text-2xl font-black tracking-[-0.02em] text-slate-950">Choose JPG quality and image dimensions</h2>
          <p className="mt-3 max-w-4xl text-base leading-7 text-slate-600">Quality controls the render scale and JPEG compression. Higher settings create more pixels and usually larger files. They cannot add detail that is missing from the original PDF.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-black text-slate-950">Standard</h3><p className="mt-2 text-sm leading-6 text-slate-600">Uses a 1.5× page render scale and stronger JPEG compression for smaller images and faster processing.</p></div>
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5"><h3 className="font-black text-slate-950">High</h3><p className="mt-2 text-sm leading-6 text-slate-600">Uses a 2× page render scale and is the default balance between readable detail and output size.</p></div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="font-black text-slate-950">Maximum</h3><p className="mt-2 text-sm leading-6 text-slate-600">Uses a 3× page render scale and higher JPEG quality. Large or long PDFs can take more memory and time.</p></div>
          </div>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="JPG output and scanned PDF details">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-[-0.02em] text-slate-950">Convert scanned PDF pages without OCR</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">A scan can be converted because the tool renders page appearance. The JPG keeps the visible writing as pixels; it does not recognize, translate or make that writing editable.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-[-0.02em] text-slate-950">JPG and JPEG output details</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">The result uses JPEG encoding with a .jpg extension. Because JPEG has no transparency, the converter places every page on a white background before saving it.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-blue-100 bg-blue-50 p-7" aria-labelledby="jpg-related">
          <h2 id="jpg-related" className="text-2xl font-black tracking-[-0.02em] text-slate-950">Work with the converted images</h2>
          <p className="mt-3 text-base leading-7 text-slate-600">To reduce a downloaded image after conversion, use <a href="/compress-image" className="font-bold text-blue-700 underline underline-offset-2">Compress Image</a>. To combine JPG files back into a document, use <a href="/jpg-to-pdf" className="font-bold text-blue-700 underline underline-offset-2">JPG to PDF</a>.</p>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="jpg-faq">
          <div className="mx-auto max-w-3xl text-center"><h2 id="jpg-faq" className="text-3xl font-black tracking-[-0.03em] text-slate-950">PDF to JPG FAQ</h2><p className="mt-3 text-base leading-7 text-slate-600">Answers about page conversion, image quality, JPG downloads and browser processing.</p></div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">{faqItems.map((item)=>(<div key={item.question} className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><h3 className="text-base font-black text-slate-950">{item.question}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p></div>))}</div>
        </section>

      </section>
    </main>
  );
}
