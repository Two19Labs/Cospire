import { PersonCell } from "@/features/auth/components/person-cell";
import { AccessSwitch } from "@/features/curriculum/components/access-switch";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import { setMockAccessAction } from "../actions/set-mock-access";
import type { MockAccessStudent } from "../queries/list-mock-access";

// Who may sit this mock (the builder's Access step, v9): each student and a
// switch. Without a grant a student cannot see the mock at all, and cannot start
// an attempt: both are refused in the database. A grant or removal that worked
// is the builder's toast; one that did not stays here as a banner.
export function MockAccessPanel({ access, mockId, students }: { access?: string; mockId: number; students: MockAccessStudent[] }) {
  return (
    <div id="students">
      {access === "failed" ? <p className="notice notice--error" role="alert">That change did not go through. The list below shows who has access now.</p> : null}

      {students.length === 0 ? (
        <p className="panel-empty">No students in this organisation yet. They appear here once their accounts exist.</p>
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Student</TableHeaderCell>
              <TableHeaderCell>Access to this mock</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {students.map((student) => (
              <TableRow key={student.id}>
                <TableCell>
                  <PersonCell email={student.email} name={student.name} />
                </TableCell>
                <TableCell>
                  {/* The Server Action is passed straight to the form, so
                      granting works with JavaScript disabled. */}
                  <form action={setMockAccessAction}>
                    <input name="mockId" type="hidden" value={mockId} />
                    <input name="studentId" type="hidden" value={student.id} />
                    <input name="intent" type="hidden" value={student.granted ? "revoke" : "grant"} />
                    <AccessSwitch name={student.name} offLabel="No access" on={student.granted} onLabel="Has access" />
                  </form>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
