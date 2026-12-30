import { describe, expect, it } from "vitest";

import type { PaperData } from "./paper-import";
import { closestName, mergeSentence, newTopics, withTopic } from "./topic-names";

describe("closestName", () => {
  const bank = ["Pie charts", "Percentages", "Time, speed and distance", "Puzzles (seating)", "Quantitative Aptitude"];

  it.each([
    ["pie chart", "Pie charts"],
    ["Puzzles", "Puzzles (seating)"],
    ["Percentges", "Percentages"],
    ["Time and distance", "Time, speed and distance"],
    ["QA", "Quantitative Aptitude"],
  ])("reads %s as %s", (name, expected) => {
    expect(closestName(name, bank)).toBe(expected);
  });

  it("offers nothing for a name the bank has nothing like", () => {
    expect(closestName("Geometry", bank)).toBeNull();
    expect(closestName("", bank)).toBeNull();
  });
});

describe("mergeSentence", () => {
  const topics = [
    { questions: 5, topic: "Pie chart" },
    { questions: 20, topic: "Pie charts" },
    { questions: 2, topic: "Tables" },
  ];

  it("adds up the ticked topics", () => {
    expect(mergeSentence(topics, ["Pie chart", "Pie charts"], "Pie charts")).toBe("Pie chart (5) and Pie charts (20) become Pie charts (25)");
  });

  it("counts a topic that already has the kept name", () => {
    expect(mergeSentence(topics, ["Pie chart"], "  Pie   charts ")).toBe("Pie chart (5) and Pie charts (20) become Pie charts (25)");
  });

  it("reads as a rename when the name is new", () => {
    expect(mergeSentence(topics, ["Tables"], "Data tables")).toBe("Tables (2) becomes Data tables (2)");
  });
});

describe("an import's new topics", () => {
  const item = (position: number, topic: string, parsed = {}) => ({ position, status: "pending_review", parsed: { sectionName: "DI", topic, parentPosition: null, type: "mcq", ...parsed } });
  const data = {
    bankTopics: [{ listed: 20, questions: 20, sectionId: 1, topic: "Pie charts" }],
    items: [item(0, "Pie chart"), item(1, "Pie chart"), item(2, "Pie charts")],
    sections: [{ id: 1, name: "DI" }],
  } as unknown as PaperData;

  it("lists each once with the closest one, and uses it on every question", () => {
    const [found, ...rest] = newTopics(data);
    expect(rest).toEqual([]);
    expect(found).toMatchObject({ closest: "Pie charts", questions: 2, topic: "Pie chart" });
    expect(newTopics(withTopic(data, found, "Pie charts"))).toEqual([]);
  });

  it("keeps the choice for a question that comes back from the bank's copy", () => {
    const linked = { ...data, items: data.items.map((entry) => (entry.position === 0 ? { ...entry, decision: { kind: "link", questionId: 9 } } : entry)) } as unknown as PaperData;
    const [found] = newTopics(linked);
    expect(found.questions).toBe(1);
    const chosen = withTopic(linked, found, "Pie charts");
    expect(newTopics({ ...chosen, items: chosen.items.map((entry) => ({ ...entry, decision: undefined })) } as PaperData)).toEqual([]);
  });

  it("puts a sub-question in its set's section and does not count the passage", () => {
    const set = { ...data, items: [item(0, "Tables", { type: "di_stimulus" }), item(1, "Tables", { parentPosition: 0, sectionName: "Other" })] } as unknown as PaperData;
    expect(newTopics(set)).toMatchObject([{ questions: 1, section: "DI", topic: "Tables" }]);
  });

  it("stops asking about a topic the admin keeps", () => {
    expect(newTopics({ ...data, keptTopics: [newTopics(data)[0].key] })).toEqual([]);
  });
});
