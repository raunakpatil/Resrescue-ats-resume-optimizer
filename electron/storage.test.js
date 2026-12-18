import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";

const require = createRequire(import.meta.url);
const { createApiKeyStore } = require("./apiKeyStore.cjs");
const { createCrashLogger } = require("./crashLog.cjs");

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "resrescue-test-"));
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

// Stand-in for Electron's safeStorage: "encrypts" by reversing and tagging the bytes.
const fakeSafeStorage = (available = true) => ({
  isEncryptionAvailable: () => available,
  encryptString: (text) => Buffer.concat([Buffer.from("ENC:"), Buffer.from(text).reverse()]),
  decryptString: (buffer) => {
    if (buffer.subarray(0, 4).toString() !== "ENC:") throw new Error("bad ciphertext");
    return Buffer.from(buffer.subarray(4)).reverse().toString();
  },
});

describe("createApiKeyStore", () => {
  it("stores the key encrypted and reads it back", () => {
    const file = path.join(dir, "nested", "key.bin");
    const store = createApiKeyStore({ getFilePath: () => file, safeStorage: fakeSafeStorage() });

    expect(store.get()).toBe("");
    store.set("AIzaSySecret");
    expect(fs.readFileSync(file).toString()).not.toContain("AIzaSySecret");
    expect(store.get()).toBe("AIzaSySecret");

    store.clear();
    expect(store.get()).toBe("");
  });

  it("refuses to store the key when encryption isn't available", () => {
    const store = createApiKeyStore({ getFilePath: () => path.join(dir, "key.bin"), safeStorage: fakeSafeStorage(false) });
    expect(store.isAvailable()).toBe(false);
    expect(() => store.set("AIzaSySecret")).toThrow(/not available/);
  });

  it("returns no key when the file can't be decrypted", () => {
    const file = path.join(dir, "key.bin");
    fs.writeFileSync(file, "garbage");
    const store = createApiKeyStore({ getFilePath: () => file, safeStorage: fakeSafeStorage() });
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args);
    try {
      expect(store.get()).toBe("");
    } finally {
      console.error = original;
    }
    expect(errors).toHaveLength(1);
  });
});

describe("createCrashLogger", () => {
  it("appends crash reports to the logs folder", () => {
    const logCrash = createCrashLogger({ getDir: () => path.join(dir, "logs"), now: () => new Date(0) });
    const file = logCrash("Uncaught exception", "Error: boom\n    at main.cjs:1");
    logCrash("Unhandled rejection", "nope");

    expect(file).toBe(path.join(dir, "logs", "crash.log"));
    const text = fs.readFileSync(file, "utf8");
    expect(text).toContain("[1970-01-01T00:00:00.000Z] Uncaught exception\nError: boom");
    expect(text).toContain("Unhandled rejection\nnope");
  });

  it("rotates the log once it gets large", () => {
    const logs = path.join(dir, "logs");
    const logCrash = createCrashLogger({ getDir: () => logs, maxBytes: 50 });
    logCrash("first", "x".repeat(100));
    logCrash("second", "y");
    expect(fs.readFileSync(path.join(logs, "crash.log.old"), "utf8")).toContain("first");
    expect(fs.readFileSync(path.join(logs, "crash.log"), "utf8")).not.toContain("first");
  });

  it("never throws", () => {
    const logCrash = createCrashLogger({
      getDir: () => {
        throw new Error("no logs path yet");
      },
    });
    expect(logCrash("x", "y")).toBeNull();
  });
});
