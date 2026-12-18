import { useCallback, useEffect, useMemo, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { toast } from "sonner";
import { useAppStore } from "../../store/appStore";
import { useApplicationsStore } from "../../store/applicationsStore";
import { useSettingsStore, selectExportSettings } from "../../store/settingsStore";
import { applyReview, createReview, isReview } from "../../utils/resumeReview";
import { rescoreResume } from "../../agents/atsScorer";

/**
 * What the results screen shows: the pipeline result, the resume with the user's review applied
 * ("edited"), and its live score. Every tab and export uses `edited`.
 */
export function useResults() {
  const { result, review } = useAppStore(useShallow((s) => ({ result: s.pipelineResult, review: s.review })));
  const finalResume = result?.finalResume || result?.assembledResume || null;
  const edited = useMemo(() => applyReview(finalResume, review), [finalResume, review]);
  const liveScore = useMemo(
    () => (isReview(review) ? rescoreResume(result?.atsScore, edited, result?.jdAnalysis) : result?.atsScore),
    [review, result, edited]
  );
  return { result, review, finalResume, edited, liveScore, keywords: result?.jdAnalysis?.ats_keywords || [] };
}

/** The user's export settings: { template, paperSize, dateStyle }. */
export function useExportSettings() {
  const template = useSettingsStore((s) => s.template);
  const settings = useSettingsStore(useShallow(selectExportSettings));
  return { template, settings };
}

/** Review editing: updates the review in place, starting one from the result when there's none yet. */
export function useReviewEditor() {
  const { result, review, finalResume } = useResults();
  const setReview = useAppStore((s) => s.setReview);
  const current = useMemo(
    () => (isReview(review) ? review : finalResume ? createReview(result?.parsedResume, finalResume) : null),
    [review, result, finalResume]
  );
  const update = useCallback((fn) => setReview(fn(current)), [current, setReview]);
  const resetAll = useCallback(() => setReview(null), [setReview]);
  return { review: current, update, resetAll };
}

const AUTOSAVE_DELAY_MS = 800;

/**
 * Saves the review (and the live score) into the result's application on the board, shortly after
 * each change and when leaving the results screen.
 */
export function useAutosaveReview() {
  const applicationId = useAppStore((s) => s.applicationId);
  const saveDetails = useApplicationsStore((s) => s.saveDetails);
  const { review, liveScore } = useResults();
  const pending = useRef(null);
  const lastSaved = useRef(review);

  const flush = useCallback(() => {
    const job = pending.current;
    if (!job) return;
    clearTimeout(job.timer);
    pending.current = null;
    saveDetails(job.id, { review: job.review, score: job.score }).catch((err) =>
      toast.error(`Couldn't save your edits: ${err?.message || err}`)
    );
  }, [saveDetails]);

  useEffect(() => {
    if (!applicationId || review === lastSaved.current) return;
    lastSaved.current = review;
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = {
      id: applicationId,
      review,
      score: liveScore?.overall_score,
      timer: setTimeout(() => flush(), AUTOSAVE_DELAY_MS),
    };
  }, [applicationId, review, liveScore, flush]);

  useEffect(() => flush, [flush]); // save anything pending when the screen closes
}
