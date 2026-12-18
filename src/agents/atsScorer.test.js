import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../utils/geminiClient", () => ({ callGemini: vi.fn() }));

import { callGemini } from "../utils/geminiClient";
import { scoreResume, passLikelihood, rescoreResume, SCORING_METHOD } from "./atsScorer";

const jdAnalysis = {
  job_title: "Data Engineer",
  required_skills: ["Python", "Airflow"],
  technical_skills: ["Spark"],
  ats_keywords: [
    { term: "Python", weight: "critical" },
    { term: "Apache Airflow", weight: "important" },
    { term: "dbt", weight: "bonus" },
  ],
};

const finalResume = {
  summary: "Data engineer using Python.",
  skills: [{ name: "Core Competencies", skills: ["Python", "Apache Airflow"] }],
};

const baselineText = "I write Python scripts.";

describe("scoreResume", () => {
  beforeEach(() => {
    callGemini.mockReset();
  });

  it("computes the scores in code and takes only the review from the model", async () => {
    callGemini.mockResolvedValue({
      overall_score: 12, // ignored: the model no longer sets the score
      experience_relevance: { score: 140, notes: "Strong match" },
      content_quality: { score: "71", notes: "Good" },
      top_3_improvements: ["Add dbt"],
      verdict: "Solid.",
      human_recruiter_appeal: "high",
    });

    const score = await scoreResume(finalResume, jdAnalysis, null, { baselineText });

    expect(score.scoring_method).toBe(SCORING_METHOD);
    expect(score.overall_score).toBe(83); // (3 + 2) / 6
    expect(score.baseline_score).toBe(50); // Python only: 3 / 6
    expect(score.ats_pass_likelihood).toBe("high");
    expect(score.breakdown.keyword_match).toEqual({
      score: 83,
      matched_keywords: ["Python", "Apache Airflow"],
      missing_keywords: ["dbt"],
      matched_count: 2,
      total: 3,
    });
    // "Airflow" is found inside "Apache Airflow"; "Spark" is missing
    expect(score.breakdown.skills_alignment).toEqual({
      score: 67,
      matched_skills: ["Python", "Airflow"],
      missing_required_skills: ["Spark"],
    });
    expect(score.breakdown.experience_relevance).toEqual({ score: 100, notes: "Strong match" });
    expect(score.breakdown.content_quality.score).toBe(71);
    expect(score.breakdown.formatting_compliance).toBeNull();
    expect(score.top_3_improvements).toEqual(["Add dbt"]);
    expect(score.verdict).toBe("Solid.");
    expect(score.review_error).toBeNull();
  });

  it("still returns the computed scores when the model call fails", async () => {
    callGemini.mockRejectedValue(new Error("429 Quota exceeded"));

    const score = await scoreResume(finalResume, jdAnalysis, null, { baselineText });

    expect(score.overall_score).toBe(83);
    expect(score.review_error).toMatch(/429/);
    expect(score.verdict).toBeNull();
    expect(score.top_3_improvements).toEqual(["Add the missing JD keywords: dbt"]);
  });

  it("has no baseline score without the uploaded text", async () => {
    callGemini.mockResolvedValue({});
    const score = await scoreResume(finalResume, jdAnalysis, null, {});
    expect(score.baseline_score).toBeNull();
  });
});

describe("passLikelihood", () => {
  it.each([
    [95, "high"],
    [80, "high"],
    [65, "medium"],
    [20, "low"],
    [null, null],
  ])("%s -> %s", (score, expected) => {
    expect(passLikelihood(score)).toBe(expected);
  });
});

describe("rescoreResume", () => {
  it("recomputes keyword and skills coverage for an edited resume and keeps the written review", async () => {
    callGemini.mockResolvedValue({ content_quality: { score: 70, notes: "ok" }, verdict: "Solid." });
    const original = await scoreResume(finalResume, jdAnalysis, null, { baselineText });

    // The user undid the change that added Apache Airflow
    const edited = { ...finalResume, skills: [{ name: "Core Competencies", skills: ["Python"] }] };
    const live = rescoreResume(original, edited, jdAnalysis);

    expect(live.overall_score).toBeLessThan(original.overall_score);
    expect(live.breakdown.keyword_match.missing_keywords).toContain("Apache Airflow");
    expect(live.breakdown.content_quality).toEqual(original.breakdown.content_quality);
    expect(live.verdict).toBe("Solid.");
    expect(live.baseline_score).toBe(original.baseline_score);
    expect(rescoreResume(original, finalResume, jdAnalysis).overall_score).toBe(original.overall_score);
  });

  it("leaves scores from an older scoring method alone", () => {
    const old = { overall_score: 88, breakdown: {} };
    expect(rescoreResume(old, finalResume, jdAnalysis)).toBe(old);
  });
});
