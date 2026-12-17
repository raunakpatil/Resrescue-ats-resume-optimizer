/** Small async helpers: cancellable sleep, abort errors, and a request rate limiter. */

export function abortError(message = "Optimization cancelled") {
  const err = new Error(message);
  err.name = "AbortError";
  return err;
}

export function isAbortError(err) {
  return err?.name === "AbortError";
}

export function throwIfAborted(signal) {
  if (signal?.aborted) throw abortError();
}

/** Resolves after `ms`, or rejects with an AbortError as soon as `signal` aborts. */
export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Spaces request starts at least `minIntervalMs` apart, across everything that shares the limiter.
 * Unlike a fixed pause before every pipeline step, it only delays real API requests, and requests
 * from steps running in parallel queue up in call order.
 */
export function createRateLimiter({ minIntervalMs, now = () => Date.now(), wait = sleep }) {
  let nextSlot = 0;
  return async function waitForSlot(signal) {
    throwIfAborted(signal);
    const t = now();
    const start = Math.max(t, nextSlot);
    nextSlot = start + minIntervalMs;
    if (start > t) await wait(start - t, signal);
  };
}
