import { describe, expect, it } from "vitest";

import { greeting, pickInboxItem, sortInbox, type InboxItem } from "./inbox";

const item = (key: string, at: string): InboxItem => ({
  at,
  detail: { id: 1, kind: "cleanup", lastError: null, resourceType: "video" },
  key,
  subtitle: "",
  title: key,
});

describe("sortInbox", () => {
  it("puts the newest first and keeps ties in their given order", () => {
    const sorted = sortInbox([item("old", "2026-11-01T00:00:00Z"), item("a", "2026-12-01T00:00:00Z"), item("b", "2026-12-01T00:00:00Z"), item("bad", "not a date")]);
    expect(sorted.map((entry) => entry.key)).toEqual(["a", "b", "old", "bad"]);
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

describe("greeting", () => {
  it("follows the hour in India", () => {
    expect(greeting(new Date("2026-12-13T03:00:00Z"))).toBe("Good morning"); // 08:30 IST
    expect(greeting(new Date("2026-12-13T08:00:00Z"))).toBe("Good afternoon"); // 13:30 IST
    expect(greeting(new Date("2026-12-13T13:00:00Z"))).toBe("Good evening"); // 18:30 IST
  });
});
