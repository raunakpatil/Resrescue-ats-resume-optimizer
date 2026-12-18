import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";

const require = createRequire(import.meta.url);
const { createApplicationsStore, compactResult, MAX_APPLICATIONS } = require("./applicationsStore.cjs");
const { createProfileStore } = require("./profileStore.cjs");

let root;
let appsDir;
let legacyFile;
const store = () =>
  createApplicationsStore({ getDir: () => appsDir, getLegacyHistoryFile: () => legacyFile });

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "resrescue-apps-"));
  appsDir = path.join(root, "applications");
  legacyFile = path.join(root, "resume-history.json");
});
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

const result = (title = "Engineer") => ({
  jdAnalysis: { job_title: title, company_name: "Acme" },
  parsedResume: { contact: { name: "Jane" } },
  finalResume: { contact: { name: "Jane", jobTitle: title }, summary: "Hi" },
  atsScore: { overall_score: 91, baseline_score: 40 },
  optimizedExperience: [{ exp_id: "exp_1", optimized_bullets: ["x"] }],
  githubData: { repos: [] },
});

describe("applications store", () => {
  it("saves an application, lists its summary, and reads the full record back", () => {
    const apps = store();
    const entry = apps.save({
      companyName: "Acme",
      jobTitle: "Engineer",
      jobUrl: "https://example.com/job",
      template: "classic",
      mode: "god",
      score: 91,
      result: result(),
      jobDescription: "Build things",
    });

    expect(entry).toMatchObject({ companyName: "Acme", jobTitle: "Engineer", status: "saved", score: 91 });
    expect(apps.list()).toEqual([entry]);

    const full = apps.get(entry.id);
    expect(full.result.finalResume.summary).toBe("Hi");
    expect(full.jobDescription).toBe("Build things");
    // Intermediate agent outputs aren't kept
    expect(full.result.optimizedExperience).toBeUndefined();
    expect(full.result.githubData).toBeUndefined();
  });

  it("moves a card by rewriting only the index", () => {
    const apps = store();
    const { id } = apps.save({ companyName: "Acme", result: result() });
    const recordPath = path.join(appsDir, `${id}.json`);
    const before = fs.statSync(recordPath).mtimeMs;
    const recordJson = fs.readFileSync(recordPath, "utf-8");

    const moved = apps.update(id, { status: "interview", notes: "Call on Monday" });
    expect(moved).toMatchObject({ status: "interview", notes: "Call on Monday", companyName: "Acme" });
    expect(apps.list()[0].status).toBe("interview");
    expect(fs.readFileSync(recordPath, "utf-8")).toBe(recordJson);
    expect(fs.statSync(recordPath).mtimeMs).toBe(before);
  });

  it("saves resume edits into the existing application", () => {
    const apps = store();
    const { id, createdAt } = apps.save({ companyName: "Acme", result: result(), jobDescription: "Build things" });
    apps.update(id, { status: "applied" });
    // Only the review and score change: the results and job description stay
    apps.save({ id, review: { summary: { choice: "original" } }, score: 88 });

    const full = apps.get(id);
    expect(full.review).toEqual({ summary: { choice: "original" } });
    expect(full.result.finalResume.summary).toBe("Hi");
    expect(full.jobDescription).toBe("Build things");
    expect(full).toMatchObject({ status: "applied", score: 88, createdAt, companyName: "Acme" });
    expect(apps.list()).toHaveLength(1);
  });

  it("rejects unknown statuses, unsafe ids and unknown fields", () => {
    const apps = store();
    const { id } = apps.save({ companyName: "Acme", result: result() });
    expect(() => apps.update(id, { status: "hired!" })).toThrow(/status/);
    expect(() => apps.get("../../secrets")).toThrow(/Unknown application/);
    expect(() => apps.remove(["..\\evil"])).toThrow(/Unknown application/);
    expect(() => apps.save({ id: "../../x", result: result() })).toThrow(/Unknown application/);
    expect(() => apps.save({ companyName: "No result" })).toThrow(/results/);

    const updated = apps.update(id, { createdAt: 1, id: "other", companyName: "x".repeat(500) });
    expect(updated.id).toBe(id);
    expect(updated.createdAt).not.toBe(1);
    expect(updated.companyName).toHaveLength(200);
  });

  it("deletes applications and their files", () => {
    const apps = store();
    const a = apps.save({ companyName: "A", result: result() });
    const b = apps.save({ companyName: "B", result: result() });
    apps.remove([a.id]);
    expect(apps.list().map((item) => item.id)).toEqual([b.id]);
    expect(fs.existsSync(path.join(appsDir, `${a.id}.json`))).toBe(false);
    expect(apps.get(a.id)).toBeNull();
  });

  it("stops at the application limit", () => {
    const apps = store();
    const items = Array.from({ length: MAX_APPLICATIONS }, (_, i) => ({
      id: `app-${String(i).padStart(4, "0")}`,
      status: "saved",
      createdAt: 1,
      updatedAt: 1,
      companyName: "Acme",
    }));
    fs.mkdirSync(appsDir, { recursive: true });
    fs.writeFileSync(path.join(appsDir, "index.json"), JSON.stringify({ version: 1, items }));
    expect(() => apps.save({ companyName: "One more", result: result() })).toThrow(/Delete some/);
    // Updating an existing one still works at the limit
    expect(() => apps.save({ id: "app-0001" })).toThrow(/results/); // no record file yet
    expect(apps.save({ id: "app-0001", result: result() }).id).toBe("app-0001");
  });

  it("imports the old single-file history once and keeps it as a backup", () => {
    fs.mkdirSync(root, { recursive: true });
    const old = [
      { id: "1700000000000abcde", timestamp: 1700000000000, jobTitle: "Engineer", companyName: "Acme", selectedTemplate: "classic", ...result() },
      { id: "bad id/../", timestamp: 1690000000000, jobTitle: "Analyst", companyName: "Globex", ...result("Analyst") },
    ];
    fs.writeFileSync(legacyFile, JSON.stringify(old));

    const apps = store();
    const list = apps.list();
    expect(list.map((item) => item.companyName).sort()).toEqual(["Acme", "Globex"]);
    expect(list.find((item) => item.companyName === "Acme")).toMatchObject({
      id: "1700000000000abcde",
      status: "saved",
      createdAt: 1700000000000,
      updatedAt: 1700000000000,
      score: 91,
      baselineScore: 40,
      template: "classic",
    });
    expect(list.find((item) => item.companyName === "Globex").id).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(apps.get("1700000000000abcde").result.finalResume.summary).toBe("Hi");

    expect(fs.existsSync(legacyFile)).toBe(false);
    expect(fs.existsSync(path.join(root, "resume-history.migrated.json"))).toBe(true);
    expect(store().list()).toHaveLength(2); // not imported twice
  });

  it("leaves an unreadable old history file alone", () => {
    fs.writeFileSync(legacyFile, "{not json");
    expect(store().list()).toEqual([]);
    expect(fs.readFileSync(legacyFile, "utf-8")).toBe("{not json");
  });
});

describe("compactResult", () => {
  it("falls back to the assembled resume when QA produced none", () => {
    expect(compactResult({ assembledResume: { summary: "A" } }).finalResume).toEqual({ summary: "A" });
    expect(compactResult(null)).toBeNull();
  });
});

describe("profile store", () => {
  it("saves the profile text with its parsed version and clears it", () => {
    const file = path.join(root, "profile.json");
    const profile = createProfileStore({ getFilePath: () => file });
    expect(profile.get()).toBeNull();

    const saved = profile.set({ text: "  Jane Doe\nEngineer  ", parsed: { key: "v1:abc", resume: { summary: "x" } } });
    expect(saved).toMatchObject({ text: "Jane Doe\nEngineer", parsed: { key: "v1:abc", resume: { summary: "x" } } });
    expect(profile.get()).toEqual(saved);

    expect(profile.set({ text: "New text", parsed: "junk" }).parsed).toBeNull();
    expect(() => profile.set({ text: "   " })).toThrow(/empty/);
    expect(() => profile.set("text")).toThrow(/Invalid/);

    profile.clear();
    expect(profile.get()).toBeNull();
  });
});
