"use client";

import { useRef, useState, type MouseEvent, type ReactNode } from "react";

import styles from "./image-zoom.module.css";

// Click any question picture inside to see it full size: question, options,
// shared passage, solution or the source viewer. Pictures inside a button,
// link or label keep their own click (choosing an answer, removing a picture).
export function ImageZoom({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [image, setImage] = useState<{ alt: string; src: string } | null>(null);

  function onClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof HTMLImageElement) || !target.src || target.closest("button, a, label, dialog")) return;
    event.stopPropagation();
    setImage({ alt: target.alt, src: target.src });
    dialog.current?.showModal();
  }

  return (
    <div className={styles.zoom} onClick={onClick}>
      {children}
      <dialog
        aria-label="Picture, full size"
        className={styles.dialog}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
        onClose={() => setImage(null)}
        ref={dialog}
      >
        {image ? (
          <>
            <div className={styles.bar}>
              <a href={image.src} rel="noreferrer" target="_blank">Open in new tab</a>
              <button className="button button--secondary" onClick={() => dialog.current?.close()} type="button">Close</button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
            <img alt={image.alt || "Picture"} className={styles.full} src={image.src} />
          </>
        ) : null}
      </dialog>
    </div>
  );
}
