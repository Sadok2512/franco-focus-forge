import { describe, expect, it } from "vitest";
import {
  EMPTY_LAYOUT,
  loadLayout,
  movePanel,
  panelOrder,
  saveLayout,
  snapSpan12,
  storedSpan12,
} from "@/features/kpi/panel-layout";

describe("unified panel layout", () => {
  it("mixes KPI and metric panels in one order and inserts a moved panel (1.162.0)", () => {
    const present = ["kpi:A", "kpi:B", "metric:x@0"];
    const next = movePanel(EMPTY_LAYOUT, present, "metric:x@0", "kpi:A");
    expect(next.order).toEqual(["metric:x@0", "kpi:A", "kpi:B"]);
    expect(panelOrder(next, "kpi:B", 1)).toBe(2);
    const down = movePanel(EMPTY_LAYOUT, present, "kpi:A", "metric:x@0");
    expect(down.order).toEqual(["kpi:B", "metric:x@0", "kpi:A"]);
  });
  it("snaps widths to ¼ ⅓ ½ ⅔ ¾ full and reads legacy thirds as twelfths", () => {
    expect(snapSpan12(8.1)).toBe(8);
    expect(snapSpan12(5.2)).toBe(6);
    expect(snapSpan12(1)).toBe(3);
    expect(snapSpan12(4, 6)).toBe(6);
    expect(storedSpan12({ ...EMPTY_LAYOUT, span: { a: 2 } }, "a")).toBe(8);
    expect(storedSpan12({ ...EMPTY_LAYOUT, span: { a: 2 }, span12: { a: 9 } }, "a")).toBe(9);
    expect(storedSpan12(EMPTY_LAYOUT, "a")).toBeUndefined();
  });
  it("persists custom titles per workspace", () => {
    saveLayout("ws1", { ...EMPTY_LAYOUT, titles: { "kpi:A": "Mon RACH" } });
    expect(loadLayout("ws1").titles["kpi:A"]).toBe("Mon RACH");
    expect(loadLayout("ws2").titles["kpi:A"]).toBeUndefined();
  });
});
