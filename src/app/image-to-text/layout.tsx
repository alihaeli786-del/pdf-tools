import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/image-to-text"],
  title: "Image to Text Converter - Copy Text from Images",
  description: "Extract English text from photos, screenshots, JPG, PNG and WebP images. Review the OCR result, copy the words or download them as a TXT file.",
};

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/image-to-text",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/image-to-text",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default function ImageToTextLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <RelatedTools currentHref="/image-to-text" />
    </>
  );
}
