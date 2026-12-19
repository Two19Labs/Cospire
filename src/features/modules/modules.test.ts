import { describe, expect, it } from "vitest";

import {
  buildModuleHref,
  buildModulesHref,
  copyTitle,
  describeItemImpact,
  itemImpactCourses,
  missingItemTitle,
  moduleMessages,
  parseModuleMessage,
  plural,
  programmesByModule,
} from "./modules";
import { parsePlacement } from "@/features/curriculum/curriculum";

describe("copyTitle", () => {
  it("appends (copy)", () => expect(copyTitle("Time and Work")).toBe("Time and Work (copy)"));
  it("tidies the base", () => expect(copyTitle("  Time   and Work ")).toBe("Time and Work (copy)"));
  it("stays within 200 characters", () => {
    const result = copyTitle("A".repeat(200));
    expect(result.length).toBe(200);
    expect(result.endsWith(" (copy)")).toBe(true);
  });
});

describe("programmesByModule", () => {
  it("counts a programme once however many of its subjects hold the module", () => {
    const result = programmesByModule([
      { courseId: 2, courseTitle: "MU", moduleId: 1 },
      { courseId: 2, courseTitle: "MU", moduleId: 1 },
      { courseId: 1, courseTitle: "Ashoka", moduleId: 1 },
      { courseId: 1, courseTitle: "Ashoka", moduleId: 7 },
    ]);
    expect(result.get(1)).toEqual([{ id: 1, title: "Ashoka" }, { id: 2, title: "MU" }]);
    expect(result.get(7)?.length).toBe(1);
    expect(result.get(99)).toBeUndefined();
  });
});

describe("plural", () => {
  it("singular for one, plural otherwise", () => {
    expect(plural(1, "item")).toBe("1 item");
    expect(plural(0, "item")).toBe("0 items");
    expect(plural(2, "item")).toBe("2 items");
    expect(plural(1, "course")).toBe("1 course");
    expect(plural(3, "course")).toBe("3 courses");
  });
});

describe("missing library items", () => {
  it("names what was deleted", () => {
    expect(missingItemTitle("document")).toBe("Deleted document");
    expect(missingItemTitle("video")).toBe("Deleted video");
    expect(missingItemTitle("test")).toBe("Deleted test");
    expect(missingItemTitle("text")).toBe("Deleted reading");
  });
});

describe("upload placement", () => {
  it("keeps the course-section target and accepts a module target", () => {
    expect(parsePlacement({ courseId: 3, sectionId: "12" })).toEqual({ courseId: 3, sectionId: 12 });
    expect(parsePlacement({ moduleId: 7 })).toEqual({ moduleId: 7 });
    expect(parsePlacement({ moduleId: "7" })).toEqual({ moduleId: 7 });
  });

  it("refuses malformed or mixed targets", () => {
    for (const raw of [
      null,
      {},
      { moduleId: 0 },
      { moduleId: -1 },
      { moduleId: "7; drop" },
      { courseId: 3, sectionId: 12, moduleId: 7 },
      { courseId: 3 },
    ]) {
      expect(parsePlacement(raw)).toBeNull();
    }
  });
});

describe("item impact", () => {
  it("counts distinct students per attached course, once per course", () => {
    const courses = itemImpactCourses(
      [
        { courseId: 2, courseTitle: "MU", moduleId: 1 },
        { courseId: 2, courseTitle: "MU", moduleId: 1 },
        { courseId: 1, courseTitle: "Ashoka", moduleId: 1 },
      ],
      [
        { courseId: 2, studentId: "s1" },
        { courseId: 2, studentId: "s1" },
        { courseId: 2, studentId: "s2" },
        { courseId: 99, studentId: "s3" },
      ],
    );
    expect(courses).toEqual([
      { id: 1, students: 0, title: "Ashoka" },
      { id: 2, students: 2, title: "MU" },
    ]);
  });

  it("names the courses and students with progress", () => {
    expect(describeItemImpact([])).toBeNull();
    expect(
      describeItemImpact([
        { id: 1, students: 0, title: "Ashoka" },
        { id: 2, students: 2, title: "MU" },
      ]),
    ).toBe("Used in 2 courses: Ashoka (0 students with progress), MU (2 students with progress). Removing this item deletes their progress.");
    expect(
      describeItemImpact([
        { id: 2, students: 1, title: "MU" },
      ]),
    ).toBe("Used in 1 course: MU (1 student with progress). Removing this item deletes their progress.");
    expect(describeItemImpact([{ id: 1, students: 0, title: "Ashoka" }])).toBe(
      "Used in 1 course: Ashoka. No students have progress on this item yet.",
    );
  });
});

describe("messages and links", () => {
  it("keeps the reading outcomes and drops the unused moved code", () => {
    expect(moduleMessages["reading-saved"].error).toBe(false);
    expect(moduleMessages["reading-invalid"].error).toBe(true);
    expect(Object.hasOwn(moduleMessages, "moved")).toBe(false);
  });
  it("uses course wording, not programme", () => {
    expect(moduleMessages.duplicated.text).toContain("not attached to any course");
  });
  it("accepts only known messages, never inherited keys", () => {
    expect(parseModuleMessage("created")).toBe("created");
    expect(parseModuleMessage("reading-saved")).toBe("reading-saved");
    expect(parseModuleMessage("<img onerror=x>")).toBeNull();
    expect(parseModuleMessage("__proto__")).toBeNull();
    expect(parseModuleMessage(undefined)).toBeNull();
  });
  it("builds list and detail links from parsed values", () => {
    expect(buildModulesHref({ page: 1, search: "" })).toBe("/admin/modules");
    expect(buildModulesHref({ page: 3, search: "tough" })).toBe("/admin/modules?q=tough&page=3");
    expect(buildModuleHref(5, "renamed")).toBe("/admin/modules/5?m=renamed");
  });
});
