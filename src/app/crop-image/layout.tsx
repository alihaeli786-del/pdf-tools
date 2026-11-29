import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = toolSeo["/crop-image"];

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/crop-image",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/crop-image",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function CropImageLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/crop-image"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/crop-image" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/crop-image",originalMetadata); }

export const revalidate = 60;
