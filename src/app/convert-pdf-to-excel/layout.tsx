import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/convert-pdf-to-excel"],
  title: "Convert PDF to Excel – Free Converter",
  description: "Convert PDF to Excel in your browser for free. Extract selectable table text, choose one sheet or separate sheets, and download an editable XLSX workbook.",
};

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/convert-pdf-to-excel",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/convert-pdf-to-excel",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default function PdfToExcelLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RelatedTools currentHref="/convert-pdf-to-excel" />
    </>
  );
}
