import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { passwordMinLength } from "@/features/admin/user-input";
import { SetPasswordForm } from "@/features/auth/components/account-forms";
import { requireSignedIn, twoStepMissing } from "@/features/auth/guards";
import { hasTwoStep } from "@/features/auth/queries/two-step";

export const metadata: Metadata = { title: "Set password" };

// Reached signed in, from the emailed link (`/auth/confirm`).
export default async function SetPasswordPage() {
  const { profile, twoStep } = await requireSignedIn();
  // Supabase refuses a new password from an admin whose authenticator is set up
  // until its code is entered. A new admin sets the password first.
  if (twoStepMissing(profile.role, twoStep) && (await hasTwoStep())) {
    redirect("/auth/two-step?next=password");
  }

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
