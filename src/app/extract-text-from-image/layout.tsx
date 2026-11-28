import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = {
  ...toolSeo["/extract-text-from-image"],
  title: "Extract Text from Image – Free Online OCR",
  description: "Extract text from image files with free browser-based OCR. Use the Image to Text converter for JPG, PNG or WebP, then edit, copy or download the result.",
};

export const metadata: Metadata = {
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

export default function ImageToTextLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <RelatedTools currentHref="/extract-text-from-image" />
    </>
  );
}
