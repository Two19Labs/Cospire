import { describe, expect, it } from "vitest";

import { groupPractice, type PracticeStudent } from "./practice-progress";

const student = (id: string, open: boolean, submitted: number): PracticeStudent => ({ answered: 0, email: "", id, name: id, open, right: null, submitted });

describe("groupPractice", () => {
  it("puts each student in exactly one group, a second try staying submitted", () => {
    const groups = groupPractice([student("new", false, 0), student("busy", true, 0), student("done", false, 1), student("again", true, 2)]);
    expect(groups.notStarted.map((row) => row.id)).toEqual(["new"]);
    expect(groups.working.map((row) => row.id)).toEqual(["busy"]);
    expect(groups.submitted.map((row) => row.id)).toEqual(["done", "again"]);
  });
});
