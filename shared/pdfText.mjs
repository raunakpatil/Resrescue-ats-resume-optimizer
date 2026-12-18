// Text of a PDF as an ATS reads it, with Mozilla's pdf.js. Shared by the desktop app's main process
// (electron/pdfText.cjs) and the web version (src/utils/pdfReader.js), which load pdf.js their own way.

/**
 * Joins pdf.js text items by position, the way layout-aware extractors (and ATS parsers) do:
 * a new line where the baseline moves, a space where there's a gap between items on one line.
 * pdf.js's own end-of-line flag misses some breaks (a name and the title under it can run together).
 */
export function joinTextItems(items) {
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

/** All pages' text, joined by position. `pdfjs` is the loaded pdf.js module; `data` a Uint8Array it may take over. */
export async function readPdfText(pdfjs, data) {
  const loadingTask = pdfjs.getDocument({
    data,
    disableFontFace: true, // text only: no need to load the embedded fonts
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
