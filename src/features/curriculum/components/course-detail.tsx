import { SummaryCard, SummaryCardGrid } from "@/shared/ui/summary-card";
import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { deleteTargets } from "@/features/delete/targets";
import { isMocksSection } from "@/features/modules/attachments";
import type { AttachedModule } from "@/features/modules/attachments";
import type { ModuleListPage } from "@/features/modules/queries/list-modules";
import { Panel, PanelLink, Tabs, Toast } from "@/shared/ui";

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
import { BundleGrantForm, CourseAccessDrawer, CourseAccessPanel, CourseMoveForm } from "./course-access-panel";
import { CurriculumBuilder, CurriculumConfirmations } from "./curriculum-builder";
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
  selection: { item: number | null; module: number | null; section: number | null };
  processes: { id: number; title: string }[];
  profile: Profile;
  students: CourseAccessStudent[];
  studentId?: string;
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
  selection,
  processes,
  profile,
  students,
  studentId,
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
          <PanelLink className="button button--primary" kind="work" name="add-item" title="Add an item">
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
                {course.kind === "programme" && processes.length > 0 && students.length > 0 ? (
                  <SummaryCard
                    edit={{ extra: { tab: "students" }, label: "Enrol student", panel: "grant-bundle", panelTitle: "End-to-end enrolment" }}
                    lines={["Grant this course and an ARS process together."]}
                    title="End-to-end enrolment"
                  />
                ) : null}
                <CourseAccessPanel courseId={course.id} kind="programme" students={students} useDrawer />
              </div>
            ),
            key: "students",
            label: "Students",
          },
          {
            content: (
              <section className="card admin-settings" id="settings">
                <SummaryCardGrid>
                  <SummaryCard
                    edit={{ extra: { tab: "settings" }, panel: "course-classification", panelTitle: "Edit classification" }}
                    lines={["Course"]}
                    title="Classification"
                  />
                </SummaryCardGrid>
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

      <CourseAccessDrawer courseId={course.id} current={panel} student={students.find((student) => student.id === studentId)} />
      <CurriculumConfirmations attached={attached} courseId={course.id} panel={panel} selection={selection} sections={curriculum} />
      <Panel current={panel} name="course-classification" title="Edit classification">
        <CourseMoveForm courseId={course.id} kind="programme" />
      </Panel>
      <Panel current={panel} name="grant-bundle" title="End-to-end enrolment">
        {processes.length > 0 && students.length > 0 ? (
          <BundleGrantForm courseId={course.id} processes={processes} students={students} />
        ) : <p className="muted">An active student and an ARS process are needed for this enrolment.</p>}
      </Panel>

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
