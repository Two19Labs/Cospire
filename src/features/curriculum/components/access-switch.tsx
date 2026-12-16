"use client";

import { useFormStatus } from "react-dom";

// v9's access toggle: a switch and its label ("On course" / "No access"). It is
// the submit button of the form around it, so it works without JavaScript; with
// it, the switch flips at once while the server saves.
export function AccessSwitch({
  label,
  name,
  offLabel,
  on,
  onLabel,
}: {
  // The accessible name; "Access for <name>" unless a screen says otherwise.
  label?: string;
  name: string;
  offLabel: string;
  on: boolean;
  onLabel: string;
}) {
  const { pending } = useFormStatus();
  const shown = pending ? !on : on;
  return (
    <button aria-label={label ?? `Access for ${name}`} aria-busy={pending || undefined} aria-checked={shown} className="switch" disabled={pending} role="switch" type="submit">
      <span aria-hidden="true" className="switch__track">
        <span className="switch__knob" />
      </span>
      {shown ? onLabel : offLabel}
    </button>
  );
}
