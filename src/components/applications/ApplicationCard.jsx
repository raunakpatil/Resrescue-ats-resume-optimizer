import { useId, useState } from "react";
import { toast } from "sonner";
import { Download, ExternalLink, FileType, Loader2, StickyNote, Trash2 } from "lucide-react";
import { useApplicationsStore } from "../../store/applicationsStore";
import { useAppStore } from "../../store/appStore";
import { useSettingsStore } from "../../store/settingsStore";
import { APPLICATION_STATUSES } from "../../utils/applications";
import { applyReview, isReview } from "../../utils/resumeReview";
import { downloadResumeDocx, downloadResumePdf } from "../../utils/resumeExport";
import { isTemplateId, templateInfo } from "../../templates/registry";

const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

function IconButton({ label, onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="rounded-md p-1.5 text-(--text-secondary) hover:text-(--text-primary) hover:bg-white/10 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
    >
      {children}
    </button>
  );
}

export function ApplicationCard({ item, onMove }) {
  const id = useId();
  const { get, update, remove } = useApplicationsStore();
  const showResults = useAppStore((s) => s.showResults);
  const [busy, setBusy] = useState(null); // "open" | "pdf" | "docx"
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState(item.notes || "");

  const loadRecord = async () => {
    const record = await get(item.id);
    if (!record?.result?.finalResume) throw new Error("This application's resume couldn't be read");
    return record;
  };

  const withBusy = (kind, fn) => async () => {
    setBusy(kind);
    try {
      await fn();
    } catch (err) {
      toast.error(err?.message || String(err));
    } finally {
      setBusy(null);
    }
  };

  const open = withBusy("open", async () => {
    const record = await loadRecord();
    if (isTemplateId(record.template)) useSettingsStore.getState().setTemplate(record.template);
    showResults({
      result: record.result,
      review: isReview(record.review) ? record.review : null,
      applicationId: record.id,
      jobUrl: record.jobUrl || "",
      jobDescription: record.jobDescription || "",
      optimizationMode: record.mode,
    });
  });

  const exportAs = (kind) =>
    withBusy(kind, async () => {
      const record = await loadRecord();
      const resume = applyReview(record.result.finalResume, isReview(record.review) ? record.review : null);
      const { template, paperSize, dateStyle } = useSettingsStore.getState();
      const settings = { paperSize, dateStyle };
      if (kind === "pdf") await downloadResumePdf(resume, isTemplateId(record.template) ? record.template : template, settings);
      else await downloadResumeDocx(resume, settings);
      toast.success(`${kind.toUpperCase()} downloaded`);
    });

  const saveNotes = () => {
    if (notes === (item.notes || "")) return;
    update(item.id, { notes }).catch((err) => toast.error(`Couldn't save the note: ${err?.message || err}`));
  };

  const del = () => {
    if (!window.confirm(`Delete the application for ${item.companyName}? Its resume, edits and notes are removed.`)) return;
    remove([item.id])
      .then(() => toast.success("Application deleted"))
      .catch((err) => toast.error(err?.message || String(err)));
  };

  const scoreGain = typeof item.score === "number" && typeof item.baselineScore === "number" ? item.score - item.baselineScore : null;

  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", item.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className="rounded-xl border border-(--glass-border) bg-(--bg-secondary) p-3 cursor-grab active:cursor-grabbing"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[14px] font-bold text-(--text-primary) truncate" title={item.companyName}>
            {item.companyName || "Unknown company"}
          </h3>
          <p className="text-[12px] text-(--text-secondary) line-clamp-2">{item.jobTitle}</p>
        </div>
        {typeof item.score === "number" && (
          <span
            className="shrink-0 rounded-full bg-(--accent-primary)/15 px-2 py-0.5 text-[11px] font-bold text-(--accent-primary)"
            title={scoreGain != null ? `ATS score ${item.score}, up ${scoreGain} from your original resume` : `ATS score ${item.score}`}
          >
            {item.score}
            <span className="sr-only"> ATS score</span>
          </span>
        )}
      </div>

      <p className="mt-1.5 text-[11px] text-(--text-secondary)">
        {dateFormat.format(new Date(item.createdAt))} · {templateInfo(item.template).name}
        {scoreGain > 0 && <span className="text-success"> · +{scoreGain}</span>}
      </p>
      {item.notes && !notesOpen && <p className="mt-1.5 text-[11px] text-(--text-primary) line-clamp-2 italic">{item.notes}</p>}

      {notesOpen && (
        <div className="mt-2">
          <label htmlFor={`${id}-notes`} className="sr-only">
            Notes for {item.companyName}
          </label>
          <textarea
            id={`${id}-notes`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={saveNotes}
            rows={3}
            maxLength={5000}
            placeholder="Recruiter name, interview dates, follow-ups…"
            className="textarea-field text-[12px] min-h-0"
          />
        </div>
      )}

      <div className="mt-2.5 flex items-center gap-1">
        <button
          type="button"
          onClick={open}
          disabled={busy !== null}
          aria-label={`Open ${item.companyName}, ${item.jobTitle}`}
          className="rounded-md bg-(--accent-primary) px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-(--accent-primary-hover) disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)"
        >
          {busy === "open" ? <Loader2 className="w-3 h-3 animate-spin" aria-label="Opening" /> : "Open"}
        </button>
        <label htmlFor={`${id}-status`} className="sr-only">
          Status for {item.companyName}
        </label>
        <select
          id={`${id}-status`}
          value={item.status || "saved"}
          onChange={(e) => onMove(item.id, e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-(--glass-border) bg-(--bg-primary) px-1.5 py-1 text-[11px] text-(--text-primary) focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
        >
          {APPLICATION_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-1.5 flex items-center justify-end gap-0.5">
        {item.jobUrl && (
          <IconButton label="Open the job posting" onClick={() => window.open(item.jobUrl, "_blank", "noopener,noreferrer")}>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </IconButton>
        )}
        <IconButton label={notesOpen ? "Hide notes" : "Notes"} onClick={() => setNotesOpen((v) => !v)}>
          <StickyNote className="w-3.5 h-3.5" aria-hidden="true" />
        </IconButton>
        <IconButton label="Download PDF" onClick={exportAs("pdf")} disabled={busy !== null}>
          {busy === "pdf" ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Download className="w-3.5 h-3.5" aria-hidden="true" />}
        </IconButton>
        <IconButton label="Download DOCX" onClick={exportAs("docx")} disabled={busy !== null}>
          {busy === "docx" ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <FileType className="w-3.5 h-3.5" aria-hidden="true" />}
        </IconButton>
        <IconButton label={`Delete the application for ${item.companyName}`} onClick={del}>
          <Trash2 className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  );
}
