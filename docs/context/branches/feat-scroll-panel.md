# feat/scroll-panel (2026-12-18)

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
