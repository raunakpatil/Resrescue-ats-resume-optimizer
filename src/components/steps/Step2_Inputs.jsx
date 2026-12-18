import { useId, useState } from "react";
import { toast } from "sonner";
import clsx from "clsx";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, FileText, Globe, Shield } from "lucide-react";
import { useAppStore } from "../../store/appStore";
import { validateInputs } from "../../utils/validators";
import { GlassCard } from "../ui/glass/GlassCard";
import { GlassButton } from "../ui/glass/GlassButton";
import { JobDescriptionCard } from "../inputs/JobDescriptionCard";
import { ResumeCard } from "../inputs/ResumeCard";
import { JobSearchPanel } from "../inputs/JobSearchPanel";
import { canSearchJobs } from "../../utils/platform";

const PATHS = [
  { id: "manual", title: "I have a Job Description", hint: "Paste the text manually", Icon: FileText, tone: "indigo" },
  { id: "jobspy", title: "Find me a Job (JobSpy)", hint: "Search LinkedIn, Indeed & more", Icon: Globe, tone: "purple" },
];

const stagger = {
  hidden: { opacity: 0, y: 20 },
  visible: (i) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.5, type: "spring" } }),
};

/** Step 2: the job description and the resume, typed, uploaded, searched for or taken from the profile. */
export function Step2_Inputs() {
  const id = useId();
  const setStep = useAppStore((s) => s.setStep);
  const [errors, setErrors] = useState([]);
  const [path, setPath] = useState("manual"); // "manual" | "jobspy"

  const handleContinue = () => {
    const { jobDescription, resumeText } = useAppStore.getState();
    const validationErrors = validateInputs(jobDescription, resumeText);
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      toast.error(validationErrors[0]);
      return;
    }
    setErrors([]);
    setStep(3);
  };

  return (
    <div className="max-w-[1600px] 2xl:max-w-[2000px] mx-auto px-4 xl:px-8 2xl:px-16 pt-4 pb-12 w-full flex flex-col min-h-screen">
      <motion.div custom={0} initial="hidden" animate="visible" variants={stagger} className="flex flex-col items-center mb-8">
        <h1 className="font-display text-[1.5rem] md:text-[2rem] font-bold text-(--text-primary) mb-2 tracking-tight">
          Let's find your perfect match.
        </h1>
        <p className="text-(--text-secondary) text-[14px] text-center max-w-lg mb-6">
          {canSearchJobs()
            ? "Paste a job description, or search job boards with the JobSpy console."
            : "Paste the job description and your resume. (Job board search is in the Windows app.)"}
        </p>

        {canSearchJobs() && (
        <fieldset className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-3xl">
          <legend className="sr-only">How do you want to add the job?</legend>
          {PATHS.map(({ id: pathId, title, hint, Icon, tone }) => {
            const on = path === pathId;
            return (
              <label
                key={pathId}
                className={clsx(
                  "p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center text-center",
                  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--accent-primary)",
                  on
                    ? tone === "indigo"
                      ? "border-indigo-500 bg-indigo-500/10 shadow-[0_0_30px_-5px_rgba(99,102,241,0.3)]"
                      : "border-purple-500 bg-purple-500/10 shadow-[0_0_30px_-5px_rgba(168,85,247,0.3)]"
                    : tone === "indigo"
                      ? "border-(--glass-border) bg-(--bg-secondary) hover:border-indigo-500/50"
                      : "border-(--glass-border) bg-(--bg-secondary) hover:border-purple-500/50"
                )}
              >
                <input type="radio" name={`${id}-path`} value={pathId} checked={on} onChange={() => setPath(pathId)} className="sr-only" />
                <span
                  className={clsx(
                    "p-3 rounded-full mb-3",
                    on ? (tone === "indigo" ? "bg-indigo-500 text-white" : "bg-purple-500 text-white") : "bg-(--bg-primary) text-(--text-secondary)"
                  )}
                >
                  <Icon className="w-6 h-6" aria-hidden="true" />
                </span>
                <span className="font-bold text-[15px] text-(--text-primary) mb-1">{title}</span>
                <span className="text-[12px] text-(--text-secondary)">{hint}</span>
              </label>
            );
          })}
        </fieldset>
        )}
      </motion.div>

      <AnimatePresence mode="wait">
        {path === "manual" ? (
          <motion.div
            key="manual"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 flex-1"
          >
            <JobDescriptionCard />
            <ResumeCard />
          </motion.div>
        ) : (
          <motion.div key="jobspy" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }}>
            <JobSearchPanel onJobChosen={() => setPath("manual")} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {errors.length > 0 && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-6">
            <GlassCard className="p-4 border-red-500/50 bg-red-500/10 flex items-start gap-3" hoverEffect={false} role="alert">
              <Shield className="w-5 h-5 text-red-500 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                {errors.map((err, i) => (
                  <p key={i} className="text-red-500 text-[13px] font-medium">
                    {err}
                  </p>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div custom={4} initial="hidden" animate="visible" variants={stagger} className="flex justify-between items-center mt-auto pt-6 border-t border-(--glass-border)">
        <GlassButton variant="secondary" onClick={() => setStep(1)} className="px-6">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back
        </GlassButton>
        <GlassButton
          variant="primary"
          onClick={handleContinue}
          className="px-8 py-3 bg-linear-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 shadow-[0_0_20px_rgba(99,102,241,0.4)]"
        >
          Optimize Resume <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </GlassButton>
      </motion.div>
    </div>
  );
}
