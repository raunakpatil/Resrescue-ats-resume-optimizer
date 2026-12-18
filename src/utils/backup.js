/**
 * Backup file for applications and the career profile: one JSON file the user downloads and can
 * restore later, in the web version (browser storage can be cleared) or on another computer.
 */
import { isApplicationStatus } from "./applications";

export const BACKUP_FORMAT = "resrescue-backup";
export const BACKUP_VERSION = 1;
const ID_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export function buildBackup({ applications, profile }) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    applications,
    profile: profile ? { text: profile.text, updatedAt: profile.updatedAt ?? null } : null,
  };
}

export const backupFileName = (date = new Date()) => `ResRescue-backup-${date.toISOString().slice(0, 10)}.json`;

/** The applications and profile in a backup file's text. Throws a readable error for anything else. */
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file isn't a ResRescue backup (it isn't JSON)");
  }
  if (!isObject(data) || data.format !== BACKUP_FORMAT) throw new Error("This file isn't a ResRescue backup");
  if (data.version > BACKUP_VERSION) throw new Error("This backup comes from a newer version of ResRescue");

  const applications = (Array.isArray(data.applications) ? data.applications : [])
    .filter((app) => isObject(app) && ID_PATTERN.test(app.id || "") && isObject(app.result))
    .map((app) => ({
      id: app.id,
      status: isApplicationStatus(app.status) ? app.status : "saved",
      createdAt: Number.isFinite(app.createdAt) ? app.createdAt : undefined,
      companyName: app.companyName,
      jobTitle: app.jobTitle,
      jobUrl: app.jobUrl,
      template: app.template,
      mode: app.mode,
      notes: app.notes,
      score: app.score,
      baselineScore: app.baselineScore,
      result: app.result,
      review: isObject(app.review) ? app.review : null,
      jobDescription: typeof app.jobDescription === "string" ? app.jobDescription : "",
    }));
  const profile = isObject(data.profile) && typeof data.profile.text === "string" && data.profile.text.trim() ? { text: data.profile.text } : null;
  return { applications, profile };
}
