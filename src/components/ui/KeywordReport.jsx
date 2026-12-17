import { useMemo } from "react";
import { analyzeCoverage, keywordWeight } from "../../utils/keywordMatcher";

const TIERS = {
  3: { label: "Critical", className: "badge-accent" },
  2: { label: "Important", className: "badge-info" },
  1: { label: "Bonus", className: "" },
};

const chipBase = "px-2 py-0.5 rounded-full text-[10px] font-medium border";
const chipClass = (section) =>
  section === "Core Competencies"
    ? `${chipBase} bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border-[var(--accent-primary)]/25`
    : `${chipBase} bg-white/5 text-[var(--text-secondary)] border-white/10`;

/** Every JD keyword, its tier, and the resume sections (as the PDF shows them) where it appears. */
export function KeywordReport({ resume, keywords, restored = [] }) {
  const coverage = useMemo(() => analyzeCoverage(resume, keywords), [resume, keywords]);

  const rows = useMemo(
    () =>
      coverage.details
        .map((d, index) => ({ ...d, index, rank: keywordWeight(d.weight) }))
        // Highest tier first; within a tier, missing keywords first, then JD order
        .sort((a, b) => b.rank - a.rank || Number(a.found) - Number(b.found) || a.index - b.index),
    [coverage]
  );

  const restoredNotes = (restored || []).filter((r) => r.terms?.length > 0);

  if (coverage.total === 0) return null;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <p className="section-label">Where Each Keyword Appears</p>
        <span className="text-xs text-[var(--text-secondary)]">
          {coverage.matchedCount} of {coverage.total} found
        </span>
      </div>

      {restoredNotes.map((note) => (
        <p
          key={note.stage}
          className="text-[11px] text-[var(--text-secondary)] mb-3 p-2.5 rounded-lg bg-[var(--accent-primary)]/5 border border-[var(--accent-primary)]/15"
        >
          God mode kept {note.terms.length} keyword{note.terms.length === 1 ? "" : "s"} that {note.stage} removed:{" "}
          {note.terms.join(", ")}
        </p>
      ))}

      <ul>
        {rows.map((row) => {
          const tier = TIERS[row.rank] || TIERS[1];
          return (
            <li
              key={row.term}
              className="flex flex-wrap items-center gap-2 py-2 border-b border-[var(--glass-border)] last:border-0"
            >
              <span
                className={`text-sm font-medium ${row.found ? "text-[var(--text-primary)]" : "text-error"}`}
              >
                {row.term}
              </span>
              <span className={`badge text-[10px] ${tier.className}`}>{tier.label}</span>
              <span className="ml-auto flex flex-wrap gap-1 justify-end">
                {row.found ? (
                  row.sections.map((section) => (
                    <span key={section} className={chipClass(section)}>
                      {section}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-error">Not in resume</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
