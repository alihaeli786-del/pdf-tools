import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/crop-pdf"],
  title: "Crop PDF – Free PDF Cropper",
  description: "Crop PDF pages online with a free PDF cropper. Trim white margins, crop individual pages or ranges, preview changes and download your updated PDF.",
};

export const metadata: Metadata = {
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

export default function CropPdfLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RelatedTools currentHref="/crop-pdf" />
    </>
  );
}
