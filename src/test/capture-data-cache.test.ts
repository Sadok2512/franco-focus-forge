import { describe, expect, it, vi } from "vitest";
import { createQueryClient, captureDataKeys } from "@/lib/query-cache";
import {
  messageTypesQuery,
  radioSeriesQuery,
  preloadCaptureData,
} from "@/features/signaling/signaling-queries";

describe("1.163.1 capture data cache + project-open preload", () => {
  it("keeps capture data 60 min, never stale, refetched only when invalidated", () => {
    const client = createQueryClient();
    for (const key of ["metrics-v3", "signaling-message-types", "signaling-rf-radio", "metric-map"]) {
      expect(captureDataKeys).toContain(key);
      const d = client.getQueryDefaults([key, "p", "c"]);
      expect(d.staleTime).toBe(Infinity);
      expect(d.gcTime).toBe(60 * 60_000);
    }
  });
  it("preload fills exactly the cache entries the L3 page reads", async () => {
    const client = createQueryClient();
    const spy = vi.spyOn(client, "prefetchQuery").mockResolvedValue(undefined);
    await preloadCaptureData(client, "p", "c");
    const keys = spy.mock.calls.map(([options]) => (options as { queryKey: unknown }).queryKey);
    expect(keys).toEqual([
      messageTypesQuery("p", "c").queryKey,
      radioSeriesQuery("p", "c").queryKey,
    ]);
    expect(keys[0]).toEqual(["signaling-message-types", "p", "c"]);
    expect(keys[1]).toEqual(["signaling-rf-radio", "p", "c"]);
  });
});
