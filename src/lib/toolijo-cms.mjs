// Server-side reader. Anonymous HTTPS only; missing, mismatched and draft content never replaces the fallback.
export async function readToolijoPage(route, request = fetch) {
  if (typeof route !== "string" || !/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(route)) return null;
  const slug = route.slice(1) || "toolijo-home";
  const url = new URL("https://cms.toolijo.com/");
  url.search = new URLSearchParams({rest_route:"/wp/v2/tool-pages",status:"publish",context:"view",slug,per_page:"2",_fields:"id,slug,status,toolijo_editorial_v1"}).toString();
  try {
    const response = await request(url, {headers:{Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(4000),next:{revalidate:60}});
    if (!response.ok || !(response.headers.get("content-type") || "").includes("application/json")) return null;
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length !== 1 || rows[0]?.slug !== slug || rows[0]?.status !== "publish") return null;
    const v = rows[0].toolijo_editorial_v1;
    if (v?.version !== 1 || v.route !== route || !["title","intro","bodyHtml","seoTitle","seoDescription"].every(k=>typeof v[k]==="string" && v[k].trim())) return null;
    return v;
  } catch { return null; }
}
