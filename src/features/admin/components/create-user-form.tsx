"use client";

import { useActionState, useEffect } from "react";

import { ActionToast, Input, SubmitButton, useActionOutcome, usePanelSaved } from "@/shared/ui";

import { createUserAction } from "../actions/create-user";
import { initialCreateUserState } from "../actions/create-user-state";
import { passwordMinLength } from "../user-input";
import { SelectField } from "./select-field";

const roleOptions = [
  { label: "Student", value: "student" },
  { label: "Mentor", value: "mentor" },
  { label: "Admin", value: "admin" },
] as const;

export function CreateUserForm() {
  const [state, action] = useActionState(
    createUserAction,
    initialCreateUserState,
  );

  const markClean = usePanelSaved();
  const { key } = useActionOutcome([state]);

  useEffect(() => {
    if (state.notice) markClean();
  }, [state, markClean]);

  return (
    <form action={action} className="stack-form stack-form--wide">
      <Input
        autoComplete="off"
        error={state.fieldErrors.name}
        label="Full name"
        name="name"
        required
        type="text"
      />
      <Input
        autoComplete="off"
        error={state.fieldErrors.email}
        label="Email"
        name="email"
        placeholder="student@cospire.in"
        required
        type="email"
      />
      <SelectField
        defaultValue="student"
        error={state.fieldErrors.role}
        label="Role"
        name="role"
        options={roleOptions}
      />
      {/*
        minLength belongs here. Sign-in deliberately has none, because rules
        enforced where a password is *checked* lock out accounts that predate
        them; this is where one is *set*, which is the right place to state the
        rule. It matches the policy pushed to Supabase in config.toml.
      */}
      <Input
        autoComplete="new-password"
        error={state.fieldErrors.password}
        label="Initial password"
        minLength={passwordMinLength}
        name="password"
        required
        type="password"
      />
      <p className="notice">
        At least {passwordMinLength} characters, with an uppercase letter, a
        lowercase letter and a digit. <strong>No email is sent</strong>, so tell
        the person their password yourself.
      </p>
      {state.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
      <ActionToast key={key} message={state.notice ? "User created" : null} />
      <SubmitButton pendingLabel="Creating…">Create user</SubmitButton>
    </form>
  );
}
