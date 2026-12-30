"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import styles from "./result.module.css";

// Which attempt of this mock is on screen. Plain links in a <details>, so it
// works by keyboard; the tab (and a topic test's way back) is carried over.
export function AttemptPicker({ current, options }: { current: number; options: { id: number; label: string }[] }) {
  const search = useSearchParams();
  const keep = new URLSearchParams();
  for (const key of ["tab", "returnTo"]) {
    const value = search.get(key);
    if (value) keep.set(key, value);
  }
  const query = keep.size ? `?${keep}` : "";
  return (
    <details className={styles.picker}>
      <summary className="button button--secondary button--compact">
        {options.find((option) => option.id === current)?.label} <span aria-hidden="true">▾</span>
      </summary>
      <ul>
        {options.map((option) => (
          <li key={option.id}>
            <Link aria-current={option.id === current ? "page" : undefined} href={`/student/attempts/${option.id}${query}`}>
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
