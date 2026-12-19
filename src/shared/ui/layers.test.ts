import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

// The layer system (Panel/Modal/WorkPopup) is a fixed drawer width and nothing
// else: the drawer is always 480px wide (min(480px, 100vw)), and no screen may
// re-widen it with a modifier class. These tests fail the build if either is
// undone.

const srcDir = join(process.cwd(), "src");
const globalsCss = join(srcDir, "app", "globals.css");

function cssFiles(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(full);
    return entry.isFile() && entry.name.endsWith(".css") ? [full] : [];
  });
}

describe("the layer drawer width", () => {
  it("is 480px wide in globals.css", () => {
    const css = readFileSync(globalsCss, "utf8");
    // The base rule only: `.drawer { ... }`, not `.drawer .dh` or `.drawer:focus`.
    const rule = css.match(/\.drawer\s*\{([\s\S]*?)\}/);
    expect(rule, "globals.css must define a `.drawer` rule").not.toBeNull();
    const width = rule![1].match(/width:\s*([^;]+);/)?.[1]?.trim();
    expect(width).toBe("min(480px, 100vw)");
  });

  it("is not re-widened by a modifier class anywhere under src", () => {
    const offenders: string[] = [];
    for (const file of cssFiles(srcDir)) {
      const text = readFileSync(file, "utf8");
      // `.drawer--wide`, `.drawer.wide`, `.drawer_wide` and the like. A
      // descendant selector (`.drawer .dh`) or a pseudo (`.drawer:focus`) does
      // not match, so only a class that overrides the drawer itself is caught.
      if (/\.drawer(?:[-_.][\w-]+)+/.test(text)) {
        offenders.push(relative(srcDir, file).replace(/\\/g, "/"));
      }
    }
    expect(offenders).toEqual([]);
  });
});
