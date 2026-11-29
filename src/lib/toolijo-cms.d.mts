export interface ToolijoEditorialPage {
  version: 1;
  route: string;
  title: string;
  intro: string;
  bodyHtml: string;
  seoTitle: string;
  seoDescription: string;
}
export function readToolijoPage(route: string, request?: typeof fetch): Promise<ToolijoEditorialPage | null>;
