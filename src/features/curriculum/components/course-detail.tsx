import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { deleteTargets } from "@/features/delete/targets";
import { isMocksSection } from "@/features/modules/attachments";
import type { AttachedModule } from "@/features/modules/attachments";
import type { ModuleListPage } from "@/features/modules/queries/list-modules";
import { PanelLink, Tabs, Toast } from "@/shared/ui";

import {
  courseListErrors,
  courseNotices,
  type CourseListError,
  type CourseNotice,
} from "../list-params";
import { curriculumMessages, panelForMessage, type CurriculumMessage } from "../curriculum";
import type { Course } from "../queries/get-course";
import type { CurriculumSection } from "../queries/get-curriculum";
import type { PickerPage } from "../queries/list-picker";
import type { CourseAccessStudent } from "../queries/list-course-access";
import { BundleGrantForm, CourseAccessPanel, CourseMoveForm } from "./course-access-panel";
import { CurriculumBuilder } from "./curriculum-builder";
import { CurriculumPanels } from "./curriculum-panels";

interface CourseDetailProps {
  attached: Map<number, AttachedModule[]>;
  // The `?section=` the attach-module panel was opened for.
  attachSection: number | null;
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
  // The `?panel=` asked for, if any.
  panel?: string;
  processes: { id: number; title: string }[];
  profile: Profile;
  students: CourseAccessStudent[];
  // The tab asked for (`?tab=`), if any.
  tab?: string;
}

const tabKeys = ["curriculum", "students", "settings"];

// Granting and revoking redirect back here with a notice and no tab, so those
// notices open the Students tab rather than dropping the admin on the curriculum.
function pickTab(tab: string | undefined, notice: CourseNotice | null, error: CourseListError | null): string {
  if (tab && tabKeys.includes(tab)) return tab;
  if (notice === "granted" || notice === "bundle-granted" || notice === "revoked" || error === "access-change-failed") return "students";
  return "curriculum";
}

// Success messages become toasts; the rest stay on the page as banners.
const curriculumToasts = Object.fromEntries(
  Object.entries(curriculumMessages)
    .filter(([, entry]) => !entry.error)
    .map(([key, entry]) => [key, entry.text]),
);

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function CourseDetail({
  attached,
  attachSection,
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
  panel,
  processes,
  profile,
  students,
  tab,
}: CourseDetailProps) {
  const granted = students.filter((student) => student.granted).length;
  const subjects = curriculum.filter((section) => !isMocksSection(section));
  const mocksSection = curriculum.find(isMocksSection);
  const moduleItems = [...attached.values()].flat().reduce((total, module) => total + module.itemCount, 0);
  const itemCount = subjects.reduce((total, section) => total + section.items.length, 0) + moduleItems;
  const message = curriculumMessage ? curriculumMessages[curriculumMessage] : null;
  // A refusal belonging to a panel shows inside it, which `panelForMessage` re-opens.
  const openPanel = panel ?? panelForMessage(curriculumMessage);
  const pageProblem = message?.error && !panelForMessage(curriculumMessage) ? message.text : null;

  return (
    <RoleShell
      actions={
        course.kind === "programme" ? (
          <PanelLink className="button button--primary" name="add-item" title="Add an item">
            <Icon name="plus" />
            Add item
          </PanelLink>
        ) : null
      }
      back={{ href: "/admin/courses", label: "Courses" }}
      logoFor={course.title}
      description={`${plural(subjects.length, "subject")} · ${plural(itemCount, "item")} · ${plural(mocksSection?.items.length ?? 0, "full mock")} · ${plural(granted, "student")}`}
      profile={profile}
      title={course.title}
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {courseListErrors[error]}
        </p>
      ) : null}
      {pageProblem ? (
        <p className="notice notice--error" role="alert">
          {pageProblem}
        </p>
      ) : null}

      <Toast messages={courseNotices} />
      <Toast messages={curriculumToasts} param="curriculum" />

      <Tabs
        initial={pickTab(tab, notice, error)}
        label="Course sections"
        tabs={[
          {
            content:
              course.kind === "programme" ? (
                <CurriculumBuilder attached={attached} courseId={course.id} sections={curriculum} />
              ) : null,
            key: "curriculum",
            label: "Curriculum",
          },
          {
            content: (
              <div className="stack">
                {course.kind === "programme" ? (
                  <BundleGrantForm courseId={course.id} processes={processes} students={students} />
                ) : null}
                <CourseAccessPanel courseId={course.id} kind="programme" students={students} />
              </div>
            ),
            key: "students",
            label: "Students",
          },
          {
            content: (
              <section className="card admin-settings" id="settings">
                <CourseMoveForm courseId={course.id} kind="programme" />
                {/* D42: deleting a course takes its sections, its curriculum items and
                    its grants, and leaves the documents, videos and mocks alone. */}
                <div className="admin-settings__danger">
                  <Link className="button button--danger" href={`/admin/delete/programme/${course.id}`}>
                    <Icon name="trash" />
                    Delete {deleteTargets.programme.noun}
                  </Link>
                </div>
              </section>
            ),
            key: "settings",
            label: "Settings",
          },
        ]}
      />

      {course.kind === "programme" ? (
        <CurriculumPanels
          attachSection={attachSection}
          courseId={course.id}
          current={openPanel}
          documents={documents}
          message={curriculumMessage}
          mocks={mocks}
          modulePicker={modulePicker}
          moduleSearch={moduleSearch}
          sections={curriculum}
          videos={videos}
        />
      ) : null}
    </RoleShell>
  );
}
