import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = toolSeo["/resize-image"];

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/resize-image",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/resize-image",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function ResizeImageLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/resize-image"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/resize-image" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/resize-image",originalMetadata); }

export const revalidate = 60;
