import { describe, expect, it } from "vitest";
import { cellSummary, columnShape, formatFixed } from "@/features/kpi/metric-table-format";

describe("measurements table formatting", () => {
  it("gives a column the decimals of its most precise value, capped at three", () => {
    const rows = [
      { values: { sinr: 14.971, rsrp: -82.7, n: 3, x: 1.23456 } },
      { values: { sinr: 10.55, rsrp: -83, n: 7, x: null } },
      { values: { sinr: 12.5, rsrp: null, n: null, x: null } },
    ];
    expect(columnShape(rows, "sinr")).toEqual({ digits: 3, empty: false });
    expect(columnShape(rows, "rsrp")).toEqual({ digits: 1, empty: false });
    expect(columnShape(rows, "n")).toEqual({ digits: 0, empty: false });
    expect(columnShape(rows, "x")).toEqual({ digits: 3, empty: false });
  });

  it("flags a column with no value on the page as empty", () => {
    const rows = [{ values: { nr: null } }, { values: {} }];
    expect(columnShape(rows, "nr")).toEqual({ digits: 0, empty: true });
    expect(columnShape([], "nr")).toEqual({ digits: 0, empty: true });
  });

  it("writes every number of a column with the same number of decimals", () => {
    expect(formatFixed(10.55, 3, "en-GB")).toBe("10.550");
    expect(formatFixed(12.5, 3, "en-GB")).toBe("12.500");
    expect(formatFixed(-83, 1, "en-GB")).toBe("-83.0");
    expect(formatFixed(1234.5, 1, "en-GB")).toBe("1,234.5");
  });

  it("summarises the measured cell and returns null when nothing identifies it", () => {
    expect(cellSummary(["Serving", "LTE", "PCI 349", null, "ARFCN 3350"])).toBe(
      "Serving · LTE · PCI 349 · ARFCN 3350",
    );
    expect(cellSummary([null, undefined, ""])).toBe(null);
  });
});
