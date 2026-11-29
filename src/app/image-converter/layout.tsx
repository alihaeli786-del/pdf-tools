import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = toolSeo["/image-converter"];

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/image-converter",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/image-converter",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function ImageConverterLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/image-converter"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/image-converter" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/image-converter",originalMetadata); }

export const revalidate = 60;
