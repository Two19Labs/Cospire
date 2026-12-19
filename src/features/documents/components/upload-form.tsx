"use client";

import { curriculumMessages } from "@/features/curriculum/curriculum";

import { useId, useRef, useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { SectionField, type ProgrammeTarget } from "@/features/curriculum/components/section-field";
import { createBrowserSupabaseClient } from "@/shared/db/supabase/browser";
import { ActionToast } from "@/shared/ui/action-toast";
import { usePanelSaved } from "@/shared/ui/panel-frame";
import { Button, Input } from "@/shared/ui";

import { createDocumentUploadTicketAction } from "../actions/create-upload-ticket";
import { recordDocumentAction } from "../actions/record-document";
import {
  describeFileRejection,
  documentMimeType,
  type NewDocumentFieldErrors,
} from "../document-input";
import { documentsBucket } from "../storage";

// The only component in the product that requires JavaScript, and it is not a
// preference.
//
// Operating manual §8 forbids media bytes passing through the application
// server, and `CONTEXT.md` records the Vercel request payload limit as a High
// risk. A plain multipart form post would send the whole PDF to a Server Action,
// which works on a laptop and fails in production on anything sizeable. So the
// browser talks to Supabase Storage directly, and that needs a script.
//
// Everything else -- search, granting, revoking, assignment, user creation --
// still works with scripting disabled.
//
// Given `programme` or `moduleId`, it is the curriculum builder's or module
// drawer's upload: the landed row goes to the library and at the end of that
// section or module.
export function UploadForm({ folders, moduleId, programme }: { folders: string[]; moduleId?: number; programme?: ProgrammeTarget }) {
  const markClean = usePanelSaved();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<NewDocumentFieldErrors>({});
  const [fileName, setFileName] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderListId = useId();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setError(null);
    setNotice(null);
    setFieldErrors({});
    setProgress(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const title = String(formData.get("title") ?? "");
    const folder = String(formData.get("folder") ?? "");
    const placement = moduleId !== undefined
      ? { moduleId }
      : programme
        ? { courseId: programme.courseId, sectionId: String(formData.get("sectionId") ?? "") }
        : undefined;
    const file = fileRef.current?.files?.[0] ?? null;

    if (!file) {
      setError("Choose a PDF to upload.");
      return;
    }

    // Checked here so an admin learns about a 60MB scan before transferring it.
    // The bucket enforces the same two rules server-side, which is what actually
    // holds: `allowed_mime_types` and `file_size_limit` are declared on the
    // bucket in the migration, so a hand-crafted upload is refused by Storage
    // regardless of what this component does.
    const rejection = describeFileRejection({ size: file.size, type: file.type });
    if (rejection) {
      setError(rejection);
      return;
    }

    setBusy(true);

    try {
      setProgress("Preparing the upload...");
      const ticket = await createDocumentUploadTicketAction({ folder, placement, title });

      if (!ticket.ok) {
        setError(ticket.error);
        setFieldErrors(ticket.fieldErrors);
        return;
      }

      setProgress("Transferring the file...");
      const supabase = createBrowserSupabaseClient();
      const { error: uploadError } = await supabase.storage
        .from(documentsBucket)
        .uploadToSignedUrl(ticket.path, ticket.token, file, {
          contentType: documentMimeType,
        });

      if (uploadError) {
        setError(`The file could not be transferred: ${uploadError.message}`);
        return;
      }

      setProgress("Adding it to the library...");
      // Only now does a row get written. If the browser closes between the
      // transfer and this call, the result is an orphan object nobody can see,
      // rather than a library entry that opens as a 404.
      const failure = await recordDocumentAction({
        folder,
        path: ticket.path,
        placement,
        title,
      });

      if (failure.ok) {
        form.reset();
        setFileName(null);
        markClean();
        if (curriculumMessages[failure.notice].error) setError(curriculumMessages[failure.notice].text);
        else setNotice(curriculumMessages[failure.notice].text);
        return;
      }
      setError(failure.error);
      setFieldErrors(failure.fieldErrors);
    } catch (cause) {
      // A redirect from a Server Action surfaces here as a thrown control-flow
      // signal in some Next versions. It carries a digest that identifies it, so
      // it is rethrown rather than shown to the admin as an error.
      if (
        cause &&
        typeof cause === "object" &&
        "digest" in cause &&
        typeof (cause as { digest?: unknown }).digest === "string" &&
        (cause as { digest: string }).digest.startsWith("NEXT_REDIRECT")
      ) {
        throw cause;
      }

      setError(
        cause instanceof Error
          ? cause.message
          : "The upload did not complete. Nothing was added to the library.",
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <form className="stack-form stack-form--wide" noValidate onSubmit={onSubmit}>
      {programme ? <SectionField sections={programme.sections} /> : null}
      <Input
        error={fieldErrors.title}
        label="Title"
        maxLength={200}
        name="title"
        placeholder="Number systems, set 1"
        required
      />

      <Input
        error={fieldErrors.folder}
        label="Folder"
        list={folders.length > 0 ? folderListId : undefined}
        maxLength={80}
        name="folder"
        placeholder="Quant"
      />
      {folders.length > 0 ? (
        <datalist id={folderListId}>
          {folders.map((folder) => (
            <option key={folder} value={folder} />
          ))}
        </datalist>
      ) : null}

      <label className="admin-drop">
        <span aria-hidden="true" className="admin-drop__icon">
          <Icon name="upload" />
        </span>
        <span className="admin-drop__text">
          <b>{fileName ?? "Drop a file or choose one"}</b>
          <span className="muted">
            {fileName ? "Chosen. It uploads when you press Upload." : "PDF up to 50 MB"}
          </span>
        </span>
        <input
          accept="application/pdf"
          aria-label="PDF file"
          className="admin-drop__input"
          id="document-file"
          name="file"
          onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name ?? null)}
          ref={fileRef}
          required
          type="file"
        />
      </label>

      <ActionToast message={notice} />
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      {progress ? (
        <p aria-live="polite" className="muted">
          {progress}
        </p>
      ) : null}

      <Button disabled={busy} type="submit">
        {busy ? "Uploading…" : "Upload"}
      </Button>
    </form>
  );
}
