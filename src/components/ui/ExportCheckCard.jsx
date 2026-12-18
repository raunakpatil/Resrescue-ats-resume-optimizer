import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, AlertTriangle, Loader2, Monitor } from "lucide-react";
import { GlassCard } from "./glass/GlassCard";
import { analyzeCoverage } from "../../utils/keywordMatcher";
import { checkPdfExport, checkDocxExport } from "../../utils/exportCheck";

const settle = (promise) => promise.catch((err) => ({ status: "error", error: err?.message || String(err) }));

/**
 * Generates the PDF and DOCX, reads their text back the way an ATS would, and reports how many of
 * the resume's JD keywords a literal search can still find in each file.
 */
export function ExportCheckCard({ resumeData, keywords, templateId, settings }) {
  const { paperSize, dateStyle } = settings;
  // The JD keywords the resume shows. Each one should survive into the exported files.
  const terms = useMemo(() => analyzeCoverage(resumeData, keywords).matched, [resumeData, keywords]);
  const [run, setRun] = useState(null);

  useEffect(() => {
    if (!resumeData || terms.length === 0) return undefined;
    let cancelled = false;
    const key = `${templateId}|${paperSize}|${dateStyle}`;
    // Wait for a pause in editing before generating both files again
    const timer = setTimeout(() => {
      Promise.all([
        settle(checkPdfExport(resumeData, templateId, { paperSize, dateStyle }, terms)),
        settle(checkDocxExport(resumeData, { paperSize, dateStyle }, terms)),
      ]).then(([pdf, docx]) => {
        if (!cancelled) setRun({ resumeData, terms, key, pdf, docx });
      });
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [resumeData, terms, templateId, paperSize, dateStyle]);

  if (!resumeData || terms.length === 0) return null;
  const key = `${templateId}|${paperSize}|${dateStyle}`;
  const current = run && run.resumeData === resumeData && run.terms === terms && run.key === key ? run : null;

  return (
    <GlassCard className="p-4" hoverEffect={false}>
      <p className="section-label mb-3">Export Check</p>
      <div className="space-y-2.5" aria-live="polite">
        <ExportRow label="PDF" result={current?.pdf} />
        <ExportRow label="DOCX" result={current?.docx} />
      </div>
      <p className="text-[11px] text-(--text-secondary) mt-3 leading-relaxed">
        Reads the text back out of each file and searches it for your {terms.length} JD keywords, the way an
        ATS would.
      </p>
    </GlassCard>
  );
}

function ExportRow({ label, result }) {
  let icon;
  let text;
  let tone = "text-(--text-secondary)";

  if (!result) {
    icon = <Loader2 className="w-4 h-4 animate-spin text-(--text-secondary)" aria-hidden="true" />;
    text = "Checking…";
  } else if (result.status === "unavailable") {
    icon = <Monitor className="w-4 h-4 text-(--text-secondary)" aria-hidden="true" />;
    text = "Checked in the desktop app";
  } else if (result.status === "error") {
    icon = <AlertTriangle className="w-4 h-4 text-warning" aria-hidden="true" />;
    text = "Couldn't check this file";
    tone = "text-warning";
  } else {
    const allReadable = result.unreadable.length === 0;
    icon = allReadable ? (
      <CheckCircle2 className="w-4 h-4 text-success" aria-hidden="true" />
    ) : (
      <AlertTriangle className="w-4 h-4 text-warning" aria-hidden="true" />
    );
    text = `${result.readable.length}/${result.total} keywords readable`;
    tone = allReadable ? "text-success" : "text-warning";
  }

  return (
    <div>
      <div className="flex items-center gap-2 text-xs">
        {icon}
        <span className="font-semibold text-(--text-primary) w-10">{label}</span>
        <span className={tone}>{text}</span>
      </div>
      {result?.status === "done" && result.unreadable.length > 0 && (
        <p className="text-[11px] text-(--text-secondary) mt-1 ml-6">
          Not found in the {label}: {result.unreadable.join(", ")}
        </p>
      )}
      {result?.status === "error" && (
        <p className="text-[11px] text-(--text-secondary) mt-1 ml-6">{result.error}</p>
      )}
    </div>
  );
}
