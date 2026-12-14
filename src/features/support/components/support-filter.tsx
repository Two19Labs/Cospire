"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { SubmitButton } from "@/shared/ui";

import { reportStatuses, statusLabels, type ReportStatus } from "../support";

// The status filter is not in v9 (v9 lists open reports only), so it is kept
// as the chip-shaped dropdown the other admin lists use. It reads the current
// tab from the URL, so filtering while on "Reported mistakes" stays there.
export function SupportFilter({ status }: { status: ReportStatus | null }) {
  const kind = useSearchParams().get("view") === "mistake" ? "mistake" : "ticket";

  return (
    <details className="admin-support__filter">
      <summary>Filter</summary>
      <form action="/admin/support" className="admin-support__filter-panel" method="get">
        <input name="view" type="hidden" value={kind} />
        <label className="field" htmlFor="support-status">
          <span className="field__label">Status</span>
          <select className="input input--compact" defaultValue={status ?? "all"} id="support-status" name="status">
            {reportStatuses.map((entry) => <option key={entry} value={entry}>{statusLabels[entry]}</option>)}
            <option value="all">Any status</option>
          </select>
        </label>
        <div className="toolbar">
          <SubmitButton pendingLabel="Filtering…" variant="secondary">Apply</SubmitButton>
          {status !== "open" ? <Link className="button button--ghost" href={`/admin/support?view=${kind}`}>Clear</Link> : null}
        </div>
      </form>
    </details>
  );
}
