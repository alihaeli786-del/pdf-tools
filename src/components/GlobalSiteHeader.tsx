"use client";

import { usePathname } from "next/navigation";
import SiteHeader from "./SiteHeader";

export default function GlobalSiteHeader() {
  const pathname = usePathname();

  if (pathname === "/") return null;

  return <SiteHeader />;
}
