import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ImportScreen } from "@/features/ars/components/import-screen";
import { buildImportPrompt } from "@/features/ars/import-prompt";
import { AddRoundPanel, RemoveRoundModal, RoundsPanel } from "@/features/ars/components/rounds-panel";
import {
  parseRoundError,
  parseRoundId,
  roundErrorKey,
  roundErrors,
  roundNoticeKey,
  roundNotices,
  type RoundError,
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
import { firstParam, Panel, PanelLink, Tabs, Toast, WorkPopup } from "@/shared/ui";

export const metadata: Metadata = { title: "ARS process" };

// The create-round failures. Any other round error (a refused delete, most
// often) belongs as a banner on the page, not inside the Add round drawer.
const createErrorCodes = new Set<RoundError>([
  "create-failed",
  "dates-invalid",
  "duplicate-name",
  "fields-invalid",
  "mode-invalid",
  "name-invalid",
  "prompt-invalid",
]);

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
  const roundError = parseRoundError(firstValue(query[roundErrorKey]));
  const createError = roundError && createErrorCodes.has(roundError) ? roundError : null;

  // A refused create re-opens the drawer it came from; a refused move re-opens
  // the settings drawer. Success closes it and the page toasts.
  const panel =
    firstParam(query.panel) ??
    (createError ? "add-round" : error === "move-failed" ? "settings" : undefined);

  const granted = students.filter((student) => student.granted).length;
  // Granting redirects back with a notice and no tab, so those open Students.
  const asked = firstValue(query.tab);
  const tab =
    asked === "students" || asked === "rounds"
      ? asked
      : notice === "granted" || notice === "revoked" || error === "access-change-failed"
        ? "students"
        : "rounds";

  return (
    <RoleShell
      actions={
        <>
          {/*
            v9 keeps the header to Preview and Add round. Settings is our own
            function (moving the row between sections, report templates), kept
            as a quiet drawer rather than a third tab.
          */}
          <PanelLink className="button button--ghost" name="settings" title="Settings">
            Settings
          </PanelLink>
          <PanelLink className="button button--secondary" kind="work" name="import-process" title="Build from a document">
            Build from a document
          </PanelLink>
          <PanelLink className="button button--primary" kind="work" name="add-round" title="Add a round">
            <Icon name="plus" />
            Add round
          </PanelLink>
        </>
      }
      back={{ href: "/admin/ars", label: "ARS processes" }}
      description={`${rounds.length} round${rounds.length === 1 ? "" : "s"} · ${granted} student${granted === 1 ? "" : "s"}`}
      profile={profile}
      title={course.title}
    >
      <Toast messages={courseNotices} />
      <Toast messages={roundNotices} param={roundNoticeKey} />

      {error && error !== "move-failed" ? (
        <p className="notice notice--error" role="alert">
          {courseListErrors[error]}
        </p>
      ) : null}

      {roundError && !createError ? (
        <p className="notice notice--error" role="alert">
          {roundErrors[roundError]}
        </p>
      ) : null}

      {/*
        Both panes are rendered here, on the server, and the tabs switch between
        them in the browser: the data for each is already loaded above, so a tab
        click needs no request. v9 has exactly these two.
      */}
      <Tabs
        initial={tab}
        label="ARS process sections"
        tabs={[
          {
            content: <RoundsPanel courseId={courseId} rounds={rounds} />,
            key: "rounds",
            label: "Rounds",
          },
          {
            // Granting lives here as well as on the programme screen.
            content: <CourseAccessPanel courseId={courseId} kind="ars_process" students={students} />,
            key: "students",
            label: "Students",
          },
        ]}
      />

      <WorkPopup current={panel} name="import-process" title="Build from a document">
        {panel === "import-process" ? (
          <ImportScreen courseId={courseId} courseTitle={course.title} existingRoundCount={rounds.length} prompt={buildImportPrompt()} />
        ) : null}
      </WorkPopup>

      <RemoveRoundModal courseId={courseId} current={panel} round={rounds.find((round) => round.id === parseRoundId(firstParam(query.round)))} />

      <AddRoundPanel courseId={courseId} current={panel} error={createError} />

      <Panel
        current={panel}
        drop={[roundErrorKey, roundNoticeKey]}
        name="settings"
        title="Settings"
      >
        <div className="stack-form">
          {error === "move-failed" ? (
            <p className="notice notice--error" role="alert">
              {courseListErrors[error]}
            </p>
          ) : null}
          <CourseMoveForm courseId={courseId} kind="ars_process" />
          <p>
            <Link className="title-link" href="/admin/report-templates">
              Manage report templates
            </Link>
          </p>
        </div>
      </Panel>
    </RoleShell>
  );
}
