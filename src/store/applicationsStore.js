import { create } from "zustand";
import { browserApplicationsRepo } from "../utils/storage/browserRepos";
import { buildBackup, parseBackup } from "../utils/backup";

// Desktop app: files in Documents/ResRescue. Web version: this browser's IndexedDB.
const repo = () => (typeof window !== "undefined" && window.electronAPI?.applications) || browserApplicationsRepo;

// Ask the browser not to clear the web version's storage when space runs low (no-op in the desktop app)
const keepBrowserStorage = () => {
  if (typeof window !== "undefined" && !window.electronAPI) navigator.storage?.persist?.().catch(() => {});
};

const upsert = (items, entry) => [entry, ...items.filter((item) => item.id !== entry.id)];

/** The tracker board's list (index entries only; an application's results load when it's opened). */
export const useApplicationsStore = create((set, get) => ({
  items: [],
  status: "idle", // idle | loading | ready | error
  error: null,

  async load() {
    if (get().status === "loading") return;
    set({ status: "loading", error: null });
    try {
      const items = await repo().list();
      set({ items: Array.isArray(items) ? items : [], status: "ready" });
    } catch (err) {
      set({ status: "error", error: err?.message || String(err) });
    }
  },

  /** Saves a new application and puts it first on the board. */
  async create(input) {
    const entry = await repo().save(input);
    keepBrowserStorage();
    set((s) => ({ items: upsert(s.items, entry) }));
    return entry;
  },

  /** Saves an existing application's review (and score); its results stay as stored. */
  async saveDetails(id, details) {
    const entry = await repo().save({ ...details, id });
    set((s) => ({ items: upsert(s.items, entry) }));
    return entry;
  },

  /** Changes status, notes and other index fields. Updates the board at once and undoes it on failure. */
  async update(id, patch) {
    const before = get().items;
    set({ items: before.map((item) => (item.id === id ? { ...item, ...patch } : item)) });
    try {
      const entry = await repo().update(id, patch);
      set((s) => ({ items: s.items.map((item) => (item.id === id ? entry : item)) }));
      return entry;
    } catch (err) {
      set({ items: before });
      throw err;
    }
  },

  async remove(ids) {
    await repo().remove(ids);
    set((s) => ({ items: s.items.filter((item) => !ids.includes(item.id)) }));
  },

  /** One application with its results and review. */
  get: (id) => repo().get(id),

  /** Every application in full, plus the profile, as a backup object. */
  async exportBackup(profile) {
    const ids = get().items.map((item) => item.id);
    const applications = [];
    for (const id of ids) {
      const record = await repo().get(id);
      if (record) applications.push(record);
    }
    return buildBackup({ applications, profile });
  },

  /**
   * Adds the backup's applications that aren't here yet (same id = already here).
   * Returns { added, skipped, profile } where profile is the backup's profile, for the caller to keep or not.
   */
  async importBackup(text) {
    const backup = parseBackup(text);
    const have = new Set(get().items.map((item) => item.id));
    let added = 0;
    let skipped = 0;
    for (const app of backup.applications) {
      if (have.has(app.id)) {
        skipped++;
        continue;
      }
      const entry = await repo().save(app);
      set((s) => ({ items: upsert(s.items, entry) }));
      added++;
    }
    if (added > 0) keepBrowserStorage();
    return { added, skipped, profile: backup.profile };
  },
}));
