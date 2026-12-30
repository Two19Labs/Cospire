import { describe, expect, it } from "vitest";

import { isRailCollapsed } from "./rail";

describe("isRailCollapsed", () => {
  const lesson = "/student/programmes/3/subjects/7";

  it("starts collapsed on the lesson screen only", () => {
    expect(isRailCollapsed(undefined, lesson)).toBe(true);
    expect(isRailCollapsed(undefined, "/student/programmes/3")).toBe(false);
    expect(isRailCollapsed(undefined, "/admin")).toBe(false);
  });

  it("keeps the person's choice everywhere", () => {
    expect(isRailCollapsed("expanded", lesson)).toBe(false);
    expect(isRailCollapsed("collapsed", "/admin")).toBe(true);
  });
});
