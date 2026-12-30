import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import { parseScheduleTable } from "../schedule";
import styles from "./schedule.module.css";

// A pasted table, its first row the headings. One column is a plain list.
export function ScheduleTable({ text }: { text: string }) {
  const [head, ...rows] = parseScheduleTable(text);
  if (!head) return null;
  if (head.length === 1) {
    return (
      <ul className={styles.lines}>
        {[head, ...rows].map(([line], index) => <li key={index}>{line}</li>)}
      </ul>
    );
  }
  return (
    <div className={styles.scroll}>
      <Table>
        <TableHead>
          <TableRow>
            {head.map((cell, index) => <TableHeaderCell key={index}>{cell}</TableHeaderCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((cells, row) => (
            <TableRow key={row}>
              {cells.map((cell, index) => <TableCell key={index}>{cell}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
