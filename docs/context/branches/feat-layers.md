# feat/layers (2026-12-18), build-all P1: layer system (D5)

- `WorkPopup` (`kind: "work"` in PanelFrame, exported from panel.tsx / index.ts): ~90vw x 90vh, blurred dim scrim,
  optional `steps` slot, scrolling body, sticky footer; opened by `?panel=` like Panel/Modal (Back closes, refresh keeps).
- Unsaved changes: PanelFrame tracks input/change; Esc, close button and scrim ask "Discard your changes?" via
  `Dialog` (which now uses `useId()` for its title id); state resets when the URL changes under an open panel.
- Drawer fixed at 480px (`min(480px, 100vw)`); guard `src/shared/ui/layers.test.ts`.
- One layer at a time: one `panel` param, so opening another replaces it.
- DeepSeek V4 Pro worker; Gemini 4 Hydrogen review x2 (7 findings fixed, then 1 more fixed by Opus).
  Verified: typecheck, 845 tests, eslint. Not verified in a browser.
- Rework 2 (full-context Gemini review): dirty flag clears only via `usePanelSaved()` (called by the save pattern on a successful in-place save) or on unmount; resets only when the `panel` value changes; first-field focus skips hidden/disabled controls. Verified: typecheck, 845 tests.
