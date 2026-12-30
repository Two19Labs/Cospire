import { describe, expect, it } from "vitest";

import { checkLogo, courseLogoMaxBytes, courseLogoUrl, imageType } from "./course-logo";

describe("checkLogo", () => {
  it("accepts PNG, JPEG and WebP up to 512 KB", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp"]) {
      expect(checkLogo({ size: courseLogoMaxBytes, type })).toBeNull();
    }
  });
  it("says why a file is refused", () => {
    expect(checkLogo({ size: courseLogoMaxBytes + 1, type: "image/png" })).toBe("logo-too-big");
    expect(checkLogo({ size: 10, type: "image/svg+xml" })).toBe("logo-wrong-kind");
    expect(checkLogo({ size: 0, type: "" })).toBe("logo-missing");
  });
});

describe("imageType", () => {
  const bytes = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));
  it("reads the kind from the file, not its name", () => {
    expect(imageType(bytes("\x89PNG\r\n\x1a\n...."))).toBe("image/png");
    expect(imageType(bytes("\xff\xd8\xff\xe0"))).toBe("image/jpeg");
    expect(imageType(bytes("RIFF\x01\x02\x03\x04WEBPVP8 "))).toBe("image/webp");
  });
  it("refuses anything else", () => {
    for (const text of ["", "<svg xmlns=", "<!DOCTYPE html>", "RIFF\x01\x02\x03\x04WAVE"]) expect(imageType(bytes(text))).toBeNull();
  });
});

// `CollegeLogo` draws `src` when given one, and matches the name otherwise.
describe("which logo wins", () => {
  it("has a source only for a course with its own logo", () => {
    const before = process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.test/";
    expect(courseLogoUrl("org/1/a.png")).toBe("https://x.test/storage/v1/object/public/course-logos/org/1/a.png");
    expect(courseLogoUrl(null)).toBeNull();
    process.env.NEXT_PUBLIC_SUPABASE_URL = before;
  });
});
