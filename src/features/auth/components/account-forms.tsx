"use client";

import Link from "next/link";
import { useActionState } from "react";

import { passwordMinLength } from "@/features/admin/user-input";
import { Button, Input, SentDrawing } from "@/shared/ui";

import { requestPasswordLinkAction, setPasswordAction } from "../actions/account-link";
import { initialAccountFormState } from "../actions/account-link-state";
import { AuthBrand } from "./auth-brand";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState(setPasswordAction, initialAccountFormState);

  return (
    <form action={action} className="auth-form">
      <Input
        autoComplete="new-password"
        label="New password"
        minLength={passwordMinLength}
        name="password"
        required
        type="password"
      />
      <Input
        autoComplete="new-password"
        label="Repeat it"
        minLength={passwordMinLength}
        name="repeat"
        required
        type="password"
      />
      <p className="field__hint">
        At least {passwordMinLength} characters, with an uppercase letter, a
        lowercase letter and a digit.
      </p>
      {state.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button disabled={pending} type="submit">
        {pending ? "Saving..." : "Save password"}
      </Button>
    </form>
  );
}

export function RequestLinkForm() {
  const [state, action, pending] = useActionState(
    requestPasswordLinkAction,
    initialAccountFormState,
  );

  if (state.sent) {
    return (
      <div className="auth-reset">
        <div className="auth-sent" role="status">
          <div className="empty-state__art">
            <SentDrawing />
          </div>
          <h3>Check your inbox</h3>
          <p className="muted">
            If that address has a Cospire account, a link to set a new password is
            on its way.
          </p>
          <Link className="button button--primary" href="/login">
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-reset">
      <Link aria-label="Cospire, back to sign in" className="auth-reset__brand" href="/login">
        <AuthBrand />
      </Link>
      <div>
        <h1 id="reset-title">Reset your password</h1>
        <p className="muted">
          Enter your email and we’ll send a link to set a new one. It works once,
          for 24 hours.
        </p>
      </div>
      <form action={action} className="auth-form">
        <Input autoComplete="email" label="Email" name="email" required type="email" />
        {state.error ? (
          <p className="form-error" role="alert">
            {state.error}
          </p>
        ) : null}
        <Button disabled={pending} type="submit">
          {pending ? "Sending..." : "Email me a link"}
        </Button>
        <Link className="auth-link" href="/login">
          Back to sign in
        </Link>
      </form>
    </div>
  );
}
