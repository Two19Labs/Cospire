# Handoff: v9 exact rebuild (feat/design)

Updated 2026-12-14. The longer operating note is `C:\Cospire\orchestrator\HANDOFF.md`.

## State
- All 53 chunks are accepted. feat/design-admin, feat/design-student and feat/design-mentor are merged locally into
  feat/design (merge commits 406b9c6, e9fa3ce, c2475ce). The role branches are untouched; to undo the merge,
  `git reset --hard 6c37bbe` on feat/design.
- Verified on the merged tree: `npm run typecheck`, `npm run lint`, `npm run test` (806 tests), `npm run build`.
  Nothing was run against a browser. Nothing is pushed; nothing is on main.
- One migration was owner-authorised (chunk m-help): `supabase/migrations/20261214100000_support_reports_mentor_tickets.sql`,
  applied to the hosted database. Its pgTAP test `supabase/tests/005_support_reports_mentor.test.sql` has not been run
  (Docker needs a laptop restart first, then `npm run db:test`).
- New admin server actions (all `requireRole("admin")`, signed-in client, RLS decides): reorderModuleItemsAction,
  reorderRoundsAction, reorderFieldsAction, editFieldAction, updateRoundSettingsAction. The round builder's writes are
  now also scoped by course_id.

## Owner decisions still open
Push and open the PR; a browser click-through; courses list Live/Draft (needs a schema change); mentor Private notes
(needs a table); whether an ARS process card opens by default; RowMenu promoted to shared/ui; a few v9 columns and
chips that need queries (question counts, mock kinds, students enrolled).

## Known leftovers
Unused CSS in globals.css (.builder__*, .preview-*, 20 classes). Six copies of a small `ordinal()` date helper
(consolidate in shared/ when someone owns that folder).
