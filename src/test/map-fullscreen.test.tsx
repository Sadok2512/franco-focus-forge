import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMapFullscreen } from "@/lib/map-fullscreen";

// 1.162.1 — owner decision: maps never go full screen (neither the app frame
// nor the browser). advance() is a no-op; restore() still clears any state.
describe("map full screen is disabled", () => {
  let request: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => null });
    request = vi.fn(async () => undefined);
    Element.prototype.requestFullscreen = request as unknown as Element["requestFullscreen"];
  });
  it("advance never expands nor calls the browser API", async () => {
    const { result } = renderHook(() => useMapFullscreen());
    result.current.ref.current = document.createElement("div");
    await act(async () => {
      await result.current.advance();
      await result.current.advance();
    });
    expect(result.current.level).toBe(0);
    expect(request).not.toHaveBeenCalled();
  });
});
