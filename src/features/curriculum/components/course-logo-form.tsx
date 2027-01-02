"use client";

import { useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { CollegeLogo, SubmitButton, useSaveAction } from "@/shared/ui";

import { saveCourseLogoAction } from "../actions/course-settings";
import { checkLogo, courseLogoErrors, courseLogoTypes } from "../course-logo";

const messages = { "logo-cleared": "Using the automatic logo.", "logo-saved": "Logo saved." };

// The course's logo on its Settings tab. A file is checked here before it is
// sent, because a very large one would be refused before the action could say why.
export function CourseLogoForm({ courseId, src, title }: { courseId: number; src: string | null; title: string }) {
  const [submit, { error, toast }] = useSaveAction(saveCourseLogoAction, { errors: courseLogoErrors, messages });
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <section className="card stack">
      <h2 className="summary-card__title titled"><Icon name="read" />Logo</h2>
      <div className="stack-form">
        <CollegeLogo size="xl" src={src} title={title} />
        <p className="muted">{src ? "This course has its own logo." : "Chosen from the course’s name."}</p>
        <form action={submit} className="stack-form">
          <input name="courseId" type="hidden" value={courseId} />
          <label className="field">
            <span className="field__label">Upload a logo</span>
            <input
              accept={Object.keys(courseLogoTypes).join(",")}
              className="input"
              name="logo"
              onChange={(event) => {
                const file = event.target.files?.[0];
                const found = file ? checkLogo(file) : null;
                setProblem(found ? courseLogoErrors[found] : null);
                if (found) event.target.value = "";
              }}
              required
              type="file"
            />
            <span className="muted">PNG, JPEG or WebP, up to 512 KB.</span>
          </label>
          {problem ? (
            <p className="notice notice--error" role="alert">
              {problem}
            </p>
          ) : null}
          <SubmitButton pendingLabel="Uploading…" variant="secondary">
            Upload a logo
          </SubmitButton>
        </form>
        {src ? (
          <form action={submit}>
            <input name="courseId" type="hidden" value={courseId} />
            <input name="automatic" type="hidden" value="yes" />
            <SubmitButton pendingLabel="Saving…" variant="ghost">
              Use the automatic one
            </SubmitButton>
          </form>
        ) : null}
        {error}
        {toast}
      </div>
    </section>
  );
}
