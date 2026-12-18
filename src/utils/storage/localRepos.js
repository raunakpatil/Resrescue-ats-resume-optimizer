/**
 * Browser fallbacks for the desktop app's file storage (see electron/applicationsStore.cjs and
 * electron/profileStore.cjs), in localStorage. Same calls, same results.
 */
import { compactResult, isApplicationStatus } from "../applications";

const INDEX_KEY = "resrescue.applications";
const recordKey = (id) => `resrescue.application.${id}`;
const LEGACY_HISTORY_KEY = "ats_history"; // older versions' history, one big list
const PROFILE_KEY = "resrescue.profile";

// localStorage holds about 5 MB, so the browser keeps fewer applications than the desktop app.
export const MAX_LOCAL_APPLICATIONS = 60;

const TEXT_FIELDS = { companyName: 200, jobTitle: 300, jobUrl: 2000, template: 40, mode: 10, notes: 5000 };

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    throw new Error(
      err?.name === "QuotaExceededError" ? "The browser's storage is full. Delete some applications first." : err.message
    );
  }
};

const newId = () =>
  globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

const toScore = (value) => (Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : null);

function toIndexEntry(input, existing) {
  const entry = {
    id: existing ? existing.id : input.id,
    status: isApplicationStatus(input.status) ? input.status : existing ? existing.status : "saved",
    createdAt: existing ? existing.createdAt : Number.isFinite(input.createdAt) ? input.createdAt : Date.now(),
    updatedAt: Date.now(),
    score: input.score !== undefined ? toScore(input.score) : existing ? existing.score : null,
    baselineScore: input.baselineScore !== undefined ? toScore(input.baselineScore) : existing ? existing.baselineScore : null,
  };
  for (const [field, max] of Object.entries(TEXT_FIELDS)) {
    entry[field] =
      input[field] !== undefined ? String(input[field] ?? "").trim().slice(0, max) : existing ? existing[field] : "";
  }
  return entry;
}

function readIndex() {
  const stored = readJson(INDEX_KEY, null);
  if (stored && Array.isArray(stored.items)) return stored.items;

  // First run: import the old history list once
  const legacy = readJson(LEGACY_HISTORY_KEY, null);
  const items = [];
  if (Array.isArray(legacy)) {
    for (const old of legacy.slice(0, MAX_LOCAL_APPLICATIONS)) {
      if (!old || typeof old !== "object") continue;
      const id = typeof old.id === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(old.id) ? old.id : newId();
      const entry = toIndexEntry({
        id,
        createdAt: old.timestamp,
        companyName: old.companyName,
        jobTitle: old.jobTitle,
        template: old.selectedTemplate,
        score: old.atsScore?.overall_score,
        baselineScore: old.atsScore?.baseline_score,
      });
      entry.updatedAt = entry.createdAt;
      writeJson(recordKey(id), { result: compactResult(old), review: null, jobDescription: "" });
      items.push(entry);
    }
  }
  writeJson(INDEX_KEY, { version: 1, items });
  if (Array.isArray(legacy)) localStorage.removeItem(LEGACY_HISTORY_KEY);
  return items;
}

export const localApplicationsRepo = {
  async list() {
    return [...readIndex()].sort((a, b) => b.updatedAt - a.updatedAt);
  },

  async get(id) {
    const entry = readIndex().find((item) => item.id === id);
    if (!entry) return null;
    const details = readJson(recordKey(id), {});
    return { ...entry, result: details.result ?? null, review: details.review ?? null, jobDescription: details.jobDescription ?? "" };
  },

  async save(input) {
    const id = input.id ?? newId();
    const items = readIndex();
    const index = items.findIndex((item) => item.id === id);
    if (index === -1 && items.length >= MAX_LOCAL_APPLICATIONS) {
      throw new Error(`The browser version keeps up to ${MAX_LOCAL_APPLICATIONS} applications. Delete some to save more.`);
    }
    const existing = index === -1 ? {} : readJson(recordKey(id), {});
    const result = input.result !== undefined ? compactResult(input.result) : existing.result;
    if (!result) throw new Error("An application needs its results");
    writeJson(recordKey(id), {
      result,
      review: input.review !== undefined ? input.review : (existing.review ?? null),
      jobDescription: input.jobDescription !== undefined ? String(input.jobDescription).slice(0, 20000) : (existing.jobDescription ?? ""),
    });
    const entry = toIndexEntry({ ...input, id }, index === -1 ? null : items[index]);
    if (index === -1) items.push(entry);
    else items[index] = entry;
    writeJson(INDEX_KEY, { version: 1, items });
    return entry;
  },

  async update(id, patch) {
    if (patch.status !== undefined && !isApplicationStatus(patch.status)) throw new Error("Unknown status");
    const items = readIndex();
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Unknown application");
    const allowed = {};
    for (const field of ["status", ...Object.keys(TEXT_FIELDS)]) {
      if (patch[field] !== undefined) allowed[field] = patch[field];
    }
    items[index] = toIndexEntry(allowed, items[index]);
    writeJson(INDEX_KEY, { version: 1, items });
    return items[index];
  },

  async remove(ids) {
    const items = readIndex().filter((item) => !ids.includes(item.id));
    writeJson(INDEX_KEY, { version: 1, items });
    for (const id of ids) localStorage.removeItem(recordKey(id));
    return true;
  },
};

export const localProfileRepo = {
  async get() {
    const data = readJson(PROFILE_KEY, null);
    return data && typeof data.text === "string" ? { text: data.text, updatedAt: data.updatedAt ?? null, parsed: data.parsed ?? null } : null;
  },
  async set({ text, parsed = null }) {
    const clean = String(text ?? "").trim();
    if (!clean) throw new Error("The profile is empty");
    const profile = { text: clean, updatedAt: Date.now(), parsed: parsed && parsed.key && parsed.resume ? parsed : null };
    writeJson(PROFILE_KEY, profile);
    return profile;
  },
  async clear() {
    localStorage.removeItem(PROFILE_KEY);
    return true;
  },
};
