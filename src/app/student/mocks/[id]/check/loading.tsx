import Image from "next/image";

import { Skeleton, SkeletonLines } from "@/features/auth/components/shell-skeleton";
import styles from "@/features/test-engine/components/exam.module.css";

// The set-up check while it loads: the exam's ink bar and its one card, with
// the camera picture's place held.
export default function Loading() {
  return (
    <div aria-busy="true" className={styles.exam}>
      <header className={styles.top}>
        <Image alt="" className={styles.logo} height={57} priority src="/cospire-wordmark.png" width={158} />
        <span className={styles.title}>Opening the set-up check…</span>
      </header>
      <main aria-hidden="true" className={styles.centre}>
        <section className={styles.card}>
          <Skeleton className="skeleton--title" width="50%" />
          <div className={styles.preview} />
          <SkeletonLines count={4} />
        </section>
      </main>
    </div>
  );
}
