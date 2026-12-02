import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// 1.162.7 — message-filter counts load with the page, not on popover open.
const page = readFileSync(resolve(__dirname, "../features/signaling/SignalingPage.tsx"), "utf8");

describe("signaling message filter: counts preloaded", () => {
  it("requests the complete catalog once the first table page is shown", () => {
    expect(page).toMatch(/const firstPageShown = remoteListing\.isSuccess;/);
    expect(page).toMatch(/if \(capture && firstPageShown\) setCatalogRequested\(true\);/);
  });
  it("keeps the catalog query keyed per capture (one load, cached)", () => {
    expect(page).toMatch(/queryKey: \["signaling-message-types", projectId, capture\]/);
    expect(page).toMatch(/staleTime: Infinity/);
  });
});
