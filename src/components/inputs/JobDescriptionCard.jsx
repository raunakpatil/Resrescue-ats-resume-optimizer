import { useId } from "react";
import { Briefcase } from "lucide-react";
import { useAppStore } from "../../store/appStore";
import { MAX_INPUT_LENGTH } from "../../utils/constants";
import { GlassCard } from "../ui/glass/GlassCard";

export function JobDescriptionCard() {
  const id = useId();
  const jobDescription = useAppStore((s) => s.jobDescription);
  const setJD = useAppStore((s) => s.setJD);

  return (
    <GlassCard className="p-6 lg:p-8 flex flex-col h-full relative overflow-hidden" hoverEffect={false}>
      <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-(--accent-primary) to-transparent opacity-30" />
      <div className="mb-4">
        <h3 className="flex items-center gap-2 text-[18px] font-bold text-(--text-primary) mb-1">
          <Briefcase className="w-5 h-5 text-indigo-400" aria-hidden="true" />
          <label htmlFor={`${id}-jd`}>What They Want</label>
        </h3>
        <p className="text-(--text-secondary) text-[13px]">Paste the job description.</p>
      </div>
      <div className="relative flex-1 mt-11">
        <textarea
          id={`${id}-jd`}
          value={jobDescription}
          onChange={(e) => setJD(e.target.value)}
          placeholder="Paste the complete job posting here — including all requirements, responsibilities, and qualifications..."
          className="textarea-field h-[300px]"
          spellCheck={false}
        />
        <div
          className="absolute bottom-4 right-4 text-[10px] font-mono text-(--text-secondary) bg-(--bg-primary) px-2 py-1 rounded-sm"
          aria-label={`${jobDescription.length} of ${MAX_INPUT_LENGTH} characters`}
        >
          {jobDescription.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}
        </div>
      </div>
    </GlassCard>
  );
}
