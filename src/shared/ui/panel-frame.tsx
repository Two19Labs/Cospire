"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Button } from "./button";
import { Dialog } from "./dialog";
import { closePanelHref } from "./panel-href";
import { takeOpener } from "./panel-link";

interface FrameContext {
  close: () => void;
  href: string;
  // Clears the dirty flag after an in-place save that keeps the panel open.
  markClean: () => void;
}

const Frame = createContext<FrameContext | null>(null);

const focusable =
  'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface PanelFrameProps {
  children: ReactNode;
  // Parameters the panel owns, removed from the URL when it closes.
  drop?: string[];
  kind: "drawer" | "modal" | "work";
  // Only for `kind: "work"`: a step bar rendered under the title.
  steps?: ReactNode;
  title: string;
}

// The open panel, modal or work popup: scrim, dialog, close button, Escape,
// focus. Used through `Panel`, `Modal` and `WorkPopup`; do not render it
// directly.
//
// Closing is a plain link to the same URL without `?panel=`. With JavaScript it
// hides the panel at once and then navigates, so closing feels as instant as
// v9's even though the server has to render the page again.
export function PanelFrame({ children, drop, kind, steps, title }: PanelFrameProps) {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const searchString = search.toString();
  const href = closePanelHref(pathname, searchString, drop);

  // The panel's identity is the `panel` param value. A different panel (or the
  // panel closing) must not inherit a stale dirty or confirm state from the
  // previous URL, but other parameters (a pager link, `?step=`, a
  // Toast-stripped `?notice=`) must not touch it. When the panel is being
  // closed, leave `closing` alone so the frame stays hidden through the
  // transition instead of flashing back open.
  const panel = search.get("panel");
  const prevPanel = useRef(panel);
  useEffect(() => {
    if (prevPanel.current === panel) return;
    prevPanel.current = panel;
    setDirty(false);
    setConfirmDiscard(false);
    if (panel !== null) setClosing(false);
  }, [panel]);

  const close = useCallback(() => {
    setClosing(true);
    router.replace(href, { scroll: false });
  }, [href, router]);

  // Escape, the close button and the scrim close at once unless a field changed
  // since the panel opened; then they ask first.
  const requestClose = useCallback(() => {
    if (dirty) setConfirmDiscard(true);
    else close();
  }, [dirty, close]);

  // Clears the dirty flag after an in-place save that keeps the panel open.
  // Exposed to the shared save pattern through `usePanelSaved()`.
  const markClean = useCallback(() => setDirty(false), []);

  // The key handler lives for the panel's whole life; it must not be rebuilt
  // (and focus moved again) each time the URL under it changes.
  const closeRef = useRef(requestClose);
  useEffect(() => {
    closeRef.current = requestClose;
  }, [requestClose]);

  // Whether the "Discard your changes?" confirm is open, as a ref so the Escape
  // handler can let the native dialog handle its own cancel.
  const confirmOpenRef = useRef(false);
  useEffect(() => {
    confirmOpenRef.current = confirmDiscard;
  }, [confirmDiscard]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const returnTo = takeOpener() ?? (document.activeElement as HTMLElement | null);

    // First field if there is one, else the dialog itself, so a screen reader
    // starts at the title and Tab goes to the first control.
    const first = [...element.querySelectorAll<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])',
    )].find((item) => item.offsetParent !== null);
    (first ?? element).focus();

    function onKeyDown(event: KeyboardEvent) {
      if (!element) return;
      // While the "Discard your changes?" dialog is open it owns focus and its
      // own Escape; leave the panel's key handling alone.
      if (confirmOpenRef.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      // Keep Tab inside the dialog.
      const items = [...element.querySelectorAll<HTMLElement>(focusable)].filter((item) => item.offsetParent !== null);
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === firstItem || active === element)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (returnTo?.isConnected) returnTo.focus();
    };
  }, []);

  // A changed field marks the panel dirty. The flag clears when the frame
  // unmounts (a successful submit closes the panel) or when the save pattern
  // calls `usePanelSaved()` after an in-place save that keeps the panel open.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const markDirty = (event: Event) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement
      ) {
        setDirty(true);
      }
    };
    element.addEventListener("input", markDirty);
    element.addEventListener("change", markDirty);
    return () => {
      element.removeEventListener("input", markDirty);
      element.removeEventListener("change", markDirty);
    };
  }, []);

  // When the confirm dialog closes without discarding, hand focus back inside
  // the panel. The scrim close was focused to open it, which would otherwise
  // leave Tab able to walk into the page behind.
  useEffect(() => {
    if (confirmDiscard) return;
    const element = dialog.current;
    if (!element) return;
    const active = document.activeElement;
    if (active && element.contains(active)) return;
    const first = [...element.querySelectorAll<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])',
    )].find((item) => item.offsetParent !== null);
    (first ?? element).focus();
  }, [confirmDiscard]);

  if (closing) return null;

  const onClose = (event: React.MouseEvent) => {
    event.preventDefault();
    requestClose();
  };

  const discard = () => {
    setConfirmDiscard(false);
    close();
  };

  const closeButton = (
    <a aria-label="Close" className="x" href={href} onClick={onClose}>
      <svg aria-hidden="true" className="icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </a>
  );

  const scrimClass = kind === "modal" ? "scrim scrim--modal" : kind === "work" ? "scrim scrim--work" : "scrim";
  const layerClass = kind === "modal" ? "modal" : kind === "work" ? "work" : "drawer";

  return (
    <Frame.Provider value={{ close: requestClose, href, markClean }}>
      <div className={scrimClass}>
        {/* The backdrop is a link, so a click outside closes it and it still works without scripting. */}
        <a aria-hidden="true" className="scrim__close" href={href} onClick={onClose} tabIndex={-1} />
        <div
          aria-labelledby={titleId}
          aria-modal="true"
          className={layerClass}
          ref={dialog}
          role="dialog"
          tabIndex={-1}
        >
          {kind === "modal" ? (
            <h2 className="panel-title" id={titleId}>
              {title}
            </h2>
          ) : (
            <div className="dh">
              <h2 className="panel-title" id={titleId}>
                {title}
              </h2>
              {closeButton}
            </div>
          )}
          {kind === "work" && steps ? <div className="work__steps">{steps}</div> : null}
          {kind === "work" ? <div className="work__body">{children}</div> : children}
        </div>
      </div>
      <Dialog onOpenChange={setConfirmDiscard} open={confirmDiscard} title="Discard your changes?">
        <div className="form-actions">
          <Button onClick={() => setConfirmDiscard(false)} variant="secondary">
            Keep editing
          </Button>
          <Button onClick={discard} variant="danger">
            Discard
          </Button>
        </div>
      </Dialog>
    </Frame.Provider>
  );
}

const noop = () => {};

// The hook the shared save pattern uses to clear the dirty flag after an
// in-place save that keeps the panel open (a save returning a success notice).
// Call it when a save succeeds; outside a panel it is a no-op, so the pattern
// can call it unconditionally.
export function usePanelSaved(): () => void {
  const frame = useContext(Frame);
  return frame?.markClean ?? noop;
}

// A button that closes the panel it sits in ("Not yet", "Cancel").
export function PanelClose({ children, className = "button button--secondary" }: { children: ReactNode; className?: string }) {
  const frame = useContext(Frame);
  return (
    <a
      className={className}
      href={frame?.href ?? "#"}
      onClick={(event) => {
        event.preventDefault();
        frame?.close();
      }}
    >
      {children}
    </a>
  );
}
