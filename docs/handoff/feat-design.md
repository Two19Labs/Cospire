# Handoff: v9 exact rebuild (feat/design, PR #139)

Updated 2026-12-16. The longer operating note is `C:\Cospire\orchestrator\HANDOFF.md`.

## State
- All 53 chunks are accepted and merged into `feat/design` (role branches feat/design-admin, -student and -mentor are
  merged in and untouched; merge commits 406b9c6, e9fa3ce, c2475ce).
- **Pushed on 2026-12-16 and open as PR #139 against main**; the PR description was rewritten to match. Head is the
  empty redeploy commit 397202e on top of 7be2762. CI (`context`, `verify`) and the Vercel build are green.
  **Not merged: the merge to main is the owner's.**
- Verified on the merged tree: `npm run typecheck`, `npm run lint` (--max-warnings=0), `npm run test` (806 tests in 60
  files), `npm run build`, `node scripts/check-context.mjs`.
- Browser audit (production build, hosted database, throwaway fixture, torn down, counts back to baseline): mentor and
  student 134 pages and 365 links with 0 failures; admin pages all 200 apart from old routes that redirect on purpose;
  61 forms submitted, the 22 flagged were correct refusals or placeholder input.
- One migration, owner-authorised (chunk m-help): `supabase/migrations/20261214100000_support_reports_mentor_tickets.sql`
  (two additive policies on `support_reports`), **already applied to the hosted database**. Its pgTAP test
  `supabase/tests/005_support_reports_mentor.test.sql` has **never run**: Docker and WSL are installed and need a laptop
  restart, then `npm run db:test`.
- New admin server actions (all `requireRole("admin")`, signed-in client, RLS decides): reorderModuleItemsAction,
  reorderRoundsAction, reorderFieldsAction, editFieldAction, updateRoundSettingsAction. The round builder's writes are
  scoped by course_id.

## The Vercel preview
A preview showed the app's error page at `/dashboard` on 2026-12-16. It is the known problem in
`docs/context/operations.md` (the Supabase variables missing for the Preview environment). The owner says the Preview
variables are now set; 397202e was pushed to force a new build. **Whether `/dashboard` now works on the preview is not
confirmed**: previews sit behind Vercel login and nothing here can reach one. A preview talks to the one hosted Supabase
project, so anything clicked there writes real data. If it still errors, the Vercel runtime log for that request names
the missing variable (the server-only ones, `SUPABASE_SECRET_KEY` and `DATABASE_URL`, must be set for Preview too).

## Not seen in a browser (owner to click through)
The draft report editor with its "Release this report?" dialog; the exam on a phone; the drawers and drag reorder with
real data. "Grant both" and "Remove from subject" refused during the audit; that was put down to the audit having
disabled its fixture student and was not proven.

## Owner decisions still open
Merge PR #139 (it changes `src/shared/ui/**`, which CODEOWNERS makes the owner's: Tabs, SortableList, Toast, reorder,
Panel and helpers); review the migration; courses list Live/Draft (needs a schema change); mentor Private notes (needs
a table); whether an ARS process card opens by default (v9 closed, the old screen open); RowMenu promoted to shared/ui;
v9 columns and chips that need new queries (question counts per row, mock kinds, students enrolled, video duration).
A mentor still has no read policy on `mocks`, `mock_questions` or `questions` (existing; needs a migration).

## Known leftovers
- Unused CSS in globals.css (.builder__*, .preview-*, 20 classes). Six copies of a small `ordinal()` date helper
  (consolidate in shared/ when someone owns that folder).
- `scripts/verify/ars-report-ui.mjs` and `ui-audit-flows.mjs` still look for the old closingNote form and need the same
  `?panel=release` fix the audit fixture got.
- The offline-round description in round-builder.tsx ends in a full stop, which v9's subtitle rule hides elsewhere.
- Detail-page `loading.tsx` skeletons were not all checked against the subtitle rule (courses/[id],
  ars/[id]/rounds/[roundId], documents/[id], videos/[id], delete/[type]/[id], analytics/*/[id]).
