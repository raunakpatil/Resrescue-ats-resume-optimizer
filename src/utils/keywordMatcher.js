/**
 * Exact JD keyword matching: the single answer to "is this keyword in the resume?".
 *
 * ATS systems search literally, so matching is exact (case-insensitive) on whole terms:
 * "Java" does not match "JavaScript", "Go" does not match "Google", "C" does not match "C++".
 * Line breaks and repeated spaces don't matter ("machine\nlearning" matches "machine learning").
 *
 * For resume objects, only text the exported PDF actually shows is searched (see getVisibleSections),
 * so a keyword that only lives in a field the PDF doesn't print counts as missing.
 */

// Characters that continue a term. A match can't be glued to one of these on a side where the
// term itself starts or ends with a word character ("Java|Script", "C|++", "R|&D").
const TERM_CHAR = /[a-z0-9+#&]/;

// jdAnalyzer emits critical | important | bonus. The other names are accepted for robustness.
export const KEYWORD_WEIGHTS = { critical: 3, important: 2, high: 2, bonus: 1, medium: 1, low: 1 };

export function keywordWeight(weight) {
  return KEYWORD_WEIGHTS[String(weight || "").toLowerCase()] ?? 1;
}

export function normalizeForMatch(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[‐-―−]/g, "-") // unicode dashes -> "-"
    .replace(/\s+/g, " ");
}

const normalizeTerm = (term) => normalizeForMatch(term).trim();

function findTerm(haystack, term) {
  if (!term) return false;
  const guardStart = TERM_CHAR.test(term[0]);
  const guardEnd = TERM_CHAR.test(term[term.length - 1]);
  let from = 0;
  for (;;) {
    const i = haystack.indexOf(term, from);
    if (i === -1) return false;
    const before = haystack[i - 1];
    const after = haystack[i + term.length];
    const startOk = !guardStart || before === undefined || !TERM_CHAR.test(before);
    const endOk = !guardEnd || after === undefined || !TERM_CHAR.test(after);
    if (startOk && endOk) return true;
    from = i + 1;
  }
}

export function containsTerm(text, term) {
  return findTerm(normalizeForMatch(text), normalizeTerm(term));
}

export function createTextMatcher(text) {
  const haystack = normalizeForMatch(text);
  return { has: (term) => findTerm(haystack, normalizeTerm(term)) };
}

const asText = (value) => (typeof value === "number" ? String(value) : value);
const toStringList = (value) =>
  Array.isArray(value) ? value.map(asText).filter((s) => typeof s === "string" && s.trim()) : [];
const asArray = (value) => (Array.isArray(value) ? value : []);

export const CORE_COMPETENCIES_RE = /core competenc/i;

// What the Classic template prints when skills arrive as the parser's object shape.
const OBJECT_SKILL_GROUPS = [
  ["technical", "Technical"],
  ["frameworks", "Frameworks"],
  ["tools", "Tools"],
  ["languages", "Languages"],
];

/** Skill categories as the PDF template renders them: [{ name, skills: string[] }]. */
export function skillCategories(skills) {
  if (!skills) return [];
  if (Array.isArray(skills)) {
    return skills
      .filter((cat) => cat && typeof cat === "object" && !Array.isArray(cat))
      .map((cat) => ({ name: typeof cat.name === "string" ? cat.name : "", skills: toStringList(cat.skills) }))
      .filter((cat) => cat.skills.length > 0);
  }
  if (typeof skills === "object") {
    return OBJECT_SKILL_GROUPS.filter(([key]) => toStringList(skills[key]).length > 0).map(([key, label]) => ({
      name: label,
      skills: toStringList(skills[key]),
    }));
  }
  return [];
}

/**
 * The resume text the exported PDF shows, split by section.
 * Mirrors the Classic template: contact details other than the header title are left out (URLs and
 * emails aren't skill claims), and so are project bullets, which no PDF template prints.
 */
