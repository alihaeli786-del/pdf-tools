import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/pdf-to-jpg"],
  title: "PDF to JPG Converter - Convert PDF Pages to Images",
  description: "Convert PDF pages to JPG images online for free. Choose Standard, High or Maximum quality, download each JPG or save every page together in a ZIP.",
};

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/pdf-to-jpg",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/pdf-to-jpg",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default function PdfToJpgLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RelatedTools currentHref="/pdf-to-jpg" />
    </>
  );
}
