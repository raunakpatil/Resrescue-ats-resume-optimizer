/**
 * Storage for the web version, in IndexedDB: the same calls and results as the desktop app's file
 * storage (electron/applicationsStore.cjs and electron/profileStore.cjs). Like there, an
 * application is a small index entry plus a separate record with its resume and results, so moving
 * a card writes only the index entry.
 */
import { compactResult, isApplicationStatus } from "../applications";

const DB_NAME = "resrescue";
const DB_VERSION = 1;
const INDEX = "applicationIndex"; // index entries, keyed by id
const RECORDS = "applicationRecords"; // { id, result, review, jobDescription }
const KV = "keyValue"; // the profile, and housekeeping flags

export const MAX_BROWSER_APPLICATIONS = 500;

const TEXT_FIELDS = { companyName: 200, jobTitle: 300, jobUrl: 2000, template: 40, mode: 10, notes: 5000 };
const ID_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;

// Earlier browser builds kept everything in localStorage
const LEGACY = {
  history: "ats_history", // one big list (v1.x)
  index: "resrescue.applications",
  record: (id) => `resrescue.application.${id}`,
  profile: "resrescue.profile",
};

const request = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

let dbPromise = null;
function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(INDEX)) db.createObjectStore(INDEX, { keyPath: "id" });
      if (!db.objectStoreNames.contains(RECORDS)) db.createObjectStore(RECORDS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("Close other ResRescue tabs and try again"));
  }).then((db) => migrateFromLocalStorage(db).then(() => db));
  return dbPromise;
}

/** Runs `fn(stores)` in one transaction over `names`; resolves with fn's result once it commits. */
async function transaction(names, mode, fn) {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(names, mode);
    const stores = Object.fromEntries(names.map((name) => [name, tx.objectStore(name)]));
    let result;
    Promise.resolve(fn(stores)).then(
      (value) => {
        result = value;
      },
      (err) => {
        reject(err);
        try {
          tx.abort();
        } catch {
          // already finished
        }
      }
    );
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("The browser stopped saving"));
  });
}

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

const readJson = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
};

/** Moves applications and the profile from localStorage (older browser builds) into IndexedDB, once. */
async function migrateFromLocalStorage(db) {
  if (typeof localStorage === "undefined") return;
  const done = await request(db.transaction(KV).objectStore(KV).get("migratedFromLocalStorage"));
  if (done) return;

  const imports = [];
  const index = readJson(LEGACY.index);
  if (Array.isArray(index?.items)) {
    for (const entry of index.items) {
      if (!entry || !ID_PATTERN.test(entry.id || "")) continue;
      const record = readJson(LEGACY.record(entry.id)) || {};
      if (!record.result) continue;
      imports.push({ entry: toIndexEntry(entry), record: { id: entry.id, ...record } });
      imports.at(-1).entry.updatedAt = entry.updatedAt ?? entry.createdAt ?? Date.now();
    }
  }
  const history = readJson(LEGACY.history);
  if (Array.isArray(history)) {
    for (const old of history) {
      if (!old || typeof old !== "object") continue;
      const id = ID_PATTERN.test(old.id || "") ? old.id : newId();
      if (imports.some((item) => item.entry.id === id)) continue;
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
      imports.push({ entry, record: { id, result: compactResult(old), review: null, jobDescription: "" } });
    }
  }
  const profile = readJson(LEGACY.profile);

  await new Promise((resolve, reject) => {
    const tx = db.transaction([INDEX, RECORDS, KV], "readwrite");
    for (const { entry, record } of imports.slice(0, MAX_BROWSER_APPLICATIONS)) {
      tx.objectStore(INDEX).put(entry);
      tx.objectStore(RECORDS).put(record);
    }
    if (profile && typeof profile.text === "string" && profile.text.trim()) {
      tx.objectStore(KV).put({ text: profile.text, updatedAt: profile.updatedAt ?? Date.now(), parsed: profile.parsed ?? null }, "profile");
    }
    tx.objectStore(KV).put(true, "migratedFromLocalStorage");
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });

  // Only after IndexedDB has it all
  for (const { entry } of imports) localStorage.removeItem(LEGACY.record(entry.id));
  [LEGACY.index, LEGACY.history, LEGACY.profile].forEach((key) => localStorage.removeItem(key));
}

