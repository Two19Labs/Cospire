import { SectionTabs } from "@/features/admin/components/section-views";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeleteLink } from "@/features/delete/components/delete-link";
import {
  courseListErrors,
  courseNotices,
  type CourseListError,
  type CourseNotice,
} from "../list-params";
import { BundleGrantForm, CourseAccessPanel, CourseMoveForm } from "./course-access-panel";
import { CurriculumBuilder } from "./curriculum-builder";
import type { CurriculumMessage } from "../curriculum";
import type { AttachedModule } from "@/features/modules/attachments";
import type { ModuleListPage } from "@/features/modules/queries/list-modules";
import type { Course } from "../queries/get-course";
import type { CurriculumSection } from "../queries/get-curriculum";
import type { PickerPage } from "../queries/list-picker";
import type { CourseAccessStudent } from "../queries/list-course-access";

interface CourseDetailProps {
  attached: Map<number, AttachedModule[]>;
  modulePicker: ModuleListPage;
  moduleSearch: string;
  course: Course;
  curriculum: CurriculumSection[];
  curriculumMessage: CurriculumMessage | null;
  documents: PickerPage;
  mocks: PickerPage;
  videos: PickerPage;
  error: CourseListError | null;
  notice: CourseNotice | null;
  processes: { id: number; title: string }[];
  profile: Profile;
  students: CourseAccessStudent[];
  // The tab asked for (`?tab=`), if any.
  tab?: string;
}

const tabs = [
  { description: "", href: "", key: "curriculum", label: "Curriculum" },
  { description: "", href: "", key: "students", label: "Students" },
  { description: "", href: "", key: "settings", label: "Settings" },
];

// Granting and revoking redirect back here with a notice and no tab, so those
// notices open the Students tab rather than dropping the admin on the curriculum.
function pickTab(tab: string | undefined, notice: CourseNotice | null, error: CourseListError | null): string {
  if (tabs.some((entry) => entry.key === tab)) return tab as string;
  if (notice === "granted" || notice === "bundle-granted" || notice === "revoked" || error === "access-change-failed") return "students";
  return "curriculum";
}

export function CourseDetail({
  attached,
  modulePicker,
  moduleSearch,
  course,
  curriculum,
  curriculumMessage,
  documents,
  mocks,
  videos,
  error,
  notice,
  processes,
  profile,
  students,
  tab,
}: CourseDetailProps) {
  const current = pickTab(tab, notice, error);

  const granted = students.filter((student) => student.granted).length;
  const itemCount = curriculum.reduce((total, section) => total + section.items.length, 0);

  return (
    <RoleShell
      back={{ href: "/admin/courses", label: "Courses" }}
      logoFor={course.title}
      description={`${itemCount} item${itemCount === 1 ? "" : "s"} · ${granted} student${granted === 1 ? "" : "s"} with access`}
      profile={profile}
      title={course.title}
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {courseListErrors[error]}
        </p>
      ) : null}

      {notice ? <p className="notice notice--success">{courseNotices[notice]}</p> : null}

      <SectionTabs
        current={current}
        views={tabs.map((entry) => ({ ...entry, href: `/admin/courses/${course.id}?tab=${entry.key}` }))}
      />

      {current === "curriculum" && course.kind === "programme" ? (
        <CurriculumBuilder
          attached={attached}
          modulePicker={modulePicker}
          moduleSearch={moduleSearch}
          courseId={course.id}
          documents={documents}
          message={curriculumMessage}
          mocks={mocks}
          videos={videos}
          sections={curriculum}
        />
      ) : null}

      {current === "students" ? (
        <>
          {course.kind === "programme" ? (
            <BundleGrantForm courseId={course.id} processes={processes} students={students} />
          ) : null}
          <CourseAccessPanel courseId={course.id} kind="programme" students={students} />
        </>
      ) : null}

      {current === "settings" ? (
        <section className="panel" id="settings">
          <div className="panel__header">
            <div>
              <h2>Classification</h2>
              <p className="muted">
                If this belongs with admission readiness rather than teaching
                content, move it to ARS.
              </p>
            </div>
          </div>
          <CourseMoveForm courseId={course.id} kind="programme" />
          {/* D42: deleting a course takes its sections, its curriculum items and
              its grants, and leaves the documents, videos and mocks alone. */}
          <div className="form-actions">
            <DeleteLink id={course.id} type="programme" />
          </div>
        </section>
      ) : null}
    </RoleShell>
  );
}
