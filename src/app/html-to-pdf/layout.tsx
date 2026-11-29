import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = toolSeo["/html-to-pdf"];

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/html-to-pdf",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/html-to-pdf",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function HtmlToPdfLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <CmsProvider data={(await loadPage("/html-to-pdf"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/html-to-pdf" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/html-to-pdf",originalMetadata); }

export const revalidate = 60;
