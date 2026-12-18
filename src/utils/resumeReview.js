/**
 * Reviewing the optimized resume: for each change the agents made, the user keeps it, undoes it,
 * or writes their own version. The review holds only those choices; applyReview() turns the
 * optimized resume plus the review into the resume that is previewed, scored, exported and saved.
 *
 * An item is one piece of text that can change:
 *   original  the uploaded resume's text (null when the agents added it)
 *   rewrite   the optimized text (null when the agents dropped it)
 *   choice    "rewrite" | "original" | "custom" | "removed"
 *   custom    the user's own text, when choice is "custom"
 */
import { createTextMatcher, dedupeKeywords, skillCategories } from "./keywordMatcher";

export const REVIEW_VERSION = 1;

const clean = (text) => (typeof text === "string" && text.trim() ? text.trim() : null);
const normalize = (text) => String(text ?? "").toLowerCase().replace(/\s+/g, " ").trim();

export function makeItem(original, rewrite) {
  const o = clean(original);
  const r = clean(rewrite);
  return { original: o, rewrite: r, choice: r != null ? "rewrite" : "removed" };
}

/** True when the agents left this text as it was. */
export const isUnchanged = (item) =>
  item.original != null && item.rewrite != null && normalize(item.original) === normalize(item.rewrite);

/** The text the item contributes to the resume, or null when it's left out. */
export function itemText(item) {
  if (!item) return null;
  switch (item.choice) {
    case "original":
      return item.original;
    case "custom":
      return clean(item.custom);
    case "removed":
      return null;
    default:
      return item.rewrite;
  }
}

// ---------- matching rewritten bullets to the bullets they came from ----------

const STOPWORDS = new Set(
  "the and for with that this from into over using used use was were are our your their its via per than then also across within while which who has have had been more most all any each other".split(
    " "
  )
);

