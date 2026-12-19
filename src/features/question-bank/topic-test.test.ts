import { describe, expect, it } from "vitest";

import {
  defaultTopicTestSettings,
  mergeTopicTestSections,
  topicTestDurationMinutes,
  topicTestMaxAttempts,
  topicTestSectionTitle,
  topicTestSettingsReady,
} from "./topic-test";

describe("topic test defaults", () => {
  it("is unproctored, untimed in the UI (1440 min server maximum), retakes allowed", () => {
    const settings = defaultTopicTestSettings("  Time and   Work  ");
    expect(settings).toEqual({
      allowMobile: true,
      durationMinutes: "1440",
      instructions: "",
      maxAttempts: "100",
      negativeMarking: "0.33",
      negativeTypes: ["mcq", "mcq_multi"],
      proctoring: false,
      sectionMinutes: {},
      sectional: false,
      title: "Time and Work",
    });
    expect(topicTestDurationMinutes).toBe(1440);
    expect(topicTestMaxAttempts).toBe(100);
  });

  it("falls back to a title and cuts long names to 160 characters", () => {
    expect(defaultTopicTestSettings("   ").title).toBe("Topic test");
    expect(defaultTopicTestSettings("A".repeat(200)).title.length).toBe(160);
  });

  it("only needs a non-empty title of at most 160 characters", () => {
    expect(topicTestSettingsReady(defaultTopicTestSettings("Fractions"))).toBe(true);
    expect(topicTestSettingsReady({ ...defaultTopicTestSettings("Fractions"), title: "   " })).toBe(false);
    expect(topicTestSettingsReady({ ...defaultTopicTestSettings("Fractions"), title: "A".repeat(161) })).toBe(false);
  });
});

describe("mergeTopicTestSections", () => {
  const section = (overrides: Partial<Parameters<typeof mergeTopicTestSections>[0][number]>) => ({
    answerableCount: 2,
    durationMinutes: null as number | null,
    id: 1,
    marks: null as number | null,
    paperIds: [10, 11, 12],
    questionIds: [10, 11],
    setCount: 1,
    title: "Quant",
    ...overrides,
  });

  it("leaves one untimed section as it is", () => {
    const one = section({ title: "Quant" });
    expect(mergeTopicTestSections([one])).toEqual([one]);
  });

  it("makes a single section untimed", () => {
    expect(mergeTopicTestSections([section({ durationMinutes: 30 })])[0].durationMinutes).toBeNull();
  });

  it("merges several sections into one untimed section in paper order", () => {
    const merged = mergeTopicTestSections([
      section({ id: 1, marks: 1, paperIds: [10, 11], questionIds: [10], answerableCount: 1, setCount: 1, title: " DI ", durationMinutes: 20 }),
      section({ id: 2, marks: 1, paperIds: [20, 21], questionIds: [20, 21], answerableCount: 2, setCount: 0, title: "Quant", durationMinutes: 15 }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toEqual({
      answerableCount: 3,
      durationMinutes: null,
      id: 1,
      marks: 1,
      paperIds: [10, 11, 20, 21],
      questionIds: [10, 20, 21],
      setCount: 1,
      title: "DI",
    });
  });

  it("drops section marks when they differed and names an untitled section", () => {
    const merged = mergeTopicTestSections([
      section({ id: 1, marks: 1, title: " " }),
      section({ id: 2, marks: 2, title: "" }),
    ]);
    expect(merged[0].marks).toBeNull();
    expect(merged[0].title).toBe(topicTestSectionTitle);
    expect(mergeTopicTestSections([])).toEqual([]);
  });
});
