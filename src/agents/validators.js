/**
 * Shape checks for each agent's model output. Each returns a list of problems (empty when fine);
 * callGemini sends the problems back to the model once and asks for a corrected answer.
 */
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isText = (v) => typeof v === "string" && v.trim().length > 0;
const problems = (...checks) => checks.filter(Boolean);

const expectObject = (v, ...checks) => (isObject(v) ? problems(...checks.map((check) => check(v))) : ["expected a JSON object"]);
const expectArray = (v, ...checks) => (Array.isArray(v) ? problems(...checks.map((check) => check(v))) : ["expected a JSON array"]);

export const validateText = (what) => (v) => (isText(v) ? [] : [`expected the ${what} as plain text`]);

export const validateJDAnalysis = (v) =>
  expectObject(
    v,
    (o) => !isText(o.job_title) && "job_title must be a non-empty string",
    (o) => !Array.isArray(o.ats_keywords) && "ats_keywords must be an array",
    (o) =>
      Array.isArray(o.ats_keywords) &&
      o.ats_keywords.some((k) => !isObject(k) || !isText(k.term)) &&
      'every ats_keywords item needs a non-empty "term"'
  );

export const validateParsedResume = (v) =>
  expectObject(
    v,
    (o) => !isObject(o.contact) && "contact must be an object",
    (o) => !Array.isArray(o.experience) && "experience must be an array",
    (o) =>
      Array.isArray(o.experience) &&
      o.experience.some((e) => !isObject(e) || (e.bullets !== undefined && !Array.isArray(e.bullets))) &&
      "every experience item must be an object whose bullets are an array"
  );

export const validateGapAnalysis = (v) =>
  expectObject(
    v,
    (o) => o.experience_strategy !== undefined && !Array.isArray(o.experience_strategy) && "experience_strategy must be an array",
    (o) => o.project_strategy !== undefined && !Array.isArray(o.project_strategy) && "project_strategy must be an array"
  );

export const validateExperienceRewrite = (v) =>
  expectArray(
    v,
    (a) =>
      a.some((e) => !isObject(e) || !isText(e.exp_id) || !Array.isArray(e.optimized_bullets)) &&
      'every item needs an "exp_id" and an "optimized_bullets" array'
  );

export const validateProjectsRewrite = (v) =>
  expectArray(v, (a) => a.some((p) => !isObject(p) || !isText(p.name)) && 'every project needs a "name"');

export const validateCuratedSkills = (v) =>
  expectObject(
    v,
    (o) => !Array.isArray(o.categories) && "categories must be an array",
    (o) =>
      Array.isArray(o.categories) &&
      o.categories.some((c) => !isObject(c) || !Array.isArray(c.skills)) &&
      'every category needs a "skills" array'
  );

/** A whole resume coming back from QA or the page fitter. */
export const validateResumeLike = (v) =>
  expectObject(
    v,
    (o) => !Array.isArray(o.experience) && "experience must be an array",
    (o) => o.skills != null && typeof o.skills !== "object" && "skills must be an array or object"
  );

export const validateInterviewTips = (v) =>
  expectArray(v, (a) => a.some((t) => !isObject(t) || !isText(t.tip)) && 'every tip needs a "tip" text');

export const validateProjectSuggestions = (v) =>
  expectObject(v, (o) => !Array.isArray(o.suggestedProjects) && "suggestedProjects must be an array");