export const browserApplicationsRepo = {
  async list() {
    const items = await transaction([INDEX], "readonly", ({ [INDEX]: index }) => request(index.getAll()));
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  },

  async get(id) {
    if (!ID_PATTERN.test(id || "")) throw new Error("Unknown application");
    const [entry, record] = await transaction([INDEX, RECORDS], "readonly", (stores) =>
      Promise.all([request(stores[INDEX].get(id)), request(stores[RECORDS].get(id))])
    );
    if (!entry) return null;
    return { ...entry, result: record?.result ?? null, review: record?.review ?? null, jobDescription: record?.jobDescription ?? "" };
  },

  async save(input) {
    const id = input.id ?? newId();
    if (!ID_PATTERN.test(id)) throw new Error("Unknown application");
    return await transaction([INDEX, RECORDS], "readwrite", async (stores) => {
      const [existing, count, existingRecord] = await Promise.all([
        request(stores[INDEX].get(id)),
        request(stores[INDEX].count()),
        request(stores[RECORDS].get(id)),
      ]);
      if (!existing && count >= MAX_BROWSER_APPLICATIONS) {
        throw new Error(`You have ${MAX_BROWSER_APPLICATIONS} saved applications. Delete some to save more.`);
      }
      const result = input.result !== undefined ? compactResult(input.result) : existingRecord?.result;
      if (!result) throw new Error("An application needs its results");
      const entry = toIndexEntry({ ...input, id }, existing || null);
      stores[RECORDS].put({
        id,
        result,
        review: input.review !== undefined ? input.review : (existingRecord?.review ?? null),
        jobDescription:
          input.jobDescription !== undefined ? String(input.jobDescription).slice(0, 20000) : (existingRecord?.jobDescription ?? ""),
      });
      stores[INDEX].put(entry);
      return entry;
    });
  },

  async update(id, patch) {
    if (patch.status !== undefined && !isApplicationStatus(patch.status)) throw new Error("Unknown status");
    return await transaction([INDEX], "readwrite", async ({ [INDEX]: index }) => {
      const existing = await request(index.get(id));
      if (!existing) throw new Error("Unknown application");
      const allowed = {};
      for (const field of ["status", ...Object.keys(TEXT_FIELDS)]) {
        if (patch[field] !== undefined) allowed[field] = patch[field];
      }
      const entry = toIndexEntry(allowed, existing);
      index.put(entry);
      return entry;
    });
  },

  async remove(ids) {
    await transaction([INDEX, RECORDS], "readwrite", (stores) => {
      for (const id of ids) {
        stores[INDEX].delete(id);
        stores[RECORDS].delete(id);
      }
    });
    return true;
  },
};

export const browserProfileRepo = {
  async get() {
    const profile = await transaction([KV], "readonly", ({ [KV]: kv }) => request(kv.get("profile")));
    return profile && typeof profile.text === "string" ? profile : null;
  },
  async set({ text, parsed = null }) {
    const clean = String(text ?? "").trim();
    if (!clean) throw new Error("The profile is empty");
    const profile = { text: clean, updatedAt: Date.now(), parsed: parsed && parsed.key && parsed.resume ? parsed : null };
    await transaction([KV], "readwrite", ({ [KV]: kv }) => {
      kv.put(profile, "profile");
    });
    return profile;
  },
  async clear() {
    await transaction([KV], "readwrite", ({ [KV]: kv }) => {
      kv.delete("profile");
    });
    return true;
  },
};

/** For tests: forget the open connection (fake-indexeddb is reset between tests). */
export function resetBrowserDbForTests() {
  dbPromise = null;
}
