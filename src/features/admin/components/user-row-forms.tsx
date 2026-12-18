"use client";

import { createContext, useContext, type ReactNode } from "react";

import { AccessSwitch } from "@/features/curriculum/components/access-switch";
import { SubmitButton, useSaveAction } from "@/shared/ui";

import { assignMentorAction } from "../actions/assign-mentor";
import { setUserStatusAction } from "../actions/set-user-status";
import { userListErrors } from "../list-params";
import type { MentorOption } from "../queries/list-mentors";
import type { UserListRow } from "../queries/list-users";

export function AssignMentorForm({
  currentMentorId,
  mentors,
  student,
}: {
  currentMentorId?: string;
  mentors: MentorOption[];
  student: Pick<UserListRow, "id" | "name">;
}) {
  const [action, { error, toast }] = useSaveAction(assignMentorAction, {
    errors: userListErrors,
    messages: { assigned: "Mentor assignment saved" },
  });

  return (
    <form action={action} className="stack-form">
      <input name="studentId" type="hidden" value={student.id} />
      <label className="field">
        <span className="field__label">Mentor for {student.name}</span>
        <select className="input" defaultValue={currentMentorId ?? ""} key={currentMentorId ?? ""} name="mentorId">
          <option value="">Unassigned</option>
          {mentors.map((mentor) => (
            <option key={mentor.id} value={mentor.id}>{mentor.name}</option>
          ))}
        </select>
      </label>
      {error}
      {toast}
      <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
    </form>
  );
}

const SaveAccountStatus = createContext<((formData: FormData) => void) | null>(null);

export function AccountStatusSaves({ children }: { children: ReactNode }) {
  const [action, { error, toast }] = useSaveAction(setUserStatusAction, {
    errors: userListErrors,
    messages: { "status-saved": "Account status saved" },
  });

  return (
    <SaveAccountStatus.Provider value={action}>
      {error}
      {children}
      {toast}
    </SaveAccountStatus.Provider>
  );
}

export function AccountStatusForm({ id, name, status }: Pick<UserListRow, "id" | "name" | "status">) {
  const action = useContext(SaveAccountStatus);
  if (!action) throw new Error("AccountStatusForm requires AccountStatusSaves");

  return (
    <form action={action}>
      <input name="userId" type="hidden" value={id} />
      <input name="status" type="hidden" value={status === "active" ? "disabled" : "active"} />
      <AccessSwitch label={`Account status for ${name}`} name={name} offLabel="Disabled" on={status === "active"} onLabel="Active" />
    </form>
  );
}
