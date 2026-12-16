import { Icon } from "@/features/auth/components/icon";

import styles from "./import-flow.module.css";

// v9's three-step bar over the paper import. It shows where you are; it is not a
// control, because each step follows from the one before.
const steps = ["Upload the paper", "Read it", "Review and approve"];

export function ImportSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Import steps" className={styles.wiz}>
      {steps.map((label, index) => {
        const number = index + 1;
        return (
          <li
            aria-current={number === current ? "step" : undefined}
            className={number === current ? styles.on : number < current ? styles.dn : undefined}
            key={label}
          >
            <b>{number < current ? <Icon name="check" /> : number}</b>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
