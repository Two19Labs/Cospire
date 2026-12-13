import { describe, expect, it } from "vitest";

import { closePanelHref, firstParam, openPanelHref, tabHref, withPanel } from "./panel-href";

describe("openPanelHref", () => {
  it("adds the panel and keeps the other parameters", () => {
    expect(openPanelHref("/admin/courses/3", "tab=students", "attach")).toBe(
      "/admin/courses/3?tab=students&panel=attach",
    );
  });

  it("replaces an open panel and drops one-shot messages", () => {
    expect(openPanelHref("/x", "?panel=a&notice=moved&error=bad&tab=t", "b")).toBe("/x?panel=b&tab=t");
  });

  it("carries the panel's own parameters", () => {
    expect(openPanelHref("/x", "", "attach", { section: 7 })).toBe("/x?panel=attach&section=7");
  });
});

describe("closePanelHref", () => {
  it("removes the panel, its messages and the named parameters, and nothing else", () => {
    expect(closePanelHref("/x", "tab=students&panel=attach&section=7&error=e", ["section"])).toBe("/x?tab=students");
  });

  it("returns the bare path when nothing is left", () => {
    expect(closePanelHref("/x", new URLSearchParams("panel=a"))).toBe("/x");
  });
});

describe("tabHref", () => {
  it("sets the tab and keeps the rest", () => {
    expect(tabHref("/x", "a=1&tab=old&notice=n", "new")).toBe("/x?a=1&tab=new");
  });

  it("can use another parameter name", () => {
    expect(tabHref("/x", "", "two", "view")).toBe("/x?view=two");
  });
});

describe("withPanel", () => {
  it("builds the redirect target for a panel that re-opens with an error", () => {
    expect(withPanel("/x", "add-subject", { error: "title-required" })).toBe("/x?panel=add-subject&error=title-required");
  });
});

describe("firstParam", () => {
  it("accepts a string only", () => {
    expect(firstParam("a")).toBe("a");
    expect(firstParam(["a", "b"])).toBeUndefined();
    expect(firstParam(undefined)).toBeUndefined();
  });
});
