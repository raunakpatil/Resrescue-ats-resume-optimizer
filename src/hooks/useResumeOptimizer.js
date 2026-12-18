import { useState, useCallback, useEffect, useRef } from "react";
import { runOptimizationPipeline } from "../agents/orchestrator";
import { initGemini } from "../utils/geminiClient";
import { isAbortError } from "../utils/rateLimit";
import { AGENTS } from "../utils/constants";

const initialAgentStates = AGENTS.map((a) => ({
  ...a,
  status: "pending", // pending | processing | complete | error | skipped
  currentMessage: a.messages[0],
}));

export function useResumeOptimizer() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [agentStates, setAgentStates] = useState(initialAgentStates);
  const [overallProgress, setOverallProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState([]);
  const [currentAgentId, setCurrentAgentId] = useState(null);
  const controllerRef = useRef(null);

  const resetStates = useCallback(() => {
    setAgentStates(initialAgentStates.map((a) => ({ ...a, status: "pending" })));
    setOverallProgress(0);
    setResult(null);
    setErrors([]);
    setCurrentAgentId(null);
  }, []);

  /** Stops the running optimization: queued agents never start and in-flight requests are aborted. */
  const cancel = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  // Leaving the processing screen cancels the run, so it doesn't keep spending API requests.
  useEffect(() => () => controllerRef.current?.abort(), []);

  const optimize = useCallback(
    async (apiKey, jobDescription, resumeText, optimizationMode = "god", { parsedResume = null, paperSize = "A4" } = {}) => {
      controllerRef.current?.abort(); // only one run at a time
      const controller = new AbortController();
      controllerRef.current = controller;

      resetStates();
      setIsProcessing(true);

      // Initialize Gemini
      initGemini(apiKey);

      // Message cycling intervals per agent
      const messageIntervals = {};

      const onProgress = (agentId, agentName, status, progress) => {
        if (controller.signal.aborted) return;
        setCurrentAgentId(agentId);
        setOverallProgress(progress);

        setAgentStates((prev) =>
          prev.map((a) => {
            if (a.id === agentId) {
              // Clear existing interval
              if (messageIntervals[agentId]) {
                clearInterval(messageIntervals[agentId]);
                delete messageIntervals[agentId];
              }

              // Start cycling messages if processing
              if (status === "processing" && a.messages.length > 1) {
                let msgIdx = 0;
                messageIntervals[agentId] = setInterval(() => {
                  msgIdx = (msgIdx + 1) % a.messages.length;
                  setAgentStates((prev2) =>
                    prev2.map((a2) =>
                      a2.id === agentId
                        ? { ...a2, currentMessage: a2.messages[msgIdx] }
                        : a2
                    )
                  );
                }, 2500);
              }

              return {
                ...a,
                status,
                currentMessage: status === "processing" ? a.messages[0] : a.currentMessage,
              };
            }
            return a;
          })
        );
      };

      try {
        const pipelineResult = await runOptimizationPipeline(
          jobDescription,
          resumeText,
          optimizationMode,
          onProgress,
          { signal: controller.signal, parsedResume, paperSize }
        );
        if (controller.signal.aborted) return;
        setResult(pipelineResult);
        setErrors(pipelineResult.errors || []);
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) return; // cancelled on purpose
        setErrors([{ agent: "Pipeline", error: err.message }]);
      } finally {
        // Clear all intervals
        Object.values(messageIntervals).forEach(clearInterval);
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setIsProcessing(false);
          if (!controller.signal.aborted) setOverallProgress(100);
        }
      }
    },
    [resetStates]
  );

  return {
    optimize,
    cancel,
    isProcessing,
    agentStates,
    overallProgress,
    result,
    errors,
    currentAgentId,
    resetStates,
  };
}
