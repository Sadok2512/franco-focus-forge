import { describe, expect, it } from "vitest";
import {
  DEFAULT_MARKER_COLOR,
  addTimeMarker,
  clearRowMarkers,
  clearTimeMarkers,
  emptyMarkers,
  markRow,
  parseMarkers,
  removeTimeMarker,
  rowMarkerColor,
  setNextMarkerColor,
  setTimeMarkerColor,
  sharedTimeMarkers,
  unmarkRow,
  visibleTimeMarkers,
} from "@/features/kpi/markers";

describe("user markers", () => {
  it("numbers markers M1, M2… in red by default and never reuses a live number", () => {
    let state = emptyMarkers();
    for (let i = 0; i < 10; i += 1) state = addTimeMarker(state, 10 + i, 100 + i, null);
    expect(state.time.map((marker) => marker.id)).toEqual(
      Array.from({ length: 10 }, (_, i) => `M${i + 1}`),
    );
    expect(state.time.every((marker) => marker.color === DEFAULT_MARKER_COLOR)).toBe(true);
    state = removeTimeMarker(state, "M4");
    expect(state.time).toHaveLength(9);
    state = addTimeMarker(state, 99, 999, null);
    expect(state.time.at(-1)?.id).toBe("M11");
    // Same sample, same audience: not duplicated.
    expect(addTimeMarker(state, 99, 999, null)).toBe(state);
  });

  it("uses the chosen colour for the next markers and recolours one marker only", () => {
    let state = addTimeMarker(emptyMarkers(), 1, 1, null);
    state = addTimeMarker(setNextMarkerColor(state, "#2563EB"), 2, 2, null);
    expect(state.time.map((marker) => marker.color)).toEqual(["#DC2626", "#2563EB"]);
    state = setTimeMarkerColor(state, "M1", "#16A34A");
    expect(state.time.map((marker) => marker.color)).toEqual(["#16A34A", "#2563EB"]);
  });

  it("keeps Sync OFF markers local to their graph", () => {
    let state = addTimeMarker(emptyMarkers(), 5, 50, null);
    state = addTimeMarker(state, 6, 60, "graph-a");
    state = addTimeMarker(state, 7, 70, "graph-b");
    expect(visibleTimeMarkers(state, "graph-a").map((marker) => marker.id)).toEqual(["M1", "M2"]);
    expect(visibleTimeMarkers(state, "graph-b").map((marker) => marker.id)).toEqual(["M1", "M3"]);
    expect(sharedTimeMarkers(state).map((marker) => marker.id)).toEqual(["M1"]);
    expect(clearTimeMarkers(state, "graph-a").time.map((marker) => marker.id)).toEqual(["M3"]);
  });

  it("marks rows by stable key and survives a storage round trip", () => {
    let state = markRow(emptyMarkers(), "77::349", "#DC2626");
    state = markRow(state, "90::349", "#2563EB");
    state = markRow(state, "77::349", "#16A34A");
    expect(rowMarkerColor(state, "77::349")).toBe("#16A34A");
    state = addTimeMarker(state, 12.5, 77, null);
    const restored = parseMarkers(JSON.stringify(state));
    expect(restored).toEqual(state);
    expect(rowMarkerColor(unmarkRow(restored, "77::349"), "77::349")).toBe(null);
    expect(clearRowMarkers(restored).rows).toEqual([]);
    expect(parseMarkers("not json")).toEqual(emptyMarkers());
    expect(parseMarkers(JSON.stringify({ time: [{ n: 0, t: 1, color: "red" }] })).time).toEqual([]);
  });
});
