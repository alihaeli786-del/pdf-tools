"use client";
import "./styles.css";
import {createContext,useContext,type ReactNode} from "react";
export type Editorial = { title:string, intro:string, baseTitle:string, baseIntro:string, html:string, same:boolean, home:string[], faq:{name:string,text:string}[] };
const Context=createContext<Editorial|null>(null);
export function CmsProvider({data,children}:{data:Editorial|null,children:ReactNode}){
 return <Context.Provider value={data}><span hidden data-toolijo-editorial={data?"wordpress":"fallback"}/>{children}</Context.Provider>;
}
export function CmsText({field,children}:{field:"title"|"intro",children:ReactNode}){
 const d=useContext(Context);if(!d)return <>{children}</>;
 return <>{(field==="title"?d.baseTitle:d.baseIntro)===d[field]?children:d[field]}</>;
}
export function CmsHomeSlot({n,children}:{n:number,children:ReactNode}){
 const d=useContext(Context);return <>{d?.home[n]??children}</>;
}
export function CmsOriginal({children}:{children:ReactNode}){
 const d=useContext(Context);return d&&!d.same?null:<>{children}</>;
}
export function CmsBody({children}:{children:ReactNode}){
 const d=useContext(Context);
 if(!d||d.same)return <>{children}</>;
 return <article className="toolijo-editorial mx-auto my-12 max-w-5xl rounded-3xl border border-slate-200 bg-white p-6 text-slate-800 md:p-10" dangerouslySetInnerHTML={{__html:d.html}}/>;
}
export function CmsFaq({children}:{children:ReactNode}){
 const d=useContext(Context);
 if(!d||d.same)return <>{children}</>;
 if(!d.faq.length)return null;
 const obj={"@context":"https://schema.org","@type":"FAQPage",mainEntity:d.faq.map(p=>({"@type":"Question",name:p.name,acceptedAnswer:{"@type":"Answer",text:p.text}}))};
 return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(obj).replace(/</g,"\\u003c")}}/>;
}
export function EditorLoading(){
 const d=useContext(Context);
 if(!d)return <main className="p-6">Loading editor...</main>;
 return <main className="mx-auto max-w-5xl p-6"><h1 className="text-4xl font-bold">{d.title}</h1><p>{d.intro}</p><p role="status">Loading editor…</p><article className="toolijo-editorial" dangerouslySetInnerHTML={{__html:d.html}}/></main>;
}
