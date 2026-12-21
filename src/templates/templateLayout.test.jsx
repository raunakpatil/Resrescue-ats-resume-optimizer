// Layout checks for the PDF templates, beyond the text an ATS reads (see exportReadability.test.jsx):
// every symbol a template prints is in its fonts, and no rule is drawn through the name.
import { describe, it, expect, beforeAll } from "vitest";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { renderToBuffer } from "@react-pdf/renderer";
import { TEMPLATES, createResumeDocument } from "./registry";

const require = createRequire(import.meta.url);
const fontkit = require("fontkit");

const sourceOf = (id) => fs.readFileSync(path.resolve(`src/templates/Template${id[0].toUpperCase()}${id.slice(1)}.jsx`), "utf-8");

// Characters a template prints from its own code (not from the resume): literal non-ASCII
// characters and \uXXXX escapes, comments left out.
function printedSymbols(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const symbols = new Set([...code].filter((c) => c.codePointAt(0) > 127));
  for (const [, hex] of code.matchAll(/\\u([0-9a-fA-F]{4})/g)) symbols.add(String.fromCodePoint(parseInt(hex, 16)));
  return [...symbols];
}

// Font files a template registers
function fontFilesOf(source) {
  return [...source.matchAll(/^import \w+ from "([^"]+\.ttf)";$/gm)].map(([, spec]) =>
    spec.startsWith(".") ? path.resolve("src/templates", spec) : path.resolve("node_modules", spec)
  );
}

// Helvetica (Classic) is a standard PDF font, written in WinAnsi encoding: Latin-1 plus these
const WIN_ANSI_EXTRA = new Set([..."€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ"]);
const inWinAnsi = (c) => {
  const cp = c.codePointAt(0);
  return (cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff) || WIN_ANSI_EXTRA.has(c);
};

describe.each(TEMPLATES.map((t) => [t.id]))("%s template fonts", (id) => {
  it("has a glyph for every symbol the template prints (a missing one shows as a blank or a stray letter)", () => {
    const source = sourceOf(id);
    const symbols = printedSymbols(source);
    const files = fontFilesOf(source);
    const missing = [];
    if (files.length === 0) {
      for (const c of symbols) if (!inWinAnsi(c)) missing.push(`${c} (Helvetica)`);
    } else {
      for (const file of files) {
        const font = fontkit.openSync(file);
        for (const c of symbols) if (!font.hasGlyphForCodePoint(c.codePointAt(0))) missing.push(`${c} (${path.basename(file)})`);
      }
    }
    expect(missing).toEqual([]);
  });
});

// ---------- drawing the first page, to check where rules fall ----------

const resume = {
  contact: { name: "Jane Smith", jobTitle: "AI Engineer", email: "jane@example.com", phone: "+1 555 123 4567", location: "Austin, TX" },
  summary: "AI engineer building retrieval pipelines and evaluation tooling.",
  skills: [{ name: "Core Competencies", skills: ["LLMs", "RAG", "Python"] }],
  experience: [{ title: "AI Engineer", company: "Acme", start_date: "2022", end_date: "Present", bullets: ["Built a support assistant for 40k users"] }],
  education: [{ degree: "BSc", field: "Computer Science", institution: "State University", graduation_year: "2019" }],
};

let canvasLib = null;
try {
  canvasLib = require("@napi-rs/canvas"); // comes with pdfjs-dist (optional dependency)
} catch {
  // no canvas on this platform: the drawing check is skipped
}

describe.skipIf(!canvasLib).each(TEMPLATES.map((t) => [t.id]))("%s template header", (id) => {
  let picture;

  beforeAll(async () => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const buffer = await renderToBuffer(await createResumeDocument(resume, id, { paperSize: "A4" }));
    const task = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      standardFontDataUrl: path.resolve("node_modules/pdfjs-dist/standard_fonts").split(path.sep).join("/") + "/",
      verbosity: 0,
    });
    try {
      const page = await (await task.promise).getPage(1);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = canvasLib.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const { items } = await page.getTextContent();
      picture = { viewport, ctx, width: canvas.width, items };
    } finally {
      await task.destroy();
    }
  }, 60000);

  it("draws no line through the name", () => {
    const name = picture.items.find((item) => /jane/i.test(item.str || ""));
    expect(name).toBeTruthy();
    const size = Math.hypot(name.transform[2], name.transform[3]);
    const [x, y] = [name.transform[4], name.transform[5]];
    const { viewport, ctx, width } = picture;
    const left = Math.round(viewport.convertToViewportPoint(x, y)[0]);
    const right = Math.round(viewport.convertToViewportPoint(x + name.width, y)[0]);
    const top = Math.round(viewport.convertToViewportPoint(x, y + 0.6 * size)[1]); // inside the letters
    const bottom = Math.round(viewport.convertToViewportPoint(x, y + 0.15 * size)[1]);
    const ref = Math.round(viewport.convertToViewportPoint(x, y + 0.95 * size)[1]); // just above them

    const reference = ctx.getImageData(0, ref, width, 1).data;
    // Beside the name, a row inside its letters should look like the row above them. A rule drawn
    // through the name shows up there as a long run of differently coloured pixels.
    let longest = 0;
    for (let row = top; row <= bottom; row++) {
      const data = ctx.getImageData(0, row, width, 1).data;
      let run = 0;
      for (let col = 0; col < width; col++) {
        if (col >= left - 6 && col <= right + 6) {
          run = 0;
          continue;
        }
        const i = col * 4;
        const diff = Math.abs(data[i] - reference[i]) + Math.abs(data[i + 1] - reference[i + 1]) + Math.abs(data[i + 2] - reference[i + 2]);
        run = diff > 120 ? run + 1 : 0;
        longest = Math.max(longest, run);
      }
    }
    expect(longest).toBeLessThan(25);
  });
});
