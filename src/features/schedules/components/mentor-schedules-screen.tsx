import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeskDrawing, EmptyState } from "@/shared/ui";

import type { listMentorSchedules } from "../queries/schedules";
import { ScheduleForm } from "./schedule-form";
import styles from "./schedule.module.css";

export const schedulesTitle = "Schedules";

// A mentor's courses, meaning those their students are on, and each one's schedule.
export function MentorSchedulesScreen({ courses, profile }: { courses: Awaited<ReturnType<typeof listMentorSchedules>>; profile: Profile }) {
  return (
    <RoleShell back={{ href: "/mentor/students", label: "My students" }} profile={profile} title={schedulesTitle}>
      {courses.length === 0 ? (
        <EmptyState art={<DeskDrawing />} description="A course appears here once one of your students is on it." title="No courses yet" />
      ) : (
        <div className={styles.stack}>
          {courses.map((course) => (
            <ScheduleForm courseId={course.courseId} key={course.courseId} orgId={profile.orgId} schedule={course.schedule} title={course.title} />
          ))}
        </div>
      )}
    </RoleShell>
  );
}
