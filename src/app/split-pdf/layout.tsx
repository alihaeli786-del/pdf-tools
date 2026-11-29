import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = toolSeo["/split-pdf"];

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/split-pdf",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/split-pdf",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function SplitPdfLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/split-pdf"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/split-pdf" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/split-pdf",originalMetadata); }

export const revalidate = 60;
