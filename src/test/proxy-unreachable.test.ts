import { afterEach, describe, expect, it, vi } from "vitest";
import { proxyApiRequest } from "@/server";

afterEach(() => vi.unstubAllGlobals());

describe("proxy when BC4 is unreachable", () => {
  it("answers 503 instead of crashing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const res = await proxyApiRequest(new Request("http://front.test/api/auth/login", { method: "POST", body: "{}" }));
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("upstream_unreachable");
  });

  it("leaves brief reconnections to the retrying 503 UPSTREAM_UNAVAILABLE path", async () => {
    const err = Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(err));
    await expect(
      proxyApiRequest(new Request("http://front.test/api/projects")),
    ).rejects.toBe(err);
  });
});
