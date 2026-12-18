# fix/solution-figures (2026-12-18)

Walkthrough 4h: `[[figure:N]]` in a solution stayed as text and its picture was lost (12 MU Mock 1 solutions).

- Decision (owner, 2026-12-18): own column, not markers in text, and never `questions.images`
  (those are signed during the attempt and would leak the answer).
- Migration `20261218120000_question_key_solution_images.sql`: `question_keys.solution_images jsonb`, checked by
  `private.question_images_valid`; `save_question`, `approve_question_import(_into)` take
  `p_solution_images default null` (null keeps existing), old signatures dropped to avoid ambiguous overloads.
  Written by Opus. **Not applied to hosted yet.**
- App (DeepSeek worker, Gemini 4 Hydrogen review via agy: no defects; Opus glance): import-spec scans the solution,
  import-actions attaches and passes paths, editor and import review edit them via `image-field`, result screen signs
  them server-side through shared `signAttemptImagePaths` in `attempt-view.ts`.
- Verified: typecheck, 809 tests, eslint on changed files. Not verified: migration on a database, MU Mock 1 end to end.
- To finish: apply migration, `npm run db:types`, drop the `as unknown as KeyRow` casts if types now cover them,
  import MU Mock 1 and check Quants Q4 picture on review and on a student result.
