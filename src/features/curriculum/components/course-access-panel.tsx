import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  SubmitButton,
} from "@/shared/ui";

import { PersonCell } from "@/features/auth/components/person-cell";

import { grantBundleAction, setCourseAccessAction } from "../actions/set-course-access";
import { setCourseKindAction } from "../actions/set-course-kind";
import type { CourseKind } from "../list-params";
import type { CourseAccessStudent } from "../queries/list-course-access";
import { AccessSwitch } from "./access-switch";

// Who is on this programme or process, and the control that puts them there.
//
// Extracted from the programme detail screen on 2026-09-20 so the ARS section
// can grant too. Before that, granting existed on exactly one screen, and the
// first attempt at making Programmes a placeholder deleted the only route to
// it -- which would have left no way to give a student an ARS process at all.
//
// `kind` travels with every post so the action returns to the section the admin
// is actually looking at. It is a closed set mapped to a literal path, never a
// URL taken from a field.

interface CourseAccessPanelProps {
  courseId: number;
  kind: CourseKind;
  students: CourseAccessStudent[];
}

export function CourseAccessPanel({ courseId, kind, students }: CourseAccessPanelProps) {
  const noun = kind === "ars_process" ? "process" : "course";

  return (
    <section className="card flush" id="students">
      {students.length === 0 ? (
        <p className="panel-empty">No students in this organisation yet. They appear here once their accounts exist.</p>
      ) : (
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
                  {/*
                    The Server Action is passed straight to the form, so
                    granting works with JavaScript disabled.
                  */}
                  <form action={setCourseAccessAction}>
                    <input name="courseId" type="hidden" value={courseId} />
                    <input name="kind" type="hidden" value={kind} />
                    <input name="studentId" type="hidden" value={student.id} />
                    <input
                      name="intent"
                      type="hidden"
                      value={student.granted ? "revoke" : "grant"}
                    />
                    <AccessSwitch name={student.name} offLabel="No access" on={student.granted} onLabel={`On ${noun}`} />
                  </form>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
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
    <section className="card admin-grant" id="bundle">
      <form action={grantBundleAction} className="admin-grant__form">
        <input name="courseId" type="hidden" value={courseId} />
        <label className="field">
          <span className="field__label">End-to-end enrolment</span>
          <select className="input" defaultValue="" name="studentId" required>
            <option value="">Choose a student</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {`${student.name} (${student.email})`}
              </option>
            ))}
          </select>
        </label>
        <div className="admin-grant__process">
          <label className="field">
            <span className="field__label">With ARS process</span>
            <select className="input" name="processId" required>
              {processes.map((process) => (
                <option key={process.id} value={process.id}>
                  {process.title}
                </option>
              ))}
            </select>
          </label>
          <SubmitButton pendingLabel="Granting…">Grant both</SubmitButton>
        </div>
        <p className="muted admin-grant__hint">Both are granted together, or neither is.</p>
      </form>
    </section>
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
    <form action={setCourseKindAction} className="admin-settings__field">
      <input name="courseId" type="hidden" value={courseId} />
      <input name="kind" type="hidden" value={kind} />
      <input name="target" type="hidden" value={target} />
      <span className="field__label">Classification</span>
      <p className="muted">Filed as {kind === "ars_process" ? "an ARS process" : "a course"}.</p>
      <SubmitButton variant="secondary" compact pendingLabel="Moving…">
        {target === "ars_process" ? "Move to ARS" : "Move to Courses"}
      </SubmitButton>
    </form>
  );
}
