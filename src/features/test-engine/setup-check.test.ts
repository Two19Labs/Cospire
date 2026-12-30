import { modifyRouteRegex } from "next/dist/lib/redirect-status";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { describe, expect, it } from "vitest";

import nextConfig from "../../../next.config";
import { deviceHelp, openDevices } from "./setup-check";

const fail = (name: string) => Object.assign(new Error(name), { name });

describe("openDevices", () => {
  it("asks for both at once", async () => {
    const opened = await openDevices(async () => "stream");
    expect(opened).toEqual({ camera: "stream", cameraError: null, microphone: "stream", microphoneError: null });
  });

  it("keeps the camera when there is no microphone", async () => {
    const opened = await openDevices(async ({ audio }) => {
      if (audio) throw fail("NotFoundError");
      return "video";
    });
    expect(opened).toEqual({ camera: "video", cameraError: null, microphone: null, microphoneError: "NotFoundError" });
  });

  it("says why when both are refused, or the browser is too old", async () => {
    const refused = await openDevices<string>(async () => Promise.reject(fail("NotAllowedError")));
    expect(refused.camera).toBeNull();
    expect(deviceHelp(refused.cameraError ?? "", "camera")).toContain("blocked");
    const old = await openDevices<string>(undefined);
    expect(old.microphoneError).toBe("unsupported");
  });
});

// Matched the way Next's server matches a header rule (router-utils/filesystem).
const matches = (source: string, path: string) =>
  Boolean(getPathMatch(source, { regexModifier: (regex: string) => modifyRouteRegex(regex), strict: true })(path));

// Which Permissions-Policy each path is served with. Where two rules match, Next
// sends the later one's value, which is how the one exception works.
describe("Permissions-Policy by path", () => {
  async function policy(path: string): Promise<string | undefined> {
    let value: string | undefined;
    for (const rule of await nextConfig.headers!()) {
      if (!matches(rule.source, path)) continue;
      value = rule.headers.find((header) => header.key === "Permissions-Policy")?.value ?? value;
    }
    return value;
  }

  it("allows camera and microphone on the set-up check only", async () => {
    expect(await policy("/student/mocks/12/check")).toBe("camera=(self), microphone=(self)");
    for (const path of [
      "/",
      "/login",
      "/student/mocks",
      "/student/mocks/12",
      "/student/mocks/12/start",
      "/student/mocks/12/check/more",
      "/student/attempts/34",
      "/student/programmes/1/mocks",
      "/admin/mocks",
      "/mentor",
    ]) {
      expect(await policy(path), path).toBe("camera=(), microphone=()");
    }
  });

  it("leaves the other headers on the set-up check", async () => {
    const rules = await nextConfig.headers!();
    const matching = rules.filter((rule) => matches(rule.source, "/student/mocks/12/check"));
    expect(matching.flatMap((rule) => rule.headers.map((header) => header.key))).toEqual([
      "Content-Security-Policy",
      "X-Frame-Options",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Permissions-Policy",
    ]);
  });
});
