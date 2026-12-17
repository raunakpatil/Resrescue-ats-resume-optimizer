import { describe, it, expect } from "vitest";
import { assembleResume } from "./orchestrator";

const jdAnalysis = {
  job_title: "Senior Full Stack Engineer",
  ats_keywords: [
    { term: "Java", weight: "important" },
    { term: "React.js", weight: "critical" },
    { term: "Kubernetes", weight: "bonus" },
    { term: "Node.js", weight: "important" },
    { term: "GraphQL", weight: "bonus" },
  ],
};

function makeResult(overrides = {}) {
  return {
    jdAnalysis,
    parsedResume: {
      contact: { name: "Sam Lee", jobTitle: "Developer" },
      summary: "Full-stack JavaScript developer.",
      experience: [{ id: "exp_1", title: "Developer", company: "Acme", bullets: ["Built Node.js APIs"] }],
      projects: [
        {
          name: "Infra Kit",
          description: "Deployment tooling",
          bullets: ["Ran Kubernetes clusters"], // the PDF templates don't print project bullets
          technologies: ["GraphQL"],
        },
      ],
      skills: { technical: ["JavaScript"], soft: ["Teamwork"] },
    },
    curatedSkills: {
      categories: [
        { name: "Technical", skills: ["JavaScript", "React"] },
        { name: "Core Competencies (old)", skills: ["Old Term"] },
      ],
    },
    optimizedExperience: [{ exp_id: "exp_1", optimized_bullets: ["Built Node.js APIs at scale"] }],
    ...overrides,
  };
}

describe("assembleResume - God mode", () => {
  const assembled = assembleResume(makeResult(), "god");

  it("puts Core Competencies first, replacing any earlier one", () => {
    expect(assembled.skills[0].name).toBe("Core Competencies");
    expect(assembled.skills.filter((c) => /core competenc/i.test(c.name))).toHaveLength(1);
    expect(assembled.skills[1]).toMatchObject({ name: "Technical", skills: ["JavaScript", "React"] });
  });

  it("injects critical terms plus every keyword the PDF doesn't show, spelled as in the JD", () => {
    // React.js: critical. Java: "JavaScript" no longer hides it. Kubernetes: only in a hidden project bullet.
    expect(assembled.skills[0].skills).toEqual(["React.js", "Java", "Kubernetes"]);
  });

  it("doesn't inject keywords the resume already shows", () => {
    expect(assembled.skills[0].skills).not.toContain("Node.js"); // in an experience bullet
    expect(assembled.skills[0].skills).not.toContain("GraphQL"); // in a project's technologies line
  });

  it("uses the rewritten bullets and sets the header title to the JD title", () => {
    expect(assembled.experience[0].bullets).toEqual(["Built Node.js APIs at scale"]);
    expect(assembled.contact.jobTitle).toBe("Senior Full Stack Engineer");
  });

  it("keeps the user's skills when the skills curator failed", () => {
    const result = assembleResume(makeResult({ curatedSkills: null }), "god");
    expect(result.skills.map((c) => c.name)).toEqual(["Core Competencies", "Technical"]);
    expect(result.skills[1].skills).toEqual(["JavaScript"]);
  });

  it("turns a flat list of skills into a category the templates can print", () => {
    const result = assembleResume(makeResult({ curatedSkills: { categories: ["SQL", "Excel"] } }), "god");
    expect(result.skills.map((c) => c.name)).toEqual(["Core Competencies", "Skills"]);
    expect(result.skills[1].skills).toEqual(["SQL", "Excel"]);
  });
});

describe("assembleResume - Pro mode", () => {
  it("adds only the missing keywords to an existing keyword-style category", () => {
    const assembled = assembleResume(makeResult(), "pro");
    expect(assembled.skills.map((c) => c.name)).toEqual(["Technical", "Core Competencies (old)"]);
    expect(assembled.skills[1].skills).toEqual(["Old Term", "Java", "React.js", "Kubernetes"]);
  });

  it("creates a Targeted Keywords category when there are no skills", () => {
    const assembled = assembleResume(
      makeResult({ curatedSkills: { categories: [] }, parsedResume: { ...makeResult().parsedResume, skills: null } }),
      "pro"
    );
    expect(assembled.skills).toEqual([{ name: "Targeted Keywords", skills: ["Java", "React.js", "Kubernetes"] }]);
  });
});

describe("assembleResume - errors", () => {
  it("throws without parsed resume data", () => {
    expect(() => assembleResume({ parsedResume: null }, "god")).toThrow(/No parsed resume/);
  });
});
