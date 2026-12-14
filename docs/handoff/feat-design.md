# Handoff: v9 exact rebuild (feat/design and role branches)

Updated 2026-12-14 at 8% of the Claude five-hour window (resets 15:19 UTC). The full, current note is
`C:\Cospire\orchestrator\HANDOFF.md` (read that first); this is the short repo copy.

## State
- 52 of 53 chunks accepted and committed on the four unmerged branches (feat/design, feat/design-admin,
  feat/design-student, feat/design-mentor). Left: `m-report` (Sonnet build in this worktree, then an Opus review per
  `orchestrator/v9/REVIEW.md`) and `s-result` (DeepSeek worker on lane ds-student; may be finished and awaiting review,
  check `orchestrator/state.json`).
- Nothing pushed, nothing merged to main, no DDL through MCP. Merges are the owner's. One migration was authorised for
  chunk m-help only: `supabase/migrations/20261214100000_support_reports_mentor_tickets.sql` (applied to the hosted DB).
- Docker Desktop and WSL are installed but need a laptop restart; then run `npm run db:test` to run
  `supabase/tests/005_support_reports_mentor.test.sql` (written, never run).
- Owner decisions still open: the a-round gaps (new actions for drag reorder, per-question Edit, editable
  Opens/Due/mentor-review, "Saved" toast); courses list columns (Live/Draft needs a schema change); mentor Private
  notes (needs a table); RowMenu promotion to shared/ui.
- v9 hides any page subtitle that ends in a full stop (`ph()` helper). Cleanup is committed on every branch; detail
  page skeletons are not all checked (see orchestrator/HANDOFF.md).
- At merge: one shared date helper (en-GB prints "Sept", v9 "Sep"), delete dead code listed in orchestrator/HANDOFF.md,
  reconcile RoleShell `eyebrow`, globals.css auth classes, list-search.tsx and the pinned-nav change in role-shell.tsx.
