import { describe, expect, it } from "vitest";

import { buildVideoUsage } from "./video-usage";

const samples = {
  attachments: [
    { module_id: 30, section_id: 101 },
    { module_id: 30, section_id: 102 },
  ],
  courses: [
    { id: 10, kind: "ars_process", title: "Banking" },
    { id: 20, kind: "programme", title: "Aptitude" },
  ],
  modules: [
    { id: 30, title: "Percentages" },
    { id: 40, title: "Unattached module" },
  ],
  sections: [
    { id: 100, course_id: 10 },
    { id: 101, course_id: 20 },
    { id: 102, course_id: 20 },
  ],
  videoIds: [1, 2, 3, 4],
};

describe("buildVideoUsage", () => {
  it("reaches a course directly through a section item", () => {
    const usage = buildVideoUsage({
      ...samples,
      items: [{ module_id: null, ref_id: 1, section_id: 100 }],
    });
    expect(usage.get(1)).toEqual({ courses: [{ id: 10, kind: "ars_process", title: "Banking" }], modules: [] });
  });

  it("reaches a module and every attached course through a module item, without duplicates", () => {
    const usage = buildVideoUsage({
      ...samples,
      items: [
        { module_id: 30, ref_id: 2, section_id: null },
        { module_id: 30, ref_id: 2, section_id: null },
      ],
    });
    expect(usage.get(2)).toEqual({
      courses: [{ id: 20, kind: "programme", title: "Aptitude" }],
      modules: [{ id: 30, title: "Percentages" }],
    });
  });

  it("keeps a module with no attached course, collapses repeated courses and sorts titles", () => {
    const usage = buildVideoUsage({
      ...samples,
      items: [
        { module_id: 40, ref_id: 3, section_id: null },
        { module_id: null, ref_id: 4, section_id: 100 },
        { module_id: null, ref_id: 4, section_id: 101 },
        { module_id: 30, ref_id: 4, section_id: null },
      ],
    });
    expect(usage.get(3)).toEqual({ courses: [], modules: [{ id: 40, title: "Unattached module" }] });
    expect(usage.get(4)).toEqual({
      courses: [
        { id: 20, kind: "programme", title: "Aptitude" },
        { id: 10, kind: "ars_process", title: "Banking" },
      ],
      modules: [{ id: 30, title: "Percentages" }],
    });
  });

  it("gives every requested video an entry and ignores rows for other videos", () => {
    const usage = buildVideoUsage({
      ...samples,
      items: [{ module_id: null, ref_id: 99, section_id: 100 }],
    });
    expect(usage.get(1)).toEqual({ courses: [], modules: [] });
    expect(usage.get(4)).toEqual({ courses: [], modules: [] });
    expect(usage.has(99)).toBe(false);
  });
});
