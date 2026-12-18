// Pure status mapping for ScrollPanel's index column. No React, so vitest can
// cover it (the test environment has no JSX transform).

export type ScrollPanelIndexStatus = "ok" | "warn" | "error";

export interface ScrollPanelIndexEntry {
  // The `id` of the list element (inside the panel's children) this entry scrolls to.
  id: string;
  // Plain-text name shown in the index.
  label: string;
  status?: ScrollPanelIndexStatus;
}

// The CSS class that colours an entry's status dot. "ok" is moss (done), "warn"
// is sky (the only remaining distinct accent; there is no amber token), "error"
// is clay. No status means no dot, so an empty string.
export function indexStatusClass(status: ScrollPanelIndexStatus | undefined): string {
  switch (status) {
    case "ok":
      return "scroll-panel__dot--ok";
    case "warn":
      return "scroll-panel__dot--warn";
    case "error":
      return "scroll-panel__dot--error";
    default:
      return "";
  }
}
