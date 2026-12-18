import { create } from "zustand";
import { localApplicationsRepo } from "../utils/storage/localRepos";

const repo = () => (typeof window !== "undefined" && window.electronAPI?.applications) || localApplicationsRepo;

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
}));
