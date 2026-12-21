"use client";

import { useActionState } from "react";

import { Button, Input } from "@/shared/ui";

import { confirmTwoStepAction, startTwoStepAction } from "../actions/two-step";
import { initialTwoStepCodeState, initialTwoStepSetupState } from "../actions/two-step-state";

function FormError({ message }: { message: string | null }) {
  return message ? <p className="form-error" role="alert">{message}</p> : null;
}

function CodeForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(confirmTwoStepAction, initialTwoStepCodeState);
  return (
    <form action={action} className="auth-form">
      <input name="next" type="hidden" value={next} />
      <Input
        autoComplete="one-time-code"
        autoFocus
        inputMode="numeric"
        label="6-digit code"
        maxLength={7}
        name="code"
        required
        type="text"
      />
      <FormError message={state.error} />
      <Button disabled={pending} type="submit">
        {pending ? "Checking..." : "Continue"}
      </Button>
    </form>
  );
}

export function TwoStepForm({ enrolled, next }: { enrolled: boolean; next: string }) {
  const [state, action, pending] = useActionState(startTwoStepAction, initialTwoStepSetupState);

  if (enrolled) return <CodeForm next={next} />;

  if (!state.setup) {
    return (
      <form action={action} className="auth-form">
        <FormError message={state.error} />
        <Button disabled={pending} type="submit">
          {pending ? "Preparing..." : "Set it up"}
        </Button>
      </form>
    );
  }

  return (
    <>
      <p className="muted">
        Scan this with an authenticator app, such as Google Authenticator, then enter the
        code it shows.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL made for this one screen */}
      <img alt="QR code for your authenticator app" height={200} src={state.setup.qrCode} width={200} />
      <p className="muted">
        Cannot scan it? Type this key into the app: <code>{state.setup.secret}</code>
      </p>
      <CodeForm next={next} />
    </>
  );
}
