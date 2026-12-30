# Paper import: standing notes

What is still true from the Mock Import V2 branches (#172 to #176). The importer itself is described in `completed.md`; `ADMIN_MOCKS_V2` no longer exists.

- Server: `20261220145047_mock_import_batch_draft.sql` (`mocks.import_batch_id`, `save_imported_mock`): one draft per import, however many saves. `approvePaperRows` lets a question leave its set, or join the set read directly before it, never a set reused from the bank.
- Placement is agree-or-flag (`attachByAnchor`): the AI's placement and the page layout agree and stay, or the picture moves or stays with a "Check this picture" note.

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

### Known limits (from the 2026-12-20 break test, not fixed)

- Two tabs on one batch hold independent edits until approval.
- Discard deletes the staged rows and leaves their pictures in `question-images`.
