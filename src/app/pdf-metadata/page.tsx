"use client";
import { CmsText, CmsBody, CmsFaq } from "@/lib/toolijo-editorial/Slots";


import { useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import {
  FileText,
  Upload,
  X,
  Tags,
  User,
  BookOpen,
  KeyRound,
  Download,
} from "lucide-react";

type MetadataState = {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
};

const emptyMetadata: MetadataState = {
  title: "",
  author: "",
  subject: "",
  keywords: "",
  creator: "",
  producer: "",
  creationDate: "",
  modificationDate: "",
};

export default function PdfMetadataPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const resultSectionRef = useRef<HTMLDivElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const [metadata, setMetadata] =
    useState<MetadataState>(emptyMetadata);

  const [saving, setSaving] = useState(false);

  const [downloadUrl, setDownloadUrl] =
    useState<string | null>(null);

  const readDate = (getDate: () => Date | undefined) => {
    try {
      const date = getDate();
      return date && Number.isFinite(date.getTime()) ? date.toLocaleString() : "";
    } catch {
      return "";
    }
  };

  const loadPdf = async (selectedFile: File) => {
    try {
      setLoading(true);

      const bytes = await selectedFile.arrayBuffer();
      const pdf = await PDFDocument.load(bytes, { updateMetadata: false });

      setFile(selectedFile);
      setPageCount(pdf.getPageCount());

      setMetadata({
        title: pdf.getTitle() || "",
        author: pdf.getAuthor() || "",
        subject: pdf.getSubject() || "",
        keywords: pdf.getKeywords() || "",
        creator: pdf.getCreator() || "",
        producer: pdf.getProducer() || "",
        creationDate: readDate(() => pdf.getCreationDate()),
        modificationDate: readDate(() => pdf.getModificationDate()),
      });
    } catch (error) {
      console.error(
        "PDF metadata load error:",
        error
      );

      alert("Unable to open this PDF.");
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (selectedFile?: File) => {
    if (!selectedFile || loading || saving) return;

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
    setMetadata(emptyMetadata);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const clearResult = () => {
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
    }

    setDownloadUrl(null);
  };

  const updateField = (
    field: keyof MetadataState,
    value: string
  ) => {
    clearResult();

    setMetadata((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const saveMetadata = async () => {
    if (!file) return;

    try {
      setSaving(true);
      clearResult();

      const bytes = await file.arrayBuffer();
      const pdf = await PDFDocument.load(bytes, { updateMetadata: false });

      pdf.setTitle(metadata.title.trim());
      pdf.setAuthor(metadata.author.trim());
      pdf.setSubject(metadata.subject.trim());
      pdf.setCreator(metadata.creator.trim());
      pdf.setProducer(metadata.producer.trim());

      const keywords = metadata.keywords
        .split(",")
        .map((keyword) => keyword.trim())
        .filter(Boolean);

      pdf.setKeywords(keywords);

      pdf.setModificationDate(new Date());

      const resultBytes = await pdf.save();

      const outputBuffer =
        new ArrayBuffer(resultBytes.byteLength);

      new Uint8Array(outputBuffer).set(
        resultBytes
      );

      const blob = new Blob(
        [outputBuffer],
        {
          type: "application/pdf",
        }
      );

      const url = URL.createObjectURL(blob);

      setDownloadUrl(url);

      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 150);
    } catch (error) {
      console.error(
        "PDF metadata save error:",
        error
      );

      alert(
        "Unable to save PDF metadata."
      );
    } finally {
      setSaving(false);
    }
  };

  const faqItems = [
  {
    "question": "How do I edit PDF metadata online?",
    "answer": "Upload one PDF and review its document information. Change any of the six editable fields, then click Save metadata and Download PDF. The tool creates a new file with your changes; your uploaded file is not overwritten."
  },
  {
    "question": "Can I use this as a PDF metadata viewer?",
    "answer": "Yes. Upload a PDF to view the title, author, subject, keywords, creator, producer and available creation and modification dates. You can inspect the displayed properties without saving a new file. Missing or unreadable dates appear as Not available."
  },
  {
    "question": "Which PDF properties can I change?",
    "answer": "You can edit Title, Author, Subject, Keywords, Creator and Producer. Separate keywords with commas. Creation Date and Modification Date are shown for reference and cannot be typed into; saving updates the modification date in the output."
  },
  {
    "question": "Can I edit the creation or modification date?",
    "answer": "The date fields are read-only in this version. The editor displays available dates from the uploaded PDF. Saving a new PDF sets its modification date to the current date and time while retaining an existing creation date."
  },
  {
    "question": "Can I clear the author or other metadata fields?",
    "answer": "You can delete the text in an editable field and save the PDF with that field empty. This changes only the six displayed document information fields. Other embedded metadata, custom properties, attachments and dates may remain, so this is not a complete metadata-removal or anonymization tool."
  },
  {
    "question": "Does changing the PDF title rename my file?",
    "answer": "Title is a property stored inside the PDF. Editing it does not rename the original file or change a heading printed on a page. The downloaded copy uses the original filename with a metadata- prefix."
  },
  {
    "question": "Will editing metadata change the words or layout on my pages?",
    "answer": "This editor updates document information rather than page content. It does not rewrite printed text, rearrange pages or change their design. Use Edit PDF when you need to work on content shown on the pages."
  },
  {
    "question": "Can I open a password-protected PDF?",
    "answer": "This editor does not have a password-entry or decryption step. Open an unlocked copy of the PDF here. An encrypted, damaged or unsupported file may fail to open."
  },
  {
    "question": "Is this PDF metadata editor free and browser-based?",
    "answer": "The current editor is free to use without an account. PDF metadata is read and updated in your browser. Processing time depends on the file and your device."
  },
  {
    "question": "How can I check that my changes were saved?",
    "answer": "Download the new PDF, remove the current file from the editor and upload the downloaded copy. Review the changed properties again. The output modification date should reflect the save time. Other PDF viewers may show a different title or metadata panel according to their own settings."
  }
];
  const webAppSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Toolijo PDF Metadata Viewer and Editor",
    url: "https://toolijo.com/pdf-metadata",
    description: "View PDF metadata with a free PDF metadata viewer. Use the PDF metadata editor to update title, author, subject and keywords, then download your PDF.",
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    provider: { "@type": "Organization", name: "Toolijo", url: "https://toolijo.com" },
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question", name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema).replace(/</g, "\\u003c") }} />
      <CmsFaq><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} /></CmsFaq>
      <section className="mx-auto max-w-[1200px] px-5 py-10">

        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
            PDF Tool
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-900 md:text-5xl"><CmsText field="title">
            PDF Metadata – Free Viewer and Editor
          </CmsText></h1>

          <p className="mt-4 text-lg text-slate-600"><CmsText field="intro">
            Check PDF metadata with Toolijo&apos;s free PDF metadata viewer, then use the PDF metadata editor to update the title, author, subject, keywords, creator or producer. Save a new PDF with your changes while the original file remains unchanged.
          </CmsText></p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          disabled={loading || saving}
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
                  <Tags size={28} />
                </div>

                <h2 className="mt-7 text-3xl font-bold tracking-tight text-slate-950">
                  Edit your PDF information
                </h2>

                <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-slate-500">
                  Upload a PDF to view its title, author,
                  subject, keywords and other metadata.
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
                  disabled={loading || saving}
                  className="group mx-auto mt-8 flex min-h-[190px] w-full max-w-2xl flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-blue-200 bg-blue-50/40 px-6 transition hover:border-blue-500 hover:bg-blue-50"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md transition group-hover:-translate-y-1">
                    <Upload size={25} />
                  </div>

                  <span className="mt-5 text-lg font-bold text-slate-900">
                    {loading
                      ? "Reading PDF..."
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
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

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
                      {(
                        file.size /
                        1024 /
                        1024
                      ).toFixed(2)}{" "}
                      MB
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={resetTool}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  <X size={16} />
                  Remove
                </button>
              </div>
            </div>

            {/* METADATA */}
            <div className="mt-6 rounded-[24px] border border-slate-200 bg-white p-5 md:p-6">

              <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Tags size={19} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-950">
                    Document metadata
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    View and edit the information stored inside this PDF.
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-3">

                {/* TITLE */}
                <div className="rounded-xl bg-slate-50 px-5 py-4">
                  <label htmlFor="metadata-title" className="block text-sm font-bold text-slate-900">
                    Title
                  </label>

                  <input
                    id="metadata-title"
                    disabled={saving}
                    value={metadata.title}
                    onChange={(event) =>
                      updateField("title", event.target.value)
                    }
                    placeholder="(anonymous)"
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* AUTHOR */}
                <div className="rounded-xl bg-slate-50 px-5 py-4">
                  <label htmlFor="metadata-author" className="block text-sm font-bold text-slate-900">
                    Author
                  </label>

                  <input
                    id="metadata-author"
                    disabled={saving}
                    value={metadata.author}
                    onChange={(event) =>
                      updateField("author", event.target.value)
                    }
                    placeholder="(anonymous)"
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* CREATION DATE */}
                <div className="rounded-xl bg-slate-50 px-5 py-4">
                  <label htmlFor="metadata-creationDate" className="block text-sm font-bold text-slate-900">
                    Creation Date
                  </label>

                  <input
                    id="metadata-creationDate"
                    disabled={saving}
                    value={metadata.creationDate || "Not available"}
                    readOnly
                    className="mt-2.5 w-full cursor-default rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-600 outline-none"
                  />
                </div>

                {/* CREATOR */}
                <div className="rounded-xl bg-slate-50 px-5 py-4">
                  <label htmlFor="metadata-creator" className="block text-sm font-bold text-slate-900">
                    Creator
                  </label>

                  <input
                    id="metadata-creator"
                    disabled={saving}
                    value={metadata.creator}
                    onChange={(event) =>
                      updateField("creator", event.target.value)
                    }
                    placeholder="(unspecified)"
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* KEYWORDS */}
                <div className="rounded-xl bg-slate-50 px-5 py-4">
                  <label htmlFor="metadata-keywords" className="block text-sm font-bold text-slate-900">
                    Keywords
                  </label>

                  <input
                    id="metadata-keywords"
                    disabled={saving}
                    value={metadata.keywords}
                    onChange={(event) =>
                      updateField("keywords", event.target.value)
                    }
                    placeholder="example, report, invoice"
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* MODIFICATION DATE */}
                <div className="rounded-xl bg-slate-50 px-5 py-4">
                  <label htmlFor="metadata-modificationDate" className="block text-sm font-bold text-slate-900">
                    Modification Date
                  </label>

                  <input
                    id="metadata-modificationDate"
                    disabled={saving}
                    value={metadata.modificationDate || "Not available"}
                    readOnly
                    className="mt-2.5 w-full cursor-default rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-600 outline-none"
                  />
                </div>

                {/* SUBJECT */}
                <div className="rounded-xl bg-slate-50 px-5 py-4">
                  <label htmlFor="metadata-subject" className="block text-sm font-bold text-slate-900">
                    Subject
                  </label>

                  <input
                    id="metadata-subject"
                    disabled={saving}
                    value={metadata.subject}
                    onChange={(event) =>
                      updateField("subject", event.target.value)
                    }
                    placeholder="(unspecified)"
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* PRODUCER */}
                <div className="rounded-xl bg-slate-50 px-5 py-4">
                  <label htmlFor="metadata-producer" className="block text-sm font-bold text-slate-900">
                    Producer
                  </label>

                  <input
                    id="metadata-producer"
                    disabled={saving}
                    value={metadata.producer}
                    onChange={(event) =>
                      updateField("producer", event.target.value)
                    }
                    placeholder="(unspecified)"
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

              </div>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-500">Dates shown above come from the uploaded PDF and are read-only. Saving updates the modification date in the downloaded PDF.</p>
            {/* SAVE ACTION */}
            <div className="sticky bottom-4 z-40 mt-6 rounded-[24px] border border-slate-200 bg-white/95 px-5 py-4 shadow-[0_14px_45px_rgba(15,23,42,0.16)] backdrop-blur-md md:px-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                <div>
                  <p className="font-bold text-slate-950">
                    Ready to save metadata
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Your original PDF will remain unchanged.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={saveMetadata}
                  disabled={saving}
                  className="inline-flex min-w-[210px] items-center justify-center rounded-xl bg-blue-600 px-7 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(37,99,235,0.25)] transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : <>Save metadata {"\u2192"}</>}
                </button>
              </div>
            </div>

            {downloadUrl && (
              <div
                ref={resultSectionRef}
                className="mt-6 rounded-[24px] border border-emerald-200 bg-emerald-50 p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                  <div>
                    <p className="font-bold text-slate-950">
                      Updated PDF is ready
                    </p>

                    <p className="mt-1 text-sm text-slate-600">
                      Your metadata changes were saved successfully.
                    </p>
                  </div>

                  <a
                    href={downloadUrl}
                    download={`metadata-${file.name}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 font-bold text-white transition hover:bg-emerald-700"
                  >
                    <Download size={18} />
                    Download PDF
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        <CmsBody><section className="mx-auto mt-16 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="metadata-steps">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="metadata-steps" className="text-3xl font-bold tracking-tight text-slate-950">How to View and Edit PDF Metadata</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Review the document properties, update the fields you need and save a separate PDF.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">1. Upload one PDF</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Choose a PDF or drag it into the upload area. The editor reads its document information and shows any available values.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">2. Change the document properties</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Edit the title, author, subject, keywords, creator or producer. Use commas between keywords. Dates are shown as read-only reference fields.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">3. Save and check the result</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Click Save metadata, then Download PDF. Reopen the downloaded copy to check your changes. Editing a field clears the previous download until you save again.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="Viewing and editing PDF information">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Use the PDF Metadata Viewer Before Editing</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Use the editor as a PDF metadata viewer to check the document information stored in your file. You do not need to save a new PDF just to read the displayed values.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Some PDFs have empty properties, even when the pages contain text. The title inside the document can also differ from its filename. Missing or unreadable dates are shown as Not available.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Update Fields With the PDF Metadata Editor</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Give a report a descriptive title, correct the author or add a short subject. Keywords can help describe the document within software that reads those properties; enter them as a comma-separated list.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">These fields describe the PDF. To change words or objects printed on a page, open <a href="/edit-pdf" className="font-semibold text-blue-700 underline underline-offset-2">Edit PDF</a>.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm md:p-8" aria-labelledby="metadata-fields">
          <h2 id="metadata-fields" className="text-2xl font-bold tracking-tight text-slate-950">PDF properties you can view and edit</h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm leading-6 text-slate-600">
              <thead><tr className="border-b border-slate-200 text-slate-900"><th scope="col" className="px-3 py-3">Property</th><th scope="col" className="px-3 py-3">What you can do</th></tr></thead>
              <tbody>
                <tr className="border-b border-slate-100"><th scope="row" className="px-3 py-3 font-semibold text-slate-900">Title</th><td className="px-3 py-3">Set the document title stored inside the PDF.</td></tr>
                <tr className="border-b border-slate-100"><th scope="row" className="px-3 py-3 font-semibold text-slate-900">Author</th><td className="px-3 py-3">Change the author name recorded in the document information.</td></tr>
                <tr className="border-b border-slate-100"><th scope="row" className="px-3 py-3 font-semibold text-slate-900">Subject</th><td className="px-3 py-3">Add or update a brief description of the document.</td></tr>
                <tr className="border-b border-slate-100"><th scope="row" className="px-3 py-3 font-semibold text-slate-900">Keywords</th><td className="px-3 py-3">Enter descriptive terms separated by commas.</td></tr>
                <tr className="border-b border-slate-100"><th scope="row" className="px-3 py-3 font-semibold text-slate-900">Creator</th><td className="px-3 py-3">Update the recorded creator application or source.</td></tr>
                <tr className="border-b border-slate-100"><th scope="row" className="px-3 py-3 font-semibold text-slate-900">Producer</th><td className="px-3 py-3">Update the recorded software or process that produced the PDF.</td></tr>
                <tr><th scope="row" className="px-3 py-3 font-semibold text-slate-900">Creation and modification dates</th><td className="px-3 py-3">View available dates from the uploaded file. Saving sets a new modification date in the output.</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="PDF metadata processing and field clearing">
          <div className="rounded-[28px] border border-blue-100 bg-blue-50 p-7">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Edit document information in your browser</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">The current editor is free and does not require an account. The tool reads and writes PDF metadata in your browser, then gives you a downloadable copy. Your original file is not overwritten.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Work with one PDF at a time. Processing depends on the file and the memory available on your device. This editor has no password-entry step, so use an unlocked PDF.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Clear individual fields when needed</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Delete the text from an editable field and save to leave that property empty. The editor updates the six document information fields shown in the form.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Other embedded metadata, custom properties, dates or attachments may remain. Clearing these fields does not fully remove metadata or anonymize a PDF.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="metadata-faq">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="metadata-faq" className="text-3xl font-bold tracking-tight text-slate-950">PDF Metadata Editor FAQ</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Help with document properties, dates and saving an updated PDF.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {faqItems.map((item) => (
              <div key={item.question} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <h3 className="text-base font-bold text-slate-950">{item.question}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p>
              </div>
            ))}
          </div>
        </section></CmsBody>
      </section>
    </main>
  );
}
