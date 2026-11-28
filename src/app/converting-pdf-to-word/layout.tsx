import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/converting-pdf-to-word"],
  title: "Converting PDF to Word – Free Online Converter",
  description: "Converting PDF to Word is free with Toolijo. Turn selectable PDF text into an editable DOCX in your browser without an account or server upload.",
};

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/converting-pdf-to-word",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/converting-pdf-to-word",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default function PdfToWordLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RelatedTools currentHref="/converting-pdf-to-word" />
    </>
  );
}
