import type { PaperSettings } from "./paper-import";

// A module's topic test is a `mocks` row flagged `is_topic_test` (owner,
// 2026-12-19): unproctored, one section, retakes allowed, no visible timer.
// Students see it as Practice. The server-authoritative timer stays on
// `mocks.duration_minutes`: this file sends the 1440-minute maximum and the
// database (`private.set_practice_clock`) stores ten years instead.

export const topicTestDurationMinutes = 1440;
export const topicTestMaxAttempts = 100;
export const topicTestNegativeMarking = "0.33";
export const topicTestNegativeMarkingTypes = ["mcq", "mcq_multi"] as const;
export const topicTestSectionTitle = "All questions";

const titleMaxLength = 160;

function cleanTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ").slice(0, titleMaxLength);
}

export function defaultTopicTestSettings(title: string): PaperSettings {
  return {
    allowMobile: true,
    durationMinutes: String(topicTestDurationMinutes),
    instructions: "",
    maxAttempts: String(topicTestMaxAttempts),
    negativeMarking: topicTestNegativeMarking,
    negativeTypes: [...topicTestNegativeMarkingTypes],
    proctoring: false,
    sectionMinutes: {},
    sectional: false,
    title: cleanTitle(title) || "Topic test",
  };
}

export function topicTestSettingsReady(settings: PaperSettings): boolean {
  const title = settings.title.trim();
  return title.length > 0 && title.length <= titleMaxLength;
}

export interface TopicTestEditableSection {
  answerableCount: number;
  durationMinutes: number | null;
  id: number;
  marks: number | null;
  paperIds: number[];
  questionIds: number[];
  setCount: number;
  title: string;
}

// A topic test has ONE untimed section. The editor is the ordinary mock
// editor, so if an older row ever has more than one section, every question
// is merged in paper order into the first one rather than hiding rows.
export function mergeTopicTestSections<T extends TopicTestEditableSection>(sections: T[]): T[] {
  if (sections.length === 0) return [];
  const [first] = sections;
  const title = sections.map((section) => section.title.trim()).find(Boolean) ?? topicTestSectionTitle;
  const sameMarks = sections.every((section) => section.marks === first.marks);
  return [
    {
      ...first,
      answerableCount: sections.reduce((sum, section) => sum + section.answerableCount, 0),
      durationMinutes: null,
      marks: sameMarks ? first.marks : null,
      paperIds: sections.flatMap((section) => section.paperIds),
      questionIds: sections.flatMap((section) => section.questionIds),
      setCount: sections.reduce((sum, section) => sum + section.setCount, 0),
      title,
    },
  ];
}
