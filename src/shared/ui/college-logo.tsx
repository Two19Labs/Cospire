import { collegeKey } from "./college-key";
import styles from "./college-logo.module.css";

// A logo beside its text: spread onto the wrapper's `style`.
export const withLogo = { alignItems: "center", display: "flex", gap: "0.625rem" } as const;

const PX = { lg: 40, sm: 28, xl: 48 } as const;

function initials(title: string): string {
  return title
    .split(/\s+/)
    .filter((word) => /^[\p{L}\p{N}]/u.test(word))
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

/** v9's colDot: the course's own logo (`src`), else the college's by name, else initials. */
export function CollegeLogo({ size = "sm", src, title }: { size?: keyof typeof PX; src?: string | null; title: string }) {
  const key = collegeKey(title);
  const image = src || (key ? `/logos/${key}.png` : null);
  return (
    <span aria-hidden="true" className={`${styles.badge} ${styles[size]}`} title={title}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small badge, nothing to optimise
        <img alt="" height={PX[size]} src={image} width={PX[size]} />
      ) : (
        initials(title)
      )}
    </span>
  );
}
