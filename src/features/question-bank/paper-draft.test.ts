import { describe, expect, it } from "vitest";

import {
  draftKey,
  draftLifetime,
  dropPictures,
  makeDraft,
  mergeDraft,
  picturePaths,
  pruneDrafts,
  readDraft,
  writeDraft,
  type DraftStorage,
} from "./paper-draft";
import { defaultPaperSettings, type PaperData, type PaperItem } from "./paper-import";

function memory(): DraftStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

const broken: DraftStorage = {
  getItem: () => { throw new Error("blocked"); },
  key: () => { throw new Error("blocked"); },
  get length(): number { throw new Error("blocked"); },
  removeItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("full"); },
};

function item(position: number, text = "A made-up question"): PaperItem {
  return {
    id: 100 + position,
    label: `Question ${position + 1}`,
    position,
    questionId: null,
    status: "pending_review",
    parsed: {
      accepted: [], body: text, correctOptions: [0], difficulty: "easy", figures: [], images: [], marks: "1", notes: [],
      options: ["one", "two", "three", "four"], parentPosition: null, sectionName: "Sample", solution: text,
      solutionFigures: [], solutionImages: [], source: "", tolerance: "", topic: "Sample", type: "mcq",
    },
  };
}

function paper(items = [item(0), item(1)]): PaperData {
  return {
    bankOptions: {}, bankTexts: {}, batchId: "batch-1", documentName: "Sample paper", imageUrls: {}, items,
    newSections: [], roundName: null, sections: [], topics: [], settings: defaultPaperSettings("Sample paper", []),
  };
}

const place = { userId: "user-1", mode: "mock", step: "settings", question: 1 } as const;

function edited(): PaperData {
  const data = paper();
  return {
    ...data,
    items: [
      { ...data.items[0], checked: true, decision: { kind: "add" }, pictureChecked: true, seen: true, parsed: { ...data.items[0].parsed!, body: "Fixed" } },
      { ...data.items[1], skipped: true },
    ],
    newSections: ["New section"],
    settings: { ...data.settings, title: "Renamed", order: [1, 0] },
    figures: { placed: 0, total: 1, unplaced: [1], paths: { 1: "1/a.png" }, dismissed: [1] },
  };
}

function saved(storage = memory()) {
  expect(writeDraft(storage, makeDraft(edited(), place, 1000))).toBe(true);
  return storage;
}

describe("saved import work", () => {
  it("comes back as it was left", () => {
    const draft = readDraft(saved(), "user-1", "batch-1", 2000)!;
    const merged = mergeDraft(paper(), draft, "mock")!;
    expect(merged.step).toBe("settings");
    expect(merged.data).toEqual({ ...edited(), focus: 1 });
  });

  it("keeps the server's settings and step for another kind of import", () => {
    const merged = mergeDraft(paper(), readDraft(saved(), "user-1", "batch-1", 2000)!, "bank")!;
    expect(merged.step).toBeUndefined();
    expect(merged.data.settings.title).toBe("Sample paper");
    expect(merged.data.items[0].parsed?.body).toBe("Fixed");
  });

  it("never brings back what the server has decided or removed", () => {
    const draft = readDraft(saved(), "user-1", "batch-1", 2000)!;
    const approved: PaperItem = { ...item(0), status: "approved", questionId: 7 };
    expect(mergeDraft(paper([approved, item(1)]), draft, "mock")!.data.items[0]).toEqual(approved);
    expect(mergeDraft(paper([item(1)]), draft, "mock")!.data.items.map((entry) => entry.position)).toEqual([1]);
  });

  it("puts a question back on its own when its set is gone", () => {
    const child = { ...item(1), parsed: { ...item(1).parsed!, parentPosition: 0 } };
    const draft = makeDraft(paper([item(0), child]), place, 1000);
    expect(mergeDraft(paper([item(0), item(1)]), draft, "mock")!.data.items[1].parsed?.parentPosition).toBe(0);
    expect(mergeDraft(paper([item(1)]), draft, "mock")!.data.items[0].parsed?.parentPosition).toBeNull();
  });

  it("is refused when the questions no longer match", () => {
    const draft = readDraft(saved(), "user-1", "batch-1", 2000)!;
    expect(mergeDraft(paper([item(0), { ...item(1), position: 5 }]), draft, "mock")).toBeNull();
    expect(mergeDraft(paper([item(0), item(1), item(2)]), draft, "mock")).toBeNull();
  });

  it("drops an old shape, damaged text and anything over 30 days", () => {
    const key = draftKey("user-1", "batch-1");
    const storage = memory();
    for (const text of ["{", "null", JSON.stringify({ ...makeDraft(paper(), place, 1000), version: 0 }), JSON.stringify({ ...makeDraft(paper(), place, 1000), items: [{}] })]) {
      storage.values.set(key, text);
      expect(readDraft(storage, "user-1", "batch-1", 2000)).toBeNull();
      expect(storage.values.has(key)).toBe(false);
    }
    saved(storage).values.set("something-else", "kept");
    pruneDrafts(storage, 1000 + draftLifetime);
    expect(storage.values.size).toBe(2);
    pruneDrafts(storage, 1001 + draftLifetime);
    expect([...storage.values.keys()]).toEqual(["something-else"]);
  });

  it("is not shown to another user", () => {
    const storage = saved();
    expect(readDraft(storage, "user-2", "batch-1", 2000)).toBeNull();
    expect(storage.values.size).toBe(1);
  });

  it("survives storage that throws", () => {
    expect(writeDraft(broken, makeDraft(paper(), place, 1000))).toBe(false);
    expect(writeDraft(null, makeDraft(paper(), place, 1000))).toBe(false);
    expect(readDraft(broken, "user-1", "batch-1", 2000)).toBeNull();
    expect(() => pruneDrafts(broken, 2000)).not.toThrow();
  });

  it("stores no signed link and fits 60 long questions many times over", () => {
    const long = "long made-up text ".repeat(250);
    const data = { ...paper(Array.from({ length: 60 }, (_, position) => item(position, long))), imageUrls: { "1/a.png": "https://signed.example" } };
    const text = JSON.stringify(makeDraft(data, place, 1000));
    expect(text).not.toContain("signed.example");
    // About 0.6 MB of the browser's 5.
    expect(text.length).toBeLessThan(700_000);
  });

  it("takes out pictures the server no longer has", () => {
    const data = edited();
    data.items[0].parsed!.images = ["1/a.png", "1/b.png"];
    expect(picturePaths(data)).toEqual(["1/a.png", "1/b.png"]);
    const left = dropPictures(data, new Set(["1/a.png"]));
    expect(left.items[0].parsed?.images).toEqual(["1/b.png"]);
    expect(left.figures?.paths).toEqual({});
  });
});
