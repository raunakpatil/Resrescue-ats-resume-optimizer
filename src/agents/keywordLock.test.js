import { describe, it, expect } from "vitest";
import {
  normalizeSkills,
  withCoreCompetencies,
  addToCoreCompetencies,
  buildKeywordLock,
  restoreLockedKeywords,
  lockedKeywordsInstruction,
} from "./keywordLock";

describe("normalizeSkills", () => {
  it("copies category arrays without sharing the skill lists", () => {
    const input = [{ name: "Technical", skills: ["Go"] }];
    const out = normalizeSkills(input);
    out[0].skills.push("Rust");
    expect(input[0].skills).toEqual(["Go"]);
  });

  it("converts the parser's object shape, leaving out soft skills", () => {
    expect(normalizeSkills({ technical: ["Go"], platforms: ["AWS"], soft: ["Empathy"] })).toEqual([
      { name: "Technical", skills: ["Go"] },
      { name: "Platforms", skills: ["AWS"] },
    ]);
  });

  it("handles empty input", () => {
    expect(normalizeSkills(null)).toEqual([]);
  });
});

describe("Core Competencies helpers", () => {
  const skills = [
    { name: "Technical", skills: ["Go"] },
    { name: "Core Competencies", skills: ["Old"] },
  ];

  it("withCoreCompetencies replaces the category and puts it first", () => {
    expect(withCoreCompetencies(skills, ["A", "B", "A"])).toEqual([
      { name: "Core Competencies", skills: ["A", "B"] },
      { name: "Technical", skills: ["Go"] },
    ]);
  });

  it("addToCoreCompetencies appends to the existing category", () => {
    expect(addToCoreCompetencies(skills, ["Old", "New"])[1]).toEqual({
      name: "Core Competencies",
      skills: ["Old", "New"],
    });
  });

  it("addToCoreCompetencies creates the category when it's missing", () => {
    expect(addToCoreCompetencies([{ name: "Technical", skills: ["Go"] }], ["New"])[0]).toEqual({
      name: "Core Competencies",
      skills: ["New"],
    });
  });
});

describe("keyword lock", () => {
  const keywords = [
    { term: "Kubernetes", weight: "critical" },
    { term: "Terraform", weight: "important" },
    { term: "Snowflake", weight: "bonus" },
  ];
  const assembled = {
    contact: { name: "Sam", jobTitle: "Platform Engineer" },
    summary: "Runs Terraform at scale.",
    skills: [{ name: "Core Competencies", skills: ["Kubernetes", "Terraform"] }],
  };
  const lock = buildKeywordLock(assembled, keywords, "Platform Engineer");

  it("locks the JD keywords the assembled resume shows", () => {
    expect(lock).toEqual({ locked: ["Kubernetes", "Terraform"], targetTitle: "Platform Engineer", restored: [] });
  });

  it("puts back keywords and the title a later step removed, without mutating the input", () => {
    const afterQA = {
      contact: { name: "Sam", jobTitle: "Engineer" },
      summary: "Runs infrastructure at scale.",
      skills: [{ name: "Technical", skills: ["Bash"] }],
    };
    const { resume, restored, titleRestored } = restoreLockedKeywords(afterQA, lock);

    expect(restored).toEqual(["Kubernetes", "Terraform"]);
    expect(titleRestored).toBe(true);
    expect(resume.contact.jobTitle).toBe("Platform Engineer");
    expect(resume.skills[0]).toEqual({ name: "Core Competencies", skills: ["Kubernetes", "Terraform"] });
    expect(afterQA.contact.jobTitle).toBe("Engineer");
    expect(afterQA.skills).toHaveLength(1);
  });

  it("changes nothing when every locked keyword is still there", () => {
    const { resume, restored, titleRestored } = restoreLockedKeywords(assembled, lock);
    expect(resume).toBe(assembled);
    expect(restored).toEqual([]);
    expect(titleRestored).toBe(false);
  });

  it("tolerates missing input", () => {
    expect(restoreLockedKeywords(null, lock).resume).toBeNull();
    expect(restoreLockedKeywords(assembled, null).resume).toBe(assembled);
  });
});

describe("lockedKeywordsInstruction", () => {
  it("is empty without terms", () => {
    expect(lockedKeywordsInstruction([])).toBe("");
    expect(lockedKeywordsInstruction(undefined)).toBe("");
  });

  it("lists the exact terms", () => {
    expect(lockedKeywordsInstruction(["C#", "React.js"])).toContain("C#, React.js");
  });
});
