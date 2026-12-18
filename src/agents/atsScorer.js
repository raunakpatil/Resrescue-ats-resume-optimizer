import { callGemini } from "../utils/geminiClient";
import { analyzeCoverage } from "../utils/keywordMatcher";
import { isAbortError } from "../utils/rateLimit";

/**
 * ATS scoring.
 *
 * The numbers are computed in code, the way a literal ATS search works: the share of the JD's
 * exact keywords (weighted critical 3 / important 2 / bonus 1) found in the text the exported PDF
 * shows. The "before" score runs the same check on the resume text the user uploaded, so the two
 * are directly comparable. The model only writes the review notes and doesn't set any score
 * that the headline depends on.
 */
export const SCORING_METHOD = "exact-keyword-coverage-v1";

export function passLikelihood(score) {
  if (typeof score !== "number") return null;
  if (score >= 80) return "high";
  if (score >= 60) return "medium";
  return "low";
}

/** Deterministic part of the score: keyword coverage after and before, and JD skills coverage. */
export function computeKeywordScores(finalResume, jdAnalysis, baselineText) {
  const keywords = jdAnalysis?.ats_keywords || [];
  const requiredSkills = [...(jdAnalysis?.required_skills || []), ...(jdAnalysis?.technical_skills || [])];
  return {
    after: analyzeCoverage(finalResume, keywords),
    before:
      typeof baselineText === "string" && baselineText.trim() ? analyzeCoverage(baselineText, keywords) : null,
    skills: analyzeCoverage(finalResume, requiredSkills),
  };
}

function cleanSubScore(value) {
  if (!value || typeof value !== "object") return null;
  const score = Number(value.score);
  return {
    ...value,
    score: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : null,
  };
}

function buildReviewPrompt(finalResume, jdAnalysis, after) {
  return `You are a senior recruiter reviewing a resume that was tailored to a job posting.
Exact JD keyword matching has already been computed by code. Do NOT score keywords and do NOT give an overall score.

TARGET ROLE: ${jdAnalysis?.job_title || "Unknown"} (${jdAnalysis?.seniority_level || "unspecified"} level)
KEY RESPONSIBILITIES: ${(jdAnalysis?.key_responsibilities || []).join("; ") || "not listed"}
KEYWORD RESULT (computed): ${after.matchedCount} of ${after.total} JD keywords found. Still missing: ${
    after.missing.length > 0 ? after.missing.join(", ") : "none"
  }

RESUME:
${JSON.stringify(finalResume)}

Return ONLY a valid JSON object (scores are 0-100):
{
  "experience_relevance": { "score": 0, "notes": "how well the experience matches the role's responsibilities" },
  "formatting_compliance": { "score": 0, "issues": ["anything that could trip up ATS parsing"] },
  "content_quality": { "score": 0, "notes": "bullet quality, quantification, action verbs" },
  "top_3_improvements": ["Most impactful remaining improvement", "Second improvement", "Third improvement"],
  "human_recruiter_appeal": "high|medium|low",
  "verdict": "2-sentence honest assessment of this resume's chances"
}`;
}

export async function scoreResume(finalResume, jdAnalysis, _gapAnalysis, { baselineText, signal } = {}) {
  const { after, before, skills } = computeKeywordScores(finalResume, jdAnalysis, baselineText);

  // The written review is optional: if the model call fails, the computed scores still stand.
  let review = null;
  let reviewError = null;
  try {
    review = await callGemini(buildReviewPrompt(finalResume, jdAnalysis, after), {
      jsonMode: true,
      temperature: 0.1,
      signal,
    });
  } catch (err) {
    if (isAbortError(err)) throw err;
    reviewError = err?.message || String(err);
  }

  const improvements =
    Array.isArray(review?.top_3_improvements) && review.top_3_improvements.length > 0
      ? review.top_3_improvements
      : after.missing.length > 0
        ? [`Add the missing JD keywords: ${after.missing.slice(0, 6).join(", ")}`]
        : [];

  return {
    scoring_method: SCORING_METHOD,
    overall_score: after.score,
    baseline_score: before ? before.score : null,
    ats_pass_likelihood: passLikelihood(after.score),
    keyword_details: after.details,
    breakdown: {
      keyword_match: {
        score: after.score,
        matched_keywords: after.matched,
        missing_keywords: after.missing,
        matched_count: after.matchedCount,
        total: after.total,
      },
      skills_alignment: {
        score: skills.score,
        matched_skills: skills.matched,
        missing_required_skills: skills.missing,
      },
      experience_relevance: cleanSubScore(review?.experience_relevance),
      formatting_compliance: cleanSubScore(review?.formatting_compliance),
      content_quality: cleanSubScore(review?.content_quality),
    },
    top_3_improvements: improvements,
    human_recruiter_appeal: typeof review?.human_recruiter_appeal === "string" ? review.human_recruiter_appeal : null,
    verdict: typeof review?.verdict === "string" ? review.verdict : null,
    review_error: reviewError,
  };
}

/**
 * The score again for a resume the user edited after the run. Keyword and skills coverage are
 * recomputed; the written review and its sub-scores still describe the version that was reviewed.
 * Results scored by an older method keep their score.
 */
export function rescoreResume(atsScore, resume, jdAnalysis) {
  if (!atsScore || !resume || atsScore.scoring_method !== SCORING_METHOD) return atsScore;
  const { after, skills } = computeKeywordScores(resume, jdAnalysis);
  if (after.score == null) return atsScore;
  return {
    ...atsScore,
    overall_score: after.score,
    ats_pass_likelihood: passLikelihood(after.score),
    keyword_details: after.details,
    breakdown: {
      ...atsScore.breakdown,
      keyword_match: {
        score: after.score,
        matched_keywords: after.matched,
        missing_keywords: after.missing,
        matched_count: after.matchedCount,
        total: after.total,
      },
      skills_alignment: {
        ...(atsScore.breakdown?.skills_alignment || {}),
        score: skills.score,
        matched_skills: skills.matched,
        missing_required_skills: skills.missing,
      },
    },
  };
}
