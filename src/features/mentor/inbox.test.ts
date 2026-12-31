import { describe, expect, it } from "vitest";

import { countByKind, filterInbox, inboxHref, itemKey, mergeInbox, parseKind, pickItem, type InboxItem } from "./inbox";

const base = { course: "MU", late: false, studentId: "s1", studentName: "A", title: "t" };
const sub = (id: number, at: string | null): InboxItem => ({ ...base, at, attemptNo: 1, id, kind: "submission" });
const outcome: InboxItem = { ...base, at: null, kind: "outcome", roundId: 7 };
const essay: InboxItem = { ...base, at: "2026-11-23T10:00:00Z", attemptId: 9, kind: "essay" };
const report: InboxItem = { ...base, at: "2026-11-24T10:00:00Z", kind: "report", reportId: null, runId: 3, templateId: 1, templateName: "T" };

describe("mergeInbox", () => {
  it("puts the newest first and undated items last", () => {
    const merged = mergeInbox([outcome, sub(1, "2026-11-22T10:00:00Z")], [report, sub(2, "2026-11-26T10:00:00Z")]);
    expect(merged.map(itemKey)).toEqual(["submission-2", "report-3", "submission-1", "outcome-s1-7"]);
  });
});

describe("filter, count, pick", () => {
  const items = mergeInbox([sub(1, "2026-11-22T10:00:00Z"), outcome, report]);
  it("filters by kind and counts every kind", () => {
    expect(filterInbox(items, "report")).toHaveLength(1);
    expect(filterInbox(items, null)).toHaveLength(3);
    expect(countByKind([...items, essay])).toEqual({ essay: 1, outcome: 1, report: 1, submission: 1 });
    expect(itemKey(essay)).toBe("essay-9");
  });
  it("falls back to the first item for a missing or stale key", () => {
    expect(pickItem(items, "report-3")).toBe(report);
    expect(pickItem(items, "nonsense")).toBe(items[0]);
    expect(pickItem([], undefined)).toBeNull();
  });
  it("rejects an unknown kind", () => {
    expect(parseKind("../evil")).toBeNull();
    expect(parseKind("report")).toBe("report");
  });
  it("builds links from parsed values", () => {
    expect(inboxHref({ kind: null })).toBe("/mentor");
    expect(inboxHref({ item: report, kind: "report" })).toBe("/mentor?kind=report&item=report-3");
  });
});

import { greeting } from "./format";

describe("greeting", () => {
  it("follows the hour in India", () => {
    expect(greeting("Rohan Mehta", new Date("2026-12-13T05:00:00Z"))).toBe("Good Morning, Rohan"); // 10:30 IST
    expect(greeting("Rohan", new Date("2026-12-13T09:00:00Z"))).toBe("Good Afternoon, Rohan"); // 14:30 IST
    expect(greeting("Rohan", new Date("2026-12-13T14:00:00Z"))).toBe("Good Evening, Rohan");
  });
});
