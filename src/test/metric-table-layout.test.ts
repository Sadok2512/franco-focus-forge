import { describe, expect, it } from "vitest";
import {
  arrangeColumns,
  canMoveColumn,
  cellColor,
  setColumnColors,
  clampColumnWidth,
  defaultTableLayout,
  moveColumn,
  parseTableLayout,
  pinColumn,
  placeColumn,
  readableMetricName,
  setColumnHidden,
  setColumnRemoved,
  setColumnWidth,
  sortPageRows,
} from "@/features/kpi/metric-table-layout";

const codes = ["a", "b", "c", "d"];

describe("KPI data table layout", () => {
  it("keeps the API order by default and appends unknown codes after a saved order", () => {
    expect(arrangeColumns(codes, defaultTableLayout()).visible).toEqual(codes);
    const layout = { ...defaultTableLayout(), order: ["c", "zz", "a"] };
    expect(arrangeColumns(codes, layout).visible).toEqual(["c", "a", "b", "d"]);
  });

  it("moves a column left, right, first and last and refuses impossible moves", () => {
    let layout = defaultTableLayout();
    expect(canMoveColumn(codes, layout, "a", "left")).toBe(false);
    expect(canMoveColumn(codes, layout, "d", "right")).toBe(false);
    layout = moveColumn(codes, layout, "c", "left");
    expect(arrangeColumns(codes, layout).visible).toEqual(["a", "c", "b", "d"]);
    layout = moveColumn(codes, layout, "a", "last");
    expect(arrangeColumns(codes, layout).visible).toEqual(["c", "b", "d", "a"]);
    layout = moveColumn(codes, layout, "d", "first");
    expect(arrangeColumns(codes, layout).visible).toEqual(["d", "c", "b", "a"]);
    expect(moveColumn(codes, layout, "d", "left")).toBe(layout);
  });

  it("drops a column before or after another one", () => {
    const layout = placeColumn(codes, defaultTableLayout(), "d", "b", true);
    expect(arrangeColumns(codes, layout).visible).toEqual(["a", "d", "b", "c"]);
    expect(arrangeColumns(codes, placeColumn(codes, layout, "a", "c", false)).visible).toEqual([
      "d",
      "b",
      "c",
      "a",
    ]);
  });

  it("groups pinned columns at the edges and a dropped column takes the target's side", () => {
    let layout = pinColumn(defaultTableLayout(), "c", "left");
    layout = pinColumn(layout, "a", "right");
    const arranged = arrangeColumns(codes, layout);
    expect(arranged.left).toEqual(["c"]);
    expect(arranged.right).toEqual(["a"]);
    expect(arranged.visible).toEqual(["c", "b", "d", "a"]);
    const dropped = placeColumn(codes, layout, "b", "c", false);
    expect(arrangeColumns(codes, dropped).left).toEqual(["c", "b"]);
    expect(arrangeColumns(codes, pinColumn(dropped, "b", null)).left).toEqual(["c"]);
  });

  it("hides and removes a column from this table only, and restores it", () => {
    let layout = setColumnHidden(defaultTableLayout(), "b", true);
    layout = setColumnRemoved(layout, "c", true);
    const arranged = arrangeColumns(codes, layout);
    expect(arranged.visible).toEqual(["a", "d"]);
    expect(arranged.hidden).toEqual(["b"]);
    expect(arranged.removed).toEqual(["c"]);
    layout = setColumnRemoved(setColumnHidden(layout, "b", false), "c", false);
    expect(arrangeColumns(codes, layout).visible).toEqual(codes);
  });

  it("clears the sort when its column is hidden or removed", () => {
    const sorted = { ...defaultTableLayout(), sort: { code: "b", direction: "asc" as const } };
    expect(setColumnHidden(sorted, "b", true).sort).toBe(null);
    expect(setColumnRemoved(sorted, "b", true).sort).toBe(null);
    expect(setColumnHidden(sorted, "a", true).sort).toEqual(sorted.sort);
  });

  it("clamps widths and forgets a reset width", () => {
    expect(clampColumnWidth(3)).toBe(56);
    expect(clampColumnWidth(5000)).toBe(640);
    let layout = setColumnWidth(defaultTableLayout(), "a", 133.6);
    expect(layout.widths).toEqual({ a: 134 });
    layout = setColumnWidth(layout, "a", null);
    expect(layout.widths).toEqual({});
  });

  it("sorts the page with missing values last and keeps ties in time order", () => {
    const rows = [
      { id: 1, values: { a: 5 } },
      { id: 2, values: { a: null } },
      { id: 3, values: { a: -2 } },
      { id: 4, values: { a: 5 } },
    ];
    const ids = (direction: "asc" | "desc") =>
      sortPageRows(rows, { code: "a", direction }).map((row) => row.id);
    expect(ids("asc")).toEqual([3, 1, 4, 2]);
    expect(ids("desc")).toEqual([1, 4, 3, 2]);
    expect(sortPageRows(rows, null).map((row) => row.id)).toEqual([1, 2, 3, 4]);
  });

  it("reads a stored layout defensively", () => {
    expect(parseTableLayout(null)).toEqual(defaultTableLayout());
    expect(parseTableLayout("{not json")).toEqual(defaultTableLayout());
    const parsed = parseTableLayout(
      JSON.stringify({
        order: ["b", 4],
        hidden: "x",
        pinned: { a: "left", b: "up" },
        widths: { a: 9999, b: "wide" },
        sort: { code: "a", direction: "sideways" },
        precision: 2,
        naming: "technical",
        timePinned: false,
      }),
    );
    expect(parsed).toEqual({
      ...defaultTableLayout(),
      order: ["b"],
      pinned: { a: "left" },
      widths: { a: 640 },
      precision: 2,
      naming: "technical",
      timePinned: false,
    });
  });

  it("colours cells by the first matching rule and never a missing value", () => {
    const rules = [
      { op: "lt" as const, value: -120, value2: null, color: "#dc2626" },
      { op: "between" as const, value: -100, value2: -110, color: "#ca8a04" },
      { op: "all" as const, value: null, value2: null, color: "#16a34a" },
    ];
    expect(cellColor(rules, -121.5)).toBe("#dc2626");
    expect(cellColor(rules, -120)).toBe("#16a34a");
    expect(cellColor(rules, -105)).toBe("#ca8a04");
    expect(cellColor(rules, null)).toBe(null);
    expect(cellColor(rules, "n/a")).toBe(null);
    expect(cellColor(undefined, -130)).toBe(null);
    expect(cellColor([{ op: "gt", value: null, value2: null, color: "#dc2626" }], 5)).toBe(null);

    const layout = setColumnColors(defaultTableLayout(), "a", rules);
    expect(parseTableLayout(JSON.stringify(layout)).colors["a"]).toEqual(rules);
    expect(setColumnColors(layout, "a", []).colors).toEqual({});
    expect(
      parseTableLayout(JSON.stringify({ colors: { a: [{ op: "nope", color: "red" }], b: 4 } }))
        .colors,
    ).toEqual({});
  });

  it("writes readable titles for technical labels and leaves sentences alone", () => {
    expect(readableMetricName("LTE_PDSCH_THP_0_PHY_DL_PCELL")).toBe("LTE DL PHY Throughput");
    expect(readableMetricName("NR_PDSCH_SCH_THP_PHY_DL_PSCELL")).toBe("NR PSCell DL Throughput");
    expect(readableMetricName("LTE_PDSCH_THP_PHY_DL_SCELL1")).toBe(
      "LTE PDSCH Throughput PHY DL SCELL1",
    );
    expect(readableMetricName("MAC DL throughput @ PCell")).toBe("MAC DL throughput @ PCell");
    expect(readableMetricName("RSRP")).toBe("RSRP");
  });
});
