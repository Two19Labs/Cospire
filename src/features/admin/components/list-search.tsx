import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";

import styles from "./list-search.module.css";

// v9's search bar above a list. A plain GET form, so the result is an address
// that can be shared or reloaded and nothing needs JavaScript. `hidden` carries
// the other filters through a search; `chips` are links, the current one marked.

export function ListSearch({
  action,
  children,
  chips,
  clearHref,
  defaultValue = "",
  hidden = {},
  label,
  name = "q",
  placeholder,
}: {
  action: string;
  // Anything else that belongs in the bar, drawn after the chips.
  children?: ReactNode;
  chips?: { current: boolean; href: string; label: string }[];
  clearHref?: string;
  defaultValue?: string;
  hidden?: Record<string, string>;
  label: string;
  name?: string;
  placeholder: string;
}): ReactNode {
  return (
    <div className={styles.bar}>
      <form action={action} className={styles.search} method="get" role="search">
        {Object.entries(hidden).map(([key, value]) => (
          <input key={key} name={key} type="hidden" value={value} />
        ))}
        <Icon name="search" />
        <input aria-label={label} defaultValue={defaultValue} name={name} placeholder={placeholder} type="search" />
      </form>
      {chips ? (
        <nav aria-label="Filter" className={styles.chips}>
          {chips.map((chip) => (
            <Link aria-current={chip.current ? "true" : undefined} href={chip.href} key={chip.label}>
              {chip.label}
            </Link>
          ))}
        </nav>
      ) : null}
      {children}
      {defaultValue && clearHref ? <Link className="title-link" href={clearHref}>Clear</Link> : null}
    </div>
  );
}
