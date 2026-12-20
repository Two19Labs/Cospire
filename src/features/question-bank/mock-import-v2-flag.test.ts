import { describe, expect, it } from "vitest";

import { parseAdminMocksV2Flag } from "./mock-import-v2-flag";

describe("admin mocks V2 flag", () => {
  it("is off by default", () => {
    expect(parseAdminMocksV2Flag(undefined)).toBe(false);
    expect(parseAdminMocksV2Flag("")).toBe(false);
  });

  it("stays off for anything other than an explicit opt-in", () => {
    for (const value of ["0", "false", "off", "no", "yes", "2", "on"]) {
      expect(parseAdminMocksV2Flag(value)).toBe(false);
    }
  });

  it("turns on for 1 or true, ignoring case and surrounding space", () => {
    for (const value of ["1", "true", "TRUE", " True ", "1 "]) {
      expect(parseAdminMocksV2Flag(value)).toBe(true);
    }
  });
});
