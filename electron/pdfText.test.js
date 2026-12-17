import { describe, it, expect } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { joinTextItems } = require("./pdfText.cjs");

// A pdf.js text item: transform[3] is the font size, transform[4]/[5] the x/y position.
const item = (str, x, y, width, { size = 10, hasEOL = false } = {}) => ({
  str,
  transform: [size, 0, 0, size, x, y],
  width,
  height: size,
  hasEOL,
});

describe("joinTextItems", () => {
  it("starts a new line when the baseline moves, even without an end-of-line flag", () => {
    expect(joinTextItems([item("JANE DOE", 100, 800, 80, { size: 20 }), item("SENIOR ENGINEER", 100, 775, 90)])).toBe(
      "JANE DOE\nSENIOR ENGINEER"
    );
  });

  it("adds a space between items separated by a gap on the same line", () => {
    expect(joinTextItems([item("Acme", 100, 700, 25), item("2020 – Present", 400, 700, 60)])).toBe(
      "Acme 2020 – Present"
    );
  });

  it("keeps touching items together (one word split across items)", () => {
    expect(joinTextItems([item("Kuber", 100, 700, 30), item("netes", 130, 700, 30)])).toBe("Kubernetes");
  });

  it("follows pdf.js end-of-line flags and skips marked-content markers", () => {
    expect(
      joinTextItems([item("Line one", 100, 700, 40, { hasEOL: true }), { type: "beginMarkedContent" }, item("Line two", 100, 700, 40)])
    ).toBe("Line one\nLine two");
  });

  it("doesn't double spaces that are already there", () => {
    expect(joinTextItems([item("React.js, ", 100, 700, 45), item("Node.js", 160, 700, 35)])).toBe("React.js, Node.js");
  });
});
