import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import { CmsProvider } from "@/lib/toolijo-editorial/Slots";
import type { Metadata } from "next";
import { toolSeo } from "@/data/toolSeo";
import RelatedTools from "@/components/RelatedTools";

const seo = toolSeo["/remove-background"];

const originalMetadata: Metadata = {
  title: seo.title,
  description: seo.description,
  alternates: {
    canonical: "/remove-background",
  },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "https://toolijo.com/remove-background",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: seo.title,
    description: seo.description,
  },
};

export default async function RemoveBackgroundLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CmsProvider data={(await loadPage("/remove-background"))?.editorial ?? null}>{children}</CmsProvider>
      <RelatedTools currentHref="/remove-background" />
    </>
  );
}

export async function generateMetadata():Promise<Metadata> { return metadataFor("/remove-background",originalMetadata); }

export const revalidate = 60;
