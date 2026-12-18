import { PersonCell } from "@/features/auth/components/person-cell";
import {
  Panel,
  PanelLink,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  SubmitButton,
} from "@/shared/ui";

import { ScrollPanel } from "@/shared/ui/scroll-panel";

import { grantBundleAction, setCourseAccessAction } from "../actions/set-course-access";
import { setCourseKindAction } from "../actions/set-course-kind";
import { courseListErrors, courseNotices, type CourseKind } from "../list-params";
import type { CourseAccessStudent } from "../queries/list-course-access";
import { AccessSwitch } from "./access-switch";
import { ContentSaveForm } from "./content-save-form";

// Who is on this programme or process, and the control that puts them there.
//
// Extracted from the programme detail screen on 2026-09-20 so the ARS section
// can grant too. Before that, granting existed on exactly one screen, and the
// first attempt at making Programmes a placeholder deleted the only route to
// it -- which would have left no way to give a student an ARS process at all.
//
// `kind` identifies the detail page to refresh after a grant changes.

interface CourseAccessPanelProps {
  courseId: number;
  kind: CourseKind;
  useDrawer?: boolean;
  students: CourseAccessStudent[];
}

function AccessForm({ courseId, kind, student }: { courseId: number; kind: CourseKind; student: CourseAccessStudent }) {
  const noun = kind === "ars_process" ? "process" : "course";
  return (
    <ContentSaveForm action={setCourseAccessAction} messages={courseNotices} errors={courseListErrors}>
      <input name="courseId" type="hidden" value={courseId} />
      <input name="kind" type="hidden" value={kind} />
      <input name="studentId" type="hidden" value={student.id} />
      <input name="intent" type="hidden" value={student.granted ? "revoke" : "grant"} />
      <AccessSwitch name={student.name} offLabel="No access" on={student.granted} onLabel={`On ${noun}`} />
    </ContentSaveForm>
  );
}

export function CourseAccessPanel({ courseId, kind, students, useDrawer }: CourseAccessPanelProps) {
  const noun = kind === "ars_process" ? "process" : "course";

  return (
    <section className="card flush" id="students">
      {students.length === 0 ? (
        <p className="panel-empty">No students in this organisation yet. They appear here once their accounts exist.</p>
      ) : (
        <ScrollPanel height={students.length > 15 ? "max(12rem, calc(100dvh - 290px))" : "auto"} label="Course access">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Student</TableHeaderCell>
                <TableHeaderCell>Access to this {noun}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell>
                    <PersonCell email={student.email} name={student.name} />
                  </TableCell>
                  <TableCell>
                    {useDrawer ? (
                      <PanelLink
                        className="button button--ghost button--compact"
                        extra={{ student: student.id, tab: "students" }}
                        name="course-access"
                        title="Manage course access"
                      >
                        {student.granted ? "On course" : "No access"}
                        <span className="visually-hidden"> for {student.name}</span>
                      </PanelLink>
                    ) : <AccessForm courseId={courseId} kind={kind} student={student} />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollPanel>
      )}
    </section>
  );
}

export function CourseAccessDrawer({
  courseId,
  current,
  student,
}: {
  courseId: number;
  current?: string;
  student?: CourseAccessStudent;
}) {
  return (
    <Panel current={current} drop={["student"]} name="course-access" title="Manage course access">
      {student ? (
        <>
          <PersonCell email={student.email} name={student.name} />
          <AccessForm courseId={courseId} kind="programme" student={student} />
        </>
      ) : <p className="muted">Choose a student from the list.</p>}
    </Panel>
  );
}

// The End-to-End enrolment (D62): this programme and an ARS process, granted to
// one student in one step. Shown on a programme's page only.
export function BundleGrantForm({
  courseId,
  processes,
  students,
}: {
  courseId: number;
  processes: { id: number; title: string }[];
  students: CourseAccessStudent[];
}) {
  if (processes.length === 0 || students.length === 0) return null;

  return (
    <ContentSaveForm action={grantBundleAction} messages={courseNotices} errors={courseListErrors} className="stack-form">
      <input name="courseId" type="hidden" value={courseId} />
      <label className="field">
        <span className="field__label">Student</span>
        <select className="input" defaultValue="" name="studentId" required>
          <option value="">Choose a student</option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {`${student.name} (${student.email})`}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">ARS process</span>
        <select className="input" name="processId" required>
          {processes.map((process) => (
            <option key={process.id} value={process.id}>
              {process.title}
            </option>
          ))}
        </select>
      </label>
      <p className="muted">The course and ARS process are granted together.</p>
      <SubmitButton pendingLabel="Granting…">Grant both</SubmitButton>
    </ContentSaveForm>
  );
}

// The way out of a wrong classification.
//
// `courses.kind` was backfilled by one rule -- a course with ARS rounds is a
// process -- and a rule that good can still be wrong about a particular row.
// Without this the classification would be permanent.
export function CourseMoveForm({ courseId, kind }: { courseId: number; kind: CourseKind }) {
  const target: CourseKind = kind === "ars_process" ? "programme" : "ars_process";

  return (
    <ContentSaveForm action={setCourseKindAction} messages={courseNotices} errors={courseListErrors} className="admin-settings__field">
      <input name="courseId" type="hidden" value={courseId} />
      <input name="kind" type="hidden" value={kind} />
      <input name="target" type="hidden" value={target} />
      <span className="field__label">Classification</span>
      <p className="muted">Filed as {kind === "ars_process" ? "an ARS process" : "a course"}.</p>
      <SubmitButton variant="secondary" compact pendingLabel="Moving…">
        {target === "ars_process" ? "Move to ARS" : "Move to Courses"}
      </SubmitButton>
    </ContentSaveForm>
  );
}
