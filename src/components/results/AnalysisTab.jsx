import { Sparkles } from "lucide-react";
import { ATSScoreRing } from "../ui/ATSScoreRing";
import { GlassCard } from "../ui/glass/GlassCard";
import { KeywordChips } from "../ui/KeywordChips";
import { KeywordReport } from "../ui/KeywordReport";
import { ScoreBars } from "./ScorePanel";
import { useResults } from "./useResults";

const BREAKDOWN_ITEMS = [
  ["keyword_match", "Keyword Match", "#6366f1"],
  ["skills_alignment", "Skills Alignment", "#22d3ee"],
  ["experience_relevance", "Experience Relevance", "#22c55e"],
  ["formatting_compliance", "Formatting Compliance", "#f59e0b"],
  ["content_quality", "Content Quality", "#a78bfa"],
];

export function AnalysisTab() {
  const { result, edited, liveScore, keywords } = useResults();
  if (!liveScore) return <p className="text-center py-8 text-text-secondary">ATS analysis not available</p>;

  const matched = liveScore.breakdown?.keyword_match?.matched_keywords || [];
  const missing = liveScore.breakdown?.keyword_match?.missing_keywords || [];
  // Computed with the same exact-match check as the optimized score; older results fall back to the model's estimate.
  const hasBaseline = typeof liveScore.baseline_score === "number";
  const initialScore = hasBaseline ? liveScore.baseline_score : result?.gapAnalysis?.initial_match_score || 0;
  const optimizedScore = liveScore.overall_score || 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GlassCard className="p-5 text-center" hoverEffect={false}>
          <h3 className="section-label mb-3">Original Score</h3>
          <ATSScoreRing score={initialScore} size={100} animated={false} />
          <p className="text-xs text-(--text-secondary) mt-2">
            {hasBaseline ? "Your uploaded resume, same exact-match check" : "Before optimization"}
          </p>
        </GlassCard>
        <GlassCard className="p-5 border-(--accent-primary)/20 bg-(--accent-primary)/5 text-center" hoverEffect={false}>
          <h3 className="section-label mb-3 text-(--accent-primary)">Optimized Score</h3>
          <ATSScoreRing score={optimizedScore} size={100} />
          <p className="text-xs text-(--text-secondary) mt-2">After optimization, with your edits</p>
        </GlassCard>
      </div>

      {optimizedScore > initialScore && (
        <GlassCard className="p-4 border-emerald-500/20 bg-emerald-500/5" hoverEffect={false}>
          <div className="flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-emerald-500" aria-hidden="true" />
            <div>
              <p className="font-semibold text-emerald-500">+{optimizedScore - initialScore} point improvement</p>
              <p className="text-xs text-(--text-secondary)">Measured the same way on both versions: exact JD keyword matches</p>
            </div>
          </div>
        </GlassCard>
      )}

      {liveScore.breakdown && (
        <GlassCard className="p-5" hoverEffect={false}>
          <h3 className="section-label mb-4">Detailed Breakdown</h3>
          <ScoreBars breakdown={liveScore.breakdown} items={BREAKDOWN_ITEMS} />
          {liveScore.verdict && (
            <div className="mt-4 p-3 rounded-lg bg-(--bg-secondary) border border-(--glass-border)">
              <p className="text-xs text-(--text-secondary) leading-relaxed italic">{liveScore.verdict}</p>
            </div>
          )}
        </GlassCard>
      )}

      <GlassCard className="p-5" hoverEffect={false}>
        <h3 className="section-label mb-4">Keyword Analysis</h3>
        <KeywordChips matched={matched} missing={missing} />
      </GlassCard>

      {edited && keywords.length > 0 && (
        <GlassCard className="p-5" hoverEffect={false}>
          <KeywordReport resume={edited} keywords={keywords} restored={result?.keywordLock?.restored} />
        </GlassCard>
      )}
    </div>
  );
}
