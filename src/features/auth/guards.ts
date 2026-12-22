import "server-only";

import { headers } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";

import { getSessionState } from "./queries/get-current-profile";
import { currentRequestIp, recordActivity } from "./record-activity";
import { roleHomePath, type AppRole, type Profile } from "./types";

// One `active` row per request at most, however many times the layout and the
// page ask for the profile, and written after the response so it never slows a
// page. The database throttles it further to once per session, address and ten
// minutes.
//
// A link prefetch is not activity: the router fires one per visible nav link on
// every page load, and each one paid a `record_activity` round trip for a row
// the database's throttle then discarded (measured 2026-10-09: eleven extra
// calls per admin page view). The page view itself still records.
const noteActive = cache(async (userId: string, sessionId: string | null) => {
  if ((await headers()).get("next-router-prefetch")) return;
  const ip = await currentRequestIp();
  after(() => recordActivity({ eventType: "active", ip, sessionId, userId }));
});

// With `ADMIN_TWO_STEP=on`, admins must enter a code from an authenticator app as
// well as a password. Off until go-live (owner, 2026-12-22). The database still
// refuses an account that has an authenticator and has not entered its code, so
// switching off again means removing those (`docs/context/supabase.md`).
export function twoStepMissing(role: AppRole, twoStep: boolean): boolean {
  return process.env.ADMIN_TWO_STEP === "on" && role === "admin" && !twoStep;
}

// Signed in with a password, two-step login not yet checked. Only for the
// screens an admin needs before that: `/auth/two-step` and `/auth/set-password`.
// Everything else uses `requireProfile` or `requireRole`.
export async function requireSignedIn(): Promise<{ profile: Profile; twoStep: boolean }> {
  const session = await getSessionState();

  // An authenticated user with no active profile is sent through a route that
  // ends their session and explains why, rather than back to a sign-in screen
  // their correct credentials will never get them past.
  if (session.status === "orphaned") redirect("/auth/no-access");
  if (session.status === "anonymous") redirect("/login");

  await noteActive(session.profile.id, session.sessionId);
  return { profile: session.profile, twoStep: session.twoStep };
}

export async function requireProfile(): Promise<Profile> {
  const { profile, twoStep } = await requireSignedIn();
  if (twoStepMissing(profile.role, twoStep)) redirect("/auth/two-step");
  return profile;
}

export async function requireRole(expectedRole: AppRole): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role !== expectedRole) redirect(roleHomePath(profile.role));
  return profile;
}
