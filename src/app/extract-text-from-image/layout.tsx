import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/extract-text-from-image"],
  title: "Extract Text from Image – Free Online OCR",
  description: "Extract text from image files with free browser-based OCR. Use the Image to Text converter for JPG, PNG or WebP, then edit, copy or download the result.",
};

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/extract-text-from-image",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/extract-text-from-image",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function ImageToTextLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <CmsProvider data={(await loadPage("/extract-text-from-image"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/extract-text-from-image" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/extract-text-from-image",originalMetadata); }

export const revalidate = 60;
