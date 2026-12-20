"use client";

import { useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { createBrowserSupabaseClient } from "@/shared/db/supabase/browser";

import { maxImages } from "../question-input";
import {
  buildQuestionImagePath,
  describeImageRejection,
  questionImagesBucket,
  questionImageTypes,
} from "../storage";
import styles from "./question-editor.module.css";

// Images on a question, added by file or by pasting from the clipboard (clause
// 3.17). The bytes go from the browser straight to Storage under the author's
// own session, so the `question_images_*` Storage policies decide, and nothing
// passes through the application server (operating manual §8).
//
// What the form posts is only the list of paths, one hidden input each. So the
// editor still saves without JavaScript; it just cannot add an image.

export interface PaperPicture {
  label: string;
  path: string;
  url: string;
}

interface ImageEntry {
  path: string;
  url: string | null;
  // Uploaded in this sitting and not yet saved on the question. Removing one of
  // these deletes the object straight away: nothing references it, and left
  // alone it would sit in the bucket for ever against the 1GB Free-plan budget
  // (operating manual §4.6). An image the question already carries -- or a
  // picture picked from the paper, which other questions may also use -- is
  // left alone here.
  unsaved?: boolean;
}

export function ImageField({
  initialImages,
  initialUrls,
  label,
  name = "images",
  orgId,
  paperPictures,
  passage = false,
}: {
  initialImages: string[];
  initialUrls: Record<string, string>;
  label?: string;
  name?: string;
  orgId: number;
  // Pictures already cut from the imported paper (path and signed preview URL).
  // When given and non-empty, offers picking one without re-uploading.
  paperPictures?: PaperPicture[];
  // A DI set's picture is its chart (v9 "Passage or chart"); on any other
  // question an image is an optional extra.
  passage?: boolean;
}) {
  const [images, setImages] = useState<ImageEntry[]>(
    initialImages.map((path) => ({ path, url: initialUrls[path] ?? null })),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const hasPaperPictures = (paperPictures?.length ?? 0) > 0;

  function pick(picture: PaperPicture) {
    setError(null);
    if (images.some((entry) => entry.path === picture.path)) return;
    if (images.length >= maxImages) {
      setError(`A question can carry at most ${maxImages} images.`);
      return;
    }
    // Deliberately not `unsaved`: the object belongs to the imported paper and
    // other questions may reference it, so removing it here never deletes it.
    setImages((current) =>
      current.some((entry) => entry.path === picture.path)
        ? current
        : [...current, { path: picture.path, url: picture.url }],
    );
  }

  async function add(files: File[]) {
    setError(null);
    const room = maxImages - images.length;
    if (room <= 0) {
      setError(`A question can carry at most ${maxImages} images.`);
      return;
    }

    const chosen = files.slice(0, room);
    for (const file of chosen) {
      const rejection = describeImageRejection(file);
      if (rejection) {
        setError(rejection);
        return;
      }
    }

    setBusy(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const added: ImageEntry[] = [];
      for (const file of chosen) {
        const path = buildQuestionImagePath({ objectId: crypto.randomUUID(), orgId, type: file.type });
        const { error: uploadError } = await supabase.storage
          .from(questionImagesBucket)
          .upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) {
          setError(`The image could not be uploaded: ${uploadError.message}`);
          break;
        }
        added.push({ path, unsaved: true, url: URL.createObjectURL(file) });
      }
      setImages((current) => [...current, ...added]);
    } finally {
      setBusy(false);
    }
  }

  function onPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
    if (files.length === 0) return;
    event.preventDefault();
    void add(files);
  }

  function onDrop(event: React.DragEvent<HTMLDivElement>) {
    const files = Array.from(event.dataTransfer.files).filter((file) => file.type.startsWith("image/"));
    event.preventDefault();
    if (files.length > 0) void add(files);
  }

  return (
    <div className="field">
      <span className="field__label">{label ?? (passage ? "Passage or chart" : "Images (optional)")}</span>

      {images.map((image) => (
        <input key={image.path} name={name} type="hidden" value={image.path} />
      ))}

      {images.length > 0 ? (
        <ul className="image-list">
          {images.map((image, index) => (
            <li className="image-tile" key={image.path}>
              {image.url ? (
                // A signed or local preview URL, not a static asset, so
                // next/image's optimiser has nothing to do here.
                // eslint-disable-next-line @next/next/no-img-element
                <img alt={`Image ${index + 1}`} src={image.url} />
              ) : (
                <span className="muted">Image {index + 1}</span>
              )}
              <button
                className="button button--secondary button--compact"
                onClick={() => {
                  setImages((current) => current.filter((entry) => entry.path !== image.path));
                  if (image.url?.startsWith("blob:")) URL.revokeObjectURL(image.url);
                  if (image.unsaved) {
                    void createBrowserSupabaseClient().storage.from(questionImagesBucket).remove([image.path]);
                  }
                }}
                type="button"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div
        aria-label="Paste an image here"
        className={styles.drop}
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
        onPaste={onPaste}
        role="group"
        tabIndex={0}
      >
        <Icon name="upload" />
        <span>{passage ? "Paste or drop the chart image" : "Paste or drop an image"}</span>
        <div className={styles.dropActions}>
          {hasPaperPictures ? (
            <button
              aria-expanded={pickerOpen}
              className="button button--secondary button--compact"
              onClick={() => setPickerOpen((open) => !open)}
              type="button"
            >
              Pick from this paper&apos;s pictures
            </button>
          ) : null}
          <label className="button button--secondary button--compact">
            Choose a file
            <input
              accept={questionImageTypes.join(",")}
              className="visually-hidden"
              disabled={busy}
              multiple
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = "";
                void add(files);
              }}
              type="file"
            />
          </label>
        </div>
      </div>

      {hasPaperPictures && pickerOpen ? (
        <div aria-label="Pictures from this paper" className={styles.pickerGrid} role="group">
          {paperPictures?.map((picture) => {
            const added = images.some((entry) => entry.path === picture.path);
            return (
              <button
                className={styles.pickerItem}
                disabled={added}
                key={picture.path}
                onClick={() => pick(picture)}
                title={added ? `${picture.label} is already on this question` : `Add ${picture.label}`}
                type="button"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- signed Storage URL, not optimisable */}
                <img alt={picture.label} className={styles.pickerThumb} src={picture.url} />
                <span className={styles.pickerLabel}>{picture.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <span className="field__hint">
        PNG, JPEG, GIF or WebP, up to 5 MB each. Use an image for anything plain
        text cannot show, such as a chart or a stacked fraction.
      </span>
      {busy ? (
        <span aria-live="polite" className="muted">
          Uploading…
        </span>
      ) : null}
      {error ? (
        <span className="field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
