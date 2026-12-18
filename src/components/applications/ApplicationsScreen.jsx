import { useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import clsx from "clsx";
import { Search, Plus, Loader2, KanbanSquare, DownloadCloud, UploadCloud } from "lucide-react";
import { useApplicationsStore } from "../../store/applicationsStore";
import { useAppStore } from "../../store/appStore";
import { useProfileStore } from "../../store/profileStore";
import { backupFileName } from "../../utils/backup";
import { downloadBlob } from "../../utils/resumeExport";
import { APPLICATION_STATUSES, matchesSearch } from "../../utils/applications";
import { GlassButton } from "../ui/glass/GlassButton";
import { ApplicationCard } from "./ApplicationCard";

/**
 * The tracker board: every tailored resume as a card, in columns from Saved to Offer (and Closed).
 * Cards move with the status menu on each card or by dragging between columns.
 */
export function ApplicationsScreen() {
  const searchId = useId();
  const { items, status, error, load, update } = useApplicationsStore();
  const resetForNewJD = useAppStore((s) => s.resetForNewJD);
  const [query, setQuery] = useState("");
  const [backingUp, setBackingUp] = useState(false);
  const [dragOver, setDragOver] = useState(null);

  useEffect(() => {
    if (status === "idle") load();
  }, [status, load]);

  const visible = useMemo(() => items.filter((item) => matchesSearch(item, query)), [items, query]);
  const columns = useMemo(
    () => APPLICATION_STATUSES.map((s) => ({ ...s, cards: visible.filter((item) => (item.status || "saved") === s.id) })),
    [visible]
  );

  const move = (id, nextStatus) => {
    const item = items.find((i) => i.id === id);
    if (!item || item.status === nextStatus) return;
    const label = APPLICATION_STATUSES.find((s) => s.id === nextStatus)?.label;
    update(id, { status: nextStatus })
      .then(() => toast.success(`${item.companyName} moved to ${label}`))
      .catch((err) => toast.error(`Couldn't move it: ${err?.message || err}`));
  };

  const backUp = async () => {
    setBackingUp(true);
    try {
      const backup = await useApplicationsStore.getState().exportBackup(useProfileStore.getState().profile);
      downloadBlob(new Blob([JSON.stringify(backup)], { type: "application/json" }), backupFileName());
      toast.success(`Backed up ${backup.applications.length} applications${backup.profile ? " and your profile" : ""}`);
    } catch (err) {
      toast.error(`Couldn't create the backup: ${err?.message || err}`);
    } finally {
      setBackingUp(false);
    }
  };

  const restore = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const { added, skipped, profile } = await useApplicationsStore.getState().importBackup(await file.text());
      const profiles = useProfileStore.getState();
      let profileNote = "";
      if (profile && profile.text !== profiles.profile?.text) {
        if (!profiles.profile || window.confirm("Also replace your career profile with the one in the backup?")) {
          await profiles.save(profile.text);
          profileNote = " and your profile";
        }
      }
      toast.success(
        `Restored ${added} application${added === 1 ? "" : "s"}${profileNote}` + (skipped ? ` (${skipped} already here)` : "")
      );
    } catch (err) {
      toast.error(err?.message || String(err));
    }
  };

  return (
    <div className="max-w-[1600px] 2xl:max-w-[2000px] mx-auto px-4 xl:px-8 2xl:px-16 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-[2rem] font-bold text-(--text-primary) tracking-tight flex items-center gap-3">
            <KanbanSquare className="w-7 h-7 text-(--accent-primary)" aria-hidden="true" /> Applications
          </h1>
          <p className="text-(--text-secondary) text-[14px] mt-1">
            Every resume you tailor lands here. Move each one along as you hear back.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <label htmlFor={searchId} className="sr-only">
              Search applications
            </label>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-(--text-secondary)" aria-hidden="true" />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company, title or notes"
              className="w-72 pl-9 pr-3 py-2.5 rounded-xl bg-(--bg-primary) border border-(--glass-border) text-[13px] text-(--text-primary) focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
            />
          </div>
          <GlassButton variant="secondary" onClick={backUp} disabled={backingUp || items.length === 0} title="Download every application and your profile as one file">
            {backingUp ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <DownloadCloud className="w-4 h-4" aria-hidden="true" />} Back up
          </GlassButton>
          <label
            htmlFor={`${searchId}-restore`}
            title="Add the applications from a backup file"
            className="flex items-center gap-2 rounded-xl border border-(--glass-border) bg-(--glass-surface) px-5 py-2.5 text-sm font-medium text-(--text-primary) cursor-pointer hover:bg-(--glass-surface-hover) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--accent-primary)"
          >
            <UploadCloud className="w-4 h-4" aria-hidden="true" /> Restore
            <input id={`${searchId}-restore`} type="file" accept=".json,application/json" className="sr-only" onChange={restore} />
          </label>
          <GlassButton
            variant="primary"
            onClick={resetForNewJD}
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Tailor for a new job
          </GlassButton>
        </div>
      </div>

      {status === "loading" && items.length === 0 && (
        <p className="flex items-center gap-2 text-(--text-secondary)" role="status">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading your applications…
        </p>
      )}
      {status === "error" && (
        <p role="alert" className="text-error text-sm mb-4">
          {error}
        </p>
      )}
      {status === "ready" && items.length === 0 && (
        <div className="text-center py-16 rounded-2xl border border-dashed border-(--glass-border)">
          <p className="text-(--text-primary) font-semibold">No applications yet</p>
          <p className="text-(--text-secondary) text-sm mt-1">Tailor your resume to a job and it shows up here.</p>
        </div>
      )}
      {query && visible.length === 0 && items.length > 0 && (
        <p className="text-(--text-secondary) text-sm mb-4" role="status">
          Nothing matches “{query}”.
        </p>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 items-start">
          {columns.map((column) => (
            <section
              key={column.id}
              aria-labelledby={`column-${column.id}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(column.id);
              }}
              onDragLeave={() => setDragOver((current) => (current === column.id ? null : current))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                move(e.dataTransfer.getData("text/plain"), column.id);
              }}
              className={clsx(
                "rounded-2xl border p-3 min-h-40 transition-colors",
                dragOver === column.id
                  ? "border-(--accent-primary) bg-(--accent-primary)/10"
                  : "border-(--glass-border) bg-(--glass-surface) backdrop-blur-2xl"
              )}
            >
              <div className="flex items-baseline justify-between px-1 mb-3">
                <h2 id={`column-${column.id}`} className="text-[13px] font-bold uppercase tracking-wider text-(--text-primary)">
                  {column.label}
                </h2>
                <span className="text-[12px] text-(--text-secondary)" aria-label={`${column.cards.length} applications`}>
                  {column.cards.length}
                </span>
              </div>
              <ul className="space-y-2.5">
                {column.cards.map((item) => (
                  <ApplicationCard key={item.id} item={item} onMove={move} />
                ))}
              </ul>
              {column.cards.length === 0 && <p className="text-[11px] text-(--text-secondary) px-1">{column.hint}</p>}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
