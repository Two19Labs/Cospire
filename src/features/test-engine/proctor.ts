// The proctoring events a browser can report. Must match the
// `proctor_events_type_valid` CHECK in 20260926103000_test_engine_attempts.sql.
export const proctorEventTypes = ["fullscreen_exit", "tab_hidden", "window_blur", "copy", "paste"] as const;
export type ProctorEventType = (typeof proctorEventTypes)[number];

export const proctorEventLabels: Record<ProctorEventType, string> = {
  copy: "Copying",
  fullscreen_exit: "Leaving full screen",
  paste: "Pasting",
  tab_hidden: "Switching away from the tab",
  window_blur: "Moving to another window",
};

const warnings: Record<ProctorEventType, string> = {
  copy: "You have copied",
  fullscreen_exit: "You have left full screen",
  paste: "You have pasted",
  tab_hidden: "You have switched tabs",
  window_blur: "You have moved to another window",
};

// What the student's popup says; no number until the server has counted it.
export function proctorWarning(type: ProctorEventType, count: number | null): string {
  if (count === null) return warnings[type];
  return `${warnings[type]} ${count === 1 ? "once" : `${count} times`}`;
}
