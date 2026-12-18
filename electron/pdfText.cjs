'use strict'
// Text of a PDF, extracted with Mozilla's pdf.js (pdfjs-dist) in the main process.
// Replaces pdf-parse, whose bundled pdf.js 1.10 (2017) is unmaintained and misread small files.
// (pdf.js 6 no longer compiles code from embedded fonts, the path behind CVE-2024-4367.)

let pdfjsModule = null
const loadPdfjs = () => {
  if (!pdfjsModule) pdfjsModule = import('pdfjs-dist/legacy/build/pdf.mjs')
  return pdfjsModule
}

/**
 * Joins pdf.js text items by position, the way layout-aware extractors (and ATS parsers) do:
 * a new line where the baseline moves, a space where there's a gap between items on one line.
 * pdf.js's own end-of-line flag misses some breaks (a name and the title under it can run together).
 */
function joinTextItems(items) {
  let text = ''
  let last = null
  for (const item of items) {
    if (typeof item.str !== 'string') continue // marked-content markers
    const x = item.transform[4]
    const y = item.transform[5]
    const size = Math.max(Math.abs(item.transform[3]) || 0, item.height || 0, 1)
    if (last) {
      if (Math.abs(y - last.y) > size * 0.4) {
        if (!text.endsWith('\n')) text += '\n'
      } else if (x - (last.x + last.width) > size * 0.15 && !/\s$/.test(text) && !/^\s/.test(item.str)) {
        text += ' '
      }
    }
    text += item.str
    if (item.hasEOL && !text.endsWith('\n')) text += '\n'
    if (item.str !== '') last = { x, y, width: item.width || 0 }
  }
  return text
}

async function extractPdfText(data) {
  const pdfjs = await loadPdfjs()
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(data), // a copy: pdf.js takes over the buffer it is given
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
  })

  try {
    const doc = await loadingTask.promise
    const pages = []
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber)
      const content = await page.getTextContent()
      pages.push(joinTextItems(content.items))
      page.cleanup()
    }
    return pages.join('\n\n').trim()
  } finally {
    await loadingTask.destroy()
  }
}

module.exports = { extractPdfText, joinTextItems }
