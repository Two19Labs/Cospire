// Pure rules for the class materials shown beside a recording in the subject
// study screen: which files and practice belong to a module, and which class
// recording a module item links back to. Kept out of `queries/` because that
// is `server-only` and unreachable from a unit test.

import type { CurriculumItemType } from "../curriculum";

export interface ClassItem {
  id: number;
  title: string;
  type: CurriculumItemType;
}

export interface SubjectClass<T extends ClassItem = ClassItem> {
  // The module's documents and readings, in module order.
  files: T[];
  // The module's tests, in module order. The database hides drafts.
  practice: T[];
  // On a document, reading or test: the nearest recording before it, else the
  // first recording in the module. Null on a recording itself or when the
  // module has no recording.
  recording: T | null;
}

const fileTypes: readonly CurriculumItemType[] = ["document", "text"];

// What belongs to `selected` inside one module. Null when the item is not in a
// module (subject-level items keep today's page).
export function subjectClass<T extends ClassItem>(
  selected: T,
  moduleItems: readonly T[] | null,
): SubjectClass<T> | null {
  if (!moduleItems) return null;
  const index = moduleItems.findIndex((item) => item.id === selected.id);
  if (index < 0) return null;

  const others = moduleItems.filter((item) => item.id !== selected.id);
  const recording =
    selected.type === "video"
      ? null
      : (moduleItems
          .slice(0, index)
          .reverse()
          .find((item) => item.type === "video") ??
        moduleItems.find((item) => item.type === "video") ??
        null);

  return {
    files: others.filter((item) => fileTypes.includes(item.type)),
    practice: others.filter((item) => item.type === "test"),
    recording,
  };
}
