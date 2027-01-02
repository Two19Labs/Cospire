import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import { formatMarks } from "@/features/test-engine/marks";

import { percent, type Tally } from "../aggregate";
import type { Breakdown } from "../queries/views";
import styles from "./analytics.module.css";

// Marks, or a dash where there is no number: the engine's formatter, not a copy.
export function showMarks(value: number | null): string {
  return value === null ? "—" : formatMarks(value);
}

export const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

// A share drawn as a bar, with the number printed beside it. The bar is
// decoration for the eye (aria-hidden); the printed value is what is read.
export function Bar({ label, share, weak = false }: { label: string; share: number | null; weak?: boolean }) {
  const width = share === null ? 0 : Math.max(0, Math.min(1, share)) * 100;
  return (
    <span className={styles.barCell}>
      <span className={styles.barValue}>{label}</span>
      <span aria-hidden="true" className={styles.track}>
        <span className={`${styles.fill}${weak ? ` ${styles.fillWeak}` : ""}`} style={{ width: `${width}%` }} />
      </span>
    </span>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={styles.stat}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

export function Stats({ children }: { children: ReactNode }) {
  return <div className={styles.stats}>{children}</div>;
}

export function TallyTable({ heading, rows }: { heading: string; rows: Tally[] }) {
  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>{heading}</TableHeaderCell>
          <TableHeaderCell className={styles.wideOnly}>Questions</TableHeaderCell>
          <TableHeaderCell>Correct</TableHeaderCell>
          <TableHeaderCell>Wrong</TableHeaderCell>
          <TableHeaderCell className={styles.wideOnly}>Not answered</TableHeaderCell>
          <TableHeaderCell className={styles.wideOnly}>Accuracy</TableHeaderCell>
          <TableHeaderCell>Marks</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label}>
            <TableCell>{row.label}</TableCell>
            <TableCell className={`${styles.num} ${styles.wideOnly}`}>{row.questions}</TableCell>
            <TableCell className={styles.num}>{row.correct}</TableCell>
            <TableCell className={styles.num}>{row.wrong}</TableCell>
            <TableCell className={`${styles.num} ${styles.wideOnly}`}>{row.unattempted}</TableCell>
            <TableCell className={styles.wideOnly}>
              <Bar label={percent(row.accuracy)} share={row.accuracy} />
            </TableCell>
            <TableCell className={styles.num}>
              {showMarks(row.marksScored)} / {showMarks(row.marksAvailable)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// Accuracy is correct out of attempted, as CAT reports it; unattempted
// questions show in their own column rather than dragging accuracy down.
export function BreakdownPanels({ breakdown }: { breakdown: Breakdown }) {
  return (
    <>
      <section className={`panel ${styles.tally}`}>
        <h2 className="titled"><Icon name="layers" />By section</h2>
        <TallyTable heading="Section" rows={breakdown.bySection} />
      </section>
      <section className={`panel ${styles.tally}`}>
        <h2 className="titled"><Icon name="book" />By topic</h2>
        <TallyTable heading="Topic" rows={breakdown.byTopic} />
      </section>
      <section className={`panel ${styles.tally}`}>
        <h2 className="titled"><Icon name="target" />By difficulty</h2>
        <TallyTable heading="Difficulty" rows={breakdown.byDifficulty.map((row) => ({ ...row, label: row.label[0].toUpperCase() + row.label.slice(1) }))} />
      </section>
    </>
  );
}

// The score over time as a line, one point per scored attempt. Only the date
// stands under a point: test names ran into each other. The name is the point's
// tooltip, and the list of every test below carries it too.
export function ScoreLine({ points }: { points: { date: string; name: string; share: number }[] }) {
  const x = (index: number) => (points.length === 1 ? 323 : 86 + (index * 474) / (points.length - 1));
  const y = (value: number) => 190 - value * 160;
  return (
    <svg
      aria-label={`Scores: ${points.map((point) => `${point.name}, ${point.date}, ${Math.round(point.share * 100)} percent`).join("; ")}`}
      className={styles.chart}
      role="img"
      viewBox="0 0 600 230"
    >
      {[0, 0.25, 0.5, 0.75, 1].map((value) => (
        <g key={value}>
          <line stroke="rgba(24,43,80,.08)" x1="56" x2="590" y1={y(value)} y2={y(value)} />
          <text className={styles.chartAxis} fill="#5b6478" fontSize="11" textAnchor="end" x="48" y={y(value) + 4}>
            {Math.round(value * 100)}%
          </text>
        </g>
      ))}
      <polyline fill="none" points={points.map((point, index) => `${x(index)},${y(point.share)}`).join(" ")} stroke="#182b50" strokeLinejoin="round" strokeWidth="2.5" />
      {points.map((point, index) => {
        // On a phone every other label goes; the newest always stays.
        const thin = (points.length - 1 - index) % 2 ? styles.chartThin : "";
        return (
          <g key={index}>
            <title>{`${point.name}, ${point.date}: ${Math.round(point.share * 100)}%`}</title>
            <circle cx={x(index)} cy={y(point.share)} fill="#fff" r="6" stroke="#182b50" strokeWidth="2" />
            <text className={`${styles.chartText} ${thin}`} fill="#182b50" fontSize="13" fontWeight="600" textAnchor="middle" x={x(index)} y={y(point.share) - 14}>
              {Math.round(point.share * 100)}%
            </text>
            <text className={`${styles.chartText} ${thin}`} fill="#5b6478" fontSize="12" textAnchor="middle" x={x(index)} y="218">
              {point.date}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Pager({ href, page, total, size }: { href: (page: number) => string; page: number; size: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="pagination">
      {page > 1 ? <Link href={href(page - 1)} rel="prev">Previous</Link> : <span className="muted">Previous</span>}
      <span className="muted">Page {page} of {pages}</span>
      {page < pages ? <Link href={href(page + 1)} rel="next">Next</Link> : <span className="muted">Next</span>}
    </nav>
  );
}
