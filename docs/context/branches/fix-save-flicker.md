# fix/save-flicker (2026-12-18)

Walkthrough 6 (mock editor Save draft / Publish flicker, then skeleton) and 4j (Approve jitter).

- Cause: same-screen Server Actions redirected to their own page with `?notice=`/`?error=`; that navigation shows the
  route's loading.tsx skeleton and drops scroll.
- Fix: same-screen actions (mock status, save of an existing mock, import approve/link/approve-all/reject, section
  created) now `revalidatePath` and return `ActionState` (`action-state.ts`); forms use useActionState; success shows
  `ActionToast` (feature-local copy of shared Toast markup, src/shared untouched); errors keep their banners.
  Screen-changing actions keep redirect: new mock, build mock from import, discard (batch page may no longer exist).
  Mock editor Save no longer shows the full-page PendingOverlay; the long import staging one is kept.
- Built by DeepSeek worker; Gemini 4 Hydrogen review found discard 404 (fixed by Opus: discard redirects again).
- Verified: typecheck, 806 tests, eslint on changed files. Not verified: a timed save in a browser before/after
  (the handoff asked for it), no-JS behaviour.
