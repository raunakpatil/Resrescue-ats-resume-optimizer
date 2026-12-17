/**
 * Parse-back check: generate the export, read its text back the way an ATS would, and confirm the
 * JD keywords can still be found by a literal search.
 */
import { createElement } from "react";
import { pdf } from "@react-pdf/renderer";
import mammoth from "mammoth/mammoth.browser.js";
import { generateDocx } from "./docxGenerator";
import { checkTermsInText } from "./keywordMatcher";

/** Text of a PDF, read with pdf-parse in the Electron main process (as uploads are). Null outside Electron. */
export async function extractPdfText(blob) {
  const api = typeof window !== "undefined" ? window.electronAPI : undefined;
  if (!api?.parsePdf) return null;
  return await api.parsePdf(new Uint8Array(await blob.arrayBuffer()));
}

export async function extractDocxText(blob) {
  const { value } = await mammoth.extractRawText({ arrayBuffer: await blob.arrayBuffer() });
  return value;
}

/** { status: "done", total, readable, unreadable } or { status: "unavailable" } outside the desktop app. */
export async function checkPdfExport(resumeData, TemplateComponent, terms) {
  const blob = await pdf(createElement(TemplateComponent, { resumeData })).toBlob();
  const text = await extractPdfText(blob);
  if (text == null) return { status: "unavailable" };
  return { status: "done", ...checkTermsInText(text, terms) };
}

export async function checkDocxExport(resumeData, terms) {
  const blob = await generateDocx(resumeData);
  const text = await extractDocxText(blob);
  return { status: "done", ...checkTermsInText(text, terms) };
}
