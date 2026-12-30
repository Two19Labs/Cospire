import { describe, expect, it } from "vitest";

import { alreadyInBankNote, allInBank, pickInboxItem, setupSteps, sortInbox, type InboxItem } from "./inbox";

const item = (key: string, at: string): InboxItem => ({
  at,
  detail: { id: 1, kind: "cleanup", lastError: null, resourceType: "video" },
  key,
  subtitle: "",
  title: key,
});

const flagItem = (key: string, at: string): InboxItem => ({
  at,
  detail: { flag: "several_locations", ips: ["1.1.1.1"], kind: "flag", sessionCount: 0, userEmail: "a@example.com", userName: "A" },
  key,
  subtitle: "",
  title: key,
});

const importItem = (key: string, at: string): InboxItem => ({
  at,
  detail: { approved: 0, batchId: key, kind: "import", pending: 2, rejected: 0, sourceRef: null },
  key,
  subtitle: "",
  title: key,
});

describe("sortInbox", () => {
  it("puts the newest first and keeps ties in their given order", () => {
    const sorted = sortInbox([item("old", "2026-11-01T00:00:00Z"), item("a", "2026-12-01T00:00:00Z"), item("b", "2026-12-01T00:00:00Z"), item("bad", "not a date")]);
    expect(sorted.map((entry) => entry.key)).toEqual(["a", "b", "old", "bad"]);
  });

  it("puts rows that need the admin before account flags, newest first within each group", () => {
    const sorted = sortInbox([
      flagItem("new flag", "2026-12-05T00:00:00Z"),
      importItem("old import", "2026-11-01T00:00:00Z"),
      flagItem("old flag", "2026-12-04T00:00:00Z"),
      importItem("new import", "2026-12-02T00:00:00Z"),
    ]);
    expect(sorted.map((entry) => entry.key)).toEqual(["new import", "old import", "new flag", "old flag"]);
  });
});

describe("pickInboxItem", () => {
  const items = [item("a", "2026-12-02T00:00:00Z"), item("b", "2026-12-01T00:00:00Z")];
  it("takes the named item, else the newest, else nothing", () => {
    expect(pickInboxItem(items, "b")?.key).toBe("b");
    expect(pickInboxItem(items, "gone")?.key).toBe("a");
    expect(pickInboxItem(items, undefined)?.key).toBe("a");
    expect(pickInboxItem([], "a")).toBeNull();
  });
});

describe("allInBank", () => {
  it("is true when every pending row is the same as a bank question", () => {
    expect(allInBank([
      { position: 0, verdict: { kind: "same", questionId: 10 } },
      { position: 1, verdict: { kind: "same", questionId: 11 } },
    ])).toBe(true);
  });

  it("follows a repeat to the earlier question it copies, including a chain", () => {
    expect(allInBank([
      { position: 0, verdict: { kind: "same", questionId: 10 } },
      { position: 1, verdict: { kind: "repeat", position: 0 } },
      { position: 2, verdict: { kind: "repeat", position: 1 } },
    ])).toBe(true);
    expect(allInBank([
      { position: 0, verdict: { kind: "new" } },
      { position: 1, verdict: { kind: "repeat", position: 0 } },
    ])).toBe(false);
  });

  it("is false when any row still needs a person or matched nothing", () => {
    expect(allInBank([{ position: 0, verdict: { kind: "possible", candidates: [] } }])).toBe(false);
    expect(allInBank([{ position: 0, verdict: { kind: "new" } }])).toBe(false);
    expect(allInBank([{ position: 0, verdict: { kind: "same", questionId: 10 } }, { position: 1, verdict: undefined }])).toBe(false);
    expect(allInBank([])).toBe(false);
  });

  it("is false for a repeat that only points back at itself", () => {
    expect(allInBank([
      { position: 0, verdict: { kind: "repeat", position: 1 } },
      { position: 1, verdict: { kind: "repeat", position: 0 } },
    ])).toBe(false);
  });
});

describe("alreadyInBankNote", () => {
  it("says how many are already in the bank", () => {
    expect(alreadyInBankNote(49)).toBe("All 49 are already in the bank.");
    expect(alreadyInBankNote(1)).toBe("This question is already in the bank.");
  });
});

describe("setupSteps", () => {
  it("marks a step done once the thing it makes exists", () => {
    expect(setupSteps({ courses: 0, grants: 0, mocks: 0, questions: 0, students: 0 }).every((step) => !step.done)).toBe(true);
    const done = setupSteps({ courses: 1, grants: 0, mocks: 0, questions: 40, students: 3 }).map((step) => step.done);
    expect(done).toEqual([true, false, true, true, false]);
  });
});
