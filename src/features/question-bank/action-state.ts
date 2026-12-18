// The small outcome a same-screen Server Action returns instead of redirecting
// to its own page: a notice code shown as a toast, or an error code shown as a
// banner. Screens own the wording; the action carries codes only.
export interface ActionState {
  error?: string;
  notice?: string;
}
