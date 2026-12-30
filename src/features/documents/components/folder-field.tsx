"use client";

import { useEffect, useRef, useState } from "react";

import { Input } from "@/shared/ui";

import { newFolderChoice } from "../folders";

// No folder, the folders, or a new one. With "New folder..." the name is sent as
// `newFolder`.
export function FolderField({ defaultValue = "", error, folders }: { defaultValue?: string; error?: string; folders: string[] }) {
  const [choice, setChoice] = useState(defaultValue);
  const select = useRef<HTMLSelectElement>(null);

  // A form is reset after it saves, so the new-name box has to follow the list.
  useEffect(() => {
    const form = select.current?.form;
    const reset = () => setChoice(defaultValue);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [defaultValue]);

  return (
    <>
      <label className="field">
        <span className="field__label">Folder</span>
        <select
          className="input"
          defaultValue={defaultValue}
          // The folders may arrive after the first draw.
          key={folders.join("/")}
          name="folder"
          onChange={(event) => setChoice(event.target.value)}
          ref={select}
        >
          <option value="">No folder</option>
          {folders.map((folder) => (
            <option key={folder} value={folder}>
              {folder}
            </option>
          ))}
          <option value={newFolderChoice}>New folder...</option>
        </select>
      </label>
      {choice === newFolderChoice ? (
        <Input error={error} label="New folder name" maxLength={80} name="newFolder" required />
      ) : error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
