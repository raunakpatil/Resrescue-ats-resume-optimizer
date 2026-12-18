import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "../../store/appStore";
import { useApplicationsStore } from "../../store/applicationsStore";
import { useProfileStore, cachedParseFor } from "../../store/profileStore";
import { useSettingsStore } from "../../store/settingsStore";
import { useResumeOptimizer } from "../../hooks/useResumeOptimizer";
import { applicationFromResult } from "../../utils/applications";
import { savePdfToDocuments } from "../../utils/resumeExport";
import { GlassCard } from "../ui/glass/GlassCard";
import { CheckCircle2, Loader2, AlertCircle, Sparkles, Target, Zap, FileText } from "lucide-react";
import { toast } from "sonner";
import processingGif from "../../assets/processing.gif";

const WITTY_ACTIONS = [
  "Teaching your resume recruiter dialect...",
  "Sprinkling ATS magic dust...",
  "Deep-diving into your GitHub repos...",
  "Translating corporate jargon into actual skills...",
  "Pixel-perfecting your page layout...",
  "Brewing the perfect professional summary...",
  "Convincing the robots you're human...",
  "Drafting your personalized cover letter...",
  "Preparing interview cheat sheets...",
];

const CARD_WITTY_ACTIONS = [
  "Analyzing semantic density...",
  "Re-calibrating action verbs...",
  "Negotiating with the ATS algorithm...",
  "Injecting high-impact keywords...",
  "Polishing bullet points to a mirror shine...",
  "Removing passive voice and generic fluff...",
  "Cross-referencing job requirements...",
  "Enhancing your digital first impression...",
  "Calculating optimal buzzword-to-substance ratio...",
  "Ensuring your resume survives the 6-second scan...",
];

const MOCK_DISCOVERIES = [
  "Found 18 hidden ATS keywords",
  "Added leadership framing",
  "Quantified ambiguous achievements",
  "Optimized formatting structure",
  "Fixed 3 passive voice phrases",
];

// Helper to map agent names to icons
const getAgentIcon = (name) => {
  if (name.includes("Keyword") || name.includes("ATS")) return <Target className="w-5 h-5 text-accent-primary" />;
  if (name.includes("Action") || name.includes("Bullet")) return <Zap className="w-5 h-5 text-amber-500" />;
  if (name.includes("Format") || name.includes("Layout")) return <FileText className="w-5 h-5 text-sky-400" />;
  return <Sparkles className="w-5 h-5 text-indigo-400" />;
};

