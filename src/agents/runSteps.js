import { isAbortError, throwIfAborted } from "../utils/rateLimit";

/**
 * Runs pipeline steps as a dependency graph. Each step starts once every step in its `after` list
 * has settled, so independent agents run in parallel; the Gemini client's rate limiter keeps their
 * requests inside the free tier. A failed step never stops the run: steps whose `requires` data is
 * missing are skipped instead.
 *
 * step: { id, name, fn, key?, after?: string[], requires?: string[], card?: string }
 * onProgress(cardId, name, status, overallPercent), status: processing | complete | error | skipped.
 * Steps that share a `card` (one progress card in the UI) report as one: "processing" when the first
 * starts, and a final status when the last one settles.
 */
export async function runSteps(steps, { result, onProgress = () => {}, signal } = {}) {
  const byId = new Map(steps.map((step) => [step.id, step]));
  const cards = new Map();
  for (const step of steps) {
    const cardId = step.card || step.id;
    const card = cards.get(cardId) || { name: step.name, total: 0, started: 0, settled: [] };
    card.total += 1;
    cards.set(cardId, card);
  }

  let settledSteps = 0;
  const percent = () => Math.round((settledSteps / steps.length) * 100);

  const report = (step, status) => {
    if (signal?.aborted) return;
    const cardId = step.card || step.id;
    const card = cards.get(cardId);
    if (status === "processing") {
      card.started += 1;
      if (card.started === 1) onProgress(cardId, card.name, "processing", percent());
      return;
    }
    settledSteps += 1;
    card.settled.push(status);
    if (card.settled.length < card.total) {
      onProgress(cardId, card.name, "processing", percent());
      return;
    }
    const final = card.settled.includes("error")
      ? "error"
      : card.settled.every((s) => s === "skipped")
        ? "skipped"
        : "complete";
    onProgress(cardId, card.name, final, percent());
  };

  const running = new Map();
  const run = (step) => {
    if (!running.has(step.id)) running.set(step.id, execute(step));
    return running.get(step.id);
  };

  const execute = async (step) => {
    await Promise.all(
      (step.after || []).map((id) => {
        const dependency = byId.get(id);
        if (!dependency) throw new Error(`Step "${step.id}" waits for unknown step "${id}"`);
        return run(dependency);
      })
    );
    if (signal?.aborted) return;

    const missing = (step.requires || []).filter((key) => result[key] == null);
    if (missing.length > 0) {
      result.errors.push({
        agent: step.name,
        error: `Skipped because required data is missing: ${missing.join(", ")}`,
      });
      report(step, "skipped");
      return;
    }

    report(step, "processing");
    try {
      const output = await step.fn();
      if (signal?.aborted) return;
      if (step.key) result[step.key] = output;
      report(step, "complete");
    } catch (err) {
      if (signal?.aborted || isAbortError(err)) return;
      // Non-fatal: the pipeline continues with partial data
      result.errors.push({ agent: step.name, error: err?.message || String(err) });
      console.error(`Agent ${step.name} failed:`, err);
      report(step, "error");
    }
  };

  await Promise.all(steps.map(run));
  throwIfAborted(signal);
}
