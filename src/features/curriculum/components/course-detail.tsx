import { SummaryCard } from "@/shared/ui/summary-card";
import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { deleteTargets } from "@/features/delete/targets";
import { isMocksSection } from "@/features/modules/attachments";
import { EditReadingForm, ModuleAddItem, RemoveModuleItemForm } from "@/features/modules/components/module-items";
import { describeItemImpact, otherCoursesNote, type ItemImpactCourse } from "@/features/modules/modules";
import type { AttachedModule } from "@/features/modules/attachments";
import type { ModuleListPage } from "@/features/modules/queries/list-modules";
import { Modal, Panel, PanelLink, Tabs, Toast, WorkPopup } from "@/shared/ui";

import {
  courseListErrors,
  courseNotices,
  type CourseListError,
  type CourseNotice,
} from "../list-params";
import { courseLogoUrl } from "../course-logo";
import { courseTitleMaxLength } from "../course-input";
import { courseItems, curriculumMessages, panelForMessage, type CurriculumMessage } from "../curriculum";
import { renameCourseAction } from "../actions/course-settings";
import type { Course } from "../queries/get-course";
import type { CurriculumSection } from "../queries/get-curriculum";
import type { PickerPage } from "../queries/list-picker";
import type { CourseAccessStudent } from "../queries/list-course-access";
import { BundleGrantForm, CourseAccessDrawer, CourseAccessPanel, CourseMoveForm } from "./course-access-panel";
import { CurriculumBuilder, CurriculumConfirmations } from "./curriculum-builder";
import { CourseLogoForm } from "./course-logo-form";
import { CurriculumPanels } from "./curriculum-panels";
import { ScheduleForm } from "@/features/schedules/components/schedule-form";
import type { CourseSchedule } from "@/features/schedules/schedule";
import { InlineTitle } from "./rename";

interface CourseDetailProps {
  attached: Map<number, AttachedModule[]>;
  // The `?section=` the attach-module panel was opened for.
  attachSection: number | null;
  modulePicker: ModuleListPage;
  removeImpact: ItemImpactCourse[];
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
  schedule: CourseSchedule | null;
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
  removeImpact,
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
  schedule,
  students,
  studentId,
  tab,
}: CourseDetailProps) {
  const granted = students.filter((student) => student.granted).length;
  const subjects = curriculum.filter((section) => !isMocksSection(section));
  const mocksSection = curriculum.find(isMocksSection);
  // The same count the student sees: each item once, full mocks included,
  // draft tests left out.
  const itemCount = courseItems(curriculum, attached).length;
  const mockCount = mocksSection?.items.filter((item) => item.status !== "draft").length ?? 0;
  const openModule = [...attached.values()].flat().find((module) => module.moduleId === selection.module);
  const openItem = openModule?.items.find((item) => item.id === selection.item);
  const sharedNote = openModule ? otherCoursesNote(openModule.courseCount) : null;
  const moduleDrop = ["module", "item", "documentsPage", "videosPage"];
  const logoSrc = courseLogoUrl(course.logoPath);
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
      back={{ href: "/admin/courses", label: "Courses", prefetch: true }}
      logoSrc={logoSrc}
      titleNode={
        <InlineTitle
          action={renameCourseAction}
          errors={{
            "duplicate-title": courseListErrors["duplicate-title"],
            "rename-failed": "That course could not be renamed. Nothing changed.",
            "title-missing": courseListErrors["title-missing"],
            "title-too-long": courseListErrors["title-too-long"],
          }}
          fields={{ courseId: course.id }}
          label="Course name"
          maxLength={courseTitleMaxLength}
          name={course.title}
        />
      }
      logoFor={course.title}
      description={`${plural(subjects.length, "subject")} · ${plural(itemCount, "item")}${mockCount ? `, including ${plural(mockCount, "full mock")}` : ""} · ${plural(granted, "student")}`}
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
                    icon={<Icon name="users" />}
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
              <section className="stack" id="settings">
                  <SummaryCard
                    icon={<Icon name="grid" />}
                    edit={{ extra: { tab: "settings" }, panel: "course-classification", panelTitle: "Edit classification" }}
                    lines={["Course"]}
                    title="Classification"
                  />
                <div className="g2">
                <ScheduleForm courseId={course.id} orgId={profile.orgId} schedule={schedule} />
                <CourseLogoForm courseId={course.id} src={logoSrc} title={course.title} />
                </div>
                {/* D42: deleting a course takes its sections, its curriculum items and
                    its grants, and leaves the documents, videos and mocks alone. */}
                <div className="toolbar">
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

      <WorkPopup current={panel} drop={moduleDrop} name="module-add" title="Add an item">
        {openModule ? (
          <>
            {sharedNote ? <p className="callout">{sharedNote}</p> : null}
            <ModuleAddItem
              documents={documents}
              importPaper={
                <Link className="button button--secondary" href={`/admin/modules/${openModule.moduleId}?panel=import-topic`}>
                  Import from a document
                </Link>
              }
              moduleId={openModule.moduleId}
              pageHref={(name, page) =>
                `/admin/courses/${course.id}?${new URLSearchParams(
                  Object.entries({
                    documentsPage: documents.page,
                    videosPage: videos.page,
                    [name]: page,
                    module: openModule.moduleId,
                    panel: "module-add",
                  }).map(([key, value]) => [key, String(value)]),
                ).toString()}`
              }
              refused={false}
              videos={videos}
            />
          </>
        ) : <p>The module is no longer on this course.</p>}
      </WorkPopup>
      <Modal current={panel} drop={moduleDrop} name="module-remove-item" title="Remove item">
        {sharedNote ? <p className="callout">{sharedNote}</p> : null}
        <RemoveModuleItemForm
          impact={describeItemImpact(removeImpact)}
          impactHasProgress={removeImpact.some((entry) => entry.students > 0)}
          item={openItem}
          moduleId={openModule?.moduleId ?? 0}
        />
      </Modal>
      <Panel current={panel} drop={moduleDrop} name="module-edit-reading" title="Edit reading">
        {sharedNote ? <p className="callout">{sharedNote}</p> : null}
        <EditReadingForm item={openItem} moduleId={openModule?.moduleId ?? 0} />
      </Panel>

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
          attached={attached}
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
