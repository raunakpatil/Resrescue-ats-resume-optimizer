import { ATSScoreRing } from "../ui/ATSScoreRing";
import { GlassCard } from "../ui/glass/GlassCard";
import { getScoreConfig } from "../../utils/constants";

export function ScoreBar({ label, score, color }) {
  return (
    <div className="mb-3">
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-text-secondary">{label}</span>
        <span className="font-mono text-xs font-semibold" style={{ color }}>
          {score}/100
        </span>
      </div>
      <div
        className="progress-bar"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
      >
        <div className="progress-bar-fill transition-all duration-1000" style={{ width: `${score}%`, background: color }} />
      </div>
    </div>
  );
}

// Only the sub-scores that exist: the model-written ones are missing when its review call fails.
export function ScoreBars({ breakdown, items }) {
  return items
    .filter(([key]) => typeof breakdown?.[key]?.score === "number")
    .map(([key, label, color]) => <ScoreBar key={key} label={label} score={breakdown[key].score} color={color} />);
}

/**
 * The ATS score of the resume as it stands (with the user's edits). When edits moved it, shows the
 * optimized version's score and which keywords the edits dropped or added.
 */
export function ScorePanel({ liveScore, aiScore, size = 120 }) {
  const score = liveScore?.overall_score ?? 0;
  const config = getScoreConfig(score);
  const keywordMatch = liveScore?.breakdown?.keyword_match;
  const aiMatched = aiScore?.breakdown?.keyword_match?.matched_keywords || [];
  const liveMatched = keywordMatch?.matched_keywords || [];
  const lost = aiMatched.filter((term) => !liveMatched.includes(term));
  const gained = liveMatched.filter((term) => !aiMatched.includes(term));
  const changed = aiScore && aiScore.overall_score !== liveScore?.overall_score;

  return (
    <GlassCard className="p-5 text-center" hoverEffect={false}>
      <p className="section-label mb-3">ATS Score</p>
      <div className="flex justify-center mb-3">
        <ATSScoreRing score={score} size={size} strokeWidth={10} />
      </div>
      <p className="text-sm font-semibold" style={{ color: config.color }}>
        {config.label}
      </p>
      {liveScore?.ats_pass_likelihood && (
        <div className="mt-2">
          <span
            className={`badge text-[10px] ${
              liveScore.ats_pass_likelihood === "high"
                ? "badge-success"
                : liveScore.ats_pass_likelihood === "medium"
                  ? "badge-warning"
                  : "badge-error"
            }`}
          >
            ATS Pass: {liveScore.ats_pass_likelihood}
          </span>
        </div>
      )}
      {liveScore?.scoring_method && typeof keywordMatch?.total === "number" && (
        <p className="text-[11px] text-(--text-secondary) mt-3">
          {keywordMatch.matched_count} of {keywordMatch.total} JD keywords found, matched exactly
        </p>
      )}
      <div aria-live="polite">
        {changed && (
          <div className="mt-3 text-left text-[11px] leading-relaxed rounded-lg border border-(--glass-border) bg-(--bg-secondary) p-2.5">
            <p className="text-(--text-secondary)">
              Optimized version: <span className="font-semibold text-(--text-primary)">{aiScore.overall_score}</span>. Your
              edits: <span className="font-semibold text-(--text-primary)">{score}</span>.
            </p>
            {lost.length > 0 && <p className="text-warning mt-1">No longer in the resume: {lost.join(", ")}</p>}
            {gained.length > 0 && <p className="text-success mt-1">Added by your edits: {gained.join(", ")}</p>}
          </div>
        )}
      </div>
    </GlassCard>
  );
}
