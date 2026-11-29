"use client";
import { CmsText, CmsBody, CmsFaq } from "@/lib/toolijo-editorial/Slots";


import { useEffect, useRef, useState } from "react";
import {
  Clipboard,
  Copy,
  Download,
  FileImage,
  Loader2,
  ScanText,
  Trash2,
  Upload,
} from "lucide-react";
import { createWorker, PSM } from "tesseract.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
async function preprocessImage(file: File) {
  const bitmap = await createImageBitmap(file);

  const targetWidth = 2000;
  const scale = Math.min(
    2,
    Math.max(1, targetWidth / bitmap.width)
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext("2d");

  if (!context) {
    bitmap.close();
    throw new Error("Unable to prepare image for OCR.");
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  context.drawImage(
    bitmap,
    0,
    0,
    canvas.width,
    canvas.height
  );

  bitmap.close();


  return canvas;
}

export default function ImageToTextPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [text, setText] = useState("");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const loadImage = (nextFile: File) => {
    setError("");
    setText("");
    setProgress(0);
    setStatus("");
    setCopied(false);

    if (!ACCEPTED_TYPES.includes(nextFile.type)) {
      setError("Please upload a JPG, PNG or WebP image.");
      return;
    }

    if (nextFile.size > MAX_FILE_SIZE) {
      setError("Please upload an image smaller than 10 MB.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);

    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    const imageItem = Array.from(event.clipboardData.items).find((item) =>
      item.type.startsWith("image/")
    );

    const pastedFile = imageItem?.getAsFile();

    if (pastedFile) {
      loadImage(pastedFile);
    }
  };

  const extractText = async () => {
    if (!file) {
      setError("Upload or paste an image first.");
      return;
    }

    setProcessing(true);
    setError("");
    setText("");
    setProgress(0);
    setStatus("Preparing OCR...");

    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;

    try {
      worker = await createWorker("eng", 1, {
        logger: (message) => {
          if (typeof message.progress === "number") {
            setProgress(Math.round(message.progress * 100));
          }

          if (message.status) {
            setStatus(
              message.status
                .replace(/_/g, " ")
                .replace(/\b\w/g, (char) => char.toUpperCase())
            );
          }
        },
      });

      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
      });

      setStatus("Improving image for OCR...");
      const preparedImage = await preprocessImage(file);

      setStatus("Recognizing text...");
      const result = await worker.recognize(preparedImage);
      const extracted = result.data.text.trim();

      setText(extracted);

      if (!extracted) {
        setError(
          "No readable text was detected. Try a clearer or higher-resolution image."
        );
      } else {
        setProgress(100);
        setStatus("Text extracted successfully");
      }
    } catch (err) {
      console.error(err);
      setError(
        "Unable to extract text from this image. Please try another image."
      );
    } finally {
      if (worker) {
        await worker.terminate();
      }

      setProcessing(false);
    }
  };

  const copyText = async () => {
    if (!text) return;

    await navigator.clipboard.writeText(text);
    setCopied(true);

    setTimeout(() => setCopied(false), 1500);
  };

  const downloadText = () => {
    if (!text) return;

    const blob = new Blob([text], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = file
      ? `${file.name.replace(/\.[^.]+$/, "")}-text.txt`
      : "extracted-text.txt";

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const clearAll = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    setFile(null);
    setPreviewUrl("");
    setText("");
    setProgress(0);
    setStatus("");
    setError("");
    setCopied(false);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const faqItems = [
    {
      "question": "How can I extract text from image files?",
      "answer": "Upload a JPG, PNG or WebP image with readable English writing, or paste an image from your clipboard. Click Extract Text, check the recognized words, then choose Copy or TXT. You can edit the result before saving it."
    },
    {
      "question": "What does pic to text mean?",
      "answer": "Pic to text describes using OCR to recognize writing in a picture and return it as editable text. Upload a supported image, run the extraction and review the result. The output contains words you can correct, copy or save rather than a recreated version of the original design."
    },
    {
      "question": "Can I extract text from a screenshot?",
      "answer": "Yes. Paste a screenshot from your clipboard with Ctrl + V, or upload it as a supported image file. OCR reads the English words shown in the screenshot. Zooming the source before taking a screenshot can help if the writing is very small."
    },
    {
      "question": "Which image formats and file sizes are supported?",
      "answer": "You can process one JPG, JPEG, PNG or WebP image at a time, up to 10 MB. To extract words from a scanned page, provide an image of that page in one of these formats."
    },
    {
      "question": "Which language does this Image to Text tool recognize?",
      "answer": "This tool is currently configured for English OCR. For text in one of the additional source languages available in Image Translator, use that tool and select the matching source language."
    },
    {
      "question": "Can I edit the recognized text before copying it?",
      "answer": "Yes. The Extracted text box is editable. Correct misspelled words, punctuation, names and numbers there. Copy and TXT use the current contents of that box, including your changes."
    },
    {
      "question": "Does the output keep the original image layout?",
      "answer": "The output is editable plain text. You can copy it or download a TXT file. It does not recreate the original page design, fonts or images. Review line breaks and reading order when the source contains columns or a table."
    },
    {
      "question": "Can it read handwritten text?",
      "answer": "The current OCR is intended for clear printed English text. Handwriting, stylized lettering, blur and uneven lighting can reduce recognition quality. Check the output and correct any words the OCR misses."
    },
    {
      "question": "Why can the first OCR extraction take longer?",
      "answer": "Your browser may need to download the OCR engine and English language data on first use. Recognition then runs on your device. Connection speed, device performance and the amount of writing in the image affect the time required."
    },
    {
      "question": "Is this Image to Text converter free to use?",
      "answer": "The current converter is free and does not require an account. Upload or paste a supported image, extract its English text and save the result with Copy or TXT."
    },
    {
      "question": "How is Image to Text different from Image Translator?",
      "answer": "Image to Text recognizes the original English words and gives you an editable text result. Image Translator adds a translation step after text extraction, using its available source languages and translation directions."
    }
  ];

  const webAppSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Toolijo Extract Text from Image Tool",
    url: "https://toolijo.com/extract-text-from-image",
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    description:
      "Extract text from image files with free browser-based OCR. Use the Image to Text converter for JPG, PNG or WebP, then edit, copy or download the result.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <main
      className="min-h-screen bg-slate-50 text-slate-900"
      onPaste={handlePaste}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(webAppSchema),
        }}
      />

      <CmsFaq><script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqSchema),
        }}
      /></CmsFaq>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 text-center sm:px-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-lg shadow-blue-100">
            <ScanText size={30} />
          </div>

          <h1 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl"><CmsText field="title">
            Extract Text from Image – Free Online OCR
          </CmsText></h1>

          <p className="mx-auto mt-4 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg"><CmsText field="intro">
            Extract text from image files with English OCR in your browser.
            Upload or paste a JPG, PNG or WebP, review the editable result,
            then copy the words or download a TXT file. This free Image to
            Text converter requires no account.
          </CmsText></p>

          <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs font-bold text-slate-600">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
              Free OCR
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
              No sign-up
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
              Browser-based
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            const selectedFile = event.target.files?.[0];
            if (selectedFile) loadImage(selectedFile);
          }}
        />

        {!file ? (
          <div
            className="rounded-[28px] border-2 border-dashed border-violet-200 bg-white px-6 py-16 text-center shadow-sm transition hover:border-violet-300"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const droppedFile = event.dataTransfer.files?.[0];
              if (droppedFile) loadImage(droppedFile);
            }}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
              <FileImage size={27} />
            </div>

            <h2 className="mt-5 text-xl font-black">
              Drop, upload or paste an image
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Supports JPG, PNG and WebP images up to 10 MB.
            </p>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:opacity-90"
            >
              <Upload size={18} />
              Browse Image
            </button>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
              <Clipboard size={15} />
              You can also press Ctrl + V to paste an image
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="font-black">Image preview</h2>
                  <p className="mt-1 max-w-[260px] truncate text-xs text-slate-500">
                    {file.name}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={clearAll}
                  disabled={processing}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <Trash2 size={15} />
                  Clear
                </button>
              </div>

              <div className="flex min-h-[420px] items-center justify-center bg-slate-100 p-5">
                <img
                  src={previewUrl}
                  alt="Uploaded image preview"
                  className="max-h-[520px] max-w-full rounded-xl object-contain shadow-sm"
                />
              </div>

              <div className="border-t border-slate-200 p-5">
                <button
                  type="button"
                  onClick={extractText}
                  disabled={processing}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {processing ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Extracting text...
                    </>
                  ) : (
                    <>
                      <ScanText size={18} />
                      Extract Text
                    </>
                  )}
                </button>

                {processing && (
                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-600">
                      <span>{status || "Processing..."}</span>
                      <span>{progress}%</span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-600 to-blue-600 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="font-black">Extracted text</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Edit, copy or download the recognized text.
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={copyText}
                    disabled={!text}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Copy size={15} />
                    {copied ? "Copied" : "Copy"}
                  </button>

                  <button
                    type="button"
                    onClick={downloadText}
                    disabled={!text}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Download size={15} />
                    TXT
                  </button>
                </div>
              </div>

              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Extracted text will appear here..."
                className="min-h-[535px] w-full resize-y p-5 text-sm leading-7 text-slate-800 outline-none"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        <p className="mt-5 text-center text-xs leading-5 text-slate-500">
          OCR runs in your browser. The first extraction may take longer while
          the OCR language data loads.
        </p>
      </section>

      <CmsBody><section className="border-y border-slate-200 bg-white" aria-labelledby="image-to-text-steps">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <h2 id="image-to-text-steps" className="text-3xl font-black tracking-tight text-slate-950">
              How to Extract Text from Image Files
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-slate-600">
              Turn a picture of English writing into words you can edit and save.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-sm font-black text-white">1</span>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Add your image or screenshot</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Choose one JPG, PNG or WebP image up to 10 MB. You can also
                drag it into the upload area or paste a copied screenshot.
              </p>
            </div>
            <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-sm font-black text-white">2</span>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Extract the English words</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Click Extract Text and wait for OCR to finish. Read the
                editable result and check any names, numbers or missing letters.
              </p>
            </div>
            <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-sm font-black text-white">3</span>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Copy the text or save a TXT file</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Make corrections in the Extracted text box. Use Copy to paste
                the words elsewhere, or TXT to download your current text.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="copy-text-from-image">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 id="copy-text-from-image" className="text-2xl font-black tracking-tight text-slate-950">
              Image to Text Converter for Photos and Screenshots
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Use this Image to Text tool to extract a paragraph, address,
              product label or other printed English writing from a picture.
              The recognized words appear in a text box so you can review them
              without retyping the entire passage.
            </p>
            <p className="mt-4 text-base leading-7 text-slate-600">
              To copy text from a screenshot, capture the writing at a readable
              size and paste the screenshot here. Keep the full lines
              visible so the OCR can read the words in context.
            </p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-tight text-slate-950">
              How Pic to Text OCR Works
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Upload a JPG or JPEG photo, a PNG screenshot, or a WebP image.
              The same English OCR process reads each supported format and
              gives you editable text. Work with one image at a time, up to 10 MB.
            </p>
            <p className="mt-4 text-base leading-7 text-slate-600">
              The result is plain text that you can use in a message, notes
              app or text editor. A downloaded TXT file contains the words
              from the result box, including your corrections.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-slate-950">Image to Text OCR</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Recognize clear printed English words in supported image files.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-slate-950">Screenshot text extraction</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Upload a screenshot or paste an image from your clipboard.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-slate-950">Editable result</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Fix recognized words and line breaks before copying or saving.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-slate-950">Free, without an account</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Extract your text and keep it with the Copy and TXT buttons.</p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-tight text-slate-950">Get clearer English OCR results</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Keep the writing upright and in focus, with enough contrast
              between letters and background. Blur, glare, handwriting and
              decorative lettering can cause recognition errors. Check dates,
              email addresses, names and numbers after extraction.
            </p>
            <p className="mt-4 text-base leading-7 text-slate-600">
              If a picture has distracting edges, use <a href="/crop-image" className="font-semibold text-violet-700 underline underline-offset-4">Crop Image</a>
              {' '}to save the area containing the writing, then upload that crop here.
            </p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-black tracking-tight text-slate-950">Copy and save plain text</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Review reading order and line breaks when an image contains
              several columns or a table. OCR gives you text to edit; it does
              not recreate the original fonts, pictures or page design.
            </p>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Image preparation and text recognition run in your browser.
              The OCR engine and English language data may need to download
              on first use before recognition can begin.
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-[28px] border border-violet-100 bg-violet-50 p-7">
          <h2 className="text-2xl font-black tracking-tight text-slate-950">Need a translation as well?</h2>
          <p className="mt-4 text-base leading-7 text-slate-600">
            <a href="/translate-image" className="font-semibold text-violet-700 underline underline-offset-4">Image Translator</a>
            {' '}extracts words in its supported source languages and lets you
            translate the checked result. Choose Image to Text when you want
            the original English words as editable text.
          </p>
        </div>
      </section>

      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <h2 className="text-3xl font-black tracking-tight text-slate-950">
              Extract Text from Image FAQ
            </h2>

            <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-slate-600">
              Help with copying English words, supported image formats and
              editable OCR results.
            </p>
          </div>

          <div className="mt-8 space-y-4">
            {faqItems.map((item) => (
              <div
                key={item.question}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
              >
                <h3 className="text-base font-bold text-slate-950">
                  {item.question}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section></CmsBody>
    </main>
  );
}
