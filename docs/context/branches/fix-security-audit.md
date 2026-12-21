# fix/security-audit

Started 2026-12-22 on the owner's request for a full security audit. The full
report, with findings and severities, is private: `Context/2026-12-22 security
audit.md` in the parent folder. This repository is public, so detail stays there.

## What the branch changes

- `next` and `eslint-config-next` 15.5.31, `fflate` 0.8.4, `vitest` 4.1.12 and
  lockfile-only transitive patches. `npm audit` goes from 1 critical to 0.
  `package.json` is humans-only by rule: the owner reviews it here.
- Migrations `20261222100000_least_privilege_grants` and
  `20261222100100_ars_object_paths_must_be_the_submitters`. Both are safe with
  the deployed code. After the first, a new table or function in `public` starts
  closed and needs an explicit `grant`.
- `supabase/config.toml` Auth settings: code length, email frequency, recent
  sign-in needed to change a password.
- Three more CSP directives in `next.config.ts`; the reset form gives the same
  answer when only the email limit was hit.

## Order of the live steps (each needs the owner)

1. `npm run db:migrate` for the two migrations.
2. `npx supabase config push` (needs `RESEND_API_KEY` in the environment; read
   the printed diff before accepting).
3. Push the branch, open the pull request, merge.

Not done: none of the three, as of 2026-12-22.

## Verified, 2026-12-22

- typecheck, lint, 1,090 tests (1 skipped), production build: pass.
- `scripts/verify/security-hardening.sql` on the local stack: fails before the
  migrations, 9/9 after, rolled back.
- The Auth settings against a throwaway local Auth container: invitation and
  reset links still set a password; an old session is refused. Reset emails were
  not sent there (no mail server reachable from the container).
- The local production build in headless Chrome on the sign-in, reset and
  confirm pages: no CSP refusal. Signed-in screens were not opened in a browser.
- No server secret in the browser bundle, or in git history.
