/**
 * Reads a PDF's text in the browser (the web version), with the same pdf.js text layout the desktop
 * app's main process uses (shared/pdfText.mjs). pdf.js parses in a web worker, loaded on first use.
 */
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { readPdfText } from "../../shared/pdfText.mjs";

let pdfjsPromise = null;
const loadPdfjs = () => {
  pdfjsPromise ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    return pdfjs;
  });
  return pdfjsPromise;
};

/** Text of the PDF in `data` (ArrayBuffer or typed array). */
export async function readPdfInBrowser(data) {
  const pdfjs = await loadPdfjs();
  return await readPdfText(pdfjs, new Uint8Array(data.slice(0))); // a copy: pdf.js takes over its buffer
}
