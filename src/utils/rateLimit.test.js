import { describe, it, expect, vi, afterEach } from "vitest";
import { createRateLimiter, sleep, isAbortError, abortError, throwIfAborted } from "./rateLimit";

afterEach(() => {
  vi.useRealTimers();
});

describe("createRateLimiter", () => {
  it("spaces request starts by the minimum interval", async () => {
    let clock = 1000;
    const waits = [];
    const limiter = createRateLimiter({
      minIntervalMs: 4000,
      now: () => clock,
      wait: async (ms) => {
        waits.push(ms);
      },
    });

    await limiter(); // first request goes straight away
    await limiter(); // queued behind it
    await limiter();
    expect(waits).toEqual([4000, 8000]);

    clock += 20000; // long after the queue drained
    await limiter();
    expect(waits).toEqual([4000, 8000]);
  });

  it("refuses to queue when already cancelled", async () => {
    const limiter = createRateLimiter({ minIntervalMs: 10 });
    const controller = new AbortController();
    controller.abort();
    await expect(limiter(controller.signal)).rejects.toSatisfy(isAbortError);
  });
});

describe("sleep", () => {
  it("resolves after the delay", async () => {
    vi.useFakeTimers();
    const done = vi.fn();
    sleep(500).then(done);
    await vi.advanceTimersByTimeAsync(499);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalled();
  });

  it("rejects as soon as the signal aborts", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const pending = sleep(60000, controller.signal);
    controller.abort();
    await expect(pending).rejects.toSatisfy(isAbortError);
  });
});

describe("abort helpers", () => {
  it("builds recognisable abort errors", () => {
    expect(isAbortError(abortError())).toBe(true);
    expect(isAbortError(new Error("other"))).toBe(false);
    const controller = new AbortController();
    expect(() => throwIfAborted(controller.signal)).not.toThrow();
    controller.abort();
    expect(() => throwIfAborted(controller.signal)).toThrow("Optimization cancelled");
  });
});
