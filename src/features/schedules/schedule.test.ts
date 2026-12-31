import { describe, expect, it } from "vitest";

import { checkScheduleFile, isSchedulePath, isWhatItClaims, parseScheduleTable } from "./schedule";

describe("parseScheduleTable", () => {
  it("reads cells copied from a spreadsheet and squares off short rows", () => {
    expect(parseScheduleTable("Week\tTopic\r\n1\tRatios\r\n\r\n2\r\n")).toEqual([["Week", "Topic"], ["1", "Ratios"], ["2", ""]]);
  });

  it("keeps a line break and quotes inside a cell", () => {
    expect(parseScheduleTable('Mon\t"Algebra\nand ""sets"""\nTue\tRest')).toEqual([["Mon", 'Algebra\nand "sets"'], ["Tue", "Rest"]]);
  });

  it("leaves a stray quote as text", () => {
    expect(parseScheduleTable('1\t"Why" essays\n2\t"open')).toEqual([["1", '"Why" essays'], ["2", '"open']]);
  });

  it("takes bars where there are no tabs, and plain lines", () => {
    expect(parseScheduleTable("Week | Topic\n1 | Ratios")).toEqual([["Week", "Topic"], ["1", "Ratios"]]);
    expect(parseScheduleTable("Start with Ratios\nThen Algebra")).toEqual([["Start with Ratios"], ["Then Algebra"]]);
    expect(parseScheduleTable(" \n ")).toEqual([]);
  });
});

describe("the file", () => {
  it("is what its name says it is", () => {
    const text = (value: string) => new TextEncoder().encode(value);
    expect(isWhatItClaims("application/pdf", text("%PDF-1.7"))).toBe(true);
    expect(isWhatItClaims("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(isWhatItClaims("image/png", text("not a picture"))).toBe(false);
  });

  it("is a PDF or picture of up to 10 MB", () => {
    expect(checkScheduleFile({ size: 1000, type: "application/pdf" })).toBeNull();
    expect(checkScheduleFile({ size: 1000, type: "image/svg+xml" })).toBe("schedule-file-kind");
    expect(checkScheduleFile({ size: 11 * 1024 * 1024, type: "image/png" })).toBe("schedule-file-big");
  });

  it("belongs to this course and organisation", () => {
    const path = "org/1/course/7/00000001-0000-4000-8000-000000000000.pdf";
    expect(isSchedulePath(path, 1, 7)).toBe(true);
    expect(isSchedulePath(path, 1, 8)).toBe(false);
    expect(isSchedulePath(path, 2, 7)).toBe(false);
    expect(isSchedulePath("org/1/course/7/../8/x.pdf", 1, 7)).toBe(false);
  });
});
