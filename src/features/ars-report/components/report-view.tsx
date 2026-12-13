import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import type { ReportView } from "../queries/get-report";
import styles from "./report-view.module.css";

const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A release date as v9 prints it ("21st Nov ’26"), in IST by the same fixed
// offset the rest of the ARS screens use.
function formatReleased(value: string | null): string | null {
  if (!value) return null;
  const shifted = new Date(new Date(value).getTime() + 5.5 * 60 * 60 * 1000);
  const day = shifted.getUTCDate();
  const rest = day % 100;
  const suffix = rest >= 11 && rest <= 13 ? "th" : day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
  const year = String(shifted.getUTCFullYear()).slice(-2);
  return `${day}${suffix} ${shortMonths[shifted.getUTCMonth()]} ’${year}`;
}

// The released readiness report, as the student reads it: the overall score and
// the mentor's closing note, then each component's score with its detail one
// click away. v9 also shows a strengths / to-work-on pair and "Next steps"
// drawn from the whole report; this report keeps those per component, so they
// stay inside each component's detail rather than being invented as a summary.
export function ReportViewScreen({ profile, report }: { profile: Profile; report: ReportView }) {
  const released = formatReleased(report.releasedAt);
  return (
    <RoleShell
      back={{ href: "/student/ars", label: "Application readiness" }}
      description={
        released ? (
          <span className={styles.released}>
            <Icon name="cal" />
            Released {released}
          </span>
        ) : undefined
      }
      heading={report.templateName}
      profile={profile}
      title="Readiness report"
    >
      <section className={`card ${styles.score}`}>
        <div className={styles.scoreFigure}>
          <p className="num">
            {report.overallScore ?? "—"}
            <small> / 100</small>
          </p>
          {report.overallLevel ? <span className="pill moss">{report.overallLevel}</span> : null}
        </div>
        <div>
          {report.closingNote ? (
            <>
              <p className={styles.quote}>{report.closingNote}</p>
              <p className={styles.by}>A note from your mentor</p>
            </>
          ) : (
            <p className="muted">Your mentor has not left a closing note.</p>
          )}
        </div>
      </section>

      <section className={styles.section}>
        <div className="sh">
          <h2>How the score adds up</h2>
        </div>
        <div className="card flush">
          {report.components.map((component) => (
            <div className={styles.component} key={component.templateComponentId}>
              <div className={styles.componentHead}>
                <div className={styles.componentName}>
                  {component.title}
                  <small>Weight {component.weightagePct}%</small>
                </div>
                <div className={styles.componentLine}>
                  <span aria-hidden="true" className="bar">
                    <i style={{ width: `${Math.max(0, Math.min(10, component.score ?? 0)) * 10}%` }} />
                  </span>
                  <b className="num">
                    {component.score ?? "—"}
                    <small> / 10</small>
                  </b>
                  {component.readinessTag ? <span className="pill ashoka">{component.readinessTag}</span> : null}
                </div>
              </div>
              <details className={styles.detail}>
                <summary>Detail</summary>
                <div className={styles.detailBody}>
                  {component.metrics.map((metric, index) => {
                    const value = metric as Record<string, unknown>;
                    return (
                      <p key={index}>
                        <strong>{typeof value.name === "string" ? value.name : `Metric ${index + 1}`}</strong>
                        {typeof value.score === "number" ? `${value.score}/10` : "—"}
                        {typeof value.note === "string" && value.note ? ` · ${value.note}` : ""}
                      </p>
                    );
                  })}
                  {component.usesStrengths ? (
                    <p>
                      <strong>Strengths</strong>
                      {component.strengths ?? "—"}
                    </p>
                  ) : null}
                  {component.usesDevelopmentAreas ? (
                    <p>
                      <strong>Development areas</strong>
                      {component.developmentAreas ?? "—"}
                    </p>
                  ) : null}
                  {component.usesActionPlan ? (
                    <p>
                      <strong>Action plan</strong>
                      {component.actionPlan ?? "—"}
                    </p>
                  ) : null}
                  <p>
                    <strong>Timeline</strong>
                    {component.timeline ?? "—"}
                  </p>
                  <p>
                    <strong>Next step</strong>
                    {component.nextStep ?? "—"}
                  </p>
                </div>
              </details>
            </div>
          ))}
        </div>
      </section>
    </RoleShell>
  );
}
