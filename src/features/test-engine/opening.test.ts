import { describe, expect, it } from "vitest";

import { notOpenYet, openingInput, openingLabel, parseOpening } from "./opening";

const now = new Date("2026-12-30T10:00:00Z");

describe("opening date", () => {
  it("reads what an admin types as India time, and gives it back unchanged", () => {
    expect(parseOpening("2027-01-05T10:00")).toBe("2027-01-05T04:30:00.000Z");
    expect(openingInput("2027-01-05T04:30:00+00:00")).toBe("2027-01-05T10:00");
  });

  it("treats empty as open now and refuses what is no real time", () => {
    expect(parseOpening("")).toBeNull();
    expect(parseOpening(null)).toBeNull();
    for (const raw of ["2027-02-31T10:00", "2027-01-05", "2027-01-05T25:00", "soon"]) expect(parseOpening(raw)).toBeUndefined();
  });

  it("leaves out midnight and this year", () => {
    expect(openingLabel("2026-12-30T18:30:00Z", now)).toBe("31 Dec");
    expect(openingLabel("2027-01-04T18:30:00Z", now)).toBe("5 Jan 2027");
    expect(openingLabel("2026-12-31T04:30:00Z", now)).toBe("31 Dec, 10:00 am");
    expect(openingLabel("2026-12-31T06:35:00Z", now)).toBe("31 Dec, 12:05 pm");
  });

  it("opens at the moment itself", () => {
    expect(notOpenYet(null, now)).toBe(false);
    expect(notOpenYet("2026-12-30T10:00:00Z", now)).toBe(false);
    expect(notOpenYet("2026-12-30T10:00:01Z", now)).toBe(true);
  });
});
