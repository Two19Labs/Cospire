import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";

import { itemTypeLabels } from "../curriculum";

import { NavPending } from "./study-layout";
import type { ClassItem } from "./subject-class";
import styles from "./subject-player.module.css";
import { subjectItemHref } from "./subject-sequence";
import { typeIcon } from "./subject-sidebar";

function MaterialList({
  complete,
  courseId,
  heading,
  items,
  subjectId,
}: {
  complete: Set<number>;
  courseId: number;
  heading: string;
  items: ClassItem[];
  subjectId: number;
}) {
  if (items.length === 0) return null;
  return (
    <section className={styles.classSection}>
      <h3 className={styles.classHeading}>{heading}</h3>
      <ul className={styles.classRows}>
        {items.map((item) => (
          <li key={item.id}>
            <Link
              className={`${styles.item} ${styles.classRow}`}
              href={subjectItemHref(courseId, subjectId, item.id)}
            >
              <span aria-hidden="true" className={`typ ${styles.typeIcon}`}>
                <Icon name={typeIcon[item.type]} />
              </span>
              <span className={styles.itemTitle}>
                <span className="sr-only">{itemTypeLabels[item.type]}: </span>
                {item.title}
              </span>
              {complete.has(item.id) ? (
                <span className={`pill moss ${styles.donePill}`}>Done</span>
              ) : null}
              <NavPending />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Below a recording: the module's files and practice, each only when it has
// something. Rows open the item in the same player.
export function ClassMaterials({
  complete,
  courseId,
  files,
  practice,
  subjectId,
}: {
  complete: Set<number>;
  courseId: number;
  files: ClassItem[];
  practice: ClassItem[];
  subjectId: number;
}) {
  if (files.length === 0 && practice.length === 0) return null;
  return (
    <div className={styles.classMaterials}>
      <MaterialList
        complete={complete}
        courseId={courseId}
        heading="Files for this class"
        items={files}
        subjectId={subjectId}
      />
      <MaterialList
        complete={complete}
        courseId={courseId}
        heading="Practice"
        items={practice}
        subjectId={subjectId}
      />
    </div>
  );
}

// One quiet link from a module's document, reading or test back to its class
// recording.
export function WatchClassLink({
  courseId,
  recording,
  subjectId,
}: {
  courseId: number;
  recording: ClassItem | null | undefined;
  subjectId: number;
}) {
  if (!recording) return null;
  return (
    <Link
      className={styles.watchClass}
      href={subjectItemHref(courseId, subjectId, recording.id)}
    >
      <Icon name="video" />
      Watch the class
      <NavPending />
    </Link>
  );
}
