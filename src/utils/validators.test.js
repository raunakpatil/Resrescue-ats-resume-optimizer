import { describe, it, expect } from "vitest";
import { validateApiKey, validateInputs, getApiKeyError } from "./validators";
import { MIN_JD_LENGTH, MIN_RESUME_LENGTH, MAX_INPUT_LENGTH } from "./constants";

describe("validateApiKey", () => {
  it("rejects empty and non-string values", () => {
    expect(validateApiKey("")).toBe(false);
    expect(validateApiKey(null)).toBe(false);
    expect(validateApiKey(12345)).toBe(false);
  });

  it("rejects short keys and accepts keys over 20 chars", () => {
    expect(validateApiKey("short-key")).toBe(false);
    expect(validateApiKey("x".repeat(21))).toBe(true);
  });

  it("ignores surrounding whitespace", () => {
    expect(validateApiKey(`   ${"x".repeat(10)}   `)).toBe(false);
  });
});

describe("validateInputs", () => {
  const okJD = "j".repeat(MIN_JD_LENGTH);
  const okResume = "r".repeat(MIN_RESUME_LENGTH);

  it("passes valid inputs", () => {
    expect(validateInputs(okJD, okResume)).toEqual([]);
  });

  it("flags inputs that are too short", () => {
    const errors = validateInputs("too short", "also short");
    expect(errors).toHaveLength(2);
  });

  it("flags inputs that are too long", () => {
    const tooLong = "x".repeat(MAX_INPUT_LENGTH + 1);
    const errors = validateInputs(tooLong, tooLong);
    expect(errors.some((e) => e.startsWith("Job description is too long"))).toBe(true);
    expect(errors.some((e) => e.startsWith("Resume is too long"))).toBe(true);
  });
});

describe("getApiKeyError", () => {
  it("returns null for empty and long keys", () => {
    expect(getApiKeyError("")).toBeNull();
    expect(getApiKeyError("x".repeat(30))).toBeNull();
  });

  it("warns on short keys", () => {
    expect(getApiKeyError("abc")).toMatch(/too short/);
  });
});
