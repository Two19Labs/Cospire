# fix/fix-flagged-sidebar

Branch: `fix/fix-flagged-sidebar` (off `origin/main`, after PR #175 merged as `a38a1a0`).
PR #176 open against `main`.
No migrations, no `package.json` changes, no new dependencies.

## What changed

1. **Picture cascade fixes (`paper-import.ts`, `paper-fix.tsx`, `paper-import.test.ts`)**
   - `placeFigure` previously removed `path` from every other item's `images`/`solutionImages` (and from the opposite list on the target item) whenever `images.includes(path)` matched, even when that item held a different figure number sharing the same storage path. It now checks `pathHeldByOtherFigure` against the remaining figure numbers before removing a path, and avoids writing `placedFrom: undefined` onto untouched shapes.
   - `syncFigures` previously appended `numberByPath.get(path)` even when the item already held another figure number covering that same path, injecting an unintended figure number on save (causing a later move of that number to affect this item too). It now skips paths already represented in `kept`.
   - `PaperQuestionForm` now keys `QuestionEditor` by `${item.position}-${parsed.body.length}-${(parsed.images ?? []).join(",")}-${(parsed.solutionImages ?? []).join(",")}` so `ImageField` cannot keep stale images across external updates on the same question.
   - Added `movePlacedFigure` in `paper-import.ts` (wired into `PlacedFigureFix.move` and `moveBack`) after browser break-testing showed moving a placed figure away cleared its note and made the source square vanish from the Fix flagged sidebar (`39 → 38`). It marks the source item `seen: true` so it stays visible as Done — only when no other figure/placement note remains on that item.
   - Regression unit tests in `paper-import.test.ts` cover unique-path isolation, shared-path `placeFigure`/`withSyncedFigures`, and `movePlacedFigure` (single note -> Done, chained move back, multi-note stays flagged).

2. **Full-height Fix flagged left sidebar (`question-strip.tsx`, `question-strip.module.css`, `paper-fix.tsx`, `paper-fix.module.css`)**
   - Added optional `layout?: "bar" | "sidebar"` on `QuestionStrip` (default `"bar"`, leaving `PaperReview` unchanged) and removed fragile `:has(> div)` overrides from `paper-fix.module.css`.
   - Desktop (`>= 901px`): full-height sticky left panel flush against the popup's left and bottom edges via `:global(.work__body):has(.fixWithStrip)`, `border-right: 1px solid var(--line)`, vertical-only scroll (`overflow-x: hidden; overflow-y: auto`), `min-width: 0` across panel/groups/headers/grid.
   - Left-aligned section headers with wrapping names (`overflow-wrap: anywhere`) and right-aligned pill count; fixed square size (`2.25rem`) in a shared `grid-template-columns: repeat(auto-fill, 2.25rem)` grid with equal `0.5rem` row/column gaps; status dots inset inside the top-right corner (`4px`/`4px`) so nothing clips; sticky bottom legend pinned to the panel bottom.
   - Below `901px`, falls back cleanly to the horizontal top strip. Existing design tokens only, no new colours.

## Browser break-test findings (MU Mock 1 on local dev `127.0.0.1:3173`)

- **Fixed on this branch:** `Move it back there` vanished the source square (`39 → 38`) because the cleared note left it neither flagged nor `seen`. Fixed by `movePlacedFigure`.
- **Reported (bigger architectural items, not changed):**
  - Reloading mid-review drops in-memory edits and `data.figures` (the picker disappears after reload because `data.figures` only comes from `WordUploadField` during the uploading session).
  - Two tabs on the same batch hold independent in-memory state until Approve.
  - `Discard` deletes `question_imports` and `question_import_sources`, leaving uploaded Storage objects orphaned in `question-images`.
  - After `Approve as draft`, `loadPaperBatch` only signs images for `pending_review` rows, so approved rows in the reopened Review view show no image thumbnails even though `questions.images` and `question_keys.solution_images` are saved correctly.
- **Test data cleanup:** pass 1 removed 0 mocks, 2 batches, 0 questions, 44 Storage files; pass 2 removed 1 mock, 2 batches, 2 questions, 44 Storage files. Post-check confirmed `mocks=0`, `questions=0`, `question_imports=0`, `question_import_sources=0`, `question_sections=5`.

## Verification

- `npm run typecheck`, `npm run lint`, `npx vitest run`, `node scripts/check-context.mjs`: re-run after `movePlacedFigure` fix before pushing.
