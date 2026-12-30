import { describe, expect, it, vi } from "vitest";

import { accessLabel, canRead } from "./access-label";
import { folderInOtherCapitals, mergeFolders } from "./folders";
import { createPartReader, noAccessMessage, pagesToDraw, readFileFacts, withFileFacts } from "./viewer-logic";

const boxes = Array.from({ length: 44 }, (_, index) => ({ height: 1000, top: index * 1000 }));

describe("which pages to draw and drop", () => {
  it("draws near the view, nearest first, and keeps a little further", () => {
    const { draw, keep } = pagesToDraw(boxes, 20_100, 800);
    expect(draw).toEqual([20, 19, 21]);
    expect([...keep]).toEqual([18, 19, 20, 21, 22]);
  });

  it("starts with page 1", () => {
    expect(pagesToDraw(boxes, 0, 800).draw[0]).toBe(0);
  });
});

describe("a part asked for with an expired link", () => {
  const reply = (status: number) => new Response(status === 206 ? new Uint8Array([7]) : null, { status });

  it("gets one new link and retries the part once, shared between parts", async () => {
    const fetcher = vi.fn(async (url: RequestInfo | URL) => reply(url === "old" ? 400 : 206));
    const refresh = vi.fn(async () => "new");
    const read = createPartReader("old", refresh, fetcher);

    await expect(Promise.all([read(0, 1), read(1, 2)])).resolves.toEqual([new Uint8Array([7]), new Uint8Array([7])]);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it("does not retry twice", async () => {
    const fetcher = vi.fn(async () => reply(403));
    await expect(createPartReader("old", async () => "new", fetcher)(0, 1)).rejects.toThrow("HTTP 403");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("says so when access was taken away", async () => {
    const read = createPartReader("old", async () => null, async () => reply(400));
    await expect(read(0, 1)).rejects.toThrow(noAccessMessage);
  });

  it("carries the id and size behind the link", () => {
    expect(readFileFacts(withFileFacts("https://x/y?token=a", 12, 345))).toEqual({
      id: 12,
      size: 345,
      url: "https://x/y?token=a",
    });
  });
});

describe("folders", () => {
  it("lists folders on documents and folders made empty, once each", () => {
    expect(mergeFolders(["Verbal", "", "Quant"], ["Quant", "New"])).toEqual(["New", "Quant", "Verbal"]);
  });

  it("finds the same name in other capitals only", () => {
    expect(folderInOtherCapitals("quant", ["Quant"])).toBe("Quant");
    expect(folderInOtherCapitals("Quant", ["Quant"])).toBeNull();
    expect(folderInOtherCapitals("quant", ["Quant"], "Quant")).toBeNull();
    expect(folderInOtherCapitals("Verbal", ["Quant", "Verbal"], "Quant")).toBeNull();
  });
});

describe("the access label", () => {
  it("counts and names access through a course", () => {
    const through = { granted: false, through: ["CAT 2027"] };
    expect(accessLabel(through)).toBe("Can read it through CAT 2027");
    expect(canRead(through)).toBe(true);
    expect(accessLabel({ granted: false, through: [] })).toBe("No access");
    expect(canRead({ granted: false, through: [] })).toBe(false);
  });
});
