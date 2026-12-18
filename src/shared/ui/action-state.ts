// The small outcome a same-screen Server Action returns instead of redirecting
// to its own page: a notice code shown as a toast, or an error code shown as a
// banner. Screens own the wording; the action carries codes only.
export interface ActionState {
  error?: string;
  notice?: string;
}

// The message a notice code stands for on this screen, or null when there is
// no code or the code is unknown. Unknown codes are simply not shown: a notice
// is optional, so silence is safe.
export function messageFor(code: string | null | undefined, messages: Record<string, string>): string | null {
  if (!code) return null;
  return Object.hasOwn(messages, code) ? messages[code] : null;
}

// The text an error code stands for, or null when there is no code. An unknown
// code still reads as a refusal, with a generic message rather than silence:
// hiding an error would make a failed save look as though nothing happened.
export function errorTextFor(code: string | null | undefined, errors: Record<string, string>): string | null {
  if (!code) return null;
  return Object.hasOwn(errors, code) ? errors[code] : "Something went wrong. Try again.";
}
