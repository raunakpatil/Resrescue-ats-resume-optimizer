import { describe, it, expect } from "vitest";
import { generatePlainText } from "./textExport";
import { getScoreConfig, ATS_SCORE_CONFIG } from "./constants";

describe("generatePlainText", () => {
  it("returns an empty string for missing data", () => {
    expect(generatePlainText(null)).toBe("");
  });

  it("includes contact, summary and categorized skills", () => {
    const text = generatePlainText({
      contact: { name: "Jane Doe", email: "jane@example.com", location: "Remote" },
      summary: "Backend engineer.",
      skills: [{ name: "Core Competencies", skills: ["React.js", "Node.js"] }],
    });

    expect(text).toContain("Jane Doe");
    expect(text).toContain("jane@example.com | Remote");
    expect(text).toContain("PROFESSIONAL SUMMARY");
    expect(text).toContain("Core Competencies: React.js, Node.js");
  });
});

describe("getScoreConfig", () => {
  it.each([
    [95, ATS_SCORE_CONFIG.excellent],
    [90, ATS_SCORE_CONFIG.excellent],
    [80, ATS_SCORE_CONFIG.strong],
    [60, ATS_SCORE_CONFIG.good],
    [10, ATS_SCORE_CONFIG.poor],
  ])("maps %i to the right band", (score, expected) => {
    expect(getScoreConfig(score)).toBe(expected);
  });
});
