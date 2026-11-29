import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/converting-pdf-to-word"],
  title: "Converting PDF to Word – Free Online Converter",
  description: "Converting PDF to Word is free with Toolijo. Turn selectable PDF text into an editable DOCX in your browser without an account or server upload.",
};

const originalMetadata: Metadata = {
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

export default async function PdfToWordLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/converting-pdf-to-word"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/converting-pdf-to-word" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/converting-pdf-to-word",originalMetadata); }

export const revalidate = 60;
