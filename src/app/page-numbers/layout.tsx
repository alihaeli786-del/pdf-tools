import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = toolSeo["/page-numbers"];

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/page-numbers",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/page-numbers",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function PageNumbersLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/page-numbers"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/page-numbers" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/page-numbers",originalMetadata); }

export const revalidate = 60;
