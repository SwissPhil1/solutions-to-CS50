import { extractText, getDocumentProxy } from "unpdf";

export type ExtractedPdf = {
  text: string;
  pageCount: number;
  pages: string[];
};

export async function extractPdf(buffer: ArrayBuffer): Promise<ExtractedPdf> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { text, totalPages } = await extractText(pdf, { mergePages: false });

  const pages = Array.isArray(text) ? text : [text];
  const merged = pages.map((p) => p.trim()).join("\n\n---\n\n");

  return {
    text: merged,
    pageCount: totalPages,
    pages,
  };
}
