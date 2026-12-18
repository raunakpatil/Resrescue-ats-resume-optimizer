import { analyzeJD } from "./jdAnalyzer";
import { parseResume } from "./resumeParser";
import { scrapeGithub } from "../utils/githubScraper";
import { analyzeGaps } from "./gapAnalyzer";
import { writeSummary } from "./summaryWriter";
import { rewriteExperience } from "./experienceRewriter";
import { rewriteProjects } from "./projectsRewriter";
import { curateSkills } from "./skillsCurator";
import { fitToPage } from "./pageFitterAgent";
import { scoreResume } from "./atsScorer";
import { runQA } from "./qaAgent";
import { generateCoverLetter } from "./coverLetterAgent";
import { generateInterviewTips } from "./interviewTipsAgent";
import { generateProjectSuggestions } from "./projectSuggestions";
import { createResumeMatcher } from "../utils/keywordMatcher";
import { normalizeSkills, withCoreCompetencies, buildKeywordLock, restoreLockedKeywords } from "./keywordLock";
import { runSteps } from "./runSteps";

const REWRITERS = ["summaryWriter", "experienceRewriter", "projectsRewriter", "skillsCurator"];

export async function runOptimizationPipeline(
  jobDescription,
  resumeText,
  optimizationMode,
  onProgress, // callback: (agentId, agentName, status, progress%) => void
  {
    signal, // AbortSignal: cancels queued steps and in-flight requests
    parsedResume: cachedParse = null, // the saved profile's earlier parse of this exact text: skips the parser call
    paperSize = "A4", // "A4" | "LETTER": the page the fitter fills
  } = {}
) {
  const result = {
    jdAnalysis: null,
    parsedResume: null,
    githubData: null,
    gapAnalysis: null,
    projectSuggestions: null,
    optimizedSummary: null,
    optimizedExperience: null,
    optimizedProjects: null,
    curatedSkills: null,
    assembledResume: null,
    atsScore: null,
    finalResume: null,
    coverLetter: null,
    interviewTips: null,
    keywordLock: null, // God mode only: JD keywords held in place through page fitting and QA
    parsedFromCache: Boolean(cachedParse), // the resume parse came from the saved profile
    errors: [],
  };
  const ctx = { signal };

  // God mode: put back any locked JD keyword (or the header title) that a rewriting agent dropped.
  const keepLockedKeywords = (resume, stage) => {
    if (!result.keywordLock) return resume;
    const { resume: kept, restored, titleRestored } = restoreLockedKeywords(resume, result.keywordLock);
    if (restored.length > 0 || titleRestored) {
      result.keywordLock.restored.push({ stage, terms: restored, titleRestored });
      console.warn(`[Keyword Lock] ${stage} dropped locked keywords; restored:`, restored);
    }
    return kept;
  };

  // Each step starts as soon as the steps in its `after` list have settled (see runSteps).
  const steps = [
    {
      id: "jdAnalyzer",
      name: "JD Analyzer",
      fn: () => analyzeJD(jobDescription, ctx),
      key: "jdAnalysis",
    },
    {
      id: "resumeParser",
      name: "Resume Parser",
      // A copy, so this run's edits can't change the cached parse
      fn: () => (cachedParse ? Promise.resolve(structuredClone(cachedParse)) : parseResume(resumeText, ctx)),
      key: "parsedResume",
    },
    {
      id: "githubScraper",
      name: "GitHub Scraper",
      fn: async () => {
        const match = resumeText.match(/github\.com\/([a-zA-Z0-9-]+)/i);
        if (!match) return null;
        return await scrapeGithub(match[0], ctx);
      },
      key: "githubData",
    },
    {
      id: "gapAnalyzer",
      name: "Gap Analyzer",
      fn: () => analyzeGaps(result.parsedResume, result.jdAnalysis, result.githubData, ctx),
      key: "gapAnalysis",
      after: ["jdAnalyzer", "resumeParser", "githubScraper"],
      requires: ["parsedResume", "jdAnalysis"],
    },
    {
      id: "projectSuggestions",
      name: "Project Suggestions",
      fn: () => generateProjectSuggestions(result.parsedResume, result.jdAnalysis, ctx),
      key: "projectSuggestions",
      after: ["jdAnalyzer", "resumeParser"],
      requires: ["parsedResume", "jdAnalysis"],
    },
    {
      id: "summaryWriter",
      name: "Summary Writer",
      fn: () => writeSummary(result.parsedResume, result.jdAnalysis, result.gapAnalysis, optimizationMode, ctx),
      key: "optimizedSummary",
      after: ["gapAnalyzer"],
      requires: ["parsedResume", "jdAnalysis", "gapAnalysis"],
    },
    {
      id: "experienceRewriter",
      name: "Experience Rewriter",
      fn: () =>
        rewriteExperience(result.parsedResume, result.jdAnalysis, result.gapAnalysis, optimizationMode, ctx),
      key: "optimizedExperience",
      after: ["gapAnalyzer"],
      requires: ["parsedResume", "jdAnalysis", "gapAnalysis"],
    },
    {
      id: "projectsRewriter",
      name: "Projects Rewriter",
      fn: () => rewriteProjects(result.parsedResume, result.jdAnalysis, result.gapAnalysis, ctx),
      key: "optimizedProjects",
      after: ["gapAnalyzer"],
      requires: ["parsedResume", "jdAnalysis", "gapAnalysis"],
    },
    {
      id: "skillsCurator",
      name: "Skills Curator",
      fn: () => curateSkills(result.parsedResume, result.jdAnalysis, result.gapAnalysis, ctx),
      key: "curatedSkills",
      after: ["gapAnalyzer"],
      requires: ["parsedResume", "jdAnalysis", "gapAnalysis"],
    },
    {
      id: "assembler",
      name: "Assembling Resume",
      fn: () => {
        const assembled = assembleResume(result, optimizationMode);
        if (optimizationMode === "god") {
          result.keywordLock = buildKeywordLock(
            assembled,
            result.jdAnalysis?.ats_keywords,
            assembled.contact?.jobTitle
          );
        }
        return Promise.resolve(assembled);
      },
      key: "assembledResume",
      after: REWRITERS,
    },
    {
      id: "pageFitter",
      name: "Page Fitter",
      fn: async () => {
        const fitted = await fitToPage(result.assembledResume, result.jdAnalysis, result.githubData, {
          lockedTerms: result.keywordLock?.locked,
          signal,
          paperSize,
        });
        return keepLockedKeywords(fitted, "Page Fitter");
      },
      key: "assembledResume", // Overwrite assembledResume if condensed
      after: ["assembler"],
      requires: ["assembledResume", "jdAnalysis"],
    },
    {
      id: "qaAgent",
      name: "QA Review",
      fn: async () => {
        // The header title is set to the JD title on purpose (see assembleResume). Show QA the same
        // title in the original so its "contact info preserved exactly" check doesn't revert it.
        const original = {
          ...result.parsedResume,
          contact: { ...(result.parsedResume?.contact || {}), jobTitle: result.assembledResume?.contact?.jobTitle },
        };
        const reviewed = await runQA(result.assembledResume, original, result.jdAnalysis, {
          lockedTerms: result.keywordLock?.locked,
          signal,
        });
        return keepLockedKeywords(reviewed, "QA Review");
      },
      key: "finalResume",
      after: ["pageFitter"],
      requires: ["assembledResume", "parsedResume", "jdAnalysis"],
    },
    {
      id: "atsScorer",
      name: "ATS Scorer",
      // Runs after QA so the score describes the resume that actually gets exported.
      fn: () =>
        scoreResume(result.finalResume || result.assembledResume, result.jdAnalysis, result.gapAnalysis, {
          baselineText: resumeText,
          signal,
        }),
      key: "atsScore",
      after: ["qaAgent"],
      requires: ["assembledResume", "jdAnalysis"],
    },
    {
      id: "coverLetter",
      name: "Cover Letter Agent",
      fn: () => generateCoverLetter(result.finalResume || result.assembledResume, result.jdAnalysis, ctx),
      key: "coverLetter",
      after: ["qaAgent"],
      requires: ["assembledResume", "jdAnalysis"],
      card: "extras",
    },
    {
      id: "interviewTips",
      name: "Interview Coach",
      fn: () =>
        generateInterviewTips(result.finalResume || result.assembledResume, result.jdAnalysis, result.gapAnalysis, ctx),
      key: "interviewTips",
      after: ["qaAgent"],
      requires: ["assembledResume", "jdAnalysis", "gapAnalysis"],
      card: "extras",
    },
  ];

  await runSteps(steps, { result, onProgress, signal });

  // Ensure finalResume has something
  if (!result.finalResume && result.assembledResume) {
    result.finalResume = result.assembledResume;
  }

  return result;
}

