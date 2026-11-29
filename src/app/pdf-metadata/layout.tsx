import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/pdf-metadata"],
  title: "PDF Metadata – Free Viewer and Editor",
  description: "View PDF metadata with a free PDF metadata viewer. Use the PDF metadata editor to update title, author, subject and keywords, then download your PDF.",
};

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/pdf-metadata",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/pdf-metadata",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function PdfMetadataLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/pdf-metadata"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/pdf-metadata" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/pdf-metadata",originalMetadata); }

export const revalidate = 60;
