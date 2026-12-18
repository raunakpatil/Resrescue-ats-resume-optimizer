import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, it, expect, beforeEach } from "vitest";
import { browserApplicationsRepo as apps, browserProfileRepo as profile, resetBrowserDbForTests, MAX_BROWSER_APPLICATIONS } from "./browserRepos";

// A minimal localStorage for Node, to test the move from older browser builds
const makeLocalStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    keys: () => [...data.keys()],
  };
};

const result = (summary = "Hi") => ({
  jdAnalysis: { job_title: "Engineer" },
  finalResume: { contact: { name: "Jane" }, summary },
  optimizedExperience: [{ exp_id: "exp_1" }],
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory(); // a fresh, empty database for each test
  globalThis.localStorage = makeLocalStorage();
  resetBrowserDbForTests();
});

describe("browser applications storage (IndexedDB)", () => {
  it("saves, lists, reads back, moves and deletes applications", async () => {
    const entry = await apps.save({ companyName: "Acme", jobTitle: "Engineer", score: 90, result: result(), jobDescription: "Build" });
    expect(entry).toMatchObject({ companyName: "Acme", status: "saved", score: 90 });
    expect(await apps.list()).toEqual([entry]);

    const full = await apps.get(entry.id);
    expect(full.result.finalResume.summary).toBe("Hi");
    expect(full.result.optimizedExperience).toBeUndefined(); // agents' drafts aren't kept
    expect(full.jobDescription).toBe("Build");

    const moved = await apps.update(entry.id, { status: "offer", notes: "Yes!" });
    expect(moved).toMatchObject({ status: "offer", notes: "Yes!", companyName: "Acme" });

    // A review save keeps the results and job description
    await apps.save({ id: entry.id, review: { summary: { choice: "original" } }, score: 85 });
    const edited = await apps.get(entry.id);
    expect(edited).toMatchObject({ status: "offer", score: 85, jobDescription: "Build", review: { summary: { choice: "original" } } });
    expect(edited.result.finalResume.summary).toBe("Hi");

    await apps.remove([entry.id]);
    expect(await apps.list()).toEqual([]);
    expect(await apps.get(entry.id)).toBeNull();
  });

  it("rejects unknown statuses, unsafe ids and applications without results", async () => {
    const { id } = await apps.save({ companyName: "Acme", result: result() });
    await expect(apps.update(id, { status: "hired!" })).rejects.toThrow(/status/);
    await expect(apps.get("../../x")).rejects.toThrow(/Unknown application/);
    await expect(apps.save({ companyName: "No result" })).rejects.toThrow(/results/);
    await expect(apps.update("missing-id-123", { status: "applied" })).rejects.toThrow(/Unknown application/);
    expect(await apps.list()).toHaveLength(1); // the failed saves left nothing behind
  });

  it("stops at the application limit", async () => {
    for (let i = 0; i < MAX_BROWSER_APPLICATIONS; i++) await apps.save({ id: `app-${String(i).padStart(4, "0")}`, result: result() });
    await expect(apps.save({ result: result() })).rejects.toThrow(/Delete some/);
    expect((await apps.save({ id: "app-0001", result: result("Updated") })).id).toBe("app-0001");
  }, 30000);

  it("moves applications and the profile from localStorage once, then clears it", async () => {
    globalThis.localStorage = makeLocalStorage({
      ats_history: JSON.stringify([{ id: "1700000000000abcde", timestamp: 1700000000000, companyName: "Old Co", jobTitle: "Analyst", atsScore: { overall_score: 70 }, ...result("Old") }]),
      "resrescue.applications": JSON.stringify({ version: 1, items: [{ id: "phase5-app-1", status: "interview", createdAt: 1, updatedAt: 2, companyName: "New Co" }] }),
      "resrescue.application.phase5-app-1": JSON.stringify({ result: result("New"), review: null, jobDescription: "JD" }),
      "resrescue.profile": JSON.stringify({ text: "My whole career", updatedAt: 5, parsed: null }),
    });

    const list = await apps.list();
    expect(list.map((i) => [i.companyName, i.status]).sort()).toEqual([["New Co", "interview"], ["Old Co", "saved"]]);
    expect((await apps.get("1700000000000abcde")).result.finalResume.summary).toBe("Old");
    expect((await apps.get("phase5-app-1")).jobDescription).toBe("JD");
    expect((await profile.get()).text).toBe("My whole career");
    expect(globalThis.localStorage.keys()).toEqual([]);

    resetBrowserDbForTests(); // reopening doesn't import again
    expect(await apps.list()).toHaveLength(2);
  });
});

describe("browser profile storage", () => {
  it("saves, reads and clears the profile", async () => {
    expect(await profile.get()).toBeNull();
    const saved = await profile.set({ text: "  Jane\nEngineer ", parsed: { key: "k", resume: { summary: "s" } } });
    expect(saved).toMatchObject({ text: "Jane\nEngineer", parsed: { key: "k" } });
    expect(await profile.get()).toEqual(saved);
    await expect(profile.set({ text: " " })).rejects.toThrow(/empty/);
    await profile.clear();
    expect(await profile.get()).toBeNull();
  });
});
