import mammoth from 'mammoth/mammoth.browser.js';

/**
 * Extracts raw text from an uploaded File (PDF, DOCX, or TXT), on this computer.
 * 
 * @param {File} file 
 * @returns {Promise<string>}
 */
export async function parseFileToText(file) {
  const extension = file.name.split('.').pop().toLowerCase();
  
  if (extension === 'pdf') {
    return await parsePDF(file);
  } else if (extension === 'docx') {
    return await parseDOCX(file);
  } else if (extension === 'txt') {
    return await file.text();
  } else {
    throw new Error('Unsupported file type. Please upload a PDF, DOCX, or TXT file.');
  }
}

// Desktop app: pdf.js in the main process, over IPC. Web version: pdf.js in a web worker.
async function parsePDF(file) {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (window.electronAPI?.parsePdf) return await window.electronAPI.parsePdf(bytes);
    const { readPdfInBrowser } = await import("./pdfReader");
    return await readPdfInBrowser(bytes);
  } catch (error) {
    console.error("PDF Parsing error:", error);
    throw new Error("PDF Error: " + (error.message || error));
  }
}

async function parseDOCX(file) {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value.trim();
  } catch (error) {
    console.error("DOCX Parsing error:", error);
    throw new Error("Failed to extract text from DOCX document.");
  }
}
