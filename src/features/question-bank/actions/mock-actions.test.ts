import { beforeEach, describe, expect, it, vi } from "vitest";

import { saveMockPartAction, saveMockSettingsAction } from "./mock-actions";
import type { MockEditorValue } from "../queries/mock-builder";

const deps = vi.hoisted(() => ({
  requireRole: vi.fn(),
  getMock: vi.fn(),
  rpc: vi.fn(),
  revalidatePath: vi.fn(),
  upsert: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: deps.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/features/auth/guards", () => ({ requireRole: deps.requireRole }));
vi.mock("@/shared/db/supabase/server", () => ({ createServerSupabaseClient: () => ({ rpc: deps.rpc, from: () => ({ upsert: deps.upsert, delete: () => ({ eq: deps.remove }) }) }) }));
vi.mock("../queries/mock-builder", () => ({ getMock: deps.getMock }));

const mock: MockEditorValue = {
  id: 42,
  title: "Practice paper",
  status: "draft",
  instructions: "",
  durationMinutes: 60,
  maxAttempts: 2,
  negativeMarking: "0.33",
  negativeMarkingTypes: ["mcq"],
  allowMobile: true,
  proctoringEnabled: true,
  isTopicTest: false,
  opensAt: null,
  moduleId: null,
  sections: [
    { id: 51, title: "DI", durationMinutes: null, marks: 1, questionIds: [101], paperIds: [101, 102, 103], answerableCount: 2, setCount: 1 },
    { id: 52, title: "Quant", durationMinutes: null, marks: 2, questionIds: [104], paperIds: [104], answerableCount: 1, setCount: 0 },
  ],
};

// What the settings form posts for the mock's two sections as saved.
const saved = {
  sectionVersion: "51,52", timingMode: "overall",
  sectionTitle_0: "DI", sectionMarks_0: "1", sectionTitle_1: "Quant", sectionMarks_1: "2",
};

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
}

describe("independent mock edits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deps.getMock.mockResolvedValue(mock);
    deps.rpc.mockResolvedValue({ data: mock.id, error: null });
  });

  it("keeps section overrides and the complete saved DI set after changing settings", async () => {
    const result = await saveMockPartAction("settings", 42, null, form({
      ...saved, title: "Renamed paper", durationMinutes: "70", maxAttempts: "2", negativeMarking: "0.25",
    }));

    expect(result).toEqual({ notice: "saved" });
    expect(deps.requireRole).toHaveBeenCalledWith("admin");
    expect(deps.rpc).toHaveBeenCalledWith("save_mock", expect.objectContaining({
      p_title: "Renamed paper",
      p_duration_minutes: 70,
      p_sections: [
        { title: "DI", durationMinutes: null, marks: 1, questions: [101, 102, 103] },
        { title: "Quant", durationMinutes: null, marks: 2, questions: [104] },
      ],
    }));
    expect(deps.revalidatePath).toHaveBeenCalledWith("/admin/mocks/42");
  });

  it("reorders the sections along with their original questions", async () => {
    const result = await saveMockPartAction("settings", 42, null, form({
      title: mock.title, maxAttempts: "2", negativeMarking: "0.33", negative_mcq: "on",
      sectionVersion: "51,52", timingMode: "sectional", durationMinutes: "60", sectionOrder: "1,0",
      sectionTitle_0: "Data interpretation", sectionDuration_0: "25", sectionMarks_0: "1",
      sectionTitle_1: "Quantitative aptitude", sectionDuration_1: "35", sectionMarks_1: "2",
    }));

    expect(result).toEqual({ notice: "saved" });
    expect(deps.rpc).toHaveBeenCalledWith("save_mock", expect.objectContaining({
      p_title: mock.title,
      p_negative_marking_types: ["mcq"],
      p_sections: [
        { title: "Quantitative aptitude", durationMinutes: 35, marks: 2, questions: [104] },
        { title: "Data interpretation", durationMinutes: 25, marks: 1, questions: [101, 102, 103] },
      ],
    }));
  });

  it("rejects stale section slots before a question selection can overwrite a newer paper", async () => {
    expect(await saveMockPartAction("questions", 42, null, form({ sectionVersion: "52,51" }))).toEqual({ error: "paper-changed" });
    expect(deps.rpc).not.toHaveBeenCalled();
  });

  it("refuses section minutes that do not sum to the duration", async () => {
    expect(await saveMockPartAction("settings", 42, null, form({
      title: mock.title, maxAttempts: "2", negativeMarking: "0",
      sectionVersion: "51,52", timingMode: "sectional", durationMinutes: "65",
      sectionTitle_0: "DI", sectionDuration_0: "25", sectionTitle_1: "Quant", sectionDuration_1: "35",
    }))).toEqual({ error: "duration" });
    expect(deps.rpc).not.toHaveBeenCalled();
  });

  it("keeps the database protection for mocks with attempts", async () => {
    deps.rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
    const values = form({ ...saved, title: mock.title, durationMinutes: "60", maxAttempts: "1", negativeMarking: "0" });
    expect(await saveMockPartAction("settings", 42, null, values)).toEqual({ error: "attempted" });
    expect(deps.revalidatePath).not.toHaveBeenCalled();
  });

  it("keeps a topic test untimed, one section and unproctored whatever the form posts", async () => {
    deps.getMock.mockResolvedValue({
      ...mock,
      isTopicTest: true,
      moduleId: 7,
      proctoringEnabled: false,
      durationMinutes: 1440,
      maxAttempts: 100,
      sections: [{
        id: 51, title: "DI", durationMinutes: null, marks: 1,
        questionIds: [101], paperIds: [101, 102, 103], answerableCount: 2, setCount: 1,
      }],
    });
    const result = await saveMockPartAction("settings", 42, null, form({
      title: "Fractions quiz", durationMinutes: "5", maxAttempts: "100", negativeMarking: "0",
      proctoringEnabled: "on", timingMode: "sectional", sectionDuration_0: "5",
    }));

    expect(result).toEqual({ notice: "saved" });
    expect(deps.rpc).toHaveBeenCalledWith("save_mock", expect.objectContaining({
      p_duration_minutes: 1440,
      p_proctoring_enabled: false,
      p_sections: [{ title: "DI", durationMinutes: null, marks: null, questions: [101, 102, 103] }],
    }));
  });

  it("saves the message with the settings, and says when only the settings saved", async () => {
    deps.requireRole.mockResolvedValue({ orgId: 3 });
    deps.upsert.mockResolvedValue({ error: null });
    const values = { ...saved, title: mock.title, durationMinutes: "60", maxAttempts: "2", negativeMarking: "0", message: " Well done. " };
    expect(await saveMockSettingsAction(42, null, form(values))).toEqual({ notice: "saved" });
    expect(deps.upsert).toHaveBeenCalledWith({ body: "Well done.", mock_id: 42, org_id: 3 });

    deps.upsert.mockResolvedValue({ error: { code: "XX000" } });
    expect(await saveMockSettingsAction(42, null, form(values))).toEqual({ error: "message-half" });
  });

  it("removes an emptied message and leaves a sat mock's settings alone", async () => {
    deps.requireRole.mockResolvedValue({ orgId: 3 });
    deps.remove.mockResolvedValue({ error: null });
    expect(await saveMockSettingsAction(42, null, form({ messageOnly: "1", message: "  " }))).toEqual({ notice: "message-saved" });
    expect(deps.remove).toHaveBeenCalledWith("mock_id", 42);
    expect(deps.rpc).not.toHaveBeenCalled();
  });
});
