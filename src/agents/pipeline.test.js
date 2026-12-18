// End-to-end run of all pipeline steps against the scripted fake Gemini client.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { runOptimizationPipeline } from "./orchestrator";
import { initGemini, configureGeminiClient } from "../utils/geminiClient";
import { createFakeGeminiClient, FAKE_JD_ANALYSIS } from "../test/fakeGemini";
import { isAbortError } from "../utils/rateLimit";
import { SAMPLE_JD, SAMPLE_RESUME } from "../utils/sampleData";

let fake;

function useFake(options) {
  fake = createFakeGeminiClient(options);
  configureGeminiClient({ clientFactory: () => fake.client, requestSpacingMs: 0 });
  initGemini("fake-key");
}

beforeEach(() => {
  // The sample resume links a GitHub profile; keep the scraper off the network.
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("runOptimizationPipeline (God mode)", () => {
  it("runs every agent, in parallel where possible, and keeps God mode's keywords", async () => {
    useFake({ latencyMs: 5, qaDropsCoreCompetencies: true });
    const events = [];
    const result = await runOptimizationPipeline(SAMPLE_JD, SAMPLE_RESUME, "god", (id, _n, status, pct) =>
      events.push({ id, status, pct })
    );

    expect(result.errors).toEqual([]);
    expect(fake.stats.maxInFlight).toBeGreaterThan(1); // independent agents overlapped
    expect(new Set(fake.stats.agents)).toEqual(
      new Set([
        "jdAnalyzer",
        "resumeParser",
        "gapAnalyzer",
        "projectSuggestions",
        "summaryWriter",
        "experienceRewriter",
        "projectsRewriter",
        "skillsCurator",
        "pageFitter",
        "qaAgent",
        "atsReview",
        "coverLetter",
        "interviewTips",
      ])
    );

    // QA dropped the Core Competencies block; the keyword lock put the terms back.
    const final = result.finalResume;
    expect(final.skills[0].name).toBe("Core Competencies");
    expect(result.keywordLock.restored.map((r) => r.stage)).toEqual(["QA Review"]);
    expect(final.contact.jobTitle).toBe(FAKE_JD_ANALYSIS.job_title);

    // Computed scores: every JD keyword is in the final resume; the upload had 13 of 21 weighted points.
    expect(result.atsScore.overall_score).toBe(100);
    expect(result.atsScore.baseline_score).toBe(62);

    // The parsed resume is left as uploaded (the header title lives on a copy).
    expect(result.parsedResume.contact.jobTitle).toBeUndefined();

    // Progress only rises, ends at 100, and the bonus card (cover letter + interview tips) completes.
    const percents = events.map((e) => e.pct);
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
    expect(percents.at(-1)).toBe(100);
    expect(events.filter((e) => e.id === "extras").at(-1).status).toBe("complete");
  });
});

describe("runOptimizationPipeline (Pro mode)", () => {
  it("doesn't lock keywords or force a Core Competencies block", async () => {
    useFake();
    const result = await runOptimizationPipeline(SAMPLE_JD, SAMPLE_RESUME, "pro", () => {});
    expect(result.errors).toEqual([]);
    expect(result.keywordLock).toBeNull();
    expect(result.finalResume.skills[0].name).toBe("Technical");
  });
});

describe("runOptimizationPipeline (cancel)", () => {
  it("stops sending requests once cancelled", async () => {
    useFake({ latencyMs: 20 });
    const controller = new AbortController();
    const run = runOptimizationPipeline(SAMPLE_JD, SAMPLE_RESUME, "god", () => {}, { signal: controller.signal });

    await new Promise((r) => setTimeout(r, 5)); // first requests are in flight
    controller.abort();
    await expect(run).rejects.toSatisfy(isAbortError);

    const sent = fake.stats.requests;
    await new Promise((r) => setTimeout(r, 60));
    expect(fake.stats.requests).toBe(sent);
    expect(sent).toBeLessThan(5);
  });
});
