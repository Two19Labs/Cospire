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

## Verification

_Filled in per phase._
