"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";
import type { ActionState } from "@/shared/ui/action-state";

import { RowMenu } from "./row-menu";
import styles from "./course-page.module.css";

// Renaming where the name is: the name becomes a box with Save and Cancel.
// Enter saves, Escape cancels, a refused save keeps what was typed.

export interface Rename {
  action: (state: ActionState | null, formData: FormData) => Promise<ActionState>;
  // Hidden fields the action needs.
  fields: Record<string, string | number>;
  // The words for each error code the action can return.
  errors: Record<string, string>;
  label: string;
  maxLength: number;
  name: string;
  // Said under the box, such as "Also in 2 other courses".
  note?: string | null;
}

function RenameForm({ action, errors, fields, label, maxLength, name, note, onDone }: Rename & { onDone: () => void }) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Not `<form action>`: React 19 empties a form after its action.
  return (
    <form
      className={styles.rename}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onDone();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(async () => {
          const state = await action(null, data);
          if (state.error) setError(errors[state.error] ?? "Something went wrong. Try again.");
          else onDone();
        });
      }}
    >
      {Object.entries(fields).map(([key, field]) => (
        <input key={key} name={key} type="hidden" value={field} />
      ))}
      <input
        aria-label={label}
        autoFocus
        className="input"
        maxLength={maxLength}
        name="title"
        onChange={(event) => setValue(event.target.value)}
        required
        type="text"
        value={value}
      />
      <button className="button button--primary button--compact" disabled={pending} type="submit">
        {pending ? "Saving…" : "Save"}
      </button>
      <button className="button button--ghost button--compact" onClick={onDone} type="button">
        Cancel
      </button>
      {note ? <p className="muted">{note}</p> : null}
      {error ? (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

// Whether the name is a box now. When the box closes, the keyboard goes back to
// the control that opened it, not to the top of the page.
function useEditing<Opener extends HTMLElement>(find: (element: Opener) => HTMLElement | null) {
  const [editing, setEditing] = useState(false);
  const opener = useRef<Opener>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing && opener.current) find(opener.current)?.focus();
    wasEditing.current = editing;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `find` never changes
  }, [editing]);
  return { editing, opener, setEditing };
}

const rowMenuButton = (element: HTMLElement) => element.querySelector<HTMLElement>(".row-menu > summary");

// A page's title with a pencil beside it.
export function InlineTitle(rename: Rename) {
  const { editing, opener, setEditing } = useEditing<HTMLButtonElement>((button) => button);

  if (editing) return <RenameForm {...rename} onDone={() => setEditing(false)} />;
  return (
    <div className={styles.title}>
      <h1>{rename.name}</h1>
      <button className="button button--ghost button--compact" onClick={() => setEditing(true)} ref={opener} type="button">
        <Icon name="pencil" />
        <span className="visually-hidden">Rename {rename.name}</span>
      </button>
    </div>
  );
}

function RenameItem({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="button button--ghost button--compact row-menu__item"
      onClick={(event) => {
        const menu = event.currentTarget.closest("details");
        if (menu) menu.open = false;
        onClick();
      }}
      type="button"
    >
      Rename
    </button>
  );
}

// A subject's card head: its name, its main action, and the "..." menu.
export function SubjectHead({ action, menu, rename }: { action: ReactNode; menu: ReactNode; rename: Rename }) {
  const { editing, opener, setEditing } = useEditing<HTMLDivElement>(rowMenuButton);
  return (
    <div className="card__head" ref={opener}>
      {editing ? <RenameForm {...rename} onDone={() => setEditing(false)} /> : <h3>{rename.name}</h3>}
      <div className="card__head-actions">
        {action}
        <RowMenu label={`More actions for ${rename.name}`}>
          <RenameItem onClick={() => setEditing(true)} />
          {menu}
        </RowMenu>
      </div>
    </div>
  );
}

// A module on the course page, which opens where it is. Its items are passed in
// from the server; dragging them must not drag the module row around them.
export function ModuleDisclosure({
  action,
  children,
  menu,
  rename,
  subtitle,
}: {
  action: ReactNode;
  children: ReactNode;
  menu: ReactNode;
  rename: Rename;
  subtitle: string;
}) {
  const [open, setOpen] = useState(false);
  const { editing, opener, setEditing } = useEditing<HTMLDivElement>(rowMenuButton);
  return (
    <div className={`grow ${styles.module}`}>
      <div className={styles.head} ref={opener}>
        {editing ? (
          // Open, the module says the same thing just below.
          <RenameForm {...rename} note={open ? null : rename.note} onDone={() => setEditing(false)} />
        ) : (
          <button aria-expanded={open} className={styles.toggle} onClick={() => setOpen(!open)} type="button">
            <span aria-hidden="true" className={styles.chevron}>
              ›
            </span>
            <span>
              <span className="t">{rename.name}</span>
              <span className="s">{subtitle}</span>
            </span>
          </button>
        )}
        {action}
        <RowMenu label={`More actions for ${rename.name}`}>
          <RenameItem onClick={() => setEditing(true)} />
          {menu}
        </RowMenu>
      </div>
      <div className={styles.items} hidden={!open} onDragStart={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