export function assembleResume(result, optimizationMode) {
  const { parsedResume, optimizedSummary, optimizedExperience, optimizedProjects, curatedSkills } = result;

  if (!parsedResume) {
    throw new Error("No parsed resume data available to assemble");
  }

  // Build experience array with optimized bullets and titles merged in
  const experienceMap = {};
  const titleMap = {};
  (Array.isArray(optimizedExperience) ? optimizedExperience : []).forEach((e) => {
    if (e?.exp_id) {
      if (e.optimized_bullets) experienceMap[e.exp_id] = e.optimized_bullets;
      if (e.optimized_title) titleMap[e.exp_id] = e.optimized_title;
    }
  });

  const targetTitle = result?.jdAnalysis?.job_title;

  // OVERWRITE: Dynamically set the global header job title to match the JD exactly
  // (on a copy: the parsed resume stays as uploaded, for the Before / After view)
  const contact = { ...(parsedResume.contact || {}) };
  if (targetTitle) {
    contact.jobTitle = targetTitle;
  }

  const optimizedExperienceArray = (parsedResume.experience || []).map((exp, i) => {
    const expId = exp.id || `exp_${i + 1}`;
    let expTitle = exp.title || "";

    // Apply AI-optimized title if available and in god mode
    if (optimizationMode === "god" && titleMap[expId]) {
      expTitle = titleMap[expId];
    }

    return {
      ...exp,
      title: expTitle,
      bullets: experienceMap[expId] || exp.bullets || [],
    };
  });

  // Skills as { name, skills } categories (copies), the shape every template prints.
  // An object-shaped skills list (when the curator failed) is converted instead of being dropped.
  let skills = normalizeSkills(curatedSkills?.categories || parsedResume.skills);

  // --- AGGRESSIVE KEYWORD INJECTION & CORE COMPETENCIES ---
  const optimizedSummaryStr = (optimizedSummary || parsedResume.summary || "").trim();
  const projects = optimizedProjects && optimizedProjects.length > 0 ? optimizedProjects : parsedResume.projects;

  if (result.jdAnalysis && result.jdAnalysis.ats_keywords) {
    // 1. Create a powerful Core Competencies block with the top JD keywords
    const topKeywords = result.jdAnalysis.ats_keywords
      .filter(k => k.weight === "critical" || k.weight === "high")
      .map(k => k.term);

    // 2. Identify any remaining missing keywords: whole-term matches ("Java" is not in "JavaScript")
    //    against the text the exported PDF shows for these sections, not substrings of the raw JSON.
    const matcher = createResumeMatcher({
      summary: optimizedSummaryStr,
      experience: optimizedExperienceArray,
      projects,
      skills,
    });

    const missing = [];
    result.jdAnalysis.ats_keywords.forEach(kw => {
      if (kw && kw.term && !matcher.has(kw.term)) {
        missing.push(kw.term);
      }
    });

    const allToInject = [...new Set([...topKeywords, ...missing])];

    if (allToInject.length > 0) {
      if (optimizationMode === "god") {
        // God mode: Core Competencies first, with the exact JD terms
        skills = withCoreCompetencies(skills, allToInject);
      } else if (missing.length > 0) {
        // Pro mode: just gently insert into a keyword section or at the end
        const cat =
          skills.find(c => /keyword|core|competenc|other|additional|technolog/i.test(c.name)) ||
          skills[skills.length - 1]; // fallback to the last category
        if (cat) {
          cat.skills = [...new Set([...cat.skills, ...missing])]; // deduplicate
        } else {
          skills.push({ name: "Targeted Keywords", skills: missing });
        }
      }
    }
  }
  // --- END AGGRESSIVE INJECTION ---

  return {
    ...parsedResume,
    contact,
    summary: optimizedSummaryStr,
    experience: optimizedExperienceArray,
    projects: projects,
    skills,
  };
}
