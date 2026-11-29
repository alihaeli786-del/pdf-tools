import "server-only";
import {cache} from "react";
import type {Metadata} from "next";
import {createHash} from "node:crypto";
import {readToolijoPage} from "@/lib/toolijo-cms.mjs";
import {cleanBody,signature,splitHome,faqPairs} from "./editorial.mjs";
import baseline from "./baseline.json";
import type {Editorial} from "./Slots";
const base:Record<string,{title:string;intro:string;digest:string}>=baseline;
// The preview builder substitutes this one function in its isolated checkout.
const readPage=readToolijoPage;
export const loadPage=cache(async(route:string)=>{
 const b=base[route]; if(!b)return null;
 const v=await readPage(route);if(!v||v.route!==route)return null;
 const html=cleanBody(v.bodyHtml);if(!html)return null;
 const same=createHash("sha256").update(signature(html)).digest("hex")===b.digest;
 const h=route==="/"?splitHome(html):{slots:[] as string[],rest:html};
 const editorial:Editorial={title:v.title,intro:v.intro,baseTitle:b.title,baseIntro:b.intro,same,html:h.rest,home:h.slots,faq:faqPairs(html)};
 return {editorial,seoTitle:v.seoTitle,seoDescription:v.seoDescription};
});
export async function metadataFor(route:string,original:Metadata):Promise<Metadata>{
 const v=await loadPage(route);if(!v)return original;
 const title=v.seoTitle,description=v.seoDescription;
 const finalTitle=(route==="/"||/\|\s*Toolijo\s*$/i.test(title))?title:title+" | Toolijo";
 return {...original,title:{absolute:finalTitle},description,
   alternates:{...original.alternates,canonical:"https://toolijo.com"+(route==="/"?"/":route)},
   openGraph:{...original.openGraph,type:"website",title:finalTitle,description,url:"https://toolijo.com"+route},
   twitter:{...original.twitter,card:"summary_large_image",title:finalTitle,description}};
}
