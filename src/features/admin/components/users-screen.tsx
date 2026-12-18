import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { PersonCell } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import {
  Panel,
  PanelLink,
  ScrollPanel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/shared/ui";

import {
  buildUsersHref,
  userListErrors,
  usersPageSize,
  type UserListError,
} from "../list-params";
import type { MentorOption } from "../queries/list-mentors";
import type { UserListPage } from "../queries/list-users";
import { BulkStudentsForm, BulkStudentsImport } from "./bulk-students-form";
import { CreateUserForm } from "./create-user-form";
import { ListSearch } from "./list-search";
import { AccountStatusForm, AccountStatusSaves, AssignMentorForm } from "./user-row-forms";

const roleLabels: Record<Profile["role"], string> = {
  admin: "Admin",
  mentor: "Mentor",
  student: "Student",
};

// The page heading, shared with the loading skeleton so the two cannot drift.
export const usersHeading = "Users";

interface CourseOption {
  id: number;
  title: string;
}

interface UsersScreenProps {
  error: UserListError | null;
  editedStudentId: string | undefined;
  mentorByStudent: Map<string, MentorOption>;
  mentors: MentorOption[];
  // The open `?panel=`, so the v9 drawers are URL-driven.
  panel: string | undefined;
  profile: Profile;
  // Only loaded when the bulk drawer is open.
  processes: CourseOption[];
  programmes: CourseOption[];
  // The role chip in force, if any.
  role: Profile["role"] | null;
  search: string;
  users: UserListPage;
}

export function UsersScreen({
  editedStudentId,
  error,
  mentorByStudent,
  mentors,
  panel,
  profile,
  processes,
  programmes,
  role,
  search,
  users,
}: UsersScreenProps) {
  const { page, pageCount, rows, total } = users;
  const editedStudent = panel === "assign-mentor"
    ? rows.find((row) => row.id === editedStudentId && row.role === "student")
    : undefined;
  const firstOnPage = total === 0 ? 0 : (page - 1) * usersPageSize + 1;
  const lastOnPage = (page - 1) * usersPageSize + rows.length;
  // Pagination keeps the role chip and the search, so paging never widens the
  // list behind the admin's back.
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (role) params.set("role", role);
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return query ? `/admin/users?${query}` : "/admin/users";
  };

  return (
    <RoleShell
      actions={
        <>
          <PanelLink className="button button--secondary" kind="work" name="bulk" title="Add a class from CSV">
            <Icon name="upload" />
            Add a class from CSV
          </PanelLink>
          <PanelLink className="button button--primary" name="add-user" title="Add a user">
            <Icon name="plus" />
            Add a user
          </PanelLink>
        </>
      }
      heading={usersHeading}
      profile={profile}
      title="Users"
    >
      <ListSearch
        action="/admin/users"
        chips={[
          { current: !role, href: buildUsersHref({ page: 1, search }).replace("?view=list", ""), label: "All" },
          ...(["student", "mentor", "admin"] as const).map((entry) => ({
            current: role === entry,
            href: `/admin/users?role=${entry}${search ? `&q=${encodeURIComponent(search)}` : ""}`,
            label: `${roleLabels[entry]}s`,
          })),
        ]}
        clearHref="/admin/users"
        defaultValue={search}
        hidden={role ? { role } : {}}
        label="Search users"
        placeholder="Search names or emails"
      />

      <AccountStatusSaves>
        <ScrollPanel
          actions={total > 0 ? (
            <nav aria-label="Pagination" className="pagination">
              <span className="pagination__count">
                {`Showing ${firstOnPage}-${lastOnPage} of ${total} users`}
              </span>
              {pageCount > 1 ? (
                <>
                  {page > 1 ? <Link href={pageHref(page - 1)} rel="prev">Previous</Link> : <span>Previous</span>}
                  <span>Page {page} of {pageCount}</span>
                  {page < pageCount ? <Link href={pageHref(page + 1)} rel="next">Next</Link> : <span>Next</span>}
                </>
              ) : null}
            </nav>
          ) : null}
          label="Users"
        >
          {error ? (
            <p className="notice notice--error" role="alert">
              {userListErrors[error]}
            </p>
          ) : null}

          {rows.length === 0 ? (
            <p className="panel-empty">
              {search || role
                ? "No user matches that filter. Try a different search or clear the filters."
                : "No users yet. Add the first one."}
            </p>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Person</TableHeaderCell>
                  <TableHeaderCell>Role</TableHeaderCell>
                  <TableHeaderCell>Assigned mentor</TableHeaderCell>
                  <TableHeaderCell>Account status</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const currentMentor = mentorByStudent.get(row.id);

                  return (
                    <TableRow key={row.id}>
                      <TableCell>
                        <PersonCell email={row.email} name={row.name} />
                      </TableCell>
                      <TableCell>
                        <span className={`pill${row.role === "student" ? "" : " ink"}`}>{roleLabels[row.role]}</span>
                      </TableCell>
                      <TableCell>
                        {row.role !== "student" ? (
                          <span className="muted">Not applicable</span>
                        ) : mentors.length === 0 ? (
                          <span className="muted">No mentors yet</span>
                        ) : (
                          <div className="row-form">
                            <span>{currentMentor?.name ?? "Unassigned"}</span>
                            <PanelLink
                              className="button button--secondary button--compact"
                              extra={{ student: row.id }}
                              name="assign-mentor"
                              title="Assign mentor"
                            >
                              Edit <span className="visually-hidden">mentor for {row.name}</span>
                            </PanelLink>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {/*
                          v9 shows "You" on the admin's own row and a status
                          switch on every other. The switch is the form's submit
                          button, so it works without JavaScript. The database
                          stops the last admin being disabled; the action also
                          refuses a self-toggle, in case the form is posted by
                          hand.
                        */}
                        {row.id === profile.id ? (
                          <span className="pill">You</span>
                        ) : (
                          <AccountStatusForm id={row.id} name={row.name} status={row.status} />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

        </ScrollPanel>
      </AccountStatusSaves>

      {editedStudent ? (
        <Panel current={panel} drop={["student"]} name="assign-mentor" title="Assign mentor">
          <AssignMentorForm
            key={editedStudent.id}
            currentMentorId={mentorByStudent.get(editedStudent.id)?.id}
            mentors={mentors}
            student={editedStudent}
          />
        </Panel>
      ) : null}

      <Panel current={panel} name="add-user" title="Add a user">
        <CreateUserForm />
      </Panel>

      {panel === "bulk" ? (
        <noscript>
          <BulkStudentsForm processes={processes} programmes={programmes} />
        </noscript>
      ) : null}
      <BulkStudentsImport current={panel} processes={processes} programmes={programmes} />
    </RoleShell>
  );
}
