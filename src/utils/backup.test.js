import { describe, it, expect } from "vitest";
import { buildBackup, parseBackup, backupFileName } from "./backup";

const app = {
  id: "app-123456",
  status: "interview",
  createdAt: 1700000000000,
  companyName: "Acme",
  jobTitle: "Engineer",
  notes: "Call Monday",
  score: 90,
  result: { finalResume: { summary: "Hi" } },
  review: { version: 1, roles: [], projects: [] },
  jobDescription: "Build",
};

describe("backup files", () => {
  it("round-trips applications and the profile", () => {
    const text = JSON.stringify(buildBackup({ applications: [app], profile: { text: "My career", updatedAt: 1, parsed: { key: "k" } } }));
    const { applications, profile } = parseBackup(text);
    expect(applications).toEqual([expect.objectContaining({ id: "app-123456", status: "interview", notes: "Call Monday", jobDescription: "Build" })]);
    expect(profile).toEqual({ text: "My career" }); // the cached parse isn't carried over
  });

  it("skips entries it can't restore and keeps unknown statuses out", () => {
    const text = JSON.stringify(
      buildBackup({
        applications: [app, { ...app, id: "../x" }, { ...app, id: "app-999999", result: null }, { ...app, id: "app-777777", status: "hired" }],
        profile: null,
      })
    );
    const { applications, profile } = parseBackup(text);
    expect(applications.map((a) => [a.id, a.status])).toEqual([
      ["app-123456", "interview"],
      ["app-777777", "saved"],
    ]);
    expect(profile).toBeNull();
  });

  it("refuses other files with a readable message", () => {
    expect(() => parseBackup("not json")).toThrow(/isn't a ResRescue backup/);
    expect(() => parseBackup(JSON.stringify({ hello: 1 }))).toThrow(/isn't a ResRescue backup/);
    expect(() => parseBackup(JSON.stringify({ format: "resrescue-backup", version: 99 }))).toThrow(/newer version/);
  });

  it("names the file by date", () => {
    expect(backupFileName(new Date("2026-12-18T10:00:00Z"))).toBe("ResRescue-backup-2026-12-18.json");
  });
});