export function Step4_Processing() {
  const setStep = useAppStore((s) => s.setStep);
  const {
    optimize,
    cancel,
    isProcessing,
    agentStates,
    overallProgress,
    result,
    errors,
  } = useResumeOptimizer();

  const handleCancel = () => {
    cancel();
    toast("Optimization cancelled");
    setStep(2);
  };

  const [wittyIndex, setWittyIndex] = useState(0);
  const [cardWittyIndex, setCardWittyIndex] = useState(0);
  const [discoveries, setDiscoveries] = useState([]);

  // Starts (or retries) the run with the current inputs. A resume that is exactly the saved
  // career profile reuses the profile's parse, so the parser agent doesn't run again.
  const start = () => {
    const { apiKey, jobDescription, resumeText, optimizationMode } = useAppStore.getState();
    if (!apiKey || !jobDescription || !resumeText) return;
    optimize(apiKey, jobDescription, resumeText, optimizationMode, {
      parsedResume: cachedParseFor(useProfileStore.getState().profile, resumeText),
      paperSize: useSettingsStore.getState().paperSize,
    });
  };

  useEffect(() => {
    start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isProcessing) return;
    const interval = setInterval(() => {
      setWittyIndex((prev) => (prev + 1) % WITTY_ACTIONS.length);
    }, 3500);
    const cardInterval = setInterval(() => {
      setCardWittyIndex((prev) => (prev + 1) % CARD_WITTY_ACTIONS.length);
    }, 2500);
    return () => {
      clearInterval(interval);
      clearInterval(cardInterval);
    };
  }, [isProcessing]);

  useEffect(() => {
    const numDiscoveries = Math.min(
      MOCK_DISCOVERIES.length,
      Math.floor((overallProgress / 100) * MOCK_DISCOVERIES.length)
    );
    setDiscoveries(MOCK_DISCOVERIES.slice(0, numDiscoveries));
  }, [overallProgress]);

  // Finished: save the application to the board, remember the profile's parse, save the PDF into
  // Documents (desktop app), then show the results.
  const handledResult = useRef(null);
  useEffect(() => {
    if (isProcessing || !result?.finalResume || handledResult.current === result) return undefined;
    handledResult.current = result;
    const { jobUrl, jobDescription, resumeText, optimizationMode } = useAppStore.getState();
    const { template, paperSize, dateStyle } = useSettingsStore.getState();

    const saved = useApplicationsStore
      .getState()
      .create(applicationFromResult(result, { jobUrl, jobDescription, template, mode: optimizationMode }))
      .then((entry) => entry.id)
      .catch((err) => {
        toast.error(`Couldn't add this to your applications: ${err?.message || err}`);
        return null;
      });

    if (!result.parsedFromCache && result.parsedResume) {
      useProfileStore.getState().cacheParse(resumeText, result.parsedResume).catch(() => {});
    }

    savePdfToDocuments(result.finalResume, template, { paperSize, dateStyle }, { company: result.jdAnalysis?.company_name }).catch(
      (err) => console.error("Failed background PDF save:", err)
    );

    let cancelled = false;
    const timer = setTimeout(async () => {
      const applicationId = await saved;
      if (cancelled) return;
      toast.success("Optimization complete! 🎉");
      useAppStore.getState().showResults({ result, applicationId });
    }, 1200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isProcessing, result]);

  const allDone = !isProcessing && !!result;
  // Several agents run at once, so the card stack follows the earliest one still working.
  const activeIndex = agentStates.findIndex((a) => a.status === "processing");
  const pendingIndex = agentStates.findIndex((a) => a.status === "pending");
  const safeCurrentIndex = allDone
    ? agentStates.length
    : activeIndex >= 0
      ? activeIndex
      : pendingIndex >= 0
        ? pendingIndex
        : agentStates.length;
  const completedCount = agentStates.filter((a) => a.status === "complete").length;
  const totalCount = agentStates.length;
  const hasErrors = errors.length > 0;
  const estimatedScoreBoost = Math.min(21, Math.floor((overallProgress / 100) * 21));

  return (
    <div className="max-w-[1600px] 2xl:max-w-[2000px] mx-auto px-4 xl:px-8 2xl:px-16 pt-6 pb-20 w-full relative">
      
      {/* Background glow effects */}
      <div className="absolute top-20 left-1/2 -translate-x-1/2 w-full max-w-3xl h-64 bg-(--accent-primary) rounded-full blur-[120px] opacity-[0.15] pointer-events-none" />

      {/* Header Section */}
      <div className="text-center mb-10 relative z-10 animate-fade-in">
        <h2 className="font-display text-[2rem] md:text-[2.5rem] font-bold text-(--text-primary) mb-6 tracking-tight leading-tight">
          {"We're making your resume harder to ignore.".split("").map((char, index) => (
            <motion.span
              key={index}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.05, delay: index * 0.04 }}
            >
              {char}
            </motion.span>
          ))}
        </h2>

        <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-16">
          <motion.div
            initial={{ scale: 0.8, opacity: 0, x: -50 }}
            animate={{ scale: 1, opacity: 1, x: 0 }}
            transition={{ duration: 0.5, type: "spring" }}
            className="relative rounded-3xl overflow-hidden shadow-[0_0_80px_rgba(251,146,60,0.35)] border border-(--glass-border)"
          >
            <img 
              src={processingGif} 
              alt="AI Processing Left" 
              className="w-32 h-24 md:w-48 md:h-36 object-cover"
            />
            <div className="absolute inset-0 bg-linear-to-br from-white/20 via-white/5 to-transparent pointer-events-none mix-blend-overlay" />
          </motion.div>

          <div className="flex flex-col items-center">
            <p className="text-(--text-secondary) text-[16px] md:text-[18px] mb-6 max-w-xl mx-auto leading-relaxed">
              Finding juicier keywords, sharper achievements, and<br className="hidden md:block" />fewer reasons to get filtered out.
            </p>
            
            {/* Animated Witty Text */}
            <div className="h-8 flex items-center justify-center">
              <p className="text-(--accent-primary) text-[15px] font-medium animate-pulse">
                {allDone ? "Optimization Complete! 🎉" : WITTY_ACTIONS[wittyIndex]}
              </p>
            </div>
          </div>

          <motion.div
            initial={{ scale: 0.8, opacity: 0, x: 50 }}
            animate={{ scale: 1, opacity: 1, x: 0 }}
            transition={{ duration: 0.5, type: "spring" }}
            className="relative rounded-3xl overflow-hidden shadow-[0_0_80px_rgba(251,146,60,0.35)] border border-(--glass-border)"
          >
            <img 
              src={processingGif} 
              alt="AI Processing Right" 
              className="w-32 h-24 md:w-48 md:h-36 object-cover scale-x-[-1]"
            />
            <div className="absolute inset-0 bg-linear-to-br from-white/20 via-white/5 to-transparent pointer-events-none mix-blend-overlay" />
          </motion.div>
        </div>
      </div>

      {/* Dual Column Layout */}
      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 relative z-10">
        
        {/* Left Column: 3D Card Stack */}
        <div className="lg:col-span-7 h-[400px] relative flex justify-center perspective-[1000px]">
          <AnimatePresence mode="popLayout">
            {agentStates.map((agent, i) => {
              // Calculate relative position to current active agent
              const diff = i - safeCurrentIndex;
              
              // Only render cards that are upcoming, active, or just finished
              if (diff < -1 || diff > 4) return null;
              
              const isDone = diff < 0;
              const isActive = diff === 0;
              const isUpcoming = diff > 0;
              
              // 3D positioning logic
              const scale = isDone ? 0.9 : 1 - (diff * 0.06);
              const yOffset = isDone ? -400 : diff * 45; // Completed cards fly UP
              const zIndex = isDone ? 0 : 50 - diff;
              const opacity = isDone ? 0 : 1 - (diff * 0.2);
              
              return (
                <motion.div
                  key={agent.id}
                  className="absolute top-4 w-[95%]"
                  initial={{ opacity: 0, y: yOffset + 50, scale: scale - 0.1 }}
                  animate={{ opacity, y: yOffset, scale, zIndex }}
                  exit={{ opacity: 0, y: -400, scale: 0.9 }}
                  transition={{ type: "spring", stiffness: 300, damping: 25, mass: 1 }}
                  style={{ transformOrigin: "top center" }}
                >
                  <GlassCard 
                    hoverEffect={false} 
                    className={`p-6 md:p-8 bg-bg-primary backdrop-blur-none h-[220px] flex flex-col justify-center ${isActive ? 'ring-2 ring-(--accent-primary) shadow-[0_0_40px_rgba(99,102,241,0.2)]' : 'border-t border-(--glass-border)'}`}
                  >
                    <div className="flex items-start gap-4">
                      {/* Icon Status */}
                      <div className="mt-1 relative">
                        {isDone ? (
                          <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center">
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                        ) : isActive ? (
                          <div className="w-8 h-8 rounded-full bg-(--accent-primary)/20 text-(--accent-primary) flex items-center justify-center relative">
                            <Loader2 className="w-5 h-5 animate-spin relative z-10" />
                            <div className="absolute inset-0 rounded-full border-2 border-(--accent-primary) border-t-transparent animate-spin" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-(--bg-secondary) flex items-center justify-center opacity-50">
                            {getAgentIcon(agent.name)}
                          </div>
                        )}
                      </div>
                      
                      {/* Text */}
                      <div className="flex-1 overflow-hidden">
                        <h4 className={`text-[24px] md:text-[28px] font-bold mb-2 transition-colors ${isActive ? 'text-(--text-primary)' : 'text-(--text-secondary)'}`}>
                          {agent.name}
                        </h4>
                        <div className="relative h-12">
                          <AnimatePresence mode="wait">
                            <motion.p
                              key={isActive ? cardWittyIndex : 'static'}
                              initial={{ opacity: 0, y: 5 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -5 }}
                              transition={{ duration: 0.3 }}
                              className="absolute inset-0 text-[14px] md:text-[15px] text-(--text-secondary) opacity-80 leading-relaxed"
                            >
                              {isActive ? CARD_WITTY_ACTIONS[cardWittyIndex] : agent.description}
                            </motion.p>
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>
                    
                    {/* Active agent animated line */}
                    {isActive && (
                      <div className="absolute bottom-0 left-0 h-1 bg-linear-to-r from-(--accent-primary) to-cyan-400 w-full rounded-b-2xl overflow-hidden">
                        <motion.div 
                          className="h-full w-1/3 bg-white/50"
                          animate={{ x: ["-100%", "300%"] }}
                          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                        />
                      </div>
                    )}
                  </GlassCard>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Right Column: Discoveries & Stats */}
        <div className="lg:col-span-5 flex flex-col gap-6 pt-10">
          
          <GlassCard className="p-6">
             <div className="flex justify-between items-center mb-4">
              <h3 className="flex items-center gap-2 text-(--text-primary) font-bold text-[16px]">
                <Sparkles className="w-5 h-5 text-cyan-400" /> Progress
              </h3>
              <span className="text-cyan-400 font-mono font-bold">{Math.round(overallProgress)}%</span>
            </div>
            
            <div
              className="h-2 w-full bg-black/20 rounded-full overflow-hidden mb-4"
              role="progressbar"
              aria-label="Optimization progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(overallProgress)}
            >
              <div 
                className="h-full bg-linear-to-r from-(--accent-primary) to-cyan-400 rounded-full transition-all duration-700 ease-out"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-(--text-secondary) text-[13px]" role="status" aria-live="polite">
                {completedCount} of {totalCount} specialists finished
              </p>
              {isProcessing && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="text-[12px] font-semibold text-(--text-secondary) hover:text-(--text-primary) underline underline-offset-2 transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="flex items-center gap-2 text-(--text-primary) font-bold text-[16px] mb-5">
              <Target className="w-5 h-5 text-emerald-400" /> Live Discoveries
            </h3>
            
            <div className="space-y-4">
              {discoveries.map((disc, idx) => (
                <motion.div 
                  key={idx} 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-start gap-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p className="text-(--text-primary) text-[14px] leading-relaxed">{disc}</p>
                </motion.div>
              ))}
              
              {!allDone && discoveries.length < MOCK_DISCOVERIES.length && (
                <div className="flex items-center gap-3 opacity-50">
                  <Loader2 className="w-4 h-4 animate-spin text-(--text-secondary)" />
                  <p className="text-(--text-secondary) text-[14px]">Scanning...</p>
                </div>
              )}
            </div>
          </GlassCard>

          {hasErrors && (
            <GlassCard className="p-6 border-red-500/30 bg-red-500/5">
              <h3 className="text-red-400 font-bold text-[14px] mb-2 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {errors.length} issue{errors.length > 1 ? "s" : ""} encountered
              </h3>
              <ul className="text-[12px] text-red-300 space-y-1 mb-3">
                {errors.map((err, i) => (
                  <li key={i}>{err.agent}: {err.error}</li>
                ))}
              </ul>
              {allDone && (
                <button type="button" onClick={start} className="text-red-400 text-[12px] font-bold underline">
                  Retry Failed Optimizations
                </button>
              )}
            </GlassCard>
          )}

        </div>
      </div>

    </div>
  );
}
