import { describe, expect, it } from "vitest";

import { buildMocksHref, formatPicks, mapSectionSlots, maxMockSections, parseMockStatus, parsePicks, parseSectionOrder, parseSectionSlot, pickerHref, sanitizeMockSearch } from "./mock-form";

describe("mapSectionSlots", () => {
  it("is the identity when the slots are filled from the top", () => {
    expect([...mapSectionSlots([0, 1, 2])]).toEqual([[0, 0], [1, 1], [2, 2]]);
  });

  // The defect: "Section 1" left blank, "Section 2" and "Section 3" filled. The
  // dropdown posts 1 and 2; the saved mock has sections at 0 and 1.
  it("shifts every slot down when an earlier slot is blank", () => {
    const map = mapSectionSlots([1, 2]);
    expect(map.get(1)).toBe(0);
    expect(map.get(2)).toBe(1);
  });

  it("has no entry for a blank slot, so a question posted against one is refused", () => {
    expect(mapSectionSlots([1, 2]).get(0)).toBeUndefined();
  });
});

describe("parseSectionSlot", () => {
  it("accepts a rendered slot, including zero", () => {
    expect(parseSectionSlot("0")).toBe(0);
    expect(parseSectionSlot(String(maxMockSections - 1))).toBe(maxMockSections - 1);
  });

  it("refuses a missing, blank or malformed field rather than defaulting to the first section", () => {
    for (const value of [null, "", " ", "abc", "-1", "1.5", "1e2"]) {
      expect(parseSectionSlot(value)).toBeNull();
    }
  });

  it("refuses a slot the form never renders", () => {
    expect(parseSectionSlot(String(maxMockSections))).toBeNull();
    expect(parseSectionSlot("999")).toBeNull();
  });
});

describe("parseSectionOrder", () => {
  const all = Array.from({ length: maxMockSections }, (_, slot) => slot);
  it("reads absent or blank as slot order", () => {
    expect(parseSectionOrder(null)).toEqual(all);
    expect(parseSectionOrder("  ")).toEqual(all);
  });
  it("puts the dragged slots first and the rest after, in slot order", () => {
    expect(parseSectionOrder("2,0,1")).toEqual([2, 0, 1, ...all.slice(3)]);
  });
  it("lets a slot's questions follow it: slot 2 dragged first becomes position 0", () => {
    const order = parseSectionOrder("2,0,1") ?? [];
    // Only slots 0 to 2 titled, as the save filters them.
    const sectionBySlot = mapSectionSlots(order.filter((slot) => slot <= 2));
    expect(sectionBySlot.get(2)).toBe(0);
    expect(sectionBySlot.get(0)).toBe(1);
  });
  it("refuses duplicates, unknown slots and junk rather than half-applying", () => {
    expect(parseSectionOrder("0,0,1")).toBeNull();
    expect(parseSectionOrder(`0,${maxMockSections}`)).toBeNull();
    expect(parseSectionOrder("0,x")).toBeNull();
    expect(parseSectionOrder("-1")).toBeNull();
  });
});

describe("parsePicks", () => {
  it("is null when nothing is carried, empty when everything was unticked", () => {
    expect(parsePicks(undefined)).toBeNull();
    expect(parsePicks("")?.size).toBe(0);
  });
  it("reads id.slot pairs and drops malformed ones", () => {
    expect([...(parsePicks("42.0,57.2,abc,0.1,9.x") ?? [])]).toEqual([[42, 0], [57, 2]]);
  });
  it("round-trips with formatPicks", () => {
    expect(formatPicks(parsePicks("42.0,57.2") ?? [])).toBe("42.0,57.2");
  });
  it("keeps two-digit section slots and rejects out-of-range selections", () => {
    expect([...(parsePicks("42.19,43.20,9007199254740992.0") ?? [])]).toEqual([[42, 19]]);
  });
  it("caps how many it reads", () => {
    const many = Array.from({ length: 900 }, (_, index) => `${index + 1}.0`).join(",");
    expect(parsePicks(many)?.size).toBe(500);
  });
});

describe("pickerHref", () => {
  it("carries the search, section, page and ticks to step 3", () => {
    expect(pickerHref("/admin/mocks/7", { adding: true, search: "Q00042", sectionId: 3, page: 2, picks: "42.0" }))
      .toBe("/admin/mocks/7?add=1&q=Q00042&section=3&page=2&pick=42.0&step=questions");
  });
  it("keeps searches and pages inside the question selection popup", () => {
    expect(pickerHref("/admin/mocks/7", { adding: true, panel: "select-questions", search: "ratios", sectionId: null, page: 2, picks: "42.19" }))
      .toBe("/admin/mocks/7?add=1&q=ratios&page=2&pick=42.19&panel=select-questions");
  });
  it("omits pick when nothing is carried", () => {
    expect(pickerHref("/admin/mocks/new", { adding: false, search: "", sectionId: null, page: 1 })).toBe("/admin/mocks/new?step=questions");
  });
});

describe("mock list filters", () => {
  it("accepts only the two statuses v9 names", () => {
    expect(parseMockStatus("published")).toBe("published");
    expect(parseMockStatus("draft")).toBe("draft");
    expect(parseMockStatus("archived")).toBeNull();
    expect(parseMockStatus(undefined)).toBeNull();
  });

  it("neutralises PostgREST syntax in a title search", () => {
    expect(sanitizeMockSearch("  MU   Mock  ")).toBe("MU Mock");
    expect(sanitizeMockSearch("a,b(c)%")).toBe("a b c");
  });

  it("keeps the search and status through a page turn", () => {
    expect(buildMocksHref({ page: 1, search: "", status: null })).toBe("/admin/mocks");
    expect(buildMocksHref({ page: 2, search: "MU Mock", status: "draft" })).toBe("/admin/mocks?q=MU+Mock&status=draft&page=2");
  });
});
