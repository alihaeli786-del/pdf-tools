import {loadPage,metadataFor} from "@/lib/toolijo-editorial/content";
import type { Metadata } from "next";
import {CmsProvider} from "@/lib/toolijo-editorial/Slots";
import HomeView from "./ToolijoHomeView";
export async function generateMetadata():Promise<Metadata>{return metadataFor("/",{});}
export default async function HomePage(){return <CmsProvider data={(await loadPage("/"))?.editorial ?? null}><HomeView/></CmsProvider>;}

export const revalidate = 60;
