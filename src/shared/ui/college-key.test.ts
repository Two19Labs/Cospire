import { describe, expect, it } from "vitest";

import { collegeKey } from "./college-key";

describe("collegeKey", () => {
  it.each([
    ["Masters' Union UG Admission", "mu"],
    ["masters union ARS", "mu"],
    ["MU Application Readiness", "mu"],
    ["Mesa School of Business", "mesa"],
    ["TETR College of Business", "tetr"],
    ["Ashoka University", "ashoka"],
    ["CAT Quant Foundation", null],
    ["Mumbai Prep", null],
  ])("%s -> %s", (title, key) => {
    expect(collegeKey(title)).toBe(key);
  });
});
