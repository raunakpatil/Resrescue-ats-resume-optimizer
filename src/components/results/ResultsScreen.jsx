import { useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { FileText, FilePenLine, BarChart3, Mail, Lightbulb, MessageSquare, Target, RefreshCw, PlusCircle, ExternalLink, KanbanSquare } from "lucide-react";
import { useAppStore } from "../../store/appStore";
import { GlassButton } from "../ui/glass/GlassButton";
import { ResumeTab } from "./ResumeTab";
import { ReviewTab } from "./ReviewTab";
import { AnalysisTab } from "./AnalysisTab";
import { CoverLetterTab, InterviewTab, ProjectSuggestionsTab, RecruiterMessageTab } from "./ExtrasTabs";
import { useAutosaveReview } from "./useResults";

const TABS = [
  { id: "resume", label: "Optimized Resume", Icon: FileText },
  { id: "review", label: "Review & Edit", Icon: FilePenLine },
  { id: "analysis", label: "ATS Analysis", Icon: BarChart3 },
  { id: "cover-letter", label: "Cover Letter", Icon: Mail },
  { id: "recruiter-msg", label: "Recruiter Message", Icon: MessageSquare },
  { id: "project-suggestions", label: "Project Suggestions", Icon: Lightbulb },
  { id: "interview", label: "Interview Prep", Icon: Target },
];

function TabPanel({ id, result }) {
  switch (id) {
    case "review":
      return <ReviewTab />;
    case "analysis":
      return <AnalysisTab />;
    case "cover-letter":
      return <CoverLetterTab result={result} />;
    case "recruiter-msg":
      return <RecruiterMessageTab result={result} />;
    case "project-suggestions":
      return <ProjectSuggestionsTab result={result} />;
    case "interview":
      return <InterviewTab result={result} />;
    default:
      return <ResumeTab />;
  }
}

export function ResultsScreen() {
  const { result, jobUrl, optimizationMode, setStep, setScreen, reset, resetForNewJD } = useAppStore(
    useShallow((s) => ({
      result: s.pipelineResult,
      jobUrl: s.jobUrl,
      optimizationMode: s.optimizationMode,
      setStep: s.setStep,
      setScreen: s.setScreen,
      reset: s.reset,
      resetForNewJD: s.resetForNewJD,
    }))
  );
  const [activeTab, setActiveTab] = useState("resume");
  const tabRefs = useRef({});
  useAutosaveReview();

  if (!result) {
    return (
      <div className="text-center py-20">
        <p className="text-text-secondary">No results yet. Run an optimization first.</p>
        <GlassButton onClick={() => setStep(2)} className="mt-4 mx-auto">
          Start
        </GlassButton>
      </div>
    );
  }

  // Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern, automatic activation)
  const onTabKeyDown = (e) => {
    const index = TABS.findIndex((t) => t.id === activeTab);
    const next = {
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: TABS.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const tab = TABS[(next + TABS.length) % TABS.length];
    setActiveTab(tab.id);
    tabRefs.current[tab.id]?.focus();
  };

  return (
    <div className="max-w-[1600px] 2xl:max-w-[2000px] mx-auto px-4 xl:px-8 2xl:px-16 py-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-6 border-b border-(--glass-border)">
        <div>
          <h1 className="font-display text-[2rem] font-bold text-(--text-primary) tracking-tight">
            {optimizationMode === "pro" ? "Your Optimized Pro Resume 🎉" : "Your Optimized God-Like Resume ⚡"}
          </h1>
          {result?.jdAnalysis?.job_title && (
            <p className="text-(--text-secondary) text-[15px] mt-1.5">
              Tailored for: <span className="text-[#a5b4fc] font-semibold">{result.jdAnalysis.job_title}</span>
              {result?.jdAnalysis?.company_name && <> at {result.jdAnalysis.company_name}</>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {jobUrl && (
            <GlassButton
              variant="primary"
              onClick={() => window.open(jobUrl, "_blank", "noopener,noreferrer")}
              className="bg-purple-600 hover:bg-purple-500 text-white border-purple-500/50 shadow-[0_0_15px_rgba(147,51,234,0.3)]"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" /> Apply Now
            </GlassButton>
          )}
          <GlassButton variant="secondary" onClick={() => setScreen("applications")}>
            <KanbanSquare className="w-4 h-4" aria-hidden="true" /> Applications
          </GlassButton>
          <GlassButton variant="secondary" onClick={resetForNewJD} className="border-(--accent-primary)/30 text-indigo-400">
            <RefreshCw className="w-4 h-4" aria-hidden="true" /> Tailor to New Job
          </GlassButton>
          <GlassButton
            variant="secondary"
            onClick={() => {
              reset();
              setStep(1);
            }}
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" /> Start Over
          </GlassButton>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <nav className="w-full lg:w-[250px] shrink-0 lg:sticky lg:top-28 z-20" aria-label="Results">
          <div
            role="tablist"
            aria-orientation="vertical"
            aria-label="Results"
            onKeyDown={onTabKeyDown}
            className="rounded-2xl border border-(--glass-border) bg-(--glass-surface) backdrop-blur-2xl p-3 flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible hide-scrollbar"
          >
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  ref={(el) => (tabRefs.current[id] = el)}
                  id={`tab-${id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls="results-panel"
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[14.5px] font-medium transition-colors text-left whitespace-nowrap lg:whitespace-normal focus-visible:outline-2 focus-visible:outline-(--accent-primary) ${
                    isActive
                      ? "bg-(--accent-primary)/10 text-(--text-primary) border border-(--glass-border) ring-1 ring-(--accent-primary)/50"
                      : "text-(--text-secondary) hover:bg-(--glass-surface) hover:text-(--text-primary) border border-transparent"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? "text-(--accent-primary)" : ""}`} aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>
        </nav>

        <div
          id="results-panel"
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          tabIndex={0}
          className="flex-1 w-full min-w-0 rounded-2xl border border-(--glass-border) bg-(--glass-surface) backdrop-blur-2xl shadow-(--glass-shadow) p-6 md:p-8 focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
        >
          <TabPanel id={activeTab} result={result} />
        </div>
      </div>
    </div>
  );
}
