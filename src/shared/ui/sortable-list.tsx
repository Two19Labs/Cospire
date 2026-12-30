"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";

import { moveBy, moveTo, sameOrder } from "./reorder";

export interface SortableItem {
  // The row's content: a `<div className="grow">` with `.t` / `.s`, then buttons.
  // Rendered by the server; it may hold forms and links.
  node: ReactNode;
  // Stable id of the thing the row stands for. Sent to the action in order.
  id: number;
  // Plain-text name of the row, for screen readers ("Move Time and Work").
  label: string;
}

export interface SortableListProps {
  // Saves the new order: receives every id, in order, and resolves `true` if it
  // was saved. A server action bound to its context:
  //   reorderThings.bind(null, courseId, sectionId)
  action: (ids: number[]) => Promise<boolean>;
  items: SortableItem[];
  // Names the list for screen readers ("Modules in Time and Work").
  label: string;
}

const saveDelayMs = 500;

// v9's drag handle on a row. Native drag and drop (no dependency), and the
// same thing from the keyboard: focus the handle, then ArrowUp / ArrowDown.
//
// The order changes on screen at once. The ids go to `action`; if it says no
// (or throws), the list goes back to the last saved order and says so.
//
// Touch: the browser's long-press drag works on current iOS and Android; the
// keyboard route is the fallback everywhere else.
export function SortableList({ action, items, label }: SortableListProps) {
  const router = useRouter();
  const ids = items.map((item) => item.id);
  const signature = ids.join(",");
  const [order, setOrder] = useState(ids);
  const [seen, setSeen] = useState(signature);
  const [dragging, setDragging] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // New data from the server replaces the order on screen, except while the
  // same rows are being moved again: that move is saved when it ends.
  if (signature !== seen) {
    setSeen(signature);
    const moving = dragging !== null || timer.current !== null;
    if (!moving || order.length !== ids.length || !ids.every((id) => order.includes(id))) setOrder(ids);
  }
  const saved = useRef(ids);
  useEffect(() => {
    saved.current = ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `signature` stands for `ids`
  }, [signature]);

  const [armed, setArmed] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const current = useRef(order);
  current.current = order;
  const queue = useRef<Promise<void>>(Promise.resolve());
  const focusId = useRef<number | null>(null);
  const hint = useId();
  const list = useRef<HTMLUListElement>(null);

  // Moving a row in the DOM can drop keyboard focus; put it back on the handle.
  useLayoutEffect(() => {
    if (focusId.current === null) return;
    list.current?.querySelector<HTMLElement>(`[data-handle="${focusId.current}"]`)?.focus();
    focusId.current = null;
  });

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function save() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = current.current;
    if (sameOrder(next, saved.current)) return;
    setFailed(false);
    // One save at a time, in order, so the last one wins.
    queue.current = queue.current.then(async () => {
      let ok = false;
      try {
        ok = await action(next);
      } catch {
        ok = false;
      }
      if (ok) {
        saved.current = next;
      } else {
        setOrder(saved.current);
        setFailed(true);
        setMessage("The new order could not be saved. Showing the saved order.");
        // A failed write can leave the database half-reordered: adopt what it holds.
        router.refresh();
      }
    });
  }

  function place(next: number[]) {
    if (next === current.current) return;
    current.current = next;
    setOrder(next);
  }

  function onHandleKey(event: KeyboardEvent, id: number) {
    const delta = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (delta === 0) return;
    event.preventDefault();
    const next = moveBy(current.current, id, delta);
    if (next === current.current) return;
    focusId.current = id;
    place(next);
    const position = next.indexOf(id) + 1;
    const name = items.find((item) => item.id === id)?.label ?? "Row";
    setMessage(`${name}, position ${position} of ${next.length}.`);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, saveDelayMs);
  }

  function onDragOver(event: DragEvent<HTMLLIElement>, id: number) {
    if (dragging === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragging === id) return;
    const box = event.currentTarget.getBoundingClientRect();
    const after = event.clientY > box.top + box.height / 2;
    const slot = current.current.indexOf(id) + (after ? 1 : 0);
    place(moveTo(current.current, dragging, slot));
  }

  function onDragEnd(event: DragEvent) {
    const wasDragging = dragging;
    setDragging(null);
    setArmed(null);
    // Dropped outside the list, or Escape: put it back.
    if (event.dataTransfer.dropEffect === "none" && wasDragging !== null) {
      place(saved.current);
      return;
    }
    save();
  }

  const byId = new Map(items.map((item) => [item.id, item]));

  return (
    <>
      <ul
        aria-label={label}
        className="sortable"
        onDragOver={(event) => {
          // The whole list is a drop target, so a drop in a gap still counts.
          if (dragging === null) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
        }}
        onDrop={(event) => event.preventDefault()}
        ref={list}
      >
        {order.map((id) => {
          const item = byId.get(id);
          if (!item) return null;
          return (
            <li
              className={`row sortable__row${dragging === id ? " sortable__row--dragging" : ""}`}
              draggable={armed === id}
              key={id}
              onDragEnd={onDragEnd}
              onDragOver={(event) => onDragOver(event, id)}
              onDragStart={(event) => {
                setDragging(id);
                event.dataTransfer.effectAllowed = "move";
                // Firefox will not start a drag without some data.
                event.dataTransfer.setData("text/plain", String(id));
              }}
            >
              <span
                aria-describedby={hint}
                aria-label={`Move ${item.label}`}
                className="sortable__handle"
                data-handle={id}
                onBlur={() => {
                  // A blur while a refocus is pending is the DOM move, not the user leaving.
                  if (focusId.current === null && timer.current) save();
                }}
                onKeyDown={(event) => onHandleKey(event, id)}
                onPointerDown={() => setArmed(id)}
                onPointerUp={() => setArmed(null)}
                role="button"
                tabIndex={0}
              >
                <svg aria-hidden="true" className="icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />
                </svg>
              </span>
              {item.node}
            </li>
          );
        })}
      </ul>
      <p className="visually-hidden" id={hint}>
        Drag the handle, or press the up and down arrow keys to move this row.
      </p>
      <p aria-live="polite" className={failed ? "notice notice--error" : "visually-hidden"} role={failed ? "alert" : undefined}>
        {message}
      </p>
    </>
  );
}
