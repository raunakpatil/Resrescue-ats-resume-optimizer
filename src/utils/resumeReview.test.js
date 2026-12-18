import { describe, it, expect } from "vitest";
import {
  alignBullets,
  applyReview,
  chooseItem,
  createReview,
  isReview,
  itemText,
  keywordsIn,
  reviewStats,
  similarity,
  updateAt,
} from "./resumeReview";

const parsedResume = {
  contact: { name: "Jane Doe" },
  summary: "Backend developer who builds APIs.",
  experience: [
    {
      id: "exp_1",
      title: "Software Engineer",
      company: "Acme",
      start_date: "2020",
      bullets: [
        "Built REST APIs in Node.js serving 2M requests per day",
        "Wrote unit tests for the billing service",
        "Mentored two interns",
      ],
    },
  ],
  projects: [{ name: "Infra Kit", description: "Deployment scripts" }],
};

const finalResume = {
  contact: { name: "Jane Doe", jobTitle: "Senior Backend Engineer" },
  summary: "Backend engineer building scalable Node.js APIs on Kubernetes.",
  experience: [
    {
      id: "exp_1",
      title: "Backend Engineer",
      company: "Acme",
      start_date: "2020",
      bullets: [
        "Engineered Node.js REST APIs handling 2M requests per day on Kubernetes",
        "Automated CI/CD pipelines with GitHub Actions",
        "Hardened the billing service with unit tests covering 90% of code",
      ],
    },
  ],
  projects: [{ name: "Infra Kit", description: "Terraform deployment tooling" }],
  skills: [{ name: "Core Competencies", skills: ["Kubernetes", "CI/CD"] }],
};

describe("alignBullets", () => {
  it("pairs each rewrite with the bullet it came from, whatever the order", () => {
    const items = alignBullets(parsedResume.experience[0].bullets, finalResume.experience[0].bullets);
    expect(items.map((i) => [i.original, i.rewrite != null])).toEqual([
      ["Built REST APIs in Node.js serving 2M requests per day", true],
      [null, true], // added by the agents
      ["Wrote unit tests for the billing service", true],
      ["Mentored two interns", false], // dropped: last, so it can be restored
    ]);
    expect(items.map((i) => i.choice)).toEqual(["rewrite", "rewrite", "rewrite", "removed"]);
  });

  it("scores unrelated bullets as unlike", () => {
    expect(similarity("Mentored two interns", "Automated CI/CD pipelines with GitHub Actions")).toBe(0);
    expect(similarity("Built REST APIs", "Built REST APIs")).toBe(1);
  });
});

describe("createReview / applyReview", () => {
  it("starts with every change kept, so the resume is the optimized one", () => {
    const review = createReview(parsedResume, finalResume);
    expect(isReview(review)).toBe(true);
    expect(review.title).toMatchObject({ original: "Software Engineer", rewrite: "Senior Backend Engineer" });
    expect(review.roles[0].title).toMatchObject({ original: "Software Engineer", rewrite: "Backend Engineer" });

    const edited = applyReview(finalResume, review);
    expect(edited.summary).toBe(finalResume.summary);
    expect(edited.experience[0].bullets).toEqual(finalResume.experience[0].bullets);
    expect(edited.projects).toEqual(finalResume.projects);
    expect(edited.skills).toBe(finalResume.skills);
  });

  it("applies undo, restore, custom text and removal", () => {
    let review = createReview(parsedResume, finalResume);
    review = updateAt(review, ["summary"], (item) => chooseItem(item, "original"));
    review = updateAt(review, ["title"], (item) => chooseItem(item, "custom", "Staff Backend Engineer"));
    review = updateAt(review, ["roles", 0, "bullets", 1], (item) => chooseItem(item, "removed"));
    review = updateAt(review, ["roles", 0, "bullets", 3], (item) => chooseItem(item, "original"));
    review = updateAt(review, ["projects", 0, "description"], (item) => chooseItem(item, "custom", "  "));
    review = { ...review, skills: [{ name: "Core Competencies", skills: ["Kubernetes"] }] };

    const edited = applyReview(finalResume, review);
    expect(edited.summary).toBe(parsedResume.summary);
    expect(edited.contact.jobTitle).toBe("Staff Backend Engineer");
    expect(edited.experience[0].bullets).toEqual([
      "Engineered Node.js REST APIs handling 2M requests per day on Kubernetes",
      "Hardened the billing service with unit tests covering 90% of code",
      "Mentored two interns",
    ]);
    expect(edited.projects[0].description).toBe(""); // blank custom text leaves it out
    expect(edited.skills).toEqual([{ name: "Core Competencies", skills: ["Kubernetes"] }]);
    // The optimized resume itself is untouched
    expect(finalResume.experience[0].bullets).toHaveLength(3);
    expect(finalResume.contact.jobTitle).toBe("Senior Backend Engineer");

    expect(reviewStats(review)).toEqual({ changes: 8, kept: 3, undone: 3, edited: 2 });
  });

  it("ignores a missing or foreign review", () => {
    expect(applyReview(finalResume, null)).toBe(finalResume);
    expect(applyReview(finalResume, { version: 99 })).toBe(finalResume);
  });

  it("keeps unchanged text out of the change count", () => {
    const review = createReview(finalResume, finalResume);
    expect(reviewStats(review).changes).toBe(0);
    expect(itemText(review.summary)).toBe(finalResume.summary);
  });
});

describe("keywordsIn", () => {
  it("finds the JD keywords a piece of text contains, matched exactly", () => {
    const keywords = [{ term: "Kubernetes" }, { term: "Node.js" }, { term: "Java" }];
    expect(keywordsIn(finalResume.experience[0].bullets[0], keywords)).toEqual(["Kubernetes", "Node.js"]);
    expect(keywordsIn("JavaScript developer", keywords)).toEqual([]);
  });
});
