import { useId } from "react";
import { toast } from "sonner";
import { User, TestTube, UserRound, Save, CheckCircle2 } from "lucide-react";
import { useAppStore } from "../../store/appStore";
import { useProfileStore } from "../../store/profileStore";
import { SAMPLE_JD, SAMPLE_RESUME } from "../../utils/sampleData";
import { MAX_INPUT_LENGTH } from "../../utils/constants";
import { GlassCard } from "../ui/glass/GlassCard";
import { GlassButton } from "../ui/glass/GlassButton";
import { UploadResumeButton } from "./UploadResumeButton";

/** The resume input: paste, upload, load the saved career profile, or save this text as the profile. */
export function ResumeCard() {
  const id = useId();
  const resumeText = useAppStore((s) => s.resumeText);
  const setResume = useAppStore((s) => s.setResume);
  const setJD = useAppStore((s) => s.setJD);
  const profile = useProfileStore((s) => s.profile);
  const saveProfile = useProfileStore((s) => s.save);

  const fromProfile = Boolean(profile?.text) && resumeText.trim() === profile.text;

  const useSample = () => {
    setJD(SAMPLE_JD);
    setResume(SAMPLE_RESUME);
    toast.success("Sample data loaded. Press Optimize Resume to try it.");
  };

  const saveAsProfile = async () => {
    if (profile && !window.confirm("Replace your saved career profile with this text?")) return;
    try {
      await saveProfile(resumeText);
      toast.success("Saved as your career profile");
    } catch (err) {
      toast.error(`Couldn't save the profile: ${err?.message || err}`);
    }
  };

  return (
    <GlassCard className="p-6 lg:p-8 flex flex-col h-full relative overflow-hidden" hoverEffect={false}>
      <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-purple-400 to-transparent opacity-30" />
      <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
        <div>
          <h3 className="flex items-center gap-2 text-[18px] font-bold text-(--text-primary) mb-1">
            <User className="w-5 h-5 text-purple-400" aria-hidden="true" />
            <label htmlFor={`${id}-resume`}>Your Resume</label>
          </h3>
          <p className="text-(--text-secondary) text-[13px]">Paste or upload your resume, or start from your career profile.</p>
        </div>
        <GlassButton variant="secondary" onClick={useSample} className="py-1 text-xs">
          <TestTube className="w-3.5 h-3.5 text-(--accent-primary)" aria-hidden="true" /> Load Sample
        </GlassButton>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <UploadResumeButton onText={setResume} />
        {profile && !fromProfile && (
          <button
            type="button"
            onClick={() => setResume(profile.text)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-(--accent-primary)/15 border border-(--accent-primary)/30 text-(--text-primary) text-[11px] font-bold uppercase tracking-wider hover:bg-(--accent-primary)/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)"
          >
            <UserRound className="w-3.5 h-3.5" aria-hidden="true" /> Use my profile
          </button>
        )}
        {fromProfile && (
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-success">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> From your career profile
            {profile.parsed && " · already parsed"}
          </span>
        )}
        {!fromProfile && resumeText.trim().length > 0 && (
          <button
            type="button"
            onClick={saveAsProfile}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-(--glass-border) text-(--text-secondary) text-[11px] font-semibold hover:text-(--text-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" /> Save as my profile
          </button>
        )}
        <span className="text-(--text-secondary) text-[11px] italic ml-auto">PDF, DOCX or TXT</span>
      </div>

      <div className="relative flex-1">
        <textarea
          id={`${id}-resume`}
          value={resumeText}
          onChange={(e) => setResume(e.target.value)}
          placeholder="Paste your resume as plain text here…"
          className="textarea-field h-[300px]"
          spellCheck={false}
        />
        <div
          className="absolute bottom-4 right-4 text-[10px] font-mono text-(--text-secondary) bg-(--bg-primary) px-2 py-1 rounded-sm"
          aria-label={`${resumeText.length} of ${MAX_INPUT_LENGTH} characters`}
        >
          {resumeText.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}
        </div>
      </div>
    </GlassCard>
  );
}
