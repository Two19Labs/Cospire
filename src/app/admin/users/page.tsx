import type { Metadata } from "next";

import { UsersScreen } from "@/features/admin/components/users-screen";
import {
  parsePageNumber,
  parseUserListError,
} from "@/features/admin/list-params";
import {
  getMentorByStudent,
  listMentors,
} from "@/features/admin/queries/list-mentors";
import { listUsers } from "@/features/admin/queries/list-users";
import { requireRole } from "@/features/auth/guards";
import { isAppRole, type AppRole } from "@/features/auth/types";
import { listCourses } from "@/features/curriculum/queries/list-courses";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "Users" };

// The bulk popup's invite loop runs here (`bulk-create-students.ts`): a class of
// 100 takes a little over two minutes, as it did on the old `/bulk` page.
export const maxDuration = 300;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const params = await searchParams;

  const search = firstParam(params.q) ?? "";
  const page = parsePageNumber(firstParam(params.page));
  const error = parseUserListError(firstParam(params.error));
  const panel = firstParam(params.panel);

  const role = isAppRole(firstParam(params.role)) ? (firstParam(params.role) as AppRole) : null;
  const users = await listUsers({ page, role, search });
  const studentIds = users.rows
    .filter((row) => row.role === "student")
    .map((row) => row.id);

  // Only the students actually on this page are looked up, so the cost of the
  // screen does not grow with the size of the organisation. The two course
  // lists belong to the bulk popup and are read only when it is open.
  const bulkOpen = panel === "bulk";
  const [mentors, mentorByStudent, programmes, processes] = await Promise.all([
    listMentors(),
    getMentorByStudent(studentIds),
    bulkOpen ? listCourses({ kind: "programme", page: 1, search: "" }) : Promise.resolve(null),
    bulkOpen ? listCourses({ kind: "ars_process", page: 1, search: "" }) : Promise.resolve(null),
  ]);

  return (
    <UsersScreen
      editedStudentId={firstParam(params.student)}
      error={error}
      mentorByStudent={mentorByStudent}
      mentors={mentors}
      panel={panel}
      processes={processes?.rows ?? []}
      profile={profile}
      programmes={programmes?.rows ?? []}
      role={role}
      search={search}
      users={users}
    />
  );
}
