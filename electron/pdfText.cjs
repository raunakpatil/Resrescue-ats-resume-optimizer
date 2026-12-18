'use strict'
// Text of a PDF, extracted with Mozilla's pdf.js (pdfjs-dist) in the main process.
// Replaces pdf-parse, whose bundled pdf.js 1.10 (2017) is unmaintained and misread small files.
// (pdf.js 6 no longer compiles code from embedded fonts, the path behind CVE-2024-4367.)
// The text layout logic is shared with the web version: see shared/pdfText.mjs.

let modules = null
const load = () => {
  if (!modules) {
    modules = Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('../shared/pdfText.mjs')])
  }
  return modules
}

async function extractPdfText(data) {
  const [pdfjs, { readPdfText }] = await load()
  return readPdfText(pdfjs, new Uint8Array(data)) // a copy: pdf.js takes over the buffer it is given
}

module.exports = { extractPdfText }
