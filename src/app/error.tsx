"use client";

import { AuthBrand } from "@/features/auth/components/auth-brand";
import { Button } from "@/shared/ui";

// The error state: centred, a clay mark, one sentence and one way forward. It
// renders outside the shell, because the shell may be what failed.
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <main className="auth-layout">
      <AuthBrand />
      <section className="empty-state state-card">
        <span aria-hidden="true" className="empty-state__mark empty-state__mark--rust">
          !
        </span>
        <h1>Something went wrong</h1>
        <p>
          The request could not be completed. Try again, or contact an administrator
          if the problem continues.
        </p>
        <Button onClick={reset}>Try again</Button>
      </section>
    </main>
  );
}
