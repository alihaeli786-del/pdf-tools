import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/translate-image"],
  title: "Translate Image – Free Online Image Translator",
  description: "Translate image text with OCR. Translate an image between English and Spanish, French, German or Chinese, including “image translate to English” support.",
};

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/translate-image",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/translate-image",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function ImageTranslatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <CmsProvider data={(await loadPage("/translate-image"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/translate-image" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/translate-image",originalMetadata); }

export const revalidate = 60;
