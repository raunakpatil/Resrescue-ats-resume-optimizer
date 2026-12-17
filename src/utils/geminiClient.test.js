import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  callGemini,
  initGemini,
  configureGeminiClient,
  classifyGeminiError,
  errorStatus,
  retryDelayMs,
  parseJsonResponse,
  MODEL_CHAIN,
} from "./geminiClient";
import { isAbortError } from "./rateLimit";

// A fake SDK client: each generateContent call takes the next scripted reply.
let script = [];
let calls = [];
const fakeClient = {
  getGenerativeModel: ({ model }) => ({
    generateContent: async (prompt, { signal } = {}) => {
      calls.push({ model, prompt });
      const next = script.shift();
      if (typeof next === "function") return next({ signal });
      if (next instanceof Error) throw next;
      return { response: { text: () => next } };
    },
  }),
};

const httpError = (status, extra = {}) =>
  Object.assign(new Error(`[GoogleGenerativeAI Error]: Error fetching: [${status} Status] boom`), { status }, extra);

beforeEach(() => {
  script = [];
  calls = [];
  configureGeminiClient({ clientFactory: () => fakeClient, requestSpacingMs: 0 });
  initGemini("test-key");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("callGemini", () => {
  it("returns parsed JSON, tolerating code fences", async () => {
    script = ['```json\n{"ok": true}\n```'];
    await expect(callGemini("p", { jsonMode: true })).resolves.toEqual({ ok: true });
    expect(calls.map((c) => c.model)).toEqual([MODEL_CHAIN[0]]);
  });

  it("falls back to the next model on rate limits and missing models", async () => {
    script = [httpError(429), httpError(404), "plain text"];
    await expect(callGemini("p")).resolves.toBe("plain text");
    expect(calls.map((c) => c.model)).toEqual(MODEL_CHAIN.slice(0, 3));
  });

  it("fails immediately on an invalid API key", async () => {
    script = [httpError(400, { message: "[400 Bad Request] API key not valid. Please pass a valid API key." })];
    await expect(callGemini("p")).rejects.toThrow(/API key not valid/);
    expect(calls).toHaveLength(1);
  });

  it("waits for the retry delay the API asks for when every model is rate limited", async () => {
    vi.useFakeTimers();
    const limited = () =>
      httpError(429, { errorDetails: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "3s" }] });
    script = [...MODEL_CHAIN.map(limited), "after the wait"];

    const pending = callGemini("p");
    await vi.advanceTimersByTimeAsync(4999); // 3 s asked for + 2 s margin
    expect(calls).toHaveLength(MODEL_CHAIN.length);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toBe("after the wait");
  });

  it("asks once more when the answer has the wrong shape", async () => {
    script = ['{"items": "nope"}', '{"items": [1, 2]}'];
    const validate = (v) => (Array.isArray(v.items) ? [] : ["items must be an array"]);

    await expect(callGemini("PROMPT", { jsonMode: true, validate })).resolves.toEqual({ items: [1, 2] });
    expect(calls).toHaveLength(2);
    expect(calls[1].prompt).toContain("PROMPT");
    expect(calls[1].prompt).toContain("did not match the required structure: items must be an array");
  });

  it("gives up after one repair attempt", async () => {
    script = ['{"items": 1}', '{"items": 2}'];
    const validate = (v) => (Array.isArray(v.items) ? [] : ["items must be an array"]);
    await expect(callGemini("p", { jsonMode: true, validate })).rejects.toThrow(/malformed: items must be an array/);
  });

  it("stops without trying other models when cancelled", async () => {
    const controller = new AbortController();
    script = [
      () => {
        controller.abort();
        throw new Error("This operation was aborted");
      },
    ];
    await expect(callGemini("p", { signal: controller.signal })).rejects.toSatisfy(isAbortError);
    expect(calls).toHaveLength(1);
  });

  it("refuses to start when already cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(callGemini("p", { signal: controller.signal })).rejects.toSatisfy(isAbortError);
    expect(calls).toHaveLength(0);
  });
});

describe("error helpers", () => {
  it("reads the status from the error or its message", () => {
    expect(errorStatus({ status: 503 })).toBe(503);
    expect(errorStatus(new Error("[GoogleGenerativeAI Error]: Error fetching: [429 Too Many Requests] x"))).toBe(429);
    expect(errorStatus(new Error("fetch failed"))).toBeNull();
  });

  it("reads the retry delay from error details or the message", () => {
    expect(retryDelayMs({ errorDetails: [{ "@type": "x.RetryInfo", retryDelay: "13.2s" }] })).toBe(13200);
    expect(retryDelayMs(new Error("Quota exceeded. Please retry in 7.5s."))).toBe(7500);
    expect(retryDelayMs(new Error("other"))).toBeNull();
  });

  it.each([
    [{ status: 429 }, "rateLimit"],
    [new Error("Quota exceeded for metric"), "rateLimit"],
    [{ status: 401 }, "fatal"],
    [{ status: 403 }, "fatal"],
    [{ status: 404 }, "notFound"],
    [new Error("models/x is not found for API version v1beta"), "notFound"],
    [{ status: 503 }, "overloaded"],
    [Object.assign(new Error("bad json"), { isParseError: true }), "badOutput"],
    [new Error("fetch failed"), "unknown"],
  ])("classifies %o as %s", (err, kind) => {
    expect(classifyGeminiError(err)).toBe(kind);
  });

  it("parses JSON surrounded by prose", () => {
    expect(parseJsonResponse('Here you go: {"a": 1} hope it helps')).toEqual({ a: 1 });
    expect(() => parseJsonResponse("no json here")).toThrow(/Failed to parse JSON/);
  });
});
