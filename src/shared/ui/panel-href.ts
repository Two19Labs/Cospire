// Pure URL helpers for the v9 panel, modal, tabs and toast.
//
// A panel is open when the URL says so: `?panel=<name>`. Everything here takes
// the CURRENT query string (from `useSearchParams()` in the browser, or the
// page's own search params on the server) and returns an href that keeps every
// other parameter, so opening a panel never throws away the tab the admin was
// on, and closing one lands them back where they were.

// One-shot messages. They describe the last thing that happened, so a link the
// admin follows from here should not carry them along.
const transientParams = ["error", "notice"];

type Search = string | URLSearchParams;

function build(pathname: string, params: URLSearchParams): string {
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

// The href that opens panel `name`. `extra` adds panel-specific parameters
// (`{ section: 3 }` tells an "attach module" panel which subject it is for).
export function openPanelHref(
  pathname: string,
  search: Search,
  name: string,
  extra: Record<string, string | number> = {},
): string {
  const params = new URLSearchParams(search);
  for (const key of transientParams) params.delete(key);
  // `set` overwrites any `panel` already in the URL, so there is one layer at a
  // time: opening a panel while one is open replaces it. Back then closes the
  // new panel, not the old one.
  params.set("panel", name);
  for (const [key, value] of Object.entries(extra)) params.set(key, String(value));
  return build(pathname, params);
}

// The href that closes whatever panel is open. `drop` names the panel's own
// parameters (the `extra` keys it was opened with, and any message parameter
// the page uses) so they do not outlive it.
export function closePanelHref(pathname: string, search: Search, drop: string[] = []): string {
  const params = new URLSearchParams(search);
  for (const key of ["panel", ...transientParams, ...drop]) params.delete(key);
  return build(pathname, params);
}

// The href for switching to tab `tab`; `param` is the query key (default `tab`).
export function tabHref(pathname: string, search: Search, tab: string, param = "tab"): string {
  const params = new URLSearchParams(search);
  for (const key of transientParams) params.delete(key);
  params.set(param, tab);
  return build(pathname, params);
}

// The href a Server Action redirects to so a panel re-opens showing a problem:
//   redirect(withPanel(`/admin/courses/${id}`, "add-subject", { error: "title-required" }))
// The page renders the panel because `?panel=add-subject` is in the URL and
// shows `error` inside it.
export function withPanel(
  pathname: string,
  name: string,
  params: Record<string, string | number> = {},
): string {
  const query = new URLSearchParams({ panel: name });
  for (const [key, value] of Object.entries(params)) query.set(key, String(value));
  return `${pathname}?${query.toString()}`;
}

// The one string value of a search param, from a page's `searchParams` record.
export function firstParam(raw: string | string[] | undefined): string | undefined {
  return typeof raw === "string" ? raw : undefined;
}