function tokens(text) {
  const words = String(text ?? "").toLowerCase().match(/[a-z0-9][a-z0-9+#.%/-]*/g) || [];
  const set = new Set();
  for (const raw of words) {
    const word = raw.replace(/[.,/-]+$/, "");
    if ((word.length > 2 || /\d/.test(word)) && !STOPWORDS.has(word)) set.add(word);
  }
  return set;
}

/** How alike two bullets are, 0-1, by shared words and numbers (Dice coefficient). */
export function similarity(a, b) {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return (2 * shared) / (ta.size + tb.size);
}

export const MIN_SIMILARITY = 0.2;

/**
 * Pairs each optimized bullet with the original it was most likely rewritten from (the rewriter
 * reorders, trims and adds bullets, so position alone doesn't say). Unpaired optimized bullets are
 * additions; unpaired originals were dropped, and come last so they can be restored.
 */
export function alignBullets(originals, rewrites) {
  const orig = (originals || []).map(clean).filter(Boolean);
  const rew = (rewrites || []).map(clean).filter(Boolean);
  const pairs = [];
  rew.forEach((r, i) =>
    orig.forEach((o, j) => {
      const score = similarity(o, r);
      if (score >= MIN_SIMILARITY) pairs.push({ i, j, score });
    })
  );
  pairs.sort((a, b) => b.score - a.score || a.i - b.i || a.j - b.j);

  const sourceOf = new Map();
  const used = new Set();
  for (const { i, j } of pairs) {
    if (sourceOf.has(i) || used.has(j)) continue;
    sourceOf.set(i, j);
    used.add(j);
  }
  const items = rew.map((r, i) => makeItem(sourceOf.has(i) ? orig[sourceOf.get(i)] : null, r));
  orig.forEach((o, j) => {
    if (!used.has(j)) items.push(makeItem(o, null));
  });
  return items;
}

// ---------- building and applying a review ----------

export const roleKey = (exp, i) => (typeof exp?.id === "string" && exp.id ? exp.id : `role-${i}`);
export const projectKey = (proj, i) => `project-${i}`;

function findSourceRole(originals, exp, i) {
  const list = Array.isArray(originals) ? originals : [];
  if (exp?.id) {
    const byId = list.find((o) => o?.id === exp.id);
    if (byId) return byId;
  }
  const company = normalize(exp?.company);
  if (company) {
    const sameCompany = list.filter((o) => normalize(o?.company) === company);
    if (sameCompany.length === 1) return sameCompany[0];
    const sameStart = sameCompany.find((o) => normalize(o?.start_date) === normalize(exp?.start_date));
    if (sameStart) return sameStart;
  }
  return normalize(list[i]?.company) === company ? list[i] : null;
}

function findSourceProject(originals, proj, i) {
  const list = Array.isArray(originals) ? originals : [];
  const name = normalize(proj?.name);
  return list.find((o) => name && normalize(o?.name) === name) || list[i] || null;
}

/** A review with every change kept (the resume as the agents wrote it). */
export function createReview(parsedResume, finalResume) {
  const parsed = parsedResume || {};
  const final = finalResume || {};
  const originalTitle = parsed.contact?.jobTitle || parsed.experience?.[0]?.title;
  const finalTitle = final.contact?.jobTitle || final.experience?.[0]?.title;

  return {
    version: REVIEW_VERSION,
    title: makeItem(originalTitle, finalTitle),
    summary: makeItem(parsed.summary, final.summary),
    roles: (final.experience || []).map((exp, i) => {
      const source = findSourceRole(parsed.experience, exp, i);
      return {
        key: roleKey(exp, i),
        heading: [exp?.title, exp?.company].filter(Boolean).join(" @ ") || `Role ${i + 1}`,
        title: makeItem(source?.title, exp?.title),
        bullets: alignBullets(source?.bullets, exp?.bullets),
      };
    }),
    projects: (final.projects || []).map((proj, i) => ({
      key: projectKey(proj, i),
      name: proj?.name || `Project ${i + 1}`,
      description: makeItem(findSourceProject(parsed.projects, proj, i)?.description, proj?.description),
    })),
    skills: null, // null: the optimized skills; otherwise the user's edited categories
  };
}

/** A stored review is usable if it has the shape this version writes. */
export const isReview = (value) =>
  Boolean(value) && value.version === REVIEW_VERSION && Array.isArray(value.roles) && Array.isArray(value.projects);

/** The resume with the review's choices applied. Without a review, the optimized resume itself. */
export function applyReview(finalResume, review) {
  if (!finalResume || !isReview(review)) return finalResume;
  const title = itemText(review.title);
  return {
    ...finalResume,
    contact: title != null ? { ...(finalResume.contact || {}), jobTitle: title } : finalResume.contact,
    summary: review.summary ? (itemText(review.summary) ?? "") : finalResume.summary,
    experience: (finalResume.experience || []).map((exp, i) => {
      const role = review.roles.find((r) => r.key === roleKey(exp, i));
      if (!role) return exp;
      return { ...exp, title: itemText(role.title) ?? exp.title, bullets: role.bullets.map(itemText).filter(Boolean) };
    }),
    projects: (finalResume.projects || []).map((proj, i) => {
      const entry = review.projects.find((p) => p.key === projectKey(proj, i));
      return entry ? { ...proj, description: itemText(entry.description) ?? "" } : proj;
    }),
    skills: Array.isArray(review.skills) ? review.skills : finalResume.skills,
  };
}

// ---------- editing ----------

/** A copy of `value` with the item at `path` (e.g. ["roles", 0, "bullets", 2]) replaced by fn(item). */
export function updateAt(value, path, fn) {
  if (path.length === 0) return fn(value);
  const [head, ...rest] = path;
  if (Array.isArray(value)) return value.map((entry, i) => (i === head ? updateAt(entry, rest, fn) : entry));
  return { ...value, [head]: updateAt(value[head], rest, fn) };
}

/** Sets an item's choice; "custom" starts from the text currently shown. */
export function chooseItem(item, choice, customText) {
  if (choice === "custom") return { ...item, choice, custom: customText ?? item.custom ?? itemText(item) ?? "" };
  return { ...item, choice };
}

/** The skill categories being edited: the review's, or the optimized resume's. */
export const reviewSkills = (review, finalResume) =>
  Array.isArray(review?.skills) ? review.skills : skillCategories(finalResume?.skills);

/** How many changes the agents made, and what the user did with them. */
export function reviewStats(review) {
  const stats = { changes: 0, kept: 0, undone: 0, edited: 0 };
  if (!isReview(review)) return stats;
  const items = [
    review.title,
    review.summary,
    ...review.roles.flatMap((role) => [role.title, ...role.bullets]),
    ...review.projects.map((p) => p.description),
  ].filter((item) => item && (item.original != null || item.rewrite != null) && !isUnchanged(item));

  for (const item of items) {
    stats.changes++;
    if (item.choice === "custom") stats.edited++;
    else if (item.rewrite == null ? item.choice === "original" : item.choice !== "rewrite") stats.undone++;
    else stats.kept++;
  }
  return stats;
}

/** The JD keywords a piece of text contains. */
export function keywordsIn(text, keywords) {
  if (!text) return [];
  const matcher = createTextMatcher(text);
  return dedupeKeywords(keywords)
    .map((k) => k.term)
    .filter((term) => matcher.has(term));
}
