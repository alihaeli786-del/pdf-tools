import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/pdf-format-to-jpg"],
  title: "PDF Format to JPG – PDF to JPG",
  description: "Convert PDF to JPG online for free. Change PDF format to JPG in your browser, choose image quality, and download each page as an image.",
};

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/pdf-format-to-jpg",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/pdf-format-to-jpg",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default function PdfFormatToJpgLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RelatedTools currentHref="/pdf-format-to-jpg" />
    </>
  );
}
