import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { pathToFileURL } from "url";
import path from "path";

const require = createRequire(import.meta.url);
const v = require("./validation.cjs");

const appIndex = path.resolve("dist", "index.html");
const appUrl = pathToFileURL(appIndex).href;

describe("isSafeExternalUrl", () => {
  it.each([
    ["https://www.linkedin.com/jobs/view/1", true],
    ["http://example.com", true],
    ["file:///C:/Windows/System32/calc.exe", false],
    ["smb://attacker/share", false],
    ["ms-msdt:/id PCWDiagnostic", false],
    ["javascript:alert(1)", false],
    ["not a url", false],
  ])("%s -> %s", (url, expected) => {
    expect(v.isSafeExternalUrl(url)).toBe(expected);
  });
});

describe("isAppUrl / isTrustedSender", () => {
  it("accepts the app page with any hash or query", () => {
    expect(v.isAppUrl(appUrl, appUrl)).toBe(true);
    expect(v.isAppUrl(`${appUrl}#/results?x=1`, appUrl)).toBe(true);
  });

  it("rejects other files and other schemes", () => {
    expect(v.isAppUrl(pathToFileURL(path.resolve("dist", "other.html")).href, appUrl)).toBe(false);
    expect(v.isAppUrl("https://example.com/index.html", appUrl)).toBe(false);
    expect(v.isAppUrl("blob:file:///1234", appUrl)).toBe(false);
  });

  it("compares Windows paths case-insensitively", () => {
    expect(v.isAppUrl("file:///C:/App/dist/index.html", "file:///c:/app/DIST/index.html", "win32")).toBe(true);
  });

  it("only trusts IPC from the app page", () => {
    expect(v.isTrustedSender({ senderFrame: { url: appUrl } }, appUrl)).toBe(true);
    expect(v.isTrustedSender({ senderFrame: { url: "https://evil.example" } }, appUrl)).toBe(false);
    expect(v.isTrustedSender({ senderFrame: null }, appUrl)).toBe(false);
    expect(v.isTrustedSender(undefined, appUrl)).toBe(false);
  });
});

describe("sanitizePdfFilename", () => {
  it.each([
    ["Jane_Smith_Senior_Engineer_Resume.pdf", "Jane_Smith_Senior_Engineer_Resume.pdf"],
    ["Jane_Smith_Resume", "Jane_Smith_Resume.pdf"],
    ["..\\..\\Windows\\System32\\evil.pdf", "evil.pdf"],
    ["../../.ssh/authorized_keys", "authorized_keys.pdf"],
    ["C:\\Users\\x\\Desktop\\a.pdf", "a.pdf"],
    ['bad<>:"|?*name.pdf', "bad_name.pdf"],
    ["CON", "_CON.pdf"],
    ["", "Resume.pdf"],
    [null, "Resume.pdf"],
    ["....pdf", "Resume.pdf"],
  ])("%j -> %j", (input, expected) => {
    expect(v.sanitizePdfFilename(input)).toBe(expected);
  });

  it("caps the length", () => {
    expect(v.sanitizePdfFilename("a".repeat(500)).length).toBe(124);
  });
});

describe("toBoundedBuffer / isPdf", () => {
  const pdfBytes = new TextEncoder().encode("%PDF-1.7\n...");

  it("accepts typed arrays and array buffers", () => {
    expect(v.toBoundedBuffer(pdfBytes, 100).length).toBe(pdfBytes.length);
    expect(v.toBoundedBuffer(pdfBytes.buffer, 100).length).toBe(pdfBytes.length);
    expect(v.isPdf(v.toBoundedBuffer(pdfBytes, 100))).toBe(true);
  });

  it("rejects non-binary, empty and oversized input", () => {
    expect(() => v.toBoundedBuffer("text", 100)).toThrow(/binary/);
    expect(() => v.toBoundedBuffer(new Uint8Array(0), 100)).toThrow(/empty/);
    expect(() => v.toBoundedBuffer(new Uint8Array(101), 100)).toThrow(/larger/);
  });

  it("spots files that aren't PDFs", () => {
    expect(v.isPdf(Buffer.from("MZ\x90\x00 not a pdf"))).toBe(false);
  });
});

describe("validateScrapeConfig", () => {
  const ok = {
    role: " Data Engineer ",
    location: "Remote",
    is_remote: true,
    easy_apply: false,
    job_type: "fulltime",
    hours_old: "72",
    sites: ["linkedin", "indeed", "linkedin"],
  };

  it("rebuilds the settings from known fields only", () => {
    expect(v.validateScrapeConfig({ ...ok, extra: "--flag" })).toEqual({
      role: "Data Engineer",
      location: "Remote",
      is_remote: true,
      easy_apply: false,
      job_type: "fulltime",
      hours_old: "72",
      sites: ["linkedin", "indeed"],
    });
  });

  it.each([
    [null, /Invalid search settings/],
    [{ ...ok, role: "" }, /role/],
    [{ ...ok, role: "x".repeat(201) }, /role/],
    [{ ...ok, job_type: "gig" }, /job type/],
    [{ ...ok, hours_old: "-1" }, /posting age/],
    [{ ...ok, sites: [] }, /job sites/],
    [{ ...ok, sites: ["linkedin", "evil.com"] }, /job sites/],
  ])("rejects %j", (config, error) => {
    expect(() => v.validateScrapeConfig(config)).toThrow(error);
  });
});

describe("other inputs", () => {
  it("validates theme sources", () => {
    expect(v.isThemeSource("dark")).toBe(true);
    expect(v.isThemeSource("purple")).toBe(false);
  });

  it("validates API keys", () => {
    expect(v.validateApiKeyInput("  AIzaSyExampleKey123  ")).toBe("AIzaSyExampleKey123");
    expect(() => v.validateApiKeyInput("")).toThrow();
    expect(() => v.validateApiKeyInput("two words")).toThrow();
    expect(() => v.validateApiKeyInput(42)).toThrow();
  });
});
