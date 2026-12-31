import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// The row RLS would return for the signed-in user; null means "not yours".
let visibleRow: Record<string, unknown> | null = null;
vi.mock("@/shared/db/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: visibleRow, error: null }) }),
      }),
    }),
  }),
}));

const { getVideoPlayback } = await import("./queries/get-video-playback");
const { buildOtpRequest, parseVideoStatus } = await import("./vdocipher");

const id = "0123456789abcdef0123456789abcdef";
const viewer = { email: "s@example.com", id: "u1", name: "Asha Rao", orgId: 1, role: "student" as const };
const viewedAt = new Date("2026-10-13T06:30:00Z");

describe("getVideoPlayback", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VDOCIPHER_API_SECRET", "test-secret");
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ otp: "o", playbackInfo: "p" }), { status: 200 }),
    );
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("never requests an OTP for a student the database refuses", async () => {
    visibleRow = null;
    expect(await getVideoPlayback({ videoId: 7, viewedAt, viewer })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never requests an OTP for a video that is not ready", async () => {
    visibleRow = { id: 7, status: "processing", title: "T", vdocipher_id: id };
    const view = await getVideoPlayback({ videoId: 7, viewedAt, viewer });
    expect(view?.playback).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the page when VdoCipher no longer has the video", async () => {
    visibleRow = { id: 7, status: "ready", title: "T", vdocipher_id: id };
    fetchMock.mockResolvedValue(new Response("{}", { status: 404 }));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await getVideoPlayback({ videoId: 7, viewedAt, viewer })).toEqual({ playback: null, status: "ready", title: "T" });
    logged.mockRestore();
  });

  it("requests a watermarked OTP once access is granted", async () => {
    visibleRow = { id: 7, status: "ready", title: "T", vdocipher_id: id };
    const view = await getVideoPlayback({ videoId: 7, viewedAt, viewer });
    expect(view?.playback).toEqual({ otp: "o", playbackInfo: "p" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`https://dev.vdocipher.com/api/videos/${id}/otp`);
    const annotate = JSON.parse(JSON.parse(init.body as string).annotate as string);
    expect(annotate[0].text).toBe("Asha Rao · s@example.com · 2026-10-13");
  });
});

describe("buildOtpRequest", () => {
  it("posts a short-lived, watermarked OTP request with the secret in the header", () => {
    const { init, url } = buildOtpRequest({ apiSecret: "sec", vdocipherId: id, watermark: "W" });
    expect(url).toBe(`https://dev.vdocipher.com/api/videos/${id}/otp`);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Apisecret sec");
    const body = JSON.parse(init.body as string);
    expect(body.ttl).toBe(300);
    // annotate is a JSON string inside the JSON body, per VdoCipher.
    expect(typeof body.annotate).toBe("string");
    expect(JSON.parse(body.annotate)).toEqual([
      { alpha: "0.35", color: "0xFFFFFF", interval: "15000", size: "13", text: "W", type: "rtext" },
    ]);
    expect(init.body).not.toContain("sec");
  });

  it("refuses anything that is not a VdoCipher id, so no path can be injected", () => {
    expect(() => buildOtpRequest({ apiSecret: "s", vdocipherId: "../x", watermark: "W" })).toThrow();
  });
});

describe("parseVideoStatus", () => {
  it("maps VdoCipher's spelling to ours", () => {
    expect(parseVideoStatus("ready")).toBe("ready");
    expect(parseVideoStatus("Pre-Upload")).toBe("pre_upload");
    expect(parseVideoStatus("Queued")).toBe("processing");
  });
});

