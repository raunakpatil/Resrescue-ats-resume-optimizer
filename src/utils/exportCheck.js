/**
 * Parse-back check: generate the export, read its text back the way an ATS would, and confirm the
 * JD keywords can still be found by a literal search.
 */
import mammoth from "mammoth/mammoth.browser.js";
import { renderResumeDocx, renderResumePdf } from "./resumeExport";
import { checkTermsInText } from "./keywordMatcher";

/** Text of a PDF, read with pdf.js the way uploads are: in the desktop app's main process, or in a web worker. */
export async function extractPdfText(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const api = typeof window !== "undefined" ? window.electronAPI : undefined;
  if (api?.parsePdf) return await api.parsePdf(bytes);
  const { readPdfInBrowser } = await import("./pdfReader");
  return await readPdfInBrowser(bytes);
}

export async function extractDocxText(blob) {
  const { value } = await mammoth.extractRawText({ arrayBuffer: await blob.arrayBuffer() });
  return value;
}

/** { status: "done", total, readable, unreadable } */
export async function checkPdfExport(resumeData, templateId, settings, terms) {
  const blob = await renderResumePdf(resumeData, templateId, settings);
  const text = await extractPdfText(blob);
  return { status: "done", ...checkTermsInText(text, terms) };
}

export async function checkDocxExport(resumeData, settings, terms) {
  const blob = await renderResumeDocx(resumeData, settings);
  const text = await extractDocxText(blob);
  return { status: "done", ...checkTermsInText(text, terms) };
}
