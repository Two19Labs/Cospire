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

describe("sortInbox with questions nobody got right", () => {
  it("lists them with the account flags, after what needs the admin", () => {
    const unsolved: InboxItem = { at: "2026-12-06T00:00:00Z", detail: { body: "?", kind: "unsolved", questionId: 1, students: 6 }, key: "unsolved-1", subtitle: "", title: "" };
    const sorted = sortInbox([unsolved, flagItem("flag", "2026-12-05T00:00:00Z"), importItem("import", "2026-11-01T00:00:00Z")]);
    expect(sorted.map((entry) => entry.key)).toEqual(["import", "unsolved-1", "flag"]);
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
  const [one, two] = [{ body: "One", marks: 1 }, { body: "Two", marks: 1 }];
  it("is true only when every waiting question was approved exactly as staged", () => {
    expect(allInBank([{ ...one }, { ...two }], [two, one])).toBe(true);
    expect(allInBank([one, two], [one])).toBe(false);
    expect(allInBank([{ ...one, marks: 2 }], [one])).toBe(false);
  });
  it("claims nothing without questions, or for a row that could not be read", () => {
    expect(allInBank([], [one])).toBe(false);
    expect(allInBank([null], [null])).toBe(false);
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
