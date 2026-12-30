"use client";

import { curriculumMessages } from "@/features/curriculum/curriculum";
import { videoMessages } from "../video";

import { useRef, useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { ActionToast } from "@/shared/ui/action-toast";
import { usePanelSaved } from "@/shared/ui/panel-frame";
import { Button, Input } from "@/shared/ui";

import { SectionField, type ProgrammeTarget } from "@/features/curriculum/components/section-field";

import { startVideoUploadAction } from "../actions/videos";

// Like the document upload form, this needs JavaScript: the file goes from the
// browser straight to VdoCipher's storage and never through this application
// (manual §8), which a plain form post to a Server Action cannot do.
//
// Given `programme` or `moduleId`, it is the curriculum builder's or module
// drawer's upload: the landed row goes to the library and at the end of that
// section or module.
export function VideoUploadForm({ moduleId, programme }: { moduleId?: number; programme?: ProgrammeTarget } = {}) {
  const markClean = usePanelSaved();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setNotice(null);

    const element = event.currentTarget;
    const form = new FormData(element);
    const title = String(form.get("title") ?? "");
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose a video file to upload.");
      return;
    }

    setBusy(true);
    try {
      setProgress("Preparing the upload…");
      const ticket =
        moduleId !== undefined
          ? await startVideoUploadAction(title, { moduleId })
          : programme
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
        setError("The transfer to VdoCipher failed. Upload the file again.");
        return;
      }
      element.reset();
      setFileName(null);
      markClean();
      const moduleTarget = moduleId !== undefined;
      const processingText = videoMessages["upload-ready"].text;
      if (ticket.placed === false) {
        setError(curriculumMessages[moduleTarget ? "upload-not-placed-module" : "upload-not-placed"].text);
      } else {
        setNotice(
          ticket.placed
            ? `${curriculumMessages[moduleTarget ? "video-uploaded-module" : "video-uploaded"].text} ${processingText}`
            : processingText,
        );
      }
    } catch {
      setError("The upload did not complete. Upload the file again.");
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
      <ActionToast message={notice} />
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
