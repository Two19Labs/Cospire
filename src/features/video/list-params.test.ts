import { describe, expect, it } from "vitest";

import {
  buildVideosHref,
  parseVideoFilter,
  parseVideoFilters,
  sanitizeVideoSearch,
} from "./list-params";

describe("video filters and search", () => {
  it("reads the filter, page and search, and ignores what it does not know", () => {
    expect(parseVideoFilters({ filter: "unused", page: "3", q: "  V0036  " })).toEqual({
      filter: "unused",
      page: 3,
      search: "V0036",
    });
    expect(parseVideoFilters({ filter: "deleted", page: "x", q: "a,title.eq.1)" })).toEqual({
      filter: "all",
      page: 1,
      search: "a title.eq.1",
    });
    expect(parseVideoFilter("processing")).toBe("processing");
    expect(parseVideoFilter("__proto__")).toBe("all");
  });

  it("neutralises PostgREST filter syntax in a search", () => {
    expect(sanitizeVideoSearch("x,title.eq.1)")).toBe("x title.eq.1");
    expect(sanitizeVideoSearch('50% "off"')).toBe("50 off");
    expect(sanitizeVideoSearch("a\\b(c)")).toBe("a b c");
  });
});

describe("video list hrefs", () => {
  it("round-trips the search, filter and page", () => {
    expect(buildVideosHref({ filter: "processing", page: 2, search: "Ratio: Part 1" })).toBe(
      "/admin/videos?q=Ratio%3A+Part+1&filter=processing&page=2",
    );
    expect(buildVideosHref()).toBe("/admin/videos");
    expect(buildVideosHref({ filter: "all", page: 1, search: "" })).toBe("/admin/videos");
  });
});
