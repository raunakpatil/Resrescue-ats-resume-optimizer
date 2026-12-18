/**
 * Every way a resume leaves the app: PDF (any template), DOCX, plain text and the cover letter,
 * all with the user's paper size and date style applied.
 */
import { createElement } from "react";
import { pdf } from "@react-pdf/renderer";
import { createResumeDocument } from "../templates/registry";
import { prepareResumeForExport } from "./resumeFormat";
import { generateDocx } from "./docxGenerator";
import { generatePlainText } from "./textExport";

const slug = (text) =>
  String(text ?? "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** Jane_Doe_Data_Engineer_Resume.pdf (with the company too when given). */
export function resumeFileName(resume, extension, { company } = {}) {
  const parts = [slug(resume?.contact?.name) || "Candidate", slug(resume?.contact?.jobTitle) || "Role"];
  if (company && slug(company)) parts.push(slug(company));
  return `${parts.join("_")}_Resume.${extension}`;
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function renderResumePdf(resume, templateId, settings) {
  return await pdf(await createResumeDocument(resume, templateId, settings)).toBlob();
}

export async function downloadResumePdf(resume, templateId, settings) {
  downloadBlob(await renderResumePdf(resume, templateId, settings), resumeFileName(resume, "pdf"));
}

export async function renderResumeDocx(resume, settings = {}) {
  return await generateDocx(prepareResumeForExport(resume, settings), { paperSize: settings.paperSize });
}

export async function downloadResumeDocx(resume, settings) {
  downloadBlob(await renderResumeDocx(resume, settings), resumeFileName(resume, "docx"));
}

export function resumePlainText(resume, settings = {}) {
  return generatePlainText(prepareResumeForExport(resume, settings));
}

export async function downloadCoverLetterPdf(text, { paperSize = "A4", fileName = "Cover_Letter.pdf" } = {}) {
  const TemplateCoverLetter = (await import("../templates/TemplateCoverLetter")).default;
  const blob = await pdf(createElement(TemplateCoverLetter, { text, paperSize })).toBlob();
  downloadBlob(blob, fileName);
}

/** Desktop app: saves the PDF into Documents/ResRescue. Returns the path, or null in the browser. */
export async function savePdfToDocuments(resume, templateId, settings, { company } = {}) {
  const api = typeof window !== "undefined" ? window.electronAPI : undefined;
  if (!api?.savePdfToDisk) return null;
  const blob = await renderResumePdf(resume, templateId, settings);
  return await api.savePdfToDisk(await blob.arrayBuffer(), resumeFileName(resume, "pdf", { company }));
}
