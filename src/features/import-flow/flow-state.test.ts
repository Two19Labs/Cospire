import { describe, expect, it } from "vitest";

import {
  canReadPart,
  finishPart,
  importSteps,
  nextReviewStep,
  prepareParts,
  previousImportStep,
  readValues,
  runImportTask,
  waitingPart,
} from "./flow-state";

const plain = { details: false, flagged: false, settings: false, preview: false };

describe("import steps", () => {
  it("takes a clean CSV through review and approval without question stages", () => {
    expect(importSteps(plain)).toEqual(["choose", "read", "review", "approve"]);
    expect(nextReviewStep("read", plain)).toBe("review");
    expect(nextReviewStep("review", plain)).toBe("approve");
    expect(previousImportStep("approve", plain)).toBe("review");
  });

  it("asks for missing details before fixing flags, then visits settings", () => {
    const mock = { details: true, flagged: true, settings: true, preview: true };
    expect(importSteps(mock)).toEqual(["choose", "read", "details", "fix", "review", "settings", "approve", "preview"]);
    expect(nextReviewStep("read", mock)).toBe("details");
    expect(nextReviewStep("details", { ...mock, details: false })).toBe("fix");
    expect(nextReviewStep("fix", { ...mock, details: false })).toBe("fix");
    expect(nextReviewStep("fix", { ...mock, details: false, flagged: false })).toBe("review");
    expect(nextReviewStep("review", { ...mock, details: false, flagged: false })).toBe("settings");
    expect(nextReviewStep("approve", mock)).toBe("preview");
    expect(previousImportStep("preview", mock)).toBeUndefined();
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
