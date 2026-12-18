# fix/import-quick (2026-12-18)

Quick bugs from `C:\Cospire\ADMIN-WALKTHROUGH-2026-12-18.md`, all in the question import.

- 4b done: import warnings follow the paper's numbering, e.g. "Logical Reasoning, Q1 (16th overall)"; numbering
  restarts per section and counts DI sub-questions individually (the paper does: "DI Q15"). DI set row reads
  "<section>, DI set before question N". No section given -> "Question N".
- 4g done: `normaliseSectionName` in `import-spec.ts` maps Quants/Quant/QA -> Quantitative Aptitude, LR -> Logical
  Reasoning, DI -> Data Interpretation, VARC/Verbal -> Verbal Ability and Reading Comprehension (case-insensitive);
  LRDI/DILR and unknown names kept as given. Matching to the bank's own list and the "create new section?" prompt
  are part of the 4f confirm step, after launch.
- Built by DeepSeek worker; Gemini 4 Hydrogen review via agy: no defects; Opus fixed DI sub-question numbering
  (the brief had it wrong). Verified: typecheck, 836 tests, eslint.
- 3a done: "Start again" remounts the import screen under a new React key (all state resets) and replaces the URL
  with the clean start route; `?paste=1` applies to the first round only. Opus, unreviewed by Gemini.
- 5a done: `build-mock-options.ts` counts a DI set's live sub-questions per section and the panel shows
  "15 questions (4 sets)". Opus.
- 4j folded into item 6: the jitter is `approveImportAction` redirecting to its own page with `?notice=`, which
  re-shows the skeleton; same defect as the mock editor saves.
- 3e done: removed the "Takes about a minute... billed to the Client's own Google account" box and the PDF figure
  note (pdf.ts notes now empty; extraction unchanged).
- 3d done: `figurePlacement` in `import-review.ts`; step 3 shows "N figures in the paper, M placed" and names any
  unplaced figure. It reads `solutionFigures`, which arrives with PR #143: merge #143 first, or a solution-only
  picture shows as unplaced (true until #143, since it would be lost). Worker + Gemini review; Opus glance.
  Verified: typecheck, 840 tests, eslint.
- 3b done: `readPdf` takes an optional `onProgress(done,total)` per page; the upload field shows a native progress
  bar with "Reading page 3 of 12", then "Saving pictures 2 of 5". Word files show text only (no page count).
  Worker + Gemini review (no defects) + Opus glance. Verified: typecheck, 840 tests, eslint. Not seen in a browser.
