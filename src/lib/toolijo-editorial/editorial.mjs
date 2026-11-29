// Reconstruct only this project's editorial vocabulary. Never copy arbitrary tags/attributes.
const tags=new Set("p h2 h3 h4 h5 h6 ol ul li strong em b i br code blockquote table caption thead tbody tr td th figure figcaption a".split(" "));
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const decode=s=>s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|ndash|mdash|rsquo|lsquo|ldquo|rdquo|hellip);/gi,(all,x)=>{
  if(x[0]==="#"){const n=x[1]?.toLowerCase()==="x"?parseInt(x.slice(2),16):Number(x.slice(1));return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"\uFFFD";}
  return ({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",ndash:"–",mdash:"—",rsquo:"’",lsquo:"‘",ldquo:"“",rdquo:"”",hellip:"…"})[x.toLowerCase()]??all;
});
const internal="https://toolijo.com";
function href(value){
  const s=decode(value).trim();
  if(!s || /[\\\u0000-\u001f\u007f]/.test(s)||s.startsWith("//"))return "";
  if(s[0]==="/"||s[0]==="#")return s;
  try { const u=new URL(s);return ["https:","http:","mailto:"].includes(u.protocol)?u.href:""; }catch{return "";}
}
export function cleanBody(source){
 if(typeof source!=="string"||source.length>500000)return "";
 const parts=source.replace(/<!--[\s\S]*?-->/g,"").match(/<[^>]*>|[^<]+|</g)||[],out=[];
 for(const part of parts){
   if(!part.startsWith("<") || part==="<"){out.push(esc(decode(part)));continue;}
   const m=/^<(\/?)([a-z][a-z0-9]*)\b([^>]*)>$/i.exec(part);if(!m)continue;
   const t=m[2].toLowerCase();if(!tags.has(t))continue;if(m[1]){if(t!=="br")out.push("</"+t+">");continue;}
   const attrs={};for(const a of m[3].matchAll(/\s+([a-zA-Z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))attrs[a[1].toLowerCase()]=a[2]??a[3];
   let extra="";
   if(t==="a"&&attrs.href){const h=href(attrs.href);if(h)extra=' href="'+esc(h)+'"';}
   if(t==="th"&&["col","row","colgroup","rowgroup"].includes(attrs.scope))extra+=' scope="'+attrs.scope+'"';
   for(const k of (t==="ol"?["start"]:["td","th"].includes(t)?["colspan","rowspan"]:[]))if(/^\d{1,4}$/.test(attrs[k]??""))extra+=" "+k+'="'+attrs[k]+'"';
   out.push("<"+t+extra+">");
 }
 return out.join("").trim();
}
export const signature=s=>cleanBody(s).replace(/>\s+</g,"><").replace(/\s+/g," ").trim();
export const plain=s=>decode(s.replace(/<[^>]*>/g," ")).replace(/\s+/g," ").trim();
export function splitHome(body){
 const slots=[];let rest=body;
 for(let i=0;i<3;i++){
   const m=/^\s*<h2>([\s\S]*?)<\/h2>\s*<p>([\s\S]*?)<\/p>/.exec(rest);
   if(!m)return {slots:[],rest:body};
   slots.push(plain(m[1]),plain(m[2]));rest=rest.slice(m[0].length);
 }
 return {slots,rest};
}
export function faqPairs(body){
 const result=[];
 for(const part of body.split(/(?=<h2>)/)){
   if(!/^<h2>[^<]*(?:FAQ|questions)/i.test(part))continue;
   for(const m of part.matchAll(/<h3>([^<]*\?)<\/h3>\s*<p>((?:(?!<\/p>)[\s\S])*)<\/p>/g)){
    const name=plain(m[1]),text=plain(m[2]);if(name&&text)result.push({name,text});
   }
 }
 return result;
}
