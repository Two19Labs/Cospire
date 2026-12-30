import { describe, expect, it } from "vitest";

import {
  canReadPart,
  finishPart,
  importSteps,
  nextReviewStep,
  paperStageByStep,
  paperStages,
  prepareParts,
  previousImportStep,
  readValues,
  resumeStep,
  runImportTask,
  waitingPart,
} from "./flow-state";

const plain = { flagged: false, settings: false, preview: false };

describe("import steps", () => {
  it("takes a clean CSV through review and approval without question stages", () => {
    expect(importSteps(plain)).toEqual(["choose", "read", "review", "approve"]);
    expect(nextReviewStep("read", plain)).toBe("review");
    expect(nextReviewStep("review", plain)).toBe("approve");
    expect(previousImportStep("approve", plain)).toBe("review");
  });

  it("fixes flags before review, then visits settings", () => {
    const all = { flagged: true, settings: true, preview: true };
    expect(importSteps(all)).toEqual(["choose", "read", "fix", "review", "settings", "approve", "preview"]);
    expect(nextReviewStep("read", all)).toBe("fix");
    expect(nextReviewStep("fix", { ...all, flagged: false })).toBe("review");
    expect(nextReviewStep("review", { ...all, flagged: false })).toBe("settings");
    expect(nextReviewStep("approve", all)).toBe("preview");
    expect(previousImportStep("preview", all)).toBeUndefined();
  });

  it("gives a paper three steps, and every step one of the three", () => {
    expect(paperStages).toEqual(["Add paper", "Check", "Publish"]);
    // Bank, mock and topic test alike: the steps a paper can be on.
    expect((["choose", "read", "review", "settings"] as const).map((step) => paperStages[paperStageByStep[step]]))
      .toEqual(["Add paper", "Add paper", "Check", "Publish"]);
  });

  it("reopens work saved under the old step names somewhere sensible", () => {
    for (const old of ["details", "fix", "review", "read", "choose", "nonsense", undefined]) {
      expect(resumeStep(old, false)).toBe("review");
    }
    for (const old of ["settings", "approve"]) {
      expect(resumeStep(old, false)).toBe("settings");
      expect(resumeStep(old, true)).toBe("review");
    }
  });

  it("returns to corrections when edits introduce a flag", () => {
    expect(nextReviewStep("review", { ...plain, flagged: true })).toBe("fix");
    expect(nextReviewStep("settings", { ...plain, flagged: true, settings: true })).toBe("fix");
    expect(previousImportStep("review", plain)).toBe("read");
    expect(previousImportStep("read", plain)).toBe("choose");
  });
});

describe("import reader", () => {
  const first = { id: "start", label: "First part", input: "a" };
  const second = { id: "end", label: "Second part", input: "b" };

  it("requires distinct parts and refuses an empty source", () => {
    expect(prepareParts([])).toMatchObject({ ok: false });
    expect(prepareParts([first, first])).toMatchObject({ ok: false });
    expect(prepareParts([first, second])).toEqual({
      ok: true,
      value: [{ ...first, status: "waiting" }, { ...second, status: "waiting" }],
    });
  });

  it("keeps good parts while a failed part is retried or replaced", () => {
    const failed = finishPart(first, { ok: false, error: "A page was unreadable." });
    const done = finishPart(second, { ok: true, value: ["second"] });
    expect(failed).toMatchObject({ status: "failed", error: "A page was unreadable." });
    expect(readValues([failed, done])).toBeUndefined();
    expect(canReadPart(failed.status, "read")).toBe(true);
    expect(canReadPart(failed.status, "paste")).toBe(true);
    expect(canReadPart("waiting", "paste")).toBe(false);
    expect(canReadPart("pasting", "read")).toBe(false);
    expect(canReadPart(done.status, "read")).toBe(false);
    expect(canReadPart(done.status, "paste")).toBe(false);

    const recovered = finishPart(failed, { ok: true, value: ["first"] });
    expect(recovered).not.toHaveProperty("error");
    expect(readValues([recovered, done])).toEqual([["first"], ["second"]]);

    const labelled = { ...first, detail: "12 questions", copy: "prompt and part" };
    const reset = waitingPart(labelled);
    expect(reset).toMatchObject({ ...labelled, status: "waiting" });
    expect(reset).not.toHaveProperty("error");
    expect(finishPart(reset, { ok: false, error: "Not JSON." })).toMatchObject({
      ...labelled,
      status: "failed",
      error: "Not JSON.",
    });
  });

  it("keeps adapter errors and gives thrown failures a safe message", async () => {
    expect(await runImportTask(() => ({ ok: false, error: "Row 5 has no email." }), "Try again."))
      .toEqual({ ok: false, error: "Row 5 has no email." });
    expect(await runImportTask(() => Promise.reject(new Error("internal connection details")), "Try again."))
      .toEqual({ ok: false, error: "Try again." });
    expect(await runImportTask(() => Promise.resolve({ ok: true, value: 0 }), "Try again."))
      .toEqual({ ok: true, value: 0 });
  });
});
