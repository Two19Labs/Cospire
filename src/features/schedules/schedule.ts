// A course's schedule: optional guidance, as a pasted table, a file, or both.
// Pure, so the form, the action and the tests share it.

import { imageType } from "@/features/curriculum/course-logo";
import { startsLikePdf } from "@/features/documents/document-input";

export const scheduleBucket = "course-schedules";
export const scheduleFileMaxBytes = 10 * 1024 * 1024;
export const scheduleTextMaxLength = 20000;
export const scheduleFileTypes: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const scheduleErrors = {
  "schedule-empty": "Paste a table or choose a file first.",
  "schedule-failed": "The schedule could not be saved. Nothing changed.",
  "schedule-file-big": "That file is too big. Use one of up to 10 MB.",
  "schedule-file-kind": "That kind of file will not work. Use a PDF, PNG, JPEG or WebP.",
  "schedule-long": "That table is too long. Put it up as a file instead.",
  "schedule-upload": "The file could not be uploaded. Nothing changed. Try again.",
} as const;

export const scheduleNotices = { "schedule-removed": "Schedule removed.", "schedule-saved": "Schedule saved." };

export interface CourseSchedule {
  fileName: string | null;
  filePath: string | null;
  tableText: string | null;
}

export function checkScheduleFile(file: { size: number; type: string }): keyof typeof scheduleErrors | null {
  if (!Object.hasOwn(scheduleFileTypes, file.type)) return "schedule-file-kind";
  return file.size > scheduleFileMaxBytes ? "schedule-file-big" : null;
}

export function isWhatItClaims(type: string, head: Uint8Array): boolean {
  return type === "application/pdf" ? startsLikePdf(new TextDecoder().decode(head)) : imageType(head) === type;
}

const pathPattern = /^org\/(\d+)\/course\/(\d+)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|png|jpg|webp)$/;

export function isSchedulePath(path: string, orgId: number, courseId: number): boolean {
  const match = pathPattern.exec(path);
  return match !== null && match[1] === String(orgId) && match[2] === String(courseId);
}

// Cells copied from Excel or Google Sheets: tabs between cells, and quotes
// round a cell that holds a line break. A bar works between cells too, for
// somebody typing on a phone, which has no tab key.
export function parseScheduleTable(text: string): string[][] {
  const tabs = text.includes("\t");
  const separator = tabs ? "\t" : "|";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  const source = text.replace(/\r\n?/g, "\n");
  for (let at = 0; at < source.length; at++) {
    const character = source[at];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (source[at + 1] === '"') {
        cell += '"';
        at++;
      } else quoted = false;
      // Only a quote that is closed again opens a quoted cell: a stray one is text.
    } else if (tabs && character === '"' && cell === "" && /^"(?:[^"]|"")*"(?=\t|\n|$)/.test(source.slice(at))) quoted = true;
    else if (character === separator) endCell();
    else if (character === "\n") endRow();
    else cell += character;
  }
  endRow();
  const width = Math.max(0, ...rows.map((cells) => cells.length));
  return rows.map((cells) => [...cells, ...Array<string>(width - cells.length).fill("")]);
}
