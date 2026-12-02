import { describe, expect, it } from "vitest";
import { clampStreamView, showsNrLeg } from "@/features/kpi/event-stream";

describe("Event Stream navigator (1.161.11)", () => {
  it("keeps the view inside the extent", () => {
    expect(clampStreamView([-50, 100], [0, 1000])).toEqual([0, 150]);
    expect(clampStreamView([950, 1100], [0, 1000])).toEqual([850, 1000]);
  });
  it("enforces a minimum span", () => {
    expect(clampStreamView([500, 500], [0, 1000], 10)).toEqual([500, 510]);
  });
  it("never exceeds the whole extent", () => {
    expect(clampStreamView([-10, 5000], [0, 1000])).toEqual([0, 1000]);
  });
  it("hides the NR Leg lane only under the LTE filter", () => {
    expect(showsNrLeg("LTE")).toBe(false);
    expect(showsNrLeg("NR")).toBe(true);
    expect(showsNrLeg("all")).toBe(true);
  });
});
