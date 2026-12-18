import { describe, expect, it } from "vitest";

import { indexStatusClass } from "./scroll-panel-status";

describe("indexStatusClass", () => {
  it("maps each status to its colour class", () => {
    expect(indexStatusClass("ok")).toBe("scroll-panel__dot--ok");
    expect(indexStatusClass("warn")).toBe("scroll-panel__dot--warn");
    expect(indexStatusClass("error")).toBe("scroll-panel__dot--error");
  });

  it("returns no class when there is no status", () => {
    expect(indexStatusClass(undefined)).toBe("");
  });
});
