# fix/fix-flagged-sidebar

Branch: `fix/fix-flagged-sidebar` (off `origin/main`, after PR #175 merged as `a38a1a0`).
No migrations, no `package.json` changes, no new dependencies.

## What changed

1. **Picture cascade fixes (`paper-import.ts`, `paper-fix.tsx`, `paper-import.test.ts`)**
   - `placeFigure` previously removed `path` from every other item's `images`/`solutionImages` (and from the opposite list on the target item) whenever `images.includes(path)` matched, even when that item held a different figure number sharing the same storage path. It now checks `pathHeldByOtherFigure` against the remaining figure numbers before removing a path, and avoids writing `placedFrom: undefined` onto untouched shapes.
   - `syncFigures` previously appended `numberByPath.get(path)` even when the item already held another figure number covering that same path, injecting an unintended figure number on save (which later caused moving that number to affect this item too). It now skips paths already represented in `kept`.
   - `PaperQuestionForm` now keys `QuestionEditor` by `${item.position}-${parsed.body.length}-${(parsed.images ?? []).join(",")}-${(parsed.solutionImages ?? []).join(",")}` so `ImageField` cannot keep stale images across external updates on the same question.
   - Added unit regression tests in `paper-import.test.ts` verifying `placeFigure` leaves every other item untouched and that shared paths across figure numbers never cascade in `placeFigure` or `withSyncedFigures`.

2. **Full-height Fix flagged left sidebar (`question-strip.tsx`, `question-strip.module.css`, `paper-fix.tsx`, `paper-fix.module.css`)**
   - Added optional `layout?: "bar" | "sidebar"` on `QuestionStrip` (default `"bar"`, leaving `PaperReview` unchanged) and removed fragile `:has(> div)` overrides from `paper-fix.module.css`.
   - Desktop (`>= 901px`): full-height sticky left panel flush against the popup's left and bottom edges via `:global(.work__body):has(.fixWithStrip)`, `border-right: 1px solid var(--line)`, vertical-only scroll (`overflow-x: hidden; overflow-y: auto`), `min-width: 0` across panel/groups/headers/grid.
   - Left-aligned section headers with wrapping names (`overflow-wrap: anywhere`) and right-aligned pill count; fixed square size (`2.25rem`) in a shared `grid-template-columns: repeat(auto-fill, 2.25rem)` grid with equal `0.5rem` row/column gaps; status dots inset inside the top-right corner (`4px`/`4px`) so nothing clips; sticky bottom legend pinned to the panel bottom.
   - Below `901px`, falls back cleanly to the horizontal top strip. Existing design tokens only, no new colours.

## Verification

- Pending run of `typecheck`, `lint`, `vitest`, `check-context.mjs`, plus live browser break-test against MU Mock 1 on `http://127.0.0.1:3173`.
