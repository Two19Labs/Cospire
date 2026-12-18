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
- To do on this branch: 3a, 5a, 4j.
