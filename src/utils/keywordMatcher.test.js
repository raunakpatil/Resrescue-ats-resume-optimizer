import { describe, it, expect } from "vitest";
import {
  containsTerm,
  getVisibleSections,
  createResumeMatcher,
  analyzeCoverage,
  dedupeKeywords,
  checkTermsInText,
  keywordWeight,
} from "./keywordMatcher";

describe("containsTerm", () => {
  it.each([
    ["Built apps in JavaScript", "Java", false],
    ["Built apps in Java and JavaScript", "Java", true],
    ["Worked at Google", "Go", false],
    ["Services written in Go.", "Go", true],
    ["Designed NoSQL schemas", "SQL", false],
    ["SQL and NoSQL", "SQL", true],
    ["Systems programming in C++", "C", false],
    ["Systems programming in C++", "C++", true],
    ["Wrote C# services", "C#", true],
    ["Wrote C# services", "C", false],
    ["Led R&D initiatives", "R", false],
    ["Statistics in R, Python", "R", true],
    ["Built on ASP.NET Core", ".NET", true],
    ["Node.js APIs", "Node.js", true],
    ["Node.js APIs", "Node", true],
    ["Built React apps", "React.js", false],
    ["Owned CI/CD pipelines", "CI/CD", true],
    ["Java-based backends", "Java", true],
  ])("%j contains %j -> %s", (text, term, expected) => {
    expect(containsTerm(text, term)).toBe(expected);
  });

  it("is case-insensitive", () => {
    expect(containsTerm("used KUBERNETES daily", "Kubernetes")).toBe(true);
  });

  it("ignores line breaks and repeated spaces", () => {
    expect(containsTerm("deep machine\n  learning work", "Machine Learning")).toBe(true);
  });

  it("treats unicode dashes like hyphens", () => {
    expect(containsTerm("Object‑Oriented Programming", "Object-Oriented Programming")).toBe(true);
  });

  it("does not match a term split by line-end hyphenation", () => {
    expect(containsTerm("authentication and autho-\nrization", "authorization")).toBe(false);
  });

  it("returns false for empty terms", () => {
    expect(containsTerm("anything", "  ")).toBe(false);
  });
});

const resume = {
  contact: {
    name: "Jane Doe",
    jobTitle: "Senior Data Engineer",
    email: "jane@example.com",
    linkedin: "linkedin.com/in/jane",
  },
  summary: "Data engineer building pipelines.",
  skills: [
    { name: "Core Competencies", skills: ["Apache Spark", "Airflow"] },
    { name: "Technical", skills: ["Python", "SQL"] },
  ],
  experience: [
    {
      title: "Data Engineer",
      company: "Acme",
      location: "Remote",
      bullets: ["Built Kafka streaming jobs", "Cut costs 30%"],
      technologies: ["Hidden Tech"],
    },
  ],
  projects: [
    {
      name: "Pipeline Kit",
      description: "dbt starter",
      bullets: ["Hidden Project Bullet Term"],
      technologies: ["Docker"],
    },
  ],
  education: [{ degree: "BSc", field: "Computer Science", institution: "State University", gpa: 3.8 }],
  certifications: [{ name: "AWS Certified Data Engineer", issuer: "Amazon" }],
};

describe("getVisibleSections", () => {
  const text = getVisibleSections(resume)
    .map((s) => s.text)
    .join("\n");

  it("includes what the PDF prints", () => {
    for (const piece of [
      "Senior Data Engineer",
      "Apache Spark",
      "Kafka",
      "Docker",
      "Computer Science",
      "3.8",
      "AWS Certified",
    ]) {
      expect(text).toContain(piece);
    }
  });

  it("leaves out project bullets, hidden technologies and contact details", () => {
    expect(text).not.toContain("Hidden Project Bullet Term");
    expect(text).not.toContain("Hidden Tech");
    expect(text).not.toContain("linkedin");
    expect(text).not.toContain("jane@example.com");
  });

  it("labels the Core Competencies category separately from other skills", () => {
    const labels = getVisibleSections(resume).map((s) => s.section);
    expect(labels).toContain("Core Competencies");
    expect(labels).toContain("Skills");
  });

  it("mirrors the template for object-shaped skills", () => {
    const sections = getVisibleSections({ skills: { technical: ["Rust"], soft: ["Empathy"] } });
    expect(sections).toEqual([{ section: "Skills", text: "Technical: Rust" }]);
  });

  it("falls back to the first role's title when there is no header title", () => {
    const sections = getVisibleSections({ experience: [{ title: "Analyst" }] });
    expect(sections[0]).toEqual({ section: "Title", text: "Analyst" });
  });

  it("handles empty input", () => {
    expect(getVisibleSections(null)).toEqual([]);
  });
});

describe("createResumeMatcher", () => {
  const matcher = createResumeMatcher(resume);

  it("reports every section a keyword appears in", () => {
    expect(matcher.sectionsFor("Data Engineer")).toEqual(["Title", "Summary", "Experience", "Certifications"]);
    expect(matcher.sectionsFor("Airflow")).toEqual(["Core Competencies"]);
  });

  it("treats hidden fields as missing", () => {
    expect(matcher.has("Hidden Project Bullet Term")).toBe(false);
  });
});

describe("dedupeKeywords", () => {
  it("keeps the first spelling and the highest weight", () => {
    expect(
      dedupeKeywords([
        { term: "Python", weight: "bonus" },
        { term: "python", weight: "critical" },
        "SQL",
        { term: " " },
        null,
      ])
    ).toEqual([
      { term: "Python", weight: "critical" },
      { term: "SQL", weight: undefined },
    ]);
  });
});

describe("analyzeCoverage", () => {
  const keywords = [
    { term: "Apache Spark", weight: "critical" },
    { term: "Kafka", weight: "important" },
    { term: "Snowflake", weight: "bonus" },
  ];

  it("weights keywords by tier", () => {
    const coverage = analyzeCoverage(resume, keywords);
    // (3 + 2) / (3 + 2 + 1)
    expect(coverage.score).toBe(83);
    expect(coverage.matched).toEqual(["Apache Spark", "Kafka"]);
    expect(coverage.missing).toEqual(["Snowflake"]);
    expect(coverage.details[0]).toEqual({
      term: "Apache Spark",
      weight: "critical",
      found: true,
      sections: ["Core Competencies"],
    });
  });

  it("works on raw text", () => {
    const coverage = analyzeCoverage("I know Kafka and Snowflake", keywords);
    expect(coverage.matched).toEqual(["Kafka", "Snowflake"]);
    expect(coverage.score).toBe(50);
  });

  it("returns a null score when there are no keywords", () => {
    expect(analyzeCoverage("text", []).score).toBeNull();
  });

  it("uses weight 1 for unknown tiers", () => {
    expect(keywordWeight("surprising")).toBe(1);
    expect(keywordWeight("Critical")).toBe(3);
  });
});

describe("checkTermsInText", () => {
  it("splits terms into readable and unreadable", () => {
    expect(checkTermsInText("Kubernetes and autho-\nrization", ["Kubernetes", "authorization"])).toEqual({
      total: 2,
      readable: ["Kubernetes"],
      unreadable: ["authorization"],
    });
  });
});