export function getVisibleSections(resume) {
  if (!resume || typeof resume !== "object") return [];
  const sections = [];
  const add = (section, ...parts) => {
    const text = parts
      .flat()
      .map(asText)
      .filter((p) => typeof p === "string" && p.trim())
      .join("\n");
    if (text) sections.push({ section, text });
  };

  const contact = resume.contact || {};
  const experience = asArray(resume.experience);

  add("Title", contact.jobTitle || experience[0]?.title);
  add("Summary", resume.summary);
  for (const cat of skillCategories(resume.skills)) {
    add(
      CORE_COMPETENCIES_RE.test(cat.name) ? "Core Competencies" : "Skills",
      `${cat.name ? `${cat.name}: ` : ""}${cat.skills.join(", ")}`
    );
  }
  for (const exp of experience) {
    add("Experience", exp?.title, exp?.company, exp?.location, toStringList(exp?.bullets));
  }
  for (const edu of asArray(resume.education)) {
    add("Education", `${edu?.degree || ""}${edu?.field ? ` in ${edu.field}` : ""}`, edu?.institution, edu?.gpa);
  }
  for (const proj of asArray(resume.projects)) {
    add("Projects", proj?.name, proj?.description, toStringList(proj?.technologies).join(", "));
  }
  for (const cert of asArray(resume.certifications)) {
    add("Certifications", cert?.name, cert?.issuer);
  }
  return sections;
}

export function createResumeMatcher(resume) {
  const sections = getVisibleSections(resume).map((s) => ({
    section: s.section,
    text: normalizeForMatch(s.text),
  }));
  return {
    has(term) {
      const t = normalizeTerm(term);
      return sections.some((s) => findTerm(s.text, t));
    },
    sectionsFor(term) {
      const t = normalizeTerm(term);
      const found = [];
      for (const s of sections) {
        if (!found.includes(s.section) && findTerm(s.text, t)) found.push(s.section);
      }
      return found;
    },
  };
}

/** Unique keywords (case-insensitive), keeping the JD's spelling and the highest weight seen. */
export function dedupeKeywords(keywords) {
  const byKey = new Map();
  for (const kw of asArray(keywords)) {
    const term = typeof kw === "string" ? kw : kw?.term;
    if (typeof term !== "string" || !term.trim()) continue;
    const weight = typeof kw === "string" ? undefined : kw.weight;
    const key = normalizeTerm(term);
    const seen = byKey.get(key);
    if (!seen) byKey.set(key, { term: term.trim(), weight });
    else if (keywordWeight(weight) > keywordWeight(seen.weight)) seen.weight = weight;
  }
  return [...byKey.values()];
}

/**
 * Weighted share of JD keywords found, 0-100.
 * `source` is raw text (an uploaded resume, an extracted PDF) or a resume object (visible text only).
 */
export function analyzeCoverage(source, keywords) {
  const list = dedupeKeywords(keywords);
  const isText = typeof source === "string";
  const matcher = isText ? createTextMatcher(source) : createResumeMatcher(source);

  let earned = 0;
  let possible = 0;
  const details = list.map(({ term, weight }) => {
    const sections = isText ? [] : matcher.sectionsFor(term);
    const found = isText ? matcher.has(term) : sections.length > 0;
    const w = keywordWeight(weight);
    possible += w;
    if (found) earned += w;
    return { term, weight: weight ?? null, found, sections };
  });

  const matched = details.filter((d) => d.found).map((d) => d.term);
  return {
    score: possible > 0 ? Math.round((earned / possible) * 100) : null,
    total: details.length,
    matchedCount: matched.length,
    matched,
    missing: details.filter((d) => !d.found).map((d) => d.term),
    details,
  };
}

/** Which of `terms` a literal search can find in `text` (e.g. text extracted from an exported file). */
export function checkTermsInText(text, terms) {
  const matcher = createTextMatcher(text);
  const readable = [];
  const unreadable = [];
  for (const { term } of dedupeKeywords(terms)) {
    (matcher.has(term) ? readable : unreadable).push(term);
  }
  return { total: readable.length + unreadable.length, readable, unreadable };
}
