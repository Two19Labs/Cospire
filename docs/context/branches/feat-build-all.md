# feat/build-all (2026-12-18)

Integration branch for HANDOFF-2026-12-18-build-all.md. Lanes branch from here, get one Gemini review
(orchestrator/review.sh with chunks/REVIEWER.md), one rework, then Astra merges them back here.
Owner gets a few large PRs instead of one per primitive.

Merged in: P1 layers (#147), P2 save pattern (#149), P3 ScrollPanel (#148), P4 SummaryCard (#150).
Their PRs can be closed in favour of this branch, or merged in order first; either way this branch contains them.

- `WorkPopup` (`kind: "work"` in PanelFrame, exported from panel.tsx / index.ts): ~90vw x 90vh, blurred dim scrim,
  optional `steps` slot, scrolling body, sticky footer; opened by `?panel=` like Panel/Modal (Back closes, refresh keeps).
- Unsaved changes: PanelFrame tracks input/change; Esc, close button and scrim ask "Discard your changes?" via
  `Dialog` (which now uses `useId()` for its title id); state resets when the URL changes under an open panel.
- Drawer fixed at 480px (`min(480px, 100vw)`); guard `src/shared/ui/layers.test.ts`.
- One layer at a time: one `panel` param, so opening another replaces it.
- DeepSeek V4 Pro worker; Gemini 4 Hydrogen review x2 (7 findings fixed, then 1 more fixed by Opus).
  Verified: typecheck, 845 tests, eslint. Not verified in a browser.
- Rework 2 (full-context Gemini review): dirty flag clears only via `usePanelSaved()` (called by the save pattern on a successful in-place save) or on unmount; resets only when the `panel` value changes; first-field focus skips hidden/disabled controls. Verified: typecheck, 845 tests.

Build-all P2: shared save pattern (ActionState, ActionToast, useSaveAction) lifted from #145; a successful in-place save calls usePanelSaved(). Verified typecheck, 851 tests; Gemini full-context review NO DEFECTS.
Stacked on feat/layers (P1); merge after it.

Chunk dev-p3: the shared `ScrollPanel` primitive (walkthrough 4i, 7) — a panel whose list scrolls inside
itself while header and actions stay fixed, with an optional narrow index column.

- Files: `src/shared/ui/scroll-panel.tsx` (server component), `scroll-panel-index.tsx` (client component,
  `"use client"`), `scroll-panel-status.ts` (pure types + `indexStatusClass`), `scroll-panel-status.test.ts`,
  one export line in `src/shared/ui/index.ts`, CSS under `/* ScrollPanel */` at the end of `src/app/globals.css`.
- The no-index path is a server component; only the `index` column needs JS, so it is split into a client file.
- Works without JS: index entries are `<a href="#id">` anchors, so the browser scrolls natively; with JS the
  click is intercepted and only the panel's own list is scrolled (never the page), and the clicked entry gets
  `aria-current`. Active is click-driven and starts null (no scroll-spy; the chunk did not ask for one).
- Status colours reuse tokens: ok → `--moss` (done), error → `--clay`, warn → `--sky`. **Decision:** there is
  no amber/warn token in the v9 palette (`grep --ok/--warn/--danger` finds only `--danger` = clay and moss);
  `--sky` is the only remaining distinct accent, so warn uses it to stay visually apart from ok and error.
  One-line change if the owner wants a different colour.
- Tested: `indexStatusClass` unit test (the test environment is `node`, no JSX transform, so no render test —
  consistent with `reorder.test.ts`/`panel-href.test.ts`). Not yet run in a browser.
- Gemini 4 Hydrogen review: 6 findings, fixed by the worker; Opus review: status read as plain words. Verified: typecheck, 845 tests, eslint. Not seen in a browser.
- Second rework (scoped lookup, mobile stacking, focus padding) and a third Gemini pass; Opus fixed the last real ones (no tabindex on focusable targets, warn-dot contrast, empty id, min height). Left: scroll padding polish.

Build-all P4: SummaryCard + SummaryCardGrid matching the D6 demo; Edit opens drawer/modal/WorkPopup via PanelLink (panel, extra, kind, panelTitle); h2 by default; blank lines skipped. Verified typecheck, 845 tests; Gemini reviews x3.
Stacked on feat/layers (P1); merge after it.

## P6 and P7 integration, 18 Dec
- One Gemini review per feature and one Sol rework. P6 passed 857 tests, P7 passed 869. Both passed typecheck, changed-file ESLint and context checks.
- P6 shares QuestionDisplay with the exam. Static markup and answer controls matched the original after whitespace normalization. Viewer navigation preserves panel parameters and updates optimistically. Check keyboard focus, exam parity and D7 timings in a browser when wiring M1.
- P7 asks for missing marks and section choices. P5 must create the named section from sectionlessSection when the bank is empty and mount a fresh step per paper. No data writes here.

## Admin migrations, 18 Dec
- 49d49da includes M3a learning content, M3b ARS and reports, M3c users and support, M5 home, and the first M4 mentor/student pass. All 873 tests, typecheck and production build passed on the combined tree. Changed-file ESLint passed after removing the duplicate support import and unused redirect.
- Kept the in-place support and cleanup actions together in the admin inbox. ARS process creation now uses the shared course action so validation stays in the drawer. Review corrections include keyboard access to confirmations, removal feedback, bounded lists, and direct links to creation panels.
- M4 rework 30bb828 retains failed inputs, restores focus and shows completion feedback on ARS submission and report release. Some mentor question editors and nested lists still need the D7 audit.
- P5 merged at 2854ecc. Combined typecheck, ESLint and 879 tests passed. Headless Chrome fixture exercised correction, recovery, approval focus and Back to Read without a repeat read. This is an in-memory shell. M2 owns route integration and durability.
- M1 (`lane/m1`, 2026-12-18) reviewed against D4, D5, D6 (`demo-mock-flow/index.html`) and walkthrough rows 5, 7 and 7a, then merged into `feat/build-all`. Review fixes on `lane/m1` before merge: unanswered-question warning on the Questions summary card (`countMockUnanswered`), keeping the Access drawer open with `ActionToast` per grant/revoke, Cancel + dirty-state cleanup when editing a question inside the viewer/preview, clearing `?q=` when opening bank selection, `mcq`/`mcq_multi` default negative-marking types, finite-number guard and match colour on sectional totals, and a sidebarless skeleton for `/admin/mocks/[id]/preview`.
- M2 and D7 guard underway. No authenticated browser timings or JS-disabled checks yet. M6 waits for owner confirmation of Gemini billing.
