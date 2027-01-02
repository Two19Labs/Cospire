import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { logoutAction } from "../actions/logout";
import { studentHasArs } from "../queries/student-has-ars";
import type { AppRole, Profile } from "../types";

import { AppNav, PageIcon, RailShell, RailToggle } from "./app-nav";
import { Icon } from "./icon";
import { ActionBoundary, CollegeLogo, SubmitButton, withLogo } from "@/shared/ui";
import { railCookie } from "@/shared/ui/rail";
import { ReportButton } from "@/features/support/components/report-button";

// The application shell, as prototype v9 draws it: a navy rail on the left with
// grouped navigation and the account at its foot, and a cool-grey canvas on the
// right carrying the page header and the page's cards. There is no top bar.
//
// Every signed-in screen renders through here, so this is the one place the
// layout is decided. Screens pass their own panels as children and know
// nothing about the chrome around them.
//
// The page heading is the <h1> at the top of the canvas, with an optional
// one-line description under it and the page's main actions on the right.
// Panels start at <h2>, so the document keeps one heading order.

export const roleHomes: Record<AppRole, string> = {
  admin: "/admin",
  mentor: "/mentor",
  student: "/student",
};

export function initialOf(
  name: string | null | undefined,
  fallback?: string | null,
): string {
  return (name || fallback || "?").trim().charAt(0).toUpperCase();
}

interface RoleShellProps {
  // The page's main actions -- a create button, a link to a sibling screen --
  // drawn to the right of the heading.
  actions?: ReactNode;
  // A quiet link back to the list a detail screen belongs to.
  back?: { href: string; label: string; prefetch?: boolean };
  children: ReactNode;
  // One sentence under the heading saying what the screen is for.
  description?: ReactNode;
  // A small line above the heading, such as the breadcrumbs on an item (v9's
  // "crumbs" above the page title).
  eyebrow?: ReactNode;
  // The heading, when it should read differently from the title.
  heading?: string;
  // A course or process title whose college logo sits left of the heading.
  logoFor?: string;
  // That course's own logo, when it has one.
  logoSrc?: string | null;
  // Optional numbers drawn as badges on rail items, keyed by the item's href
  // (the Inbox counts). Nothing supplies them yet.
  navCounts?: Partial<Record<string, number>>;
  profile: Profile;
  // The screen's name. It is the heading unless `heading` says otherwise.
  title: string;
  // Drawn in place of the <h1>, for a title that can be renamed where it is.
  titleNode?: ReactNode;
}

export async function RoleShell({
  actions,
  back,
  children,
  description,
  eyebrow,
  heading,
  logoFor,
  logoSrc,
  navCounts,
  profile,
  title,
  titleNode,
}: RoleShellProps) {
  // The account's own initial, for the circle. Falls back to the email when a
  // name is somehow blank, so a circle is never empty.
  const initial = initialOf(profile.name, profile.email);
  const hasArs = profile.role === "student" && (await studentHasArs());

  const rail = (await cookies()).get(railCookie)?.value;

  return (
    <RailShell saved={rail}>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <aside className="app-sidebar">
        <Link
          aria-label="Cospire home"
          className="app-brand"
          href={roleHomes[profile.role]}
        >
          <Image alt="" className="app-brand__logo" height={57} priority src="/cospire-wordmark.png" width={158} />
        </Link>
        <RailToggle />

        <AppNav counts={navCounts} hasArs={hasArs} role={profile.role} />

        {/*
          Pushed to the bottom by the spacer, as in the prototype, which ends its
          rail with the account rather than starting with it.

          The prototype's demo "View as" role switcher is deliberately not here:
          it is impersonation, it appears nowhere in Annexure A, and CONTEXT
          records it as prototype scope not to absorb silently.
        */}
        <div className="app-sidebar__spacer" />

        <div className="app-sidebar__foot">
          {profile.role === "admin" ? null : <AppNav pinned role={profile.role} />}

          <div className="app-account">
            <span aria-hidden="true" className={profile.role === "student" ? "app-avatar" : "app-avatar app-avatar--ink"}>
              {initial}
            </span>
            <div className="app-account__who">
              <p className="app-account__name">{profile.name}</p>
              <p className="app-account__email">{profile.email}</p>
            </div>
            <form action={logoutAction}>
              <SubmitButton
                className="app-account__signout"
                compact
                pendingLabel="Signing out…"
                title="Sign out"
                variant="ghost"
              >
                <Icon name="logout" />
                Sign out
              </SubmitButton>
            </form>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <main className="app-content" id="main" tabIndex={-1}>
          <ActionBoundary>
            <div className="app-content__inner">
              {back ? (
                <Link className="back-link" href={back.href} prefetch={back.prefetch}>
                  <Icon name="arrow" />
                  {back.label}
                </Link>
              ) : null}
              <div className="page-intro">
                <div className="page-intro__text">
                  {eyebrow ? <div className="page-intro__eyebrow">{eyebrow}</div> : null}
                  {logoFor ? (
                    <div style={withLogo}>
                      <CollegeLogo size="lg" src={logoSrc} title={logoFor} />
                      {titleNode ?? <h1>{heading ?? title}</h1>}
                    </div>
                  ) : (
                    titleNode ?? (
                      <div className="page-intro__titled">
                        <PageIcon role={profile.role} />
                        <h1>{heading ?? title}</h1>
                      </div>
                    )
                  )}
                  {description ? (
                    <p className="page-intro__lede">{description}</p>
                  ) : null}
                </div>
                {actions ? (
                  <div className="page-intro__actions">{actions}</div>
                ) : null}
              </div>
              {children}
            </div>
          </ActionBoundary>
        </main>
        {/* Students only (D65): the exam window draws its own frame, not this shell. */}
        {profile.role === "student" ? <ReportButton /> : null}
      </div>
    </RailShell>
  );
}
