"use server";

import { redirect } from "next/navigation";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { requireSignedIn } from "../guards";

import { parseTwoStepCode, type TwoStepCodeState, type TwoStepSetupState } from "./two-step-state";

const unavailable = "Two-step login is unavailable. Try again in a minute.";

// Starts setting up an authenticator app. On a click, never on page load: each
// call creates a new secret, and a refresh would invalidate the one just scanned.
export async function startTwoStepAction(): Promise<TwoStepSetupState> {
  const { profile } = await requireSignedIn();
  if (profile.role !== "admin") redirect("/dashboard");

  const supabase = await createServerSupabaseClient();
  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error) return { error: unavailable, setup: null };
  // Already set up, in another tab say: ask for its code instead of a second one.
  if (factors.totp.length > 0) return { error: "Two-step login is already set up. Reload this page.", setup: null };

  // An earlier attempt that was never finished.
  for (const factor of factors.all) await supabase.auth.mfa.unenroll({ factorId: factor.id });

  const { data, error: enrolError } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "Cospire LMS",
  });
  if (enrolError) return { error: unavailable, setup: null };
  return { error: null, setup: { qrCode: data.totp.qr_code, secret: data.totp.secret } };
}

// Checks a code, both to finish setting up and at every later sign-in. Which
// authenticator it is for is read here, never taken from the form.
export async function confirmTwoStepAction(
  _previousState: TwoStepCodeState,
  formData: FormData,
): Promise<TwoStepCodeState> {
  await requireSignedIn();
  const code = parseTwoStepCode(formData.get("code"));
  if (!code) return { error: "Enter the 6-digit code from your authenticator app." };

  const supabase = await createServerSupabaseClient();
  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error) return { error: unavailable };
  const factor = factors.totp[0] ?? factors.all.find((entry) => entry.factor_type === "totp");
  if (!factor) return { error: "Two-step login is not set up yet. Reload this page." };

  const { error: codeError } = await supabase.auth.mfa.challengeAndVerify({ code, factorId: factor.id });
  if (codeError) {
    return {
      error: codeError.status === 429
        ? "Too many tries. Wait a minute and try again."
        : "That code did not work. Enter the newest one from your app.",
    };
  }

  redirect(formData.get("next") === "password" ? "/auth/set-password" : "/dashboard");
}
