# feat/design: implement prototype v9

**Source of truth for the look:** `Cospire prototype v9 (13 Dec meet).html`, kept
outside the repository in the parent folder (`C:\Cospire\`). The Client approved
it on 2026-12-13, with one exception: the font. **Keep Inter** until the Client
picks a font; the owner will say when.

**Owner's rulings, 2026-12-13:**

- Follow v9 wherever v9 and earlier decisions disagree. In particular, Mock tests
  and Analytics are top-level student menu items, which reverses the 2026-11-29
  "inside the course" note.
- Build all three roles now: student, admin and mentor.
- Build the admin and mentor **Inbox** from data the platform already stores.
  Anything v9 shows that has no data behind it is listed below, not faked.

## How the work runs

Claude (Opus) plans, writes the briefs, reviews every diff and runs the checks.
Sonnet 5.5 subagents write the code. There are no migrations and no
`package.json` changes.

| Phase | Who | Scope | Where |
|---|---|---|---|
| 0. Foundation | 1 agent | Tokens retuned to v9, the navy rail and v9 menus for all three roles, title bar, shared primitives (button, card, pill, table, tabs, empty state, page header), sign-in / reset / set-password, the error and not-found pages, skeletons | `Cospire-design` |
| 1a. Student | 1 agent, in parallel | Every `/student/**` screen, including the mock instructions, exam and result | own worktree off `feat/design` |
| 1b. Admin | 1 agent, in parallel | Every `/admin/**` screen; the Inbox replaces Overview | own worktree off `feat/design` |
| 1c. Mentor | 1 agent, in parallel | Every `/mentor/**` screen; Inbox, My students, Readiness reports | own worktree off `feat/design` |
| 2. Integrate | Claude | Merge 1a-1c into `feat/design`; typecheck, lint, test, build; open the PR | `Cospire-design` |

Each area agent styles its own screens in its own stylesheet. `globals.css`, the
shell and `src/shared/ui` are frozen after Phase 0.

## v9 screens with no data behind them (owner to decide)

_Filled in as the agents report._

## Phase 0 (foundation), written 2026-12-13, not yet committed

Done in the working tree of `Cospire-design`:

- Tokens in `globals.css` retuned to v9 (white ground, `--canvas` #f1f3f8 behind
  the cards, navy ink, sky accent, `--moss` green, `--clay` red, `--ashoka` blue).
  Old names (cream, gold, rust, sage, paper-*, tint-*) now alias the v9 values.
  Font untouched: Inter via `--font-sans` / `--font-serif`.
- Shell: 248px rail, v9 menus for all three roles (`app-nav.tsx`), no top bar and
  no eyebrow (v9 has neither), page header is `.page-intro`, optional rail counts
  through `RoleShell navCounts`, skeleton matches. The current rail item is the
  tab that merges into the canvas, which is what v9's final stylesheet renders
  (its base rule is a sky pill, overridden in v4.1).
- Buttons, tags/pills, tables, tabs, forms, notices, dialog, empty state restyled;
  v9 pattern classes (.card, .row, .k, .g2-4, .stat, .num, .bar, ...) documented at
  the end of `globals.css`. `EmptyState` and the line drawings are in `src/shared/ui`.
- Sign-in, reset, set-password, confirm, error and not-found restyled.
- `/mentor/students` and the `/mentor/reports` list page are in the mentor menu
  but are not built yet (mentor agent).
- `scripts/verify/ui-audit-cdp.mjs` reads `.app-breadcrumb__here`, which no longer
  exists; that manual script needs its selector changed before its next run.

## Verification

- Phase 0: `npm run typecheck`, `npm run lint` clean; `npm run test` 731/731.
  Nothing viewed in a browser.
