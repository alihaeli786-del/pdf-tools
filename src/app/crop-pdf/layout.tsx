import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/crop-pdf"],
  title: "Crop PDF – Free PDF Cropper",
  description: "Crop PDF pages online with a free PDF cropper. Trim white margins, crop individual pages or ranges, preview changes and download your updated PDF.",
};

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/crop-pdf",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/crop-pdf",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function CropPdfLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/crop-pdf"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/crop-pdf" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/crop-pdf",originalMetadata); }

export const revalidate = 60;
