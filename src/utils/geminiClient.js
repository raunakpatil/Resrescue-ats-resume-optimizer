import { GoogleGenerativeAI } from "@google/generative-ai";
import { createRateLimiter, sleep, abortError, isAbortError, throwIfAborted } from "./rateLimit";

// Fallback chain of free tier models from the provided list, ordered by highest RPM
export const MODEL_CHAIN = [
  "gemini-3.1-flash-lite", // 15 RPM
  "gemini-2.5-flash-lite", // 10 RPM
  "gemini-3.5-flash", // 5 RPM
  "gemini-3-flash", // 5 RPM
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

const MAX_ATTEMPTS = 4;
// The free tier allows about 15 requests a minute, so request starts are kept 4 s apart.
const REQUEST_SPACING_MS = 4000;

let geminiInstance = null;
let createClient = (apiKey) => new GoogleGenerativeAI(apiKey);
let waitForRequestSlot = createRateLimiter({ minIntervalMs: REQUEST_SPACING_MS });

export function initGemini(apiKey) {
  geminiInstance = createClient(apiKey);
}

export function getGeminiInstance() {
  return geminiInstance;
}

/** Swap the SDK client factory or the request spacing (used by tests and local demos). */
export function configureGeminiClient({ clientFactory, requestSpacingMs } = {}) {
  if (clientFactory) createClient = clientFactory;
  if (requestSpacingMs !== undefined) {
    waitForRequestSlot = createRateLimiter({ minIntervalMs: requestSpacingMs });
  }
}

/** HTTP status of an SDK error: its `status`, or the "[429 Too Many Requests]" in its message. */
export function errorStatus(err) {
  if (typeof err?.status === "number") return err.status;
  const match = String(err?.message || "").match(/\[(\d{3})[\s\]]/);
  return match ? Number(match[1]) : null;
}

/** The retry delay the API asked for (RetryInfo detail, or "Please retry in 13.2s"), in ms. */
export function retryDelayMs(err) {
  const info = (Array.isArray(err?.errorDetails) ? err.errorDetails : []).find(
    (d) => typeof d?.["@type"] === "string" && d["@type"].endsWith("RetryInfo")
  );
  const fromDetail = typeof info?.retryDelay === "string" ? parseFloat(info.retryDelay) : NaN;
  if (Number.isFinite(fromDetail)) return Math.ceil(fromDetail * 1000);
  const match = String(err?.message || "").match(/retry in ([\d.]+)s/i);
  return match ? Math.ceil(parseFloat(match[1]) * 1000) : null;
}

/**
 * - fatal: retrying can't help (bad API key, bad request), so fail now
 * - rateLimit / overloaded / notFound / badOutput: try the next model in the chain
 * - unknown (network errors, blocked responses): retry the whole chain after a pause
 */
export function classifyGeminiError(err) {
  if (err?.isParseError) return "badOutput";
  const status = errorStatus(err);
  const message = String(err?.message || "");
  if (status === 429 || /quota exceeded|resource.?exhausted/i.test(message)) return "rateLimit";
  if (status === 400 || status === 401 || status === 403 || /api key not valid/i.test(message)) return "fatal";
  if (status === 404 || /not found/i.test(message)) return "notFound";
  if ((status !== null && status >= 500) || /overloaded/i.test(message)) return "overloaded";
  return "unknown";
}

/** Model text to JSON, tolerating ``` fences and stray prose around the JSON. */
export function parseJsonResponse(text) {
  const clean = String(text ?? "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(clean);
  } catch (parseErr) {
    const jsonMatch = clean.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1]);
      } catch {
        // fall through to the error below
      }
    }
    const err = new Error(`Failed to parse JSON response: ${parseErr.message}`);
    err.isParseError = true;
    throw err;
  }
}

async function requestGemini(prompt, options) {
  const { signal } = options;
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let rateLimited = false;
    let retryAfter = 0;

    // Try each model in the fallback chain
    for (const modelName of MODEL_CHAIN) {
      await waitForRequestSlot(signal);
      try {
        const model = geminiInstance.getGenerativeModel({
          model: modelName,
          generationConfig: {
            temperature: options.temperature ?? 0.4,
            maxOutputTokens: options.maxTokens ?? 4096,
            responseMimeType: options.jsonMode ? "application/json" : "text/plain",
          },
        });
        const result = await model.generateContent(prompt, { signal });
        const text = result.response.text();
        return options.jsonMode ? parseJsonResponse(text) : text;
      } catch (err) {
        if (signal?.aborted || isAbortError(err)) throw abortError();
        lastError = err;
        const kind = classifyGeminiError(err);
        if (kind === "fatal") throw err;
        if (kind === "unknown") {
          console.warn(`[Gemini] ${modelName} failed:`, err?.message || err);
          break; // retry the whole chain after a pause
        }
        if (kind === "rateLimit") {
          rateLimited = true;
          retryAfter = Math.max(retryAfter, retryDelayMs(err) || 0);
        }
        console.warn(`[Gemini] ${modelName} failed (${kind}). Falling back to next model...`);
      }
    }

    if (attempt < MAX_ATTEMPTS) {
      const waitMs = rateLimited
        ? Math.min(retryAfter ? retryAfter + 2000 : attempt * 5000, 60000)
        : attempt * 3000;
      console.warn(`[Gemini] Waiting ${waitMs}ms before retry ${attempt + 1}/${MAX_ATTEMPTS}...`);
      await sleep(waitMs, signal);
    }
  }

  throw lastError;
}

/**
 * Calls Gemini with model fallback, rate limiting and retries.
 * options: jsonMode, temperature, maxTokens, signal (AbortSignal),
 *   validate(output) => string[] of problems; a malformed answer is retried once with the problems listed.
 */
export async function callGemini(prompt, options = {}) {
  if (!geminiInstance) {
    throw new Error("Gemini API not initialized. Please provide your API key.");
  }
  throwIfAborted(options.signal);

  const output = await requestGemini(prompt, options);
  if (typeof options.validate !== "function") return output;

  const problems = options.validate(output);
  if (!problems || problems.length === 0) return output;

  console.warn(`[Gemini] Response didn't match the expected structure (${problems.join("; ")}). Asking again...`);
  const repaired = await requestGemini(
    `${prompt}\n\nIMPORTANT: Your previous response did not match the required structure: ${problems.join("; ")}. ` +
      "Return ONLY the corrected response, in exactly the structure described above.",
    options
  );
  const remaining = options.validate(repaired);
  if (remaining && remaining.length > 0) {
    throw new Error(`The AI response was malformed: ${remaining.join("; ")}`);
  }
  return repaired;
}
