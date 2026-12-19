"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { openPanelHref } from "./panel-href";

// What the admin clicked to open a panel, so the panel can hand focus back to
// it when it closes. Module state, not React state: the link and the panel are
// different components and the panel mounts after a server render.
let opener: HTMLElement | null = null;

export function takeOpener(): HTMLElement | null {
  const element = opener;
  opener = null;
  return element;
}

export interface PanelLinkProps {
  children: ReactNode;
  className?: string;
  // Extra URL parameters the panel needs (`{ section: 3 }`).
  extra?: Record<string, string | number>;
  // "drawer" (default) slides in from the right; "modal" is the centred
  // dialog; "work" is the large centred popup.
  kind?: "drawer" | "modal" | "work";
  // The panel's `name`.
  name: string;
  // The panel's title, shown at once while the server renders the real panel.
  title: string;
}

// A link that opens a Panel or Modal.
//
// It is a real link to `?panel=<name>`, so it works without JavaScript and can
// be shared. With JavaScript it builds the href from the CURRENT URL (which
// the tabs keep up to date), so opening a panel never changes the tab, and it
// shows the panel's frame immediately: the panel's content is rendered by the
// server, which takes a moment, and an empty click reads as a dead button.
export function PanelLink({ children, className, extra, kind = "drawer", name, title }: PanelLinkProps) {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const href = openPanelHref(pathname, search.toString(), name, extra);

  return (
    <>
      <Link
        className={className}
        href={href}
        onClick={(event) => {
          // Let the browser handle open-in-new-tab and friends.
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          opener = event.currentTarget;
          startTransition(() => router.push(href, { scroll: false }));
        }}
        scroll={false}
      >
        {children}
      </Link>
      {pending ? createPortal(<PanelShell kind={kind} title={title} />, document.body) : null}
    </>
  );
}

function PanelShell({ kind, title }: { kind: "drawer" | "modal" | "work"; title: string }) {
  const body = (
    <>
      <h2 className="panel-title">{title}</h2>
      <div aria-busy="true" className="panel-shell" role="status">
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton panel-shell__short" />
        <span className="visually-hidden">Loading</span>
      </div>
    </>
  );
  if (kind === "modal") {
    return (
      <div className="scrim scrim--modal">
        <div className="modal">{body}</div>
      </div>
    );
  }
  if (kind === "work") {
    return (
      <div className="scrim scrim--work">
        <div className="work">
          <div className="dh">
            <h2 className="panel-title">{title}</h2>
          </div>
          <div className="work__body">
            <div aria-busy="true" className="panel-shell" role="status">
              <span className="skeleton" />
              <span className="skeleton" />
              <span className="skeleton panel-shell__short" />
              <span className="visually-hidden">Loading</span>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="scrim">
      <aside className="drawer">{body}</aside>
    </div>
  );
}
