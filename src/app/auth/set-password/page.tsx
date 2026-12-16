import type { Metadata } from "next";

import { passwordMinLength } from "@/features/admin/user-input";
import { SetPasswordForm } from "@/features/auth/components/account-forms";
import { requireProfile } from "@/features/auth/guards";

export const metadata: Metadata = { title: "Set password" };

// Reached signed in, from the emailed link (`/auth/confirm`).
export default async function SetPasswordPage() {
  await requireProfile();

  return (
    <main className="auth-layout auth-layout--reset">
      <div className="auth-reset">
        <div>
          <h1 id="set-password-title">Set your password</h1>
          <p className="muted">
            At least {passwordMinLength} characters, with an uppercase letter, a
            lowercase letter and a digit.
          </p>
        </div>
        <SetPasswordForm />
      </div>
    </main>
  );
}
