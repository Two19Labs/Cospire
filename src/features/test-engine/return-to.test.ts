import { describe, expect, it } from "vitest";

import { safeReturnTo, subjectIdFromReturnTo, withQuery } from "./return-to";

describe("safeReturnTo", () => {
  it("accepts relative paths inside /student/programmes/", () => {
    expect(safeReturnTo("/student/programmes/12/subjects/34?item=56")).toBe(
      "/student/programmes/12/subjects/34?item=56",
    );
    expect(safeReturnTo("/student/programmes/12/subjects/34")).toBe("/student/programmes/12/subjects/34");
    expect(safeReturnTo("/student/programmes/12")).toBe("/student/programmes/12");
  });

  it("drops the fragment and normalises the accepted path", () => {
    expect(safeReturnTo("/student/programmes/12/subjects/34?item=56#top")).toBe(
      "/student/programmes/12/subjects/34?item=56",
    );
  });

  it("refuses absolute and protocol-relative URLs", () => {
    expect(safeReturnTo("https://evil.example/student/programmes/1")).toBeNull();
    expect(safeReturnTo("http://evil.example/student/programmes/1")).toBeNull();
    expect(safeReturnTo("//evil.example/student/programmes/1")).toBeNull();
    expect(safeReturnTo("/\\evil.example/student/programmes/1")).toBeNull();
    expect(safeReturnTo("javascript:alert(1)")).toBeNull();
  });

  it("refuses paths outside /student/programmes/ and traversal", () => {
    expect(safeReturnTo("/student/mocks/1")).toBeNull();
    expect(safeReturnTo("/admin/mocks/1")).toBeNull();
    expect(safeReturnTo("/student/programmes")).toBeNull();
    expect(safeReturnTo("/student/programmes/")).toBeNull();
    expect(safeReturnTo("/student/programmes/../admin")).toBeNull();
    expect(safeReturnTo("student/programmes/12")).toBeNull();
  });

  it("refuses empty, overlong, non-string and control-character input", () => {
    expect(safeReturnTo(undefined)).toBeNull();
    expect(safeReturnTo(null)).toBeNull();
    expect(safeReturnTo(42)).toBeNull();
    expect(safeReturnTo("")).toBeNull();
    expect(safeReturnTo("/student/programmes/1\n/student/programmes/2")).toBeNull();
    expect(safeReturnTo("/student/programmes/1 subjects/2")).toBeNull();
    expect(safeReturnTo(`/student/programmes/${"1".repeat(500)}`)).toBeNull();
  });
});

describe("subjectIdFromReturnTo", () => {
  it("reads the subject id from a subject study path", () => {
    expect(subjectIdFromReturnTo("/student/programmes/12/subjects/34?item=56")).toBe(34);
    expect(subjectIdFromReturnTo("/student/programmes/12/subjects/34")).toBe(34);
  });

  it("is null for other paths or bad ids", () => {
    expect(subjectIdFromReturnTo("/student/programmes/12")).toBeNull();
    expect(subjectIdFromReturnTo("/student/programmes/12/modules/34")).toBeNull();
    expect(subjectIdFromReturnTo("/student/programmes/12/subjects/0")).toBeNull();
  });
});

describe("withQuery", () => {
  it("appends with ? or & as needed", () => {
    expect(withQuery("/student/programmes/1/subjects/2", "item", "3")).toBe(
      "/student/programmes/1/subjects/2?item=3",
    );
    expect(withQuery("/student/programmes/1/subjects/2?item=3", "testError", "phone")).toBe(
      "/student/programmes/1/subjects/2?item=3&testError=phone",
    );
  });
});
