import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { CourseDetail } from "@/features/curriculum/components/course-detail";
import {
  parseCourseId,
  parseCourseListError,
  parseCourseNotice,
  parsePageNumber,
} from "@/features/curriculum/list-params";
import { panelForMessage, parseCurriculumMessage, parsePositiveId } from "@/features/curriculum/curriculum";
import { getCourse } from "@/features/curriculum/queries/get-course";
import { getCurriculum } from "@/features/curriculum/queries/get-curriculum";
import { listPickerPage } from "@/features/curriculum/queries/list-picker";
import { listAttachedModules } from "@/features/modules/queries/attached-modules";
import { getModuleItemImpact } from "@/features/modules/queries/get-item-impact";
import { listModules } from "@/features/modules/queries/list-modules";
import { parsePageNumber as parseModulePage, sanitizeModuleSearch } from "@/features/modules/modules";
import type { ModuleListPage } from "@/features/modules/queries/list-modules";
import type { PickerPage } from "@/features/curriculum/queries/list-picker";
import { listCourseAccess } from "@/features/curriculum/queries/list-course-access";
import { listCourses } from "@/features/curriculum/queries/list-courses";
import { getSchedule } from "@/features/schedules/queries/schedules";

export const metadata: Metadata = { title: "Course" };

function firstValue(raw: string | string[] | undefined): string | undefined {
  return typeof raw === "string" ? raw : undefined;
}

export default async function AdminCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const { id } = await params;
  const query = await searchParams;

  const courseId = parseCourseId(id);
  if (courseId === null) notFound();

  // A programme this admin may not see comes back as null, and becomes a 404.
  // Not a 403: telling a rival organisation's admin that a programme exists but
  // is not theirs is a disclosure in itself, and there is nothing they could do
  // with the distinction.
  // Read alongside everything else rather than before it: the other reads are
  // scoped by RLS and harmless for a programme that turns out not to exist,
  // and waiting for this one first cost a whole round trip on every view.
  const moduleSearch = sanitizeModuleSearch(firstValue(query.mq) ?? "");
  const curriculumMessage = parseCurriculumMessage(firstValue(query.curriculum));
  // The panel in the URL, or the one a refused post re-opens.
  const panel = firstValue(query.panel) ?? panelForMessage(curriculumMessage);
  // The pickers feed panels only, so they are read only when their panel is open.
  // Every page view used to pay for four of them.
  const itemPanel = panel === "add-item" || panel === "add-test" || panel === "module-add";
  const moduleId = parsePositiveId(firstValue(query.module));
  const itemId = parsePositiveId(firstValue(query.item));
  const emptyPicker: PickerPage = { options: [], page: 1, pageCount: 1 };
  const emptyModules: ModuleListPage = { page: 1, pageCount: 1, rows: [], total: 0 };
  const [course, students, curriculum, documents, mocks, videos, attached, modulePicker, processes, schedule] = await Promise.all([
    getCourse(courseId),
    listCourseAccess(courseId),
    getCurriculum(courseId),
    itemPanel ? listPickerPage("documents", parsePageNumber(firstValue(query.documentsPage))) : emptyPicker,
    itemPanel ? listPickerPage("mocks", parsePageNumber(firstValue(query.mocksPage))) : emptyPicker,
    itemPanel ? listPickerPage("videos", parsePageNumber(firstValue(query.videosPage))) : emptyPicker,
    listAttachedModules(courseId),
    panel === "attach-module"
      ? listModules({ page: parseModulePage(firstValue(query.mpage)), search: moduleSearch })
      : emptyModules,
    // The ARS processes an End-to-End enrolment can pair this programme with.
    listCourses({ kind: "ars_process", page: 1, search: "" }),
    getSchedule(courseId),
  ]);
  if (!course) notFound();
  const removeImpact =
    panel === "module-remove-item" && moduleId !== null && itemId !== null
      ? await getModuleItemImpact(moduleId, itemId)
      : [];

  return (
    <CourseDetail
      attached={attached}
      attachSection={parsePositiveId(firstValue(query.section))}
      modulePicker={modulePicker}
      moduleSearch={moduleSearch}
      removeImpact={removeImpact}
      course={course}
      curriculum={curriculum}
      curriculumMessage={curriculumMessage}
      documents={documents}
      mocks={mocks}
      videos={videos}
      error={parseCourseListError(firstValue(query.error))}
      notice={parseCourseNotice(firstValue(query.notice))}
      panel={panel}
      selection={{
        item: itemId,
        module: moduleId,
        section: parsePositiveId(firstValue(query.section)),
      }}
      processes={processes.rows}
      profile={profile}
      schedule={schedule}
      students={students}
      studentId={firstValue(query.student)}
      tab={firstValue(query.tab)}
    />
  );
}
