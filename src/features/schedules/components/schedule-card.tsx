import { Icon } from "@/features/auth/components/icon";
import type { CourseSchedule } from "../schedule";
import { ScheduleTable } from "./schedule-table";
import styles from "./schedule.module.css";

// The schedule on a student's course page.
export function ScheduleCard({ courseId, schedule }: { courseId: number; schedule: CourseSchedule }) {
  return (
    <section className={`card ${styles.card}`}>
      <div className={styles.head}>
        <h2 className="titled"><Icon name="cal" />Schedule</h2>
        {schedule.filePath ? (
          <a className="button button--secondary button--compact" href={`/schedules/${courseId}`} rel="noopener" target="_blank">
            Open schedule
          </a>
        ) : null}
      </div>
      <p className="muted">A suggested order. You can take the course in any order you like.</p>
      {schedule.tableText ? <ScheduleTable text={schedule.tableText} /> : null}
    </section>
  );
}
