"use client";

import Link from "next/link";
import { createContext, Fragment, useContext, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import type { AppRole } from "../types";

import { Icon, type IconName } from "./icon";
import { isRailCollapsed, railCookie } from "@/shared/ui/rail";

// The left rail's navigation, as prototype v9 draws it: grouped items under
// small group labels, each with an icon, the current one drawn as a tab that
// merges into the page canvas, and an optional count on the right.
//
// A Client Component for `usePathname`, to know which item is current, and for
// the collapse button. Both render on the server too, so the HTML the browser
// receives already has the right item marked and the right width; nothing here
// needs JavaScript to look right. The links are plain anchors.
//
// Menus follow v9's `NAV` and keep this repository's real routes. Two entries
// point at screens another branch is still building (`/mentor/students` and the
// `/mentor/reports` list); they are listed because the Client approved them.

interface NavItem {
  // Other path prefixes that should light this item: a screen reached from it
  // that has no entry of its own (`/admin/delete` is opened from a course).
  also?: string[];
  // Root items match exactly. Without that, "/admin" prefix-matches
  // "/admin/users" and two items light up at once.
  exact?: boolean;
  href: string;
  icon: IconName;
  label: string;
  // Shown only to a student holding an ARS grant, decided by the caller.
  needsArs?: boolean;
  // Drawn in the rail's foot, under the spacer, instead of with the rest.
  pinned?: boolean;
}

interface NavGroup {
  items: NavItem[];
  // The small label above the items. Left out for a lone first item (Inbox,
  // Home), which v9 draws without one.
  title?: string;
}

const navByRole: Record<AppRole, NavGroup[]> = {
  admin: [
    { items: [{ href: "/admin", icon: "inbox", label: "Inbox", exact: true }] },
    {
      title: "Content",
      items: [
        { href: "/admin/courses", icon: "book", label: "Courses", also: ["/admin/delete"] },
        { href: "/admin/modules", icon: "layers", label: "Modules" },
        { href: "/admin/videos", icon: "video", label: "Videos" },
        { href: "/admin/documents", icon: "file", label: "Documents" },
      ],
    },
    {
      title: "Assessment",
      items: [
        { href: "/admin/questions", icon: "question", label: "Question bank" },
        { href: "/admin/mocks", icon: "clock", label: "Mock tests" },
      ],
    },
    {
      title: "Admissions",
      items: [
        { href: "/admin/ars", icon: "checklist", label: "ARS processes" },
        { href: "/admin/ars-submissions", icon: "inbox", label: "Submissions" },
        { href: "/admin/report-templates", icon: "report", label: "Report templates" },
      ],
    },
    {
      title: "People",
      items: [
        { href: "/admin/users", icon: "users", label: "Users" },
        { href: "/admin/activity", icon: "activity", label: "Activity log" },
        { href: "/admin/support", icon: "flag", label: "Help and reports" },
      ],
    },
    { title: "Insights", items: [{ href: "/admin/analytics", icon: "chart", label: "Analytics" }] },
  ],
  mentor: [
    {
      items: [
        { href: "/mentor", icon: "inbox", label: "Inbox", exact: true, also: ["/mentor/ars"] },
        { href: "/mentor/students", icon: "users", label: "My students", also: ["/mentor/analytics"] },
        { href: "/mentor/reports", icon: "report", label: "Readiness reports" },
        { href: "/mentor/questions", icon: "question", label: "Question bank" },
      ],
    },
    { items: [{ href: "/mentor/help", icon: "help", label: "Help", pinned: true }] },
  ],
  student: [
    // Mock tests, Analytics and Documents have no entry of their own (the
    // Client, 2026-12-30): mocks are sat from a course, and all three open from
    // Home's Practice and Resources cards.
    { items: [{ href: "/student", icon: "home", label: "Home", exact: true, also: ["/student/analytics", "/student/documents"] }] },
    {
      title: "Learn",
      items: [
        { href: "/student/programmes", icon: "book", label: "My courses", also: ["/student/mocks", "/student/attempts"] },
        { href: "/student/explore", icon: "compass", label: "Explore courses" },
      ],
    },
    {
      title: "Admissions",
      items: [{ href: "/student/ars", icon: "checklist", label: "Application readiness", needsArs: true }],
    },
    { items: [{ href: "/student/help", icon: "help", label: "Help", pinned: true }] },
  ],
};

function isActive(item: NavItem, pathname: string): boolean {
  const under = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const own = item.exact ? pathname === item.href : under(item.href);
  return own || (item.also ?? []).some(under);
}

const railListeners = new Set<() => void>();

function subscribeRail(listener: () => void) {
  railListeners.add(listener);
  return () => {
    railListeners.delete(listener);
  };
}

function readRailCookie(): string | undefined {
  return document.cookie.match(new RegExp(`(?:^|; )${railCookie}=([^;]*)`))?.[1];
}

const RailContext = createContext(false);

// The `.app-shell` element, carrying the rail's state. `saved` is the cookie as
// the server read it; in the browser the cookie itself wins, because a
// prefetched loading screen can carry the choice from before the last click.
export function RailShell({ children, saved }: { children: ReactNode; saved?: string }) {
  const pathname = usePathname() ?? "";
  const choice = useSyncExternalStore(subscribeRail, readRailCookie, () => saved);
  const collapsed = isRailCollapsed(choice, pathname);

  return (
    <RailContext.Provider value={collapsed}>
      <div className="app-shell" data-rail={collapsed ? "collapsed" : "expanded"}>
        {children}
      </div>
    </RailContext.Provider>
  );
}

export function RailToggle() {
  const collapsed = useContext(RailContext);
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <button
      aria-label={label}
      className="app-rail-toggle"
      onClick={() => {
        document.cookie = `${railCookie}=${collapsed ? "expanded" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
        railListeners.forEach((listener) => listener());
      }}
      title={label}
      type="button"
    >
      <Icon name="sidebar" />
    </button>
  );
}

// `hasArs`: the Application readiness entry shows only for a student holding an
// ARS grant, decided by the caller from what the student's own session can read.
// `counts`: an optional number per item, keyed by href, drawn as a small badge
// on the right (the Inbox numbers). Nothing supplies it yet.
export function AppNav({
  counts,
  hasArs = false,
  pinned = false,
  role,
}: {
  counts?: Partial<Record<string, number>>;
  hasArs?: boolean;
  pinned?: boolean;
  role: AppRole;
}) {
  const pathname = usePathname() ?? "";
  const collapsed = useContext(RailContext);

  return (
    <nav aria-label={pinned ? "Support" : "Sections"} className="app-nav">
      {navByRole[role].map((group, index) => {
        const items = group.items.filter(
          // The main list also carries the pinned items, shown on a phone only.
          (item) => (!pinned || item.pinned) && (!item.needsArs || hasArs),
        );
        if (items.length === 0) return null;
        return (
          <Fragment key={group.title ?? index}>
            {pinned || !group.title ? null : <p className="app-nav__group">{group.title}</p>}
            {items.map((item) => {
              const active = isActive(item, pathname);
              const count = counts?.[item.href];

              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className={`app-nav__link${active ? " app-nav__link--active" : ""}${item.pinned && !pinned ? " app-nav__link--phone" : ""}`}
                  href={item.href}
                  key={item.href}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon name={item.icon} />
                  <span className="app-nav__label">{item.label}</span>
                  {count ? <span className="app-nav__count">{count}</span> : null}
                </Link>
              );
            })}
          </Fragment>
        );
      })}
    </nav>
  );
}

// The icon beside a menu page's own heading, the same one as in the rail. Only
// the pages the rail opens have one; Home greets by name instead.
export function PageIcon({ role }: { role: AppRole }) {
  const path = usePathname().replace(/\/(new|bulk)$/, "");
  const item = navByRole[role].flatMap((group) => group.items).find(({ href }) => href === path && href !== "/student");
  return item ? (
    <span aria-hidden="true" className="page-intro__icon">
      <Icon name={item.icon} />
    </span>
  ) : null;
}