describe("createUploadCredentials", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("asks VdoCipher with a PUT and hands back only the string payload fields", async () => {
    const { createUploadCredentials } = await import("./vdocipher");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ clientPayload: { key: "k", policy: "p", uploadLink: "https://s3.example/x" }, videoId: id }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VDOCIPHER_API_SECRET", "test-secret");

    const result = await createUploadCredentials("Number systems 1");
    expect(result).toEqual({
      clientPayload: { key: "k", policy: "p", uploadLink: "https://s3.example/x" },
      videoId: id,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://dev.vdocipher.com/api/videos?title=Number%20systems%201");
    expect(init.method).toBe("PUT");
  });

  it("refuses a response with no upload link", async () => {
    const { createUploadCredentials } = await import("./vdocipher");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ clientPayload: {}, videoId: id }), { status: 200 })),
    );
    vi.stubEnv("VDOCIPHER_API_SECRET", "test-secret");
    await expect(createUploadCredentials("T")).rejects.toThrow();
  });
});

describe("video IDs", () => {
  it("formats an id with a V and at least four digits, never truncated", async () => {
    const { formatVideoId } = await import("./video");
    expect(formatVideoId(36)).toBe("V0036");
    expect(formatVideoId(1)).toBe("V0001");
    expect(formatVideoId(9999)).toBe("V9999");
    expect(formatVideoId(123456)).toBe("V123456");
  });

  it("reads V0036, v36 and 36 as the same video, and refuses anything else", async () => {
    const { parseVideoIdRef } = await import("./video");
    expect(parseVideoIdRef("V0036")).toBe(36);
    expect(parseVideoIdRef("v36")).toBe(36);
    expect(parseVideoIdRef("36")).toBe(36);
    expect(parseVideoIdRef(" V-0036 ")).toBe(36);
    expect(parseVideoIdRef("V0")).toBeNull();
    expect(parseVideoIdRef("0")).toBeNull();
    expect(parseVideoIdRef("V")).toBeNull();
    expect(parseVideoIdRef("36a")).toBeNull();
    expect(parseVideoIdRef("")).toBeNull();
    expect(parseVideoIdRef(36)).toBeNull();
  });
});

describe("video status groups", () => {
  it("counts everything but ready as processing", async () => {
    const { isProcessingVideoStatus } = await import("./video");
    for (const status of ["processing", "pre_upload", "something new"]) {
      expect(isProcessingVideoStatus(status)).toBe(true);
    }
    expect(isProcessingVideoStatus("ready")).toBe(false);
  });

  it("calls a video slow only when it is not ready three hours on", async () => {
    const { isSlowVideo } = await import("./video");
    const createdAt = "2026-12-30T10:00:00Z";
    const at = (time: string) => Date.parse(`2026-12-30T${time}:00Z`);
    expect(isSlowVideo({ createdAt, status: "processing" }, at("12:59"))).toBe(false);
    expect(isSlowVideo({ createdAt, status: "pre_upload" }, at("13:01"))).toBe(true);
    expect(isSlowVideo({ createdAt, status: "ready" }, at("20:00"))).toBe(false);
  });
});

describe("planVideoProgress", () => {
  it("computes percent from the stored length and reports percent", async () => {
    const { planVideoProgress } = await import("./video");
    expect(planVideoProgress(null, 30, 100)).toEqual({ completed: false, lastPosition: 30, percent: 30 });
    expect(planVideoProgress(null, 95, 100)).toEqual({ completed: true, lastPosition: 95, percent: 95 });
  });

  it("completes at the length minus 45 s, or 90% for a video of 90 s or less", async () => {
    const { planVideoProgress } = await import("./video");
    expect(planVideoProgress(null, 2354, 2400).completed).toBe(false);
    expect(planVideoProgress(null, 2355, 2400).completed).toBe(true);
    expect(planVideoProgress(null, 80, 90).completed).toBe(false);
    expect(planVideoProgress(null, 81, 90).completed).toBe(true);
  });

  it("never lowers percent or undoes completion, and clamps a position past the end", async () => {
    const { planVideoProgress } = await import("./video");
    expect(planVideoProgress({ completed: true, percent: 95 }, 5, 100)).toEqual({
      completed: true,
      lastPosition: 5,
      percent: 95,
    });
    expect(planVideoProgress(null, 5000, 100).lastPosition).toBe(100);
    expect(planVideoProgress(null, 40, null).percent).toBe(0);
  });
});
