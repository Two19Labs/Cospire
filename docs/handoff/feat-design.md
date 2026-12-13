# Handoff: v9 exact rebuild (feat/design and role branches)

Stopped by the owner's rule at 3% of the Claude five-hour window, 2026-12-14. The full, current note is C:\Cospire\orchestrator\HANDOFF.md (read that first); this is the short repo copy.
the dashboard live in `C:\Cospire\orchestrator` (`HANDOFF.md` there is the operating note; read it first).

## State
- 28 of 53 chunks accepted and committed on the role branches (feat/design-admin, feat/design-student,
  feat/design-mentor). P0 (shared Panel/Modal/Tabs/SortableList/Toast) is in feat/design and merged into each.
- Nothing pushed, nothing merged to main, no migrations, no DDL. Merges are the owner's.
- **Uncommitted, unreviewed:** feat/design-mentor has the worker's `m-questions` edits (mentor question bank:
  globals.css, mentor/questions/loading.tsx, admin list-search.tsx, question-bank copy-ids.tsx and
  questions-screen.tsx). The worker has finished (status "review"). Review the diff
  (note it touches two shared-ish files, list-search.tsx and globals.css), then commit and mark accepted.
- Stopped by the owner, no edits left: `a-analytics` (admin) and `s-instr` (student) are back in the queue.

## Next
1. Review and commit m-questions (above). 2. Resume the queue in state.json order per lane (admin: a-analytics,
a-delete, a-inbox, a-courses, a-module, a-videos, a-docs, a-ars-mu, a-users; student: s-instr, s-analytics, s-docs,
s-doc, s-help, s-reading, s-mocks, s-result; mentor: m-help). 3. Sonnet-tier chunks (a-mock, a-round, a-import,
a-question, s-exam, m-report) need an Opus orchestrator first. 4. Before anything goes to main, an Opus orchestrator
merges the role branches into feat/design (shared files touched: RoleShell `eyebrow` prop, globals.css auth
classes, list-search.tsx).

## Open owner questions
- v9 never opens an ARS process card on load; a student with one process now clicks it open to reach Start.
  Keep the old default-open or follow v9?
- Mentor "Private notes" tab needs a notes table plus migration (owner decides).
- Admin submissions search is not limited to student profiles and caps at 1000 rows (data query, owner/Opus).
- Support inbox: tickets and mistakes tabs share one page number.

## Operating notes
- Workers: `node orch.mjs run <lane> chunks/<id>.md` (add `--new` past ~200k session tokens). A network blip
  (ENOTFOUND opencode.ai) fails a run with no DONE line: just rerun it. `state.json` writes are atomic now.
- Dev servers: admin :3050, student :3060 (`next dev -p`); mentor :3070 is stopped (restart in its worktree). Each
  branch shows only its own role's finished screens.
- Reviews so far were by Sonnet (UI only) or Opus (server action or data query touched) subagents, or the
  orchestrator for small UI-only diffs. Every accepted commit body lists what v9 shows that we lack.
