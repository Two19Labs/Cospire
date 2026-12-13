# Handoff: feat/design (2026-12-13)

Stopped at the 7% usage rule (five-hour window at 5%, resets 17:10 UTC).

## State
- `feat/design` = prototype v9 build, PR #139 open, owner merges.
- Logos: commit b61aaae on `feat/design-student`, NOT yet merged into `feat/design`.
  Merge it, then typecheck/lint/test/build, then note it in `completed.md`.
- New in this commit: `scripts/verify/click-all.mjs` (crawls every link/tab/form per role,
  flags a `?tab=`/`?view=` the page does not mark current), `shoot-prototype.mjs`
  (every v9 screen, drawer, modal), `make-pairs.mjs` (v9 vs app pairing).
  Outputs land in `coverage/compare/` (gitignored): `click-report.md`, `pairs.md`, `app/`, `v9/`.
  Re-run steps are in the header of each script.

## Owner ruling (2026-12-13): controls follow the v9 HTML
Every screen's controls (buttons, links, tabs, badges, drawers, their placement and wording) must
match `Cospire prototype v9 (13 Dec meet).html`, not the old app's. The first pass kept old controls
(outlined Remove/Up/Down, collapsed "Add a ..." panels, explanatory paragraphs) under v9 colours;
the screenshot comparison (`coverage/compare/pairs.md`) shows most screens differ. Next: diff all 55
pairs per screen, rebuild per role with Sonnet agents, re-shoot and compare. Font stays Inter.

The owner widened this the same evening: the user flow must be exactly the HTML's too. Where v9
opens a right-side sliding drawer (e.g. "New module"), we open a drawer, not a new page; where v9
reorders by drag handle, we reorder by drag, not Up/Down buttons. v9 is what the Client approved.
For each v9 screen, click through its drawers, modals and steps (`coverage/compare/v9/*--*.png`) and
match the behaviour, not just the look.

## Speed (owner, 2026-12-13): "the platform has become very slow"
Not yet diagnosed. Known: `vercel.json` already pins `bom1` (same region as Supabase Mumbai), so it
is not a cross-region hop. Local `next start` measured ARS tabs at 120-310 ms server time and the
admin course page at 220-400 ms. Next: run `scripts/verify/ui-audit-latency.mjs` on `main` vs
`feat/design`, and time real clicks against the URL the owner actually uses (localhost dev, local
build, or Vercel) to find whether v9 added queries, payload or client JS. Supabase Pro alone does not
speed up queries; compute size and query count do.

## Owner asked: report first, fix only when told
1. Course tabs broken: `src/app/admin/courses/[id]/page.tsx` never passes `tab` to
   `CourseDetail`, so Students/Settings always render Curriculum (courses 229, 252, 301).
2. Mentor "Start the report" refused; mentor "Mark reviewed" refused; course item "Remove"
   refused; template "Add component" refused. May be the script's generic form fill; check each.
3. Owner reports 3-4 s with no feedback when switching ARS process tabs (`/admin/ars/<id>`).
   Measured on `next start` with headless Chrome: each tab's server response 120-310 ms, so not
   the queries. Unexplained yet. Likely: a search-param change shows no pending state
   (no loading.tsx for same-segment navigation), so a slow network looks frozen. Check on the
   owner's actual URL (dev server vs build vs Vercel) and add a pending indicator to `SectionTabs`.
4. Script gaps: `click-all.mjs` defaults a form without `method` to POST (should be GET:
   `f.getAttribute("method") ?? "get"`); no per-click timing; no "URL changed, content did not"
   check (compare main content of tab siblings).

## Untouched
- Course 307 "Ca" (created 19:42 IST) is not fixture data; likely the owner's. Left alone.
- `activity_log` +2 after the agent's teardown: log rows from the test sessions, harmless.
- Server on 3040 (task b7pzckpb9) still up for the owner.
