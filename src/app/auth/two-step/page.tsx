import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { logoutAction } from "@/features/auth/actions/logout";
import { TwoStepForm } from "@/features/auth/components/two-step-form";
import { requireSignedIn, twoStepMissing } from "@/features/auth/guards";
import { hasTwoStep } from "@/features/auth/queries/two-step";

export const metadata: Metadata = { title: "Two-step login" };

// Where `requireProfile` sends an admin whose session has only a password.
export default async function TwoStepPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { profile, twoStep } = await requireSignedIn();
  if (!twoStepMissing(profile.role, twoStep)) redirect("/dashboard");
  const enrolled = await hasTwoStep();
  const next = (await searchParams).next === "password" ? "password" : "";

  return (
    <main className="auth-layout auth-layout--reset">
      <div className="auth-reset">
        <div>
          <h1 id="two-step-title">{enrolled ? "Enter your code" : "Set up two-step login"}</h1>
          <p className="muted">
            {enrolled
              ? "Open your authenticator app and enter the code for Cospire LMS."
              : "Admin accounts need a code from your phone as well as a password."}
          </p>
        </div>
        <TwoStepForm enrolled={enrolled} next={next} />
        <form action={logoutAction}>
          <button className="button button--ghost" type="submit">Sign out</button>
        </form>
      </div>
    </main>
  );
}
