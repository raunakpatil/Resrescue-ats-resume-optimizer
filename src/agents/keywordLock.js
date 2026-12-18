/**
 * God mode keyword injection and locking.
 *
 * God mode puts the JD's exact keywords into a "Core Competencies" skills category. Later agents
 * (page fitter, QA) rewrite the whole resume and can drop or "deduplicate" those terms, so in God
 * mode the keywords visible after assembly are locked: the agents are told to keep them, and
 * restoreLockedKeywords() puts back anything that still went missing.
 */
import { createResumeMatcher, dedupeKeywords, CORE_COMPETENCIES_RE } from "../utils/keywordMatcher";

export const CORE_COMPETENCIES = "Core Competencies";

// Parser object-shape groups kept when converting to categories ("soft" is left out on purpose).
const OBJECT_SKILL_GROUPS = [
  ["technical", "Technical"],
  ["frameworks", "Frameworks"],
  ["languages", "Languages"],
  ["tools", "Tools"],
  ["platforms", "Platforms"],
  ["other", "Other"],
];

const toList = (value) => {
  if (Array.isArray(value)) return value.filter((s) => typeof s === "string" && s.trim());
  if (typeof value === "string" && value.trim()) return [value];
  return [];
};

/**
 * Skills as an array of { name, skills } categories (copies), whatever shape they arrived in.
 * The PDF templates print categories, so loose strings become a "Skills" category and the parser's
 * object shape becomes one category per group instead of being dropped.
 */
export function normalizeSkills(skills) {
  if (!skills) return [];
  if (Array.isArray(skills)) {
    const categories = [];
    const loose = [];
    for (const item of skills) {
      if (typeof item === "string") {
        if (item.trim()) loose.push(item);
      } else if (item && typeof item === "object" && !Array.isArray(item)) {
        categories.push({ ...item, name: typeof item.name === "string" ? item.name : "", skills: toList(item.skills) });
      }
    }
    if (loose.length > 0) categories.push({ name: "Skills", skills: loose });
    return categories;
  }
  if (typeof skills === "object") {
    return OBJECT_SKILL_GROUPS.filter(([key]) => toList(skills[key]).length > 0).map(([key, label]) => ({
      name: label,
      skills: [...toList(skills[key])],
    }));
  }
  return [];
}

/** God mode assembly: a fresh Core Competencies category with `terms`, first, replacing any old one. */
export function withCoreCompetencies(skills, terms) {
  const rest = normalizeSkills(skills).filter((cat) => !CORE_COMPETENCIES_RE.test(cat.name));
  return [{ name: CORE_COMPETENCIES, skills: [...new Set(terms)] }, ...rest];
}

/** Adds `terms` to the existing Core Competencies category, or creates it first in the list. */
export function addToCoreCompetencies(skills, terms) {
  const categories = normalizeSkills(skills);
  const core = categories.find((cat) => CORE_COMPETENCIES_RE.test(cat.name));
  if (core) {
    core.skills = [...new Set([...core.skills, ...terms])];
    return categories;
  }
  return [{ name: CORE_COMPETENCIES, skills: [...new Set(terms)] }, ...categories];
}

/** The JD keywords visible in the assembled resume, plus the header title, to hold in place. */
export function buildKeywordLock(resume, keywords, targetTitle) {
  const matcher = createResumeMatcher(resume);
  return {
    locked: dedupeKeywords(keywords)
      .map((k) => k.term)
      .filter((term) => matcher.has(term)),
    targetTitle: targetTitle || null,
    restored: [],
  };
}

/** Puts back the header title and any locked keyword a later step removed. Never mutates `resume`. */
export function restoreLockedKeywords(resume, lock) {
  if (!resume || typeof resume !== "object" || !lock) {
    return { resume, restored: [], titleRestored: false };
  }

  let next = resume;
  let titleRestored = false;
  if (lock.targetTitle && next.contact?.jobTitle !== lock.targetTitle) {
    next = { ...next, contact: { ...(next.contact || {}), jobTitle: lock.targetTitle } };
    titleRestored = true;
  }

  const matcher = createResumeMatcher(next);
  const restored = (lock.locked || []).filter((term) => !matcher.has(term));
  if (restored.length > 0) {
    next = { ...next, skills: addToCoreCompetencies(next.skills, restored) };
  }
  return { resume: next, restored, titleRestored };
}

/** Prompt block telling a rewriting agent which God mode keywords it must keep. */
export function lockedKeywordsInstruction(terms) {
  if (!Array.isArray(terms) || terms.length === 0) return "";
  return `
LOCKED JD KEYWORDS (God mode): the resume must still contain every one of these exact terms, spelled and cased exactly as written:
${terms.join(", ")}
- Do not delete, rephrase, abbreviate, merge or deduplicate these terms, even where another rule would.
- Keep the "${CORE_COMPETENCIES}" skills category and every item in it.
- Keep contact.jobTitle exactly as it is.
`;
}
