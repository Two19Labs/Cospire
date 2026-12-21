// Kept out of the "use server" file, which may export async functions only.
export interface TwoStepSetupState {
  error: string | null;
  setup: { qrCode: string; secret: string } | null;
}

export const initialTwoStepSetupState: TwoStepSetupState = { error: null, setup: null };

export interface TwoStepCodeState {
  error: string | null;
}

export const initialTwoStepCodeState: TwoStepCodeState = { error: null };

// Authenticator apps show the code as "123 456", and people type it that way.
export function parseTwoStepCode(raw: unknown): string | null {
  const code = typeof raw === "string" ? raw.replace(/\s/g, "") : "";
  return /^[0-9]{6}$/.test(code) ? code : null;
}
