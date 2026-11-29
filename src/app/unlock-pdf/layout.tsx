import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = toolSeo["/unlock-pdf"];

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/unlock-pdf",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/unlock-pdf",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function UnlockPdfLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/unlock-pdf"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/unlock-pdf" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/unlock-pdf",originalMetadata); }

export const revalidate = 60;
