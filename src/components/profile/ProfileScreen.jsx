import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { UserRound, Save, Trash2, ArrowRight, CheckCircle2, Zap } from "lucide-react";
import { useProfileStore } from "../../store/profileStore";
import { useAppStore } from "../../store/appStore";
import { MAX_INPUT_LENGTH, MIN_RESUME_LENGTH } from "../../utils/constants";
import { GlassButton } from "../ui/glass/GlassButton";
import { GlassCard } from "../ui/glass/GlassCard";
import { UploadResumeButton } from "../inputs/UploadResumeButton";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/**
 * The master career profile: the user's whole work history, kept once. Each application starts
 * from it instead of a fresh upload, and its parsed version is reused so parsing runs only once.
 */
export function ProfileScreen() {
  const { profile, status, load } = useProfileStore();

  useEffect(() => {
    if (status === "idle") load();
  }, [status, load]);

  if (status === "idle" || status === "loading") {
    return <p className="max-w-5xl mx-auto px-4 py-8 text-(--text-secondary)" role="status">Loading your profile…</p>;
  }
  // Remounts with the saved text whenever a save lands
  return <ProfileEditor key={profile?.updatedAt ?? "none"} profile={profile} />;
}

function ProfileEditor({ profile }) {
  const id = useId();
  const { save, clear } = useProfileStore.getState();
  const { setResume, resetForNewJD } = useAppStore.getState();
  const [text, setText] = useState(profile?.text ?? "");
  const [saving, setSaving] = useState(false);

  const trimmed = text.trim();
  const unsaved = trimmed !== (profile?.text ?? "");
  const tooLong = text.length > MAX_INPUT_LENGTH;
  const tooShort = trimmed.length > 0 && trimmed.length < MIN_RESUME_LENGTH;

  const onSave = async () => {
    setSaving(true);
    try {
      await save(trimmed);
      toast.success("Profile saved");
    } catch (err) {
      toast.error(`Couldn't save the profile: ${err?.message || err}`);
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!window.confirm("Delete your saved profile? Your applications are kept.")) return;
    try {
      await clear();
      setText("");
      toast.success("Profile deleted");
    } catch (err) {
      toast.error(err?.message || String(err));
    }
  };

  const useForNewJob = () => {
    resetForNewJD();
    setResume(profile.text);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 xl:px-8 py-8">
      <h1 className="font-display text-[2rem] font-bold text-(--text-primary) tracking-tight flex items-center gap-3">
        <UserRound className="w-7 h-7 text-(--accent-primary)" aria-hidden="true" /> Career profile
      </h1>
      <p className="text-(--text-secondary) text-[14px] mt-1 max-w-3xl">
        Keep your full work history here once: every role, project, skill and certificate, even the ones that don't fit on one
        page. Each tailored resume starts from it, and the agents pick what fits the job.
      </p>

      <GlassCard className="p-6 mt-6" hoverEffect={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <label htmlFor={`${id}-text`} className="text-[15px] font-bold text-(--text-primary)">
            Your full career history
          </label>
          <UploadResumeButton onText={setText} />
        </div>
        <textarea
          id={`${id}-text`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your most complete resume, or upload a PDF, DOCX or TXT file…"
          aria-describedby={`${id}-help`}
          className="textarea-field h-[420px] text-[13px]"
          spellCheck={false}
        />
        <div id={`${id}-help`} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px]" aria-live="polite">
          <span className={tooLong ? "text-error" : "text-(--text-secondary)"}>
            {text.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()} characters
            {tooLong && " (too long to optimize: trim it a little)"}
            {tooShort && ` (the optimizer needs at least ${MIN_RESUME_LENGTH})`}
          </span>
          <span className="text-(--text-secondary)">
            {profile?.updatedAt ? `Saved ${dateFormat.format(new Date(profile.updatedAt))}` : "Not saved yet"}
            {unsaved && profile && " · unsaved changes"}
          </span>
        </div>
        {profile?.parsed && !unsaved && (
          <p className="mt-3 flex items-center gap-2 text-[12px] text-success">
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            Already parsed: optimizations that start from this profile skip the parsing step.
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <GlassButton variant="primary" onClick={onSave} disabled={saving || !trimmed || tooLong || !unsaved}>
            {unsaved || !profile ? (
              <>
                <Save className="w-4 h-4" aria-hidden="true" /> Save profile
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Saved
              </>
            )}
          </GlassButton>
          {profile && (
            <GlassButton variant="secondary" onClick={useForNewJob} disabled={unsaved}>
              Tailor it to a job <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </GlassButton>
          )}
          {profile && (
            <GlassButton variant="ghost" onClick={onDelete} className="text-red-400 hover:text-red-300 ml-auto">
              <Trash2 className="w-4 h-4" aria-hidden="true" /> Delete profile
            </GlassButton>
          )}
        </div>
      </GlassCard>
    </div>
  );
}
