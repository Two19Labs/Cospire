import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { parseTwoStepCode } from "./actions/two-step-state";
import { twoStepMissing } from "./guards";

afterEach(() => vi.unstubAllEnvs());

describe("twoStepMissing", () => {
  it("asks admins only, and only until the code is entered", () => {
    vi.stubEnv("ADMIN_TWO_STEP", "");
    expect(twoStepMissing("admin", false)).toBe(true);
    expect(twoStepMissing("admin", true)).toBe(false);
    expect(twoStepMissing("mentor", false)).toBe(false);
    expect(twoStepMissing("student", false)).toBe(false);
  });

  it("can be switched off locally but never on Vercel", () => {
    vi.stubEnv("ADMIN_TWO_STEP", "off");
    vi.stubEnv("VERCEL", "");
    expect(twoStepMissing("admin", false)).toBe(false);
    vi.stubEnv("VERCEL", "1");
    expect(twoStepMissing("admin", false)).toBe(true);
  });
});

it("reads a code however it is spaced, and nothing else", () => {
  expect(parseTwoStepCode("123 456")).toBe("123456");
  expect(parseTwoStepCode("12345")).toBeNull();
  expect(parseTwoStepCode("12345a")).toBeNull();
  expect(parseTwoStepCode(null)).toBeNull();
});
