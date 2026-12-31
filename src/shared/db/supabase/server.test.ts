import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

import { lastPageFetch } from "./server";

const pastEnd = (total: string) => new Response("{}", { headers: { "content-range": `*/${total}` }, status: 416 });

afterEach(() => vi.unstubAllGlobals());

describe("lastPageFetch", () => {
  it("answers a page past the end with the last one", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(pastEnd("50")).mockResolvedValueOnce(Response.json([{ id: 1 }]));
    vi.stubGlobal("fetch", fetchMock);
    const response = await lastPageFetch("https://x.test/rest/v1/questions?offset=9950&limit=25");
    expect(await response.json()).toEqual([{ id: 1 }]);
    expect(new URL(fetchMock.mock.calls[1][0] as string).searchParams.get("offset")).toBe("25");
  });

  it("is an empty list when there is nothing at all", async () => {
    vi.stubGlobal("fetch", async () => pastEnd("0"));
    const response = await lastPageFetch("https://x.test/rest/v1/questions?offset=25&limit=25");
    expect([response.status, await response.json()]).toEqual([200, []]);
  });

  it("leaves every other answer alone", async () => {
    const refused = new Response("{}", { status: 403 });
    vi.stubGlobal("fetch", async () => refused);
    expect(await lastPageFetch("https://x.test")).toBe(refused);
  });
});
