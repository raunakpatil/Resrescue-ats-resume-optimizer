import { useId } from "react";
import { useAppStore } from "../../store/appStore";
import { GlassCard } from "../ui/glass/GlassCard";
import { GlassButton } from "../ui/glass/GlassButton";
import clsx from "clsx";
import { Wrench, Zap, ArrowLeft, BrainCircuit } from "lucide-react";
import { motion } from "framer-motion";

export function Step3_Templates() {
  const optimizationMode = useAppStore((s) => s.optimizationMode);
  const setOptimizationMode = useAppStore((s) => s.setOptimizationMode);
  const setStep = useAppStore((s) => s.setStep);
  const groupId = useId();

  const handleContinue = () => setStep(4);
  const handleBack = () => setStep(2);

  const stagger = {
    hidden: { opacity: 0, y: 20 },
    visible: (i) => ({
      opacity: 1,
      y: 0,
      transition: { delay: i * 0.1, duration: 0.5, type: "spring" }
    })
  };

  return (
    <div className="max-w-6xl 2xl:max-w-[1600px] mx-auto px-4 xl:px-8 2xl:px-16 py-8 relative">
      {/* Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-2xl h-64 bg-(--accent-primary) rounded-full blur-[150px] opacity-10 pointer-events-none" />
      
      {/* Header */}
      <motion.div custom={0} initial="hidden" animate="visible" variants={stagger} className="text-center mb-10 relative z-10">
        <div className="w-16 h-16 rounded-full bg-(--accent-primary)/10 flex items-center justify-center mx-auto mb-4 border border-(--accent-primary)/20 shadow-[0_0_30px_rgba(99,102,241,0.15)]">
            <BrainCircuit className="w-8 h-8 text-(--accent-primary)" />
        </div>
        <h1 className="font-display text-2xl md:text-4xl font-bold text-(--text-primary) mb-3 tracking-tight">
          Choose Optimization Mode
        </h1>
        <p className="text-(--text-secondary) text-[15px] max-w-xl mx-auto">
          How aggressively should our AI agents rewrite your resume? Choose your strategy.
        </p>
      </motion.div>

      {/* Mode Selection */}
      <motion.div custom={1} initial="hidden" animate="visible" variants={stagger} className="mb-12 max-w-5xl 2xl:max-w-[1400px] mx-auto relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6" role="radiogroup" aria-label="Optimization mode">
          <GlassCard
            role="radio"
            aria-checked={optimizationMode === "pro"}
            tabIndex={optimizationMode === "pro" ? 0 : -1}
            id={`${groupId}-pro`}
            aria-labelledby={`${groupId}-pro-name`}
            aria-describedby={`${groupId}-pro-desc`}
            onClick={() => setOptimizationMode("pro")}
            onKeyDown={(e) => {
              if ([" ", "Enter"].includes(e.key)) { e.preventDefault(); setOptimizationMode("pro"); }
              if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) { e.preventDefault(); setOptimizationMode("god"); document.getElementById(`${groupId}-god`)?.focus(); }
            }}
            className={clsx(
              "p-6 text-left transition-all cursor-pointer h-full flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)",
              optimizationMode === "pro"
                ? "ring-2 ring-(--accent-primary) bg-(--accent-primary)/10 shadow-[0_0_30px_rgba(99,102,241,0.2)]"
                : "border-(--glass-border) hover:bg-(--glass-surface-hover)"
            )}
          >
            <div className="flex items-center gap-4 mb-4">
              <div className={clsx("w-12 h-12 rounded-xl flex items-center justify-center transition-colors", optimizationMode === "pro" ? "bg-(--accent-primary) text-white shadow-lg shadow-(--accent-primary)/30" : "bg-(--bg-secondary) border border-(--glass-border) text-(--text-primary)")}>
                <Wrench className="w-6 h-6" />
              </div>
              <h4 id={`${groupId}-pro-name`} className={clsx("font-bold text-xl", optimizationMode === "pro" ? "text-(--accent-primary)" : "text-(--text-primary)")}>
                Pro Mode
              </h4>
            </div>
            <p id={`${groupId}-pro-desc`} className="text-[14px] text-(--text-secondary) leading-relaxed flex-1">
              Standard ATS optimization. Enhances your existing points with natural phrasing, strictly adheres to factual formatting, and injects missing keywords contextually.
            </p>
            {optimizationMode === "pro" && (
                <div className="mt-4 text-xs font-bold text-(--accent-primary) bg-(--accent-primary)/10 px-3 py-1.5 rounded-md inline-block self-start border border-(--accent-primary)/20">
                    Safe & Reliable
                </div>
            )}
          </GlassCard>

          <GlassCard
            role="radio"
            aria-checked={optimizationMode === "god"}
            tabIndex={optimizationMode === "god" ? 0 : -1}
            id={`${groupId}-god`}
            aria-labelledby={`${groupId}-god-name`}
            aria-describedby={`${groupId}-god-desc`}
            onClick={() => setOptimizationMode("god")}
            onKeyDown={(e) => {
              if ([" ", "Enter"].includes(e.key)) { e.preventDefault(); setOptimizationMode("god"); }
              if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) { e.preventDefault(); setOptimizationMode("pro"); document.getElementById(`${groupId}-pro`)?.focus(); }
            }}
            className={clsx(
              "p-6 text-left transition-all cursor-pointer h-full flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)",
              optimizationMode === "god"
                ? "ring-2 ring-red-500 bg-red-500/10 shadow-[0_0_30px_rgba(239,68,68,0.2)]"
                : "border-(--glass-border) hover:bg-(--glass-surface-hover)"
            )}
          >
            <div className="flex items-center gap-4 mb-4">
              <div className={clsx("w-12 h-12 rounded-xl flex items-center justify-center transition-colors", optimizationMode === "god" ? "bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)]" : "bg-(--bg-secondary) border border-(--glass-border) text-(--text-primary)")}>
                <Zap className="w-6 h-6" />
              </div>
              <h4 id={`${groupId}-god-name`} className={clsx("font-bold text-xl", optimizationMode === "god" ? "text-red-500" : "text-(--text-primary)")}>
                God Mode
              </h4>
            </div>
            <p id={`${groupId}-god-desc`} className="text-[14px] text-(--text-secondary) leading-relaxed flex-1">
              Aggressive ATS targeting. Deeply rewrites bullet points, infers realistic metrics, expands on project scope, and forces 100% keyword injection to maximize ATS scores.
            </p>
            {optimizationMode === "god" && (
                <div className="mt-4 text-xs font-bold text-red-500 bg-red-500/10 px-3 py-1.5 rounded-md inline-block self-start border border-red-500/20">
                    High Risk, High Reward
                </div>
            )}
          </GlassCard>
        </div>
      </motion.div>

      {/* Navigation */}
      <motion.div custom={2} initial="hidden" animate="visible" variants={stagger} className="flex justify-between items-center relative z-10 pt-4 border-t border-(--glass-border)">
        <GlassButton variant="secondary" onClick={handleBack}>
          <ArrowLeft className="w-4 h-4" />
          Back
        </GlassButton>
        <GlassButton
          variant="primary"
          onClick={handleContinue}
          className="px-8 bg-linear-to-r from-(--accent-primary) to-(--accent-secondary) text-white border-0 shadow-[0_0_20px_rgba(99,102,241,0.4)]"
        >
          <Zap className="w-4 h-4 fill-white" />
          Start Optimization
        </GlassButton>
      </motion.div>
    </div>
  );
}
