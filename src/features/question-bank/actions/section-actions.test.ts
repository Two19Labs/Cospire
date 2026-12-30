import { describe, expect, it, vi } from "vitest";

import { sectionErrors } from "../list-params";
import { mergeSectionsAction, mergeTopicsAction } from "./section-actions";

const deps = vi.hoisted(() => ({ existing: 0, redirect: vi.fn((href: string) => { throw new Error(href); }), rpc: vi.fn() }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: deps.redirect }));
vi.mock("@/features/auth/guards", () => ({ requireRole: vi.fn() }));
vi.mock("@/shared/db/supabase/server", () => ({ createServerSupabaseClient: () => {
  const query = { eq: () => query, select: () => query, then: (done: (value: unknown) => void) => done({ count: deps.existing, error: null }) };
  return { from: () => query, rpc: deps.rpc };
} }));

function form(entries: Array<[string, string]>) {
  const data = new FormData();
  entries.forEach(([key, value]) => data.append(key, value));
  return data;
}

describe("merging sections and topics", () => {
  it("merges only with the confirmation, and still renames without it", async () => {
    deps.rpc.mockReset().mockResolvedValue({ error: null });
    const rename: Array<[string, string]> = [["sectionId", "3"], ["from", "Pie chart"], ["into", "Pie charts"]];
    deps.existing = 20;
    await expect(mergeTopicsAction(form(rename))).rejects.toThrow("error=topic-exists&open=3");
    deps.existing = 0;
    await expect(mergeTopicsAction(form([...rename, ["from", "Pies"]]))).rejects.toThrow("error=topic-exists&open=3");
    expect(deps.rpc).not.toHaveBeenCalled();
    await expect(mergeTopicsAction(form(rename))).rejects.toThrow("notice=topics");
    deps.existing = 20;
    await expect(mergeTopicsAction(form([...rename, ["confirmed", "yes"]]))).rejects.toThrow("notice=topics");
    deps.existing = 0;
  });

  it("turns the database's refusal of a non-admin into a plain message", async () => {
    deps.rpc.mockResolvedValue({ error: { code: "42501" } });

    await expect(mergeTopicsAction(form([["sectionId", "3"], ["from", "Pie chart"], ["into", "Pie charts"]]))).rejects.toThrow("error=not-admin&open=3");
    await expect(mergeSectionsAction(form([["from", "3"], ["into", "4"]]))).rejects.toThrow("error=not-admin&open=3");
    expect(sectionErrors["not-admin"]).toBe("Only an admin can merge sections or topics. Nothing changed.");
  });
});
