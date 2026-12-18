/**
 * Job applications on the tracker board. The desktop app stores them in Documents/ResRescue
 * (electron/applicationsStore.cjs); the browser version keeps them in localStorage.
 */

export const APPLICATION_STATUSES = [
  { id: "saved", label: "Saved", hint: "Tailored, not sent yet" },
  { id: "applied", label: "Applied", hint: "Application sent" },
  { id: "interview", label: "Interview", hint: "Talking to them" },
  { id: "offer", label: "Offer", hint: "Offer received" },
  { id: "closed", label: "Closed", hint: "Rejected, withdrawn or filled" },
];

export const isApplicationStatus = (value) => APPLICATION_STATUSES.some((s) => s.id === value);

// Pipeline outputs worth keeping (keep in step with RESULT_KEYS in electron/applicationsStore.cjs)
export const RESULT_KEYS = [
  "jdAnalysis",
  "parsedResume",
  "gapAnalysis",
  "finalResume",
  "atsScore",
  "keywordLock",
  "coverLetter",
  "interviewTips",
  "projectSuggestions",
  "errors",
];

/** The parts of a pipeline result the app shows later; the agents' intermediate outputs are dropped. */
export function compactResult(result) {
  if (!result || typeof result !== "object") return null;
  const compact = {};
  for (const key of RESULT_KEYS) {
    if (result[key] !== undefined && result[key] !== null) compact[key] = result[key];
  }
  if (!compact.finalResume && result.assembledResume) compact.finalResume = result.assembledResume;
  return compact;
}

/** Index fields for a new application, from a finished pipeline run. */
export function applicationFromResult(result, { jobUrl = "", jobDescription = "", template, mode } = {}) {
  const resume = result?.finalResume || result?.assembledResume;
  return {
    companyName: result?.jdAnalysis?.company_name || "Unknown company",
    jobTitle: result?.jdAnalysis?.job_title || resume?.contact?.jobTitle || "Untitled role",
    jobUrl,
    template,
    mode,
    score: result?.atsScore?.overall_score ?? null,
    baselineScore: result?.atsScore?.baseline_score ?? null,
    jobDescription,
    result: compactResult(result),
  };
}

/** Case-insensitive search over company, title and notes. */
export function matchesSearch(item, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  return [item.companyName, item.jobTitle, item.notes].some((field) => String(field || "").toLowerCase().includes(q));
}
