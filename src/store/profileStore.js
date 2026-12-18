import { create } from "zustand";
import { browserProfileRepo } from "../utils/storage/browserRepos";

// Desktop app: Documents/ResRescue/profile.json. Web version: this browser's IndexedDB.
const repo = () => (typeof window !== "undefined" && window.electronAPI?.profile) || browserProfileRepo;

// Bump when the resume parser's output changes, so older parses aren't reused.
const PARSER_VERSION = "parser-v1";

// cyrb53: a fast 53-bit string hash. Only a cache key, so it needn't be cryptographic.
function hashText(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Identifies one exact resume text, for reusing its parse. */
export function parseCacheKey(text) {
  const clean = String(text ?? "").trim();
  return `${PARSER_VERSION}:${hashText(clean)}:${clean.length}`;
}

/** The saved profile's parsed resume, if `resumeText` is exactly the profile text. */
export function cachedParseFor(profile, resumeText) {
  if (!profile?.parsed || !resumeText) return null;
  return profile.parsed.key === parseCacheKey(resumeText) ? profile.parsed.resume : null;
}

/** The master career profile: the full resume text, saved once and reused for each application. */
export const useProfileStore = create((set, get) => ({
  profile: null, // { text, updatedAt, parsed } or null
  status: "idle", // idle | loading | ready | error
  error: null,

  async load() {
    if (get().status === "loading") return;
    set({ status: "loading", error: null });
    try {
      set({ profile: (await repo().get()) || null, status: "ready" });
    } catch (err) {
      set({ status: "error", error: err?.message || String(err) });
    }
  },

  /** Saves new profile text. Its cached parse is kept only if the text is unchanged. */
  async save(text) {
    const current = get().profile;
    const parsed = current?.parsed?.key === parseCacheKey(text) ? current.parsed : null;
    const profile = await repo().set({ text, parsed });
    set({ profile });
    return profile;
  },

  /** Remembers the parser's output for the profile text, so the next application skips parsing. */
  async cacheParse(resumeText, parsedResume) {
    const current = get().profile;
    if (!current || !parsedResume || current.text.trim() !== String(resumeText ?? "").trim()) return;
    const profile = await repo().set({ text: current.text, parsed: { key: parseCacheKey(current.text), resume: parsedResume } });
    set({ profile });
  },

  async clear() {
    await repo().clear();
    set({ profile: null });
  },
}));
