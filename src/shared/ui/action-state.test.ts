import { describe, expect, it } from "vitest";

import { errorTextFor, messageFor } from "./action-state";

const messages = { saved: "Saved.", moved: "Moved." };
const errors = { invalid: "Check the form." };

describe("messageFor", () => {
  it("returns the message for a known notice code", () => {
    expect(messageFor("saved", messages)).toBe("Saved.");
    expect(messageFor("moved", messages)).toBe("Moved.");
  });

  it("returns null when there is no code", () => {
    expect(messageFor(null, messages)).toBeNull();
    expect(messageFor(undefined, messages)).toBeNull();
    expect(messageFor("", messages)).toBeNull();
  });

  it("returns null for an unknown code, which a notice treats as silence", () => {
    expect(messageFor("unknown", messages)).toBeNull();
  });
});

describe("errorTextFor", () => {
  it("returns the message for a known error code", () => {
    expect(errorTextFor("invalid", errors)).toBe("Check the form.");
  });

  it("returns null when there is no code", () => {
    expect(errorTextFor(null, errors)).toBeNull();
    expect(errorTextFor(undefined, errors)).toBeNull();
    expect(errorTextFor("", errors)).toBeNull();
  });

  it("falls back to a generic refusal for an unknown code", () => {
    expect(errorTextFor("unknown", errors)).toBe("Something went wrong. Try again.");
  });
});
