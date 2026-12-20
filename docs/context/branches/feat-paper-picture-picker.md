# feat/paper-picture-picker

Branch: `feat/paper-picture-picker` (off `origin/main`).
No database migrations, no `package.json` changes, no new dependencies.

## What changed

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

## Verification

- `npm run typecheck`: pass (exit 0)
- `npm run lint`: pass (`eslint . --max-warnings=0`, exit 0)
- `npx vitest run`: pass (`77 passed | 1 skipped (78)`, `1087 passed | 1 skipped (1088)`)
- `PAPERS_DIR=C:/Cospire/Mocks npx vitest run tests/local/figure-placement.test.ts`: `Placement: 101/126 right · 15 right place but wrong section · 10 wrong place` (meets 101/126 threshold; test assertion fails on baseline mismatches)
- `node scripts/check-context.mjs`: run after push to verify branch exists on `origin`
