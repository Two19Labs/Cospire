# Mock Import V2 (feat/mock-import-v2-production)

Requirements: `C:\Cospire\Mock-Import-V2-Proposal.md` (private). Opt in with
`ADMIN_MOCKS_V2=1`; the Mock Tests screen then shows "Import paper V2"
(`/admin/mocks?panel=import-paper-v2`). The legacy importer is unchanged and
stays the default. Owner: Claude, 2026-12-20. Status: built, awaiting the
owner's review. **Not merged. Migration applied to hosted 2026-12-20** (column, unique index and function confirmed; anon cannot execute it).

## What it does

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

## Server

- Migration `20261220145047_mock_import_batch_draft.sql`: `mocks.import_batch_id`
  (unique per org) and `save_imported_mock`, which locks the batch and returns
  the existing draft on any repeat. One draft per import, however many saves.
- `approvePaperRows`: a question may leave its set, or join the set read
  directly before it; never a set reused from the bank. Checked on the server.
- `buildBatchMock` (V2 only): top-level questions from the database's parent
  links; order from `settings.order` (top-level positions), else paper order.
- `findMockByTitleAction`: admin-only lookup for the duplicate-paper warning.

## Verified (2026-12-20, local Supabase + Next.js, synthetic papers only)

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

## Not verified or not built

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

## 2026-12-20 follow-ups

- Solution-picture anchoring fixed (answer lines end a solution; "LR SOLUTIONS"
  / "QUESTION 1 - A" headings). MU Mock 2: 23/23 placed correctly; walked on
  hosted in the browser (LR Q1, LR Q6 checked by eye).
- Click-to-enlarge on every question picture (ImageZoom) in editor, viewer,
  Review, fix and Finish. Finish lists every question with answer, solution and
  picture thumbnails. Same-title warning removed (owner).
- Missing details back as its own step before Review; strip redesigned (one
  aligned row per section, DI sets boxed, need-you count, legend footer).
- "No answer" quick fix shows the solution picture so the answer can be picked.

## Picture placement scoring (2026-12-20)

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

## To ship

1. Owner reviews the PR and walks one real paper with `ADMIN_MOCKS_V2=1` on a preview.
2. (done) `20261220193000` applied, types regenerated. Shipped as PR #173 (#172 merged first).
3. Merge (the batch migration is already applied; with the flag off nothing calls it).
4. Turn the flag on in Production; retire the legacy importer later.

### Picture placement: agree-or-flag (part 2, 2026-12-20)

`attachByAnchor` no longer skips pictures the AI reply placed. Per picture with an anchor:
AI and layout agree → kept, no note. Disagree → moved to the layout's question, removed from
the AI's, note names both. Layout unresolved → AI placement kept with a "could not confirm"
note. Not AI-placed → layout places it as before. Both notes raise the "placed" flag
(`placedNote`, `placedFigureNumber`, `placeFigure` prefix widened); flag label now "Check this
picture". Verified: typecheck, lint, vitest 1082 pass, scorer still 101/126. Not browser-checked
(needs owner login and re-staging MU Mock 1 batch 0f8ab1c1). Part 3 (JSON consistency checks) next.
