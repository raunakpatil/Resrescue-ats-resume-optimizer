import { describe, it, expect, vi } from "vitest";
import { runSteps } from "./runSteps";
import { isAbortError } from "../utils/rateLimit";

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const tick = () => new Promise((r) => setTimeout(r, 0));
const newResult = () => ({ errors: [] });

describe("runSteps", () => {
  it("runs independent steps at the same time and waits for dependencies", async () => {
    const a = deferred();
    const b = deferred();
    const started = [];
    const result = newResult();
    const steps = [
      { id: "a", name: "A", key: "a", fn: () => (started.push("a"), a.promise) },
      { id: "b", name: "B", key: "b", fn: () => (started.push("b"), b.promise) },
      { id: "c", name: "C", key: "c", after: ["a", "b"], fn: () => (started.push("c"), result.a + result.b) },
    ];

    const run = runSteps(steps, { result });
    await tick();
    expect(started).toEqual(["a", "b"]); // both running, c waiting

    a.resolve(1);
    await tick();
    expect(started).toEqual(["a", "b"]); // still waiting for b

    b.resolve(2);
    await run;
    expect(started).toEqual(["a", "b", "c"]);
    expect(result.c).toBe(3);
  });

  it("records failures, keeps going, and skips steps whose data is missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = { ...newResult(), x: null };
    const ran = [];
    await runSteps(
      [
        { id: "x", name: "X", key: "x", fn: async () => { throw new Error("boom"); } },
        { id: "y", name: "Y", key: "y", fn: async () => ran.push("y") },
        { id: "z", name: "Z", key: "z", after: ["x"], requires: ["x"], fn: async () => ran.push("z") },
      ],
      { result }
    );
    expect(ran).toEqual(["y"]);
    expect(result.errors).toEqual([
      { agent: "X", error: "boom" },
      { agent: "Z", error: "Skipped because required data is missing: x" },
    ]);
    vi.restoreAllMocks();
  });

  it("reports steps that share a card as one, with steadily rising progress", async () => {
    const events = [];
    await runSteps(
      [
        { id: "first", name: "First", fn: async () => 1 },
        { id: "letter", name: "Letter", card: "extras", after: ["first"], fn: async () => 2 },
        { id: "tips", name: "Tips", card: "extras", after: ["first"], fn: async () => 3 },
      ],
      { result: newResult(), onProgress: (id, _name, status, pct) => events.push([id, status, pct]) }
    );

    expect(events.filter(([id]) => id === "extras").map(([, status]) => status)).toEqual([
      "processing",
      "processing", // one of the two finished
      "complete",
    ]);
    const percents = events.map(([, , pct]) => pct);
    expect(percents).toEqual([...percents].sort((x, y) => x - y));
    expect(percents.at(-1)).toBe(100);
  });

  it("stops scheduling steps when cancelled", async () => {
    const controller = new AbortController();
    const gate = deferred();
    const ran = [];
    const result = newResult();
    const run = runSteps(
      [
        { id: "a", name: "A", fn: () => (ran.push("a"), gate.promise) },
        { id: "b", name: "B", after: ["a"], fn: async () => ran.push("b") },
      ],
      { result, signal: controller.signal }
    );

    await tick();
    controller.abort();
    gate.resolve("late");

    await expect(run).rejects.toSatisfy(isAbortError);
    expect(ran).toEqual(["a"]);
    expect(result.errors).toEqual([]);
  });

  it("rejects a dependency on an unknown step", async () => {
    await expect(
      runSteps([{ id: "a", name: "A", after: ["missing"], fn: async () => 1 }], { result: newResult() })
    ).rejects.toThrow(/unknown step "missing"/);
  });
});
