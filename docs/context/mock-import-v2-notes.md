# Mock Import V2: branch notes

The running notes of three merged branches (#172, #173, #175, #176, December 2026), moved here unchanged on 2026-12-30.

﻿# Mock Import V2 (feat/mock-import-v2-production)

Requirements: `C:\Cospire\Mock-Import-V2-Proposal.md` (private). Opt in with
`ADMIN_MOCKS_V2=1`; the Mock Tests screen then shows "Import paper V2"
(`/admin/mocks?panel=import-paper-v2`). The legacy importer is unchanged and
stays the default. Owner: Claude, 2026-12-20. Status: built, awaiting the
owner's review. **Not merged. Migration applied to hosted 2026-12-20** (column, unique index and function confirmed; anon cannot execute it).

### What it does

Three fixed steps: Import paper, Review paper, Finish.

- **Import paper**: the existing upload, copy-prompt and paste-reply flow.
- **Review paper**: one workspace, no separate Missing details or Fix flagged
  steps.
  - Strip grouped by section and by shared set (DI, passage) in paper order,
    with the paper's own numbers; "Needs you" marks; "Show issues only (n)".
  - Missing marks or sections: the form sits above the question, "Apply to the paper".
  - A flagged question shows its existing fix screen in place (`PaperFix embedded`);
    unplaced pictures appear as F1, F2… The selection stays on the fixed question.
  - Structure: section select, Move up / Move down (a set moves with its
    questions), Remove from set, Add to the set above.
  - View original: the paper's text with the question's opening words marked,
    and every picture with where it went (question, shared, solution, ignored, not placed).
  - "Continue to Finish" stays disabled until nothing is outstanding.
- **Finish**: section table (questions, marks, total), added / reused /
  corrected / excluded counts, checks (answers, pictures, sets) with "Show it"
  back to the question, Preview as student, a warning with a link when a mock
  of the same title exists, then the existing settings and Save as draft,
  which opens the new draft.

### Server

- Migration `20261220145047_mock_import_batch_draft.sql`: `mocks.import_batch_id`
  (unique per org) and `save_imported_mock`, which locks the batch and returns
  the existing draft on any repeat. One draft per import, however many saves.
- `approvePaperRows`: a question may leave its set, or join the set read
  directly before it; never a set reused from the bank. Checked on the server.
- `buildBatchMock` (V2 only): top-level questions from the database's parent
  links; order from `settings.order` (top-level positions), else paper order.
- `findMockByTitleAction`: admin-only lookup for the duplicate-paper warning.

### Verified (2026-12-20, local Supabase + Next.js, synthetic papers only)

- tsc, full eslint, 1,078/1,078 unit tests (3 new for order and set
  membership), `npm run build`.
- `scripts/verify/mock-import-v2-local.mjs` passes: empty-save protection,
  draft save, concurrent retries; a grouped paper with one question taken out
  of its set, one added to it and a custom order; approval then a lost draft
  step (interruption) followed by **two simultaneous first saves**: one draft,
  no bank question added twice; parent links and saved order checked; a
  student sits the published draft and scores 5.5 (= 3 − 0.5 + 2 + 1).
- Browser, 1366×768: a 7-question grouped paper (strip order, filter); a
  4-question paper with no marks and a missing answer fixed in Review and
  saved (draft 5); a Word paper uploaded, sections created, source viewer
  highlighting, a duplicate decided, a question added to the set, a question
  moved up, Finish table 2/6 + 3/5 = 5/11, student preview, saved: the
  database order matched the screen.

### Not verified or not built

- Pictures: no fixture with figures was walked, so the picture list, F1
  placement and solution pictures in Review are untested in a browser.
  Replacing or moving a placed picture uses the existing editor.
- Drag reorder: buttons instead (Move up / Move down).
- A question shows one problem at a time (duplicate first, then the answer).
- The source viewer text is stored in `question_import_sources`
  (migration `20261220193000`, applied to hosted 2026-12-20).
- Real MU / Ashoka / Mesa papers (proposal phase 1) not run.
- Local note: this local stack lacked the default `service_role` grants
  (restored from a backup); granted locally only. Hosted has them.

### 2026-12-20 follow-ups

- Solution-picture anchoring fixed (answer lines end a solution; "LR SOLUTIONS"
  / "QUESTION 1 - A" headings). MU Mock 2: 23/23 placed correctly; walked on
  hosted in the browser (LR Q1, LR Q6 checked by eye).
- Click-to-enlarge on every question picture (ImageZoom) in editor, viewer,
  Review, fix and Finish. Finish lists every question with answer, solution and
  picture thumbnails. Same-title warning removed (owner).
- Missing details back as its own step before Review; strip redesigned (one
  aligned row per section, DI sets boxed, need-you count, legend footer).
- "No answer" quick fix shows the solution picture so the answer can be picked.

### Picture placement scoring (2026-12-20)

- Owner goal: placement that is never silently wrong. Plan: (1) fix the page
  layout check against a scorer, (2) agree-or-flag with the AI's placement as
  the second check, (3) consistency checks on the AI's JSON. Vision AI kept out.
- `tests/local/figure-placement.test.ts` scores PDF placement on the real papers
  against `C:\Cospire\Mocks\figure-truth.json` (private, 126 pictures,
  10 papers). Skipped where the papers are absent (CI). Run:
  `PAPERS_DIR=C:/Cospire/Mocks npx vitest run tests/local/figure-placement.test.ts`
- Baseline 66/126 -> 101/126 (10 wrong place, 15 wrong section). Changes:
  subject-word headings only (no "FOREST"/"NAME CITY CAR"), "Section I: ...
  Critical Reasoning", "Sol.2 text", numbering restarts at 1 decide runs
  (answers/no options = solutions, else next section's questions), sections
  without a heading named "#k" and matched by order in attachByAnchor.
- Left: MU Mock 7 / MU Mock 5 section naming, first DI chart before Q1
  (MU 1 & 2 #1), bare "10" (MU 1 #16), Ashoka 3 "Solution to Q4", MU 3 off-by-one
  LR solutions. Then step 2 (agree-or-flag) and step 3.

### To ship

1. Owner reviews the PR and walks one real paper with `ADMIN_MOCKS_V2=1` on a preview.
2. (done) `20261220193000` applied, types regenerated. Shipped as PR #173 (#172 merged first).
3. Merge (the batch migration is already applied; with the flag off nothing calls it).
4. Turn the flag on in Production; retire the legacy importer later.

#### Picture placement: agree-or-flag (part 2, 2026-12-20)

`attachByAnchor` no longer skips pictures the AI reply placed. Per picture with an anchor:
AI and layout agree → kept, no note. Disagree → moved to the layout's question, removed from
the AI's, note names both. Layout unresolved → AI placement kept with a "could not confirm"
note. Not AI-placed → layout places it as before. Both notes raise the "placed" flag
(`placedNote`, `placedFigureNumber`, `placeFigure` prefix widened); flag label now "Check this
picture". Verified: typecheck, lint, vitest 1082 pass, scorer still 101/126. Not browser-checked
(needs owner login and re-staging MU Mock 1 batch 0f8ab1c1). Part 3 (JSON consistency checks) next.

## feat/paper-picture-picker

Branch: `feat/paper-picture-picker` (off `origin/main`).
No database migrations, no `package.json` changes, no new dependencies.

### What changed

1. **Paper picture picker (`image-field.tsx`, `question-editor.tsx`, `question-editor.module.css`, `paper-fix.tsx`, `paper-import.ts`)**
   - Added optional `paperPictures?: PaperPicture[]` (`{ label, path, url }`) to `ImageField` and threaded it through `QuestionEditor` only from `PaperQuestionForm`, for both question images and solution images.
   - Preview URLs are built in `PaperQuestionForm` via `paperPictures(data)` reusing `paper-fix.tsx`'s `imageUrls(data, paths)` helper and `data.imageUrls`.
   - When `paperPictures` is non-empty, `ImageField` shows two choices: **"Pick from this paper's pictures"** (toggles a thumbnail grid labelled `Figure N`; clicking adds the path, already-added figures are disabled) and **"Choose a file"**.
   - Picked pictures are NOT marked `unsaved`, so removing one never deletes the Storage object.
   - Added `syncFigures` and `withSyncedFigures` in `paper-import.ts`, called on save in `PaperQuestionForm`, keeping `figures`/`solutionFigures` in step with `images`/`solutionImages` (preserving unextracted figure numbers whose path is absent from `data.figures.paths`) and dropping stale placement notes and `placedFrom` entries for removed figures. Confirmed `looseFigures` and `placeFigure` stay consistent when a picture is picked onto B and removed from A.

2. **Clearer placement notes (`anchor-match.ts`, `import-review.ts`, `paper-import.ts`)**
   - Rewrote all placement notes in plain English stating what the import did and what the admin should do (`We moved Figure N ...`, `We added Figure N ...`, `We kept Figure N ...`).
   - Added `questionPositionLabels(items)` in `anchor-match.ts` to name questions by section + question number within the section, or `DI set N` (and `Q<n> (DI set <m>)` for sub-questions), computed from items' order instead of body excerpts.
   - Unified `placedNote` (exported from `paper-import.ts`), `placedFigureNumber`, and `placeFigure` note cleanup around a single non-global regex so they cannot drift.

3. **View original PDF in a new tab — STOPPED (not stored today)**
   - Checked all migrations (`documents`, `ars-uploads`, `question-images`, `feedback-thoughts`), `WordUploadField`, `stagePaperAction`, and `question_import_sources` (`20261220193000_question_import_sources.sql`).
   - Today `WordUploadField` reads the PDF into memory in the browser, extracts text and figure bytes, uploads only the extracted figures to `question-images`, and discards the PDF bytes. Only the extracted text (up to 500,000 chars) is saved in `public.question_import_sources.document_text`.
   - Per task instructions, no bucket or migration was created. Design needed to store it:
     - **Bucket:** new private bucket (e.g. `question-import-sources`, `public = false`, `file_size_limit = 26214400` matching `maxPaperBytes = 25 MB`, `allowed_mime_types = array['application/pdf']`). Do not reuse `documents` (student library bucket whose `documents_objects_select_authorized` requires a `public.documents` row).
     - **Storage policies (on `storage.objects`):** admin-only (`role = 'admin' and status = 'active'` in caller's org) `SELECT`, `INSERT`, `UPDATE`, `DELETE` scoped to `^org/<org_id>/imports/[0-9a-f-]{36}\.pdf$` via a `STABLE SECURITY DEFINER` helper matching `private.can_access_question_image`.
     - **Schema column:** additive nullable `source_pdf_path text` on `public.question_import_sources` with the same org-scoped path `CHECK` constraint.
     - **Upload path:** direct browser-to-Storage upload in `WordUploadField` (not a Server Action, because Vercel caps function bodies at 4.5 MB while papers reach 25 MB), replacing/removing `previous` when another file is chosen. Pass the validated path to `stagePaperAction` (re-checked with an `isImportPdfPath(path, orgId)` helper mirroring `isQuestionImagePath`).
     - **Signed URL:** mint a 5–15 minute signed URL server-side (e.g. 600 s, matching `questionImageUrlTtlSeconds`) — either on demand via a new admin-only Server Action when clicking "View PDF" (preferred so it never expires during a long review) or in `loadPaperBatch` — and open it in a new tab (`target="_blank" rel="noopener noreferrer"`).
     - **Cleanup:** remove the Storage object on `discardPaperAction` (and track failed deletes or accept best-effort matching `question_import_sources`). Note storage usage impact against project storage budget.

4. **Go back in Fix flagged (`paper-import.ts`, `paper-fix.tsx`, `paper-import.tsx`)**
   - Added `reviewableFixItems`, `fixOrder`, and `previousFixPosition` in `paper-import.ts`.
   - Added a **Previous** button in `FixFooter` beside the forward control (disabled on the first item; omitted in embedded Review mode).
   - Made done and left-out squares in the Fix flagged strip clickable, and updated `PaperImport`'s `correction.flags` so focusing an already-reviewed item keeps it open while unresolved flags remain.
   - Reopening a reviewed item preserves `seen`, `skipped`, and `decision` (`DuplicateFix` pre-selects the saved decision; `FigureFix` opens in kept state; `skipped` items offer "Put it back"; other reviewed items show "Done" with "Edit everything" and "Save and next").
   - Updated `focusNextFlag` to clear `focus` when no unresolved flags remain so Fix flagged finishes cleanly instead of trapping the admin on the last reviewed item.

5. **Show the other question in placement notes (`import-spec.ts`, `anchor-match.ts`, `paper-import.ts`, `paper-fix.tsx`, `paper-fix.module.css`)**
   - Added optional `placedFrom?: Record<number, { inSolution?: boolean; position: number }>` on `StagedQuestion` (stored in `question_imports.parsed` JSONB; no migration).
   - `attachByAnchor` records `{ position, inSolution? }` when moving an AI-placed figure (never recovered from body text).
   - `PlacedFigureFix` shows a compact read-only card under the notice with the source label (`questionPositionLabels`), truncated body, its images (plus solution images if `inSolution`), and a **"Move it back there"** button calling `placeFigure(data, figureNumber, source.position, source.inSolution === true)`.
   - `placeFigure` and `withSyncedFigures` clear `placedFrom[n]` when figure `n` is moved or removed.

6. **Merged section groups in Fix flagged strip (`paper-import.ts`, `paper-fix.tsx`)**
   - Added `groupFixItemsBySection` in `paper-import.ts`, grouping across all items by `normaliseSectionName(name).replace(/\s+/g, " ").toLowerCase()`, keeping first-seen order and one tidy display name per group (preferring mixed-case over ALL-CAPS when both appear).
   - Chose display-time grouping in `groupFixItemsBySection` (leaving `normaliseSectionName`'s fallback as `raw.trim()` so its existing contract test in `import-spec.test.ts` stays intact) so both already-staged rows and newly staged rows merge cleanly across casing, spacing, aliases (e.g. `DI` / `Data Interpretation`), and non-consecutive runs.

7. **Left sidebar layout in Fix flagged (`paper-fix.tsx`, `paper-fix.module.css`)**
   - Non-embedded `PaperFix` uses a sticky, independently scrolling left sidebar (`15rem`) beside the question and fix controls, using existing design tokens only (no new colours, no changes to `question-strip.tsx` or `question-strip.module.css`).
   - Below `56.25rem` (~900px) it falls back to the existing top strip layout.
   - Prototype note: the v9 HTML prototype source is kept outside this public repo; `paper-fix.tsx` was originally built from D9 with a top strip (tuned for laptop heights in `#166`). Moving to a left sidebar follows the owner's explicit request here.

### Verification

- `npm run typecheck`: pass (exit 0)
- `npm run lint`: pass (`eslint . --max-warnings=0`, exit 0)
- `npx vitest run`: pass (`77 passed | 1 skipped (78)`, `1087 passed | 1 skipped (1088)`)
- `PAPERS_DIR=C:/Cospire/Mocks npx vitest run tests/local/figure-placement.test.ts`: `Placement: 101/126 right · 15 right place but wrong section · 10 wrong place` (meets 101/126 threshold; test assertion fails on baseline mismatches)
- `node scripts/check-context.mjs`: run after push to verify branch exists on `origin`

## fix/fix-flagged-sidebar

Branch: `fix/fix-flagged-sidebar` (off `origin/main`, after PR #175 merged as `a38a1a0`).
PR #176 merged 2026-12-20.
No migrations, no `package.json` changes, no new dependencies.

### What changed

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

### Browser break-test findings (MU Mock 1 on local dev `127.0.0.1:3173`)

- **Fixed on this branch:** `Move it back there` vanished the source square (`39 → 38`) because the cleared note left it neither flagged nor `seen`. Fixed by `movePlacedFigure`.
- **Reported (bigger architectural items, not changed):**
  - Reloading mid-review drops in-memory edits and `data.figures` (the picker disappears after reload because `data.figures` only comes from `WordUploadField` during the uploading session).
  - Two tabs on the same batch hold independent in-memory state until Approve.
  - `Discard` deletes `question_imports` and `question_import_sources`, leaving uploaded Storage objects orphaned in `question-images`.
  - After `Approve as draft`, `loadPaperBatch` only signs images for `pending_review` rows, so approved rows in the reopened Review view show no image thumbnails even though `questions.images` and `question_keys.solution_images` are saved correctly.
- **Test data cleanup:** pass 1 removed 0 mocks, 2 batches, 0 questions, 44 Storage files; pass 2 removed 1 mock, 2 batches, 2 questions, 44 Storage files. Post-check confirmed `mocks=0`, `questions=0`, `question_imports=0`, `question_import_sources=0`, `question_sections=5`.

### Verification

- `npm run typecheck`, `npm run lint`, `npx vitest run`, `node scripts/check-context.mjs`: re-run after `movePlacedFigure` fix before pushing.

