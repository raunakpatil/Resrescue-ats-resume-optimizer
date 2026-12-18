import { GlassCard } from "../ui/glass/GlassCard";
import { ExportCheckCard } from "../ui/ExportCheckCard";
import { templateInfo } from "../../templates/registry";
import { PdfPreview } from "./PdfPreview";
import { LayoutControls } from "./LayoutControls";
import { ScoreBars, ScorePanel } from "./ScorePanel";
import { ExportButtons } from "./ExportButtons";
import { useExportSettings, useResults } from "./useResults";

const SCORE_ITEMS = [
  ["keyword_match", "Keyword Match", "#6366f1"],
  ["skills_alignment", "Skills Alignment", "#22d3ee"],
  ["experience_relevance", "Experience Relevance", "#22c55e"],
  ["content_quality", "Content Quality", "#f59e0b"],
];

export function ResumeTab() {
  const { result, edited, liveScore, keywords } = useResults();
  const { template, settings } = useExportSettings();
  const paperLabel = settings.paperSize === "LETTER" ? "Letter" : "A4";

  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
      <div className="xl:col-span-3">
        <GlassCard className="overflow-hidden" hoverEffect={false}>
          <div className="p-3 border-b border-(--glass-border) flex items-center justify-between">
            <h3 className="text-sm font-medium text-text-primary">Resume Preview</h3>
            <span className="badge badge-accent text-[10px]">
              {templateInfo(template).name} · {paperLabel}
            </span>
          </div>
          {edited ? (
            <PdfPreview resume={edited} templateId={template} settings={settings} />
          ) : (
            <p className="text-gray-400 text-sm flex items-center justify-center h-[842px]">No resume data available</p>
          )}
        </GlassCard>
      </div>

      <div className="xl:col-span-2 space-y-4">
        <ScorePanel liveScore={liveScore} aiScore={result?.atsScore} />
        <ExportButtons resume={edited} templateId={template} settings={settings} />
        <LayoutControls />
        {edited && <ExportCheckCard resumeData={edited} keywords={keywords} templateId={template} settings={settings} />}

        {liveScore?.breakdown && (
          <GlassCard className="p-4" hoverEffect={false}>
            <p className="section-label mb-3">Score Breakdown</p>
            <ScoreBars breakdown={liveScore.breakdown} items={SCORE_ITEMS} />
          </GlassCard>
        )}

        {liveScore?.top_3_improvements?.length > 0 && (
          <GlassCard className="p-4" hoverEffect={false}>
            <p className="section-label mb-3">Top Improvements to Make</p>
            <ol className="space-y-2">
              {liveScore.top_3_improvements.map((imp, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-text-secondary">
                  <span
                    className="w-4 h-4 rounded-full bg-warning/15 text-warning flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  {imp}
                </li>
              ))}
            </ol>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
