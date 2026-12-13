import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { RoundsPanel } from "@/features/ars/components/rounds-panel";
import {
  parseRoundError,
  parseRoundNotice,
  roundErrorKey,
  roundNoticeKey,
} from "@/features/ars/list-params";
import { listRounds } from "@/features/ars/queries/list-rounds";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import { requireRole } from "@/features/auth/guards";
import {
  CourseAccessPanel,
  CourseMoveForm,
} from "@/features/curriculum/components/course-access-panel";
import {
  courseListErrors,
  courseNotices,
  parseCourseId,
  parseCourseListError,
  parseCourseNotice,
} from "@/features/curriculum/list-params";
import { getCourse } from "@/features/curriculum/queries/get-course";
import { listCourseAccess } from "@/features/curriculum/queries/list-course-access";
import { Tabs } from "@/shared/ui";

export const metadata: Metadata = { title: "ARS process" };

const arsTabs = [
  { description: "", href: "", key: "rounds", label: "Rounds" },
  { description: "", href: "", key: "students", label: "Students" },
  { description: "", href: "", key: "settings", label: "Settings" },
];

function firstValue(raw: string | string[] | undefined): string | undefined {
  return typeof raw === "string" ? raw : undefined;
}

export default async function AdminArsProcessPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");

  const courseId = parseCourseId((await params).id);
  if (courseId === null) notFound();

  // A row this admin may not see comes back as null and becomes a 404, for the
  // same reason the programme detail page does it: telling another
  // organisation's admin that something exists but is not theirs is itself a
  // disclosure.
  const [course, rounds, students] = await Promise.all([
    getCourse(courseId),
    listRounds(courseId),
    listCourseAccess(courseId),
  ]);
  if (!course) notFound();

  const query = await searchParams;
  const error = parseCourseListError(firstValue(query.error));
  const notice = parseCourseNotice(firstValue(query.notice));

  const granted = students.filter((student) => student.granted).length;
  // Granting redirects back with a notice and no tab, so those open Students.
  const asked = firstValue(query.tab);
  const tab = arsTabs.some((entry) => entry.key === asked)
    ? (asked as string)
    : notice === "granted" || notice === "revoked" || error === "access-change-failed"
      ? "students"
      : "rounds";

  return (
    <RoleShell
      actions={
        <>
          {/*
            The two ways to build a process, side by side. Adding rounds by
            hand remains the default; the importer is for an institution's
            whole admission process written down in a document.
          */}
          <Link className="button button--secondary" href={`/admin/ars/${courseId}/import`}>
            Build from a document
          </Link>
          <Link className="button button--primary" href={`/admin/ars/${courseId}?tab=rounds#add-round`}>
            <Icon name="plus" />
            Add a round
          </Link>
        </>
      }
      back={{ href: "/admin/ars", label: "ARS processes" }}
      logoFor={course.title}
      description={`${rounds.length} round${rounds.length === 1 ? "" : "s"} · ${granted} student${granted === 1 ? "" : "s"}`}
      profile={profile}
      title={course.title}
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {courseListErrors[error]}
        </p>
      ) : null}
      {notice ? <p className="notice notice--success">{courseNotices[notice]}</p> : null}

      {/*
        All three panes are rendered here, on the server, and the tabs switch
        between them in the browser: the data for each is already loaded above,
        so a tab click needs no request.
      */}
      <Tabs
        initial={tab}
        label="ARS process sections"
        tabs={[
          {
            content: (
              <RoundsPanel
                courseId={courseId}
                error={parseRoundError(firstValue(query[roundErrorKey]))}
                notice={parseRoundNotice(firstValue(query[roundNoticeKey]))}
                rounds={rounds}
              />
            ),
            key: "rounds",
            label: "Rounds",
          },
          {
            // Granting lives here as well as on the programme screen. Before this the
            // only way to put a student on an ARS process was through Programmes,
            // which is precisely what made the two sections inseparable.
            content: <CourseAccessPanel courseId={courseId} kind="ars_process" students={students} />,
            key: "students",
            label: "Students",
          },
          {
            content: (
              <section className="card admin-settings" id="settings">
                <CourseMoveForm courseId={courseId} kind="ars_process" />
                <p>
                  <Link className="title-link" href="/admin/report-templates">Manage report templates</Link>
                </p>
              </section>
            ),
            key: "settings",
            label: "Settings",
          },
        ]}
      />
    </RoleShell>
  );
}
