import { create } from "zustand";

/**
 * The current session: wizard step, inputs, the latest result and the user's edits to it,
 * and the Gemini API key. Components read single fields with selectors (useAppStore((s) => s.x)),
 * so typing in one field doesn't re-render the whole app.
 */

// Older versions kept the API key here in plain text; the desktop app now stores it encrypted.
const LEGACY_API_KEY = "ats_api_key";
const secureKeyStore = () => (typeof window !== "undefined" ? window.electronAPI?.apiKey : undefined);

function readLocalKey() {
  try {
    return localStorage.getItem(LEGACY_API_KEY) || "";
  } catch {
    return "";
  }
}

// Web version, "remember" unticked: the key lives in sessionStorage, gone when the tab closes
function readSessionKey() {
  try {
    return sessionStorage.getItem(LEGACY_API_KEY) || "";
  } catch {
    return "";
  }
}

function writeKey(storage, key) {
  try {
    const target = storage === "session" ? sessionStorage : localStorage;
    const other = storage === "session" ? localStorage : sessionStorage;
    if (key) target.setItem(LEGACY_API_KEY, key);
    else target.removeItem(LEGACY_API_KEY);
    other.removeItem(LEGACY_API_KEY);
  } catch {
    // storage unavailable: the key lasts for this session
  }
}

const SESSION = {
  currentStep: 1,
  screen: "wizard", // "wizard" | "applications" | "profile"
  jobDescription: "",
  jobUrl: "",
  resumeText: "",
  optimizationMode: "god", // "god" | "pro"
  pipelineResult: null,
  review: null, // the user's accept / reject / edit choices (see utils/resumeReview.js)
  applicationId: null, // the saved application the result belongs to
};

export const useAppStore = create((set, get) => ({
  ...SESSION,
  apiKey: secureKeyStore() ? "" : readLocalKey() || readSessionKey(),
  // "secure": encrypted by the desktop app; "local": this browser; "session": this tab only; "pending": loading
  keyStorage: secureKeyStore() ? "pending" : !readLocalKey() && readSessionKey() ? "session" : "local",

  async loadApiKey() {
    const store = secureKeyStore();
    if (!store || get().keyStorage !== "pending") return;
    let storage = "local";
    let key = "";
    try {
      const saved = await store.get();
      const legacy = readLocalKey();
      if (saved.available) {
        storage = "secure";
        key = saved.key || "";
        if (!key && legacy) {
          await store.set(legacy); // move a plain-text key from an older version into encrypted storage
          key = legacy;
        }
        if (legacy) localStorage.removeItem(LEGACY_API_KEY);
      } else {
        key = legacy; // this system can't encrypt: keep the previous behaviour
      }
    } catch (err) {
      console.error("Could not load the saved API key:", err);
    }
    set({ apiKey: key, keyStorage: storage });
  },

  setApiKey(key) {
    set({ apiKey: key });
    const storage = get().keyStorage;
    if (storage === "secure") {
      secureKeyStore()
        .set(key)
        .catch((err) => console.error("Could not save the API key:", err));
    } else {
      writeKey(storage, key);
    }
  },

  /** Web version: keep the key in this browser ("local") or only until the tab closes ("session"). */
  setKeyRemembered(remember) {
    const storage = get().keyStorage;
    if (storage !== "local" && storage !== "session") return;
    const next = remember ? "local" : "session";
    writeKey(next, get().apiKey);
    set({ keyStorage: next });
  },

  /** Removes the saved key from this computer or browser. */
  async forgetApiKey() {
    const storage = get().keyStorage;
    if (storage === "secure") await secureKeyStore().clear();
    else writeKey(storage, "");
    set({ apiKey: "" });
  },

  setStep: (currentStep) => set({ currentStep, screen: "wizard" }),
  setScreen: (screen) => set({ screen }),
  setJD: (jobDescription) => set({ jobDescription }),
  setJobUrl: (jobUrl) => set({ jobUrl }),
  setResume: (resumeText) => set({ resumeText }),
  setOptimizationMode: (optimizationMode) => set({ optimizationMode }),

  /** Shows a result on the results step: a fresh run, or an application opened from the board. */
  showResults({ result, review = null, applicationId = null, jobUrl, jobDescription, optimizationMode }) {
    set({
      pipelineResult: result,
      review,
      applicationId,
      ...(jobUrl !== undefined && { jobUrl }),
      ...(jobDescription !== undefined && { jobDescription }),
      ...(optimizationMode === "god" || optimizationMode === "pro" ? { optimizationMode } : {}),
      currentStep: 5,
      screen: "wizard",
    });
  },
  setReview: (review) => set({ review }),

  /** Back to the start; the API key stays. */
  reset: () => set({ ...SESSION }),
  /** Same resume, new job: back to the inputs step with the job fields cleared. */
  resetForNewJD: () =>
    set({
      jobDescription: "",
      jobUrl: "",
      pipelineResult: null,
      review: null,
      applicationId: null,
      currentStep: 2,
      screen: "wizard",
    }),
}));
