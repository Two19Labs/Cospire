"use client";

import { useRef, useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { Button, Input } from "@/shared/ui";

import { SectionField, type ProgrammeTarget } from "@/features/curriculum/components/section-field";

import { startVideoUploadAction } from "../actions/videos";

// Like the document upload form, this needs JavaScript: the file goes from the
// browser straight to VdoCipher's storage and never through this application
// (manual §8), which a plain form post to a Server Action cannot do.
//
// Given `programme`, it is the curriculum builder's upload: the admin picks a
// section, and the video lands in the library and at the end of that section.
export function VideoUploadForm({ programme }: { programme?: ProgrammeTarget } = {}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);

    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "");
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose a video file to upload.");
      return;
    }

    setBusy(true);
    try {
      setProgress("Preparing the upload…");
      const ticket = programme
        ? await startVideoUploadAction(title, {
            courseId: programme.courseId,
            sectionId: String(form.get("sectionId") ?? ""),
          })
        : await startVideoUploadAction(title);
      if ("error" in ticket) {
        setError(ticket.error);
        return;
      }

      // Field order follows VdoCipher's browser-upload docs: the policy fields
      // first, the file last, as S3 requires.
      const { uploadLink, ...fields } = ticket.clientPayload;
      const body = new FormData();
      for (const [name, value] of Object.entries(fields)) body.append(name, value);
      body.append("success_action_status", "201");
      body.append("success_action_redirect", "");
      body.append("file", file);

      setProgress("Transferring the file to VdoCipher. Keep this page open…");
      const response = await fetch(uploadLink, { body, method: "POST" });
      if (response.status !== 201) {
        setError("The transfer to VdoCipher failed. The video is listed as waiting for upload.");
        return;
      }
      window.location.assign(
        programme
          ? `/admin/courses/${programme.courseId}?curriculum=${ticket.placed ? "video-uploaded" : "upload-not-placed"}#curriculum`
          : "/admin/videos?notice=upload-ready",
      );
    } catch {
      setError("The upload did not complete. The video is listed as waiting for upload.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <form className="stack-form stack-form--wide" noValidate onSubmit={onSubmit}>
      {programme ? <SectionField sections={programme.sections} /> : null}
      <Input label="Title" maxLength={200} name="title" required />
      <label className="admin-drop">
        <span aria-hidden="true" className="admin-drop__icon">
          <Icon name="upload" />
        </span>
        <span className="admin-drop__text">
          <b>{fileName ?? "Drop a file or choose one"}</b>
          <span className="muted">
            {fileName ? "Chosen. It uploads when you press Upload." : "MP4 or MOV. It takes a few minutes to process."}
          </span>
        </span>
        <input
          accept="video/*"
          aria-label="Video file"
          className="admin-drop__input"
          onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name ?? null)}
          ref={fileRef}
          required
          type="file"
        />
      </label>
      {error ? (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      ) : null}
      {progress ? <p className="muted" role="status">{progress}</p> : null}
      <Button disabled={busy} type="submit">
        {busy ? "Uploading…" : "Upload"}
      </Button>
    </form>
  );
}
