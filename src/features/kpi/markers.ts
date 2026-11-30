// User markers: permanent vertical marks on KPI graphs and marked rows of the
// KPI Data Table. Presentation state only — kept in localStorage per project,
// capture (source file) and workspace tab; never part of a request, never a
// change to a measurement.
import { useCallback, useSyncExternalStore } from "react";

export const MARKER_COLORS = [
  { id: "red", hex: "#DC2626" },
  { id: "blue", hex: "#2563EB" },
  { id: "green", hex: "#16A34A" },
  { id: "orange", hex: "#EA580C" },
  { id: "violet", hex: "#7C3AED" },
  { id: "turquoise", hex: "#0891B2" },
  { id: "yellow", hex: "#CA8A04" },
  { id: "grey", hex: "#64748B" },
] as const;
export const DEFAULT_MARKER_COLOR = MARKER_COLORS[0].hex;
export const MAX_TIME_MARKERS = 200;

export type TimeMarker = {
  /** M1, M2… — unique inside one project / capture / workspace. */
  id: string;
  n: number;
  /** Time of the real sample the marker was placed on (seconds since capture start). */
  t: number;
  /** Source sequence of that sample, used to find the table row. */
  seq: number | null;
  color: string;
  /** null: shared by every synchronized panel of the workspace (created with
   * Sync ON). Otherwise the id of the only graph that shows it (Sync OFF). */
  owner: string | null;
};
export type RowMarker = { key: string; color: string };
export type MarkerState = { nextColor: string; time: TimeMarker[]; rows: RowMarker[] };

export const emptyMarkers = (): MarkerState => ({
  nextColor: DEFAULT_MARKER_COLOR,
  time: [],
  rows: [],
});

export function markersKey(projectId: string, captureId: string, workspaceId: string) {
  return `bc4.markers.v1.${projectId}.${captureId}.${workspaceId}`;
}

const isColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

export function parseMarkers(raw: string | null): MarkerState {
  const state = emptyMarkers();
  if (!raw) return state;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (isColor(parsed["nextColor"])) state.nextColor = parsed["nextColor"];
    for (const item of Array.isArray(parsed["time"]) ? parsed["time"] : []) {
      const marker = item as Record<string, unknown>;
      const n = marker["n"];
      const t = marker["t"];
      if (
        typeof n !== "number" ||
        !Number.isInteger(n) ||
        n < 1 ||
        typeof t !== "number" ||
        !Number.isFinite(t) ||
        !isColor(marker["color"]) ||
        state.time.some((existing) => existing.n === n)
      ) {
        continue;
      }
      const seq = marker["seq"];
      state.time.push({
        id: `M${n}`,
        n,
        t,
        seq: typeof seq === "number" && Number.isFinite(seq) ? seq : null,
        color: marker["color"],
        owner: typeof marker["owner"] === "string" ? marker["owner"] : null,
      });
    }
    for (const item of Array.isArray(parsed["rows"]) ? parsed["rows"] : []) {
      const row = item as Record<string, unknown>;
      if (
        typeof row["key"] === "string" &&
        isColor(row["color"]) &&
        !state.rows.some((existing) => existing.key === row["key"])
      ) {
        state.rows.push({ key: row["key"], color: row["color"] });
      }
    }
  } catch {
    return emptyMarkers();
  }
  return state;
}

/** Markers a graph draws: the shared ones plus its own local ones. */
export function visibleTimeMarkers(state: MarkerState, graphId: string): TimeMarker[] {
  return state.time
    .filter((marker) => marker.owner === null || marker.owner === graphId)
    .sort((a, b) => a.t - b.t || a.n - b.n);
}

/** Markers shared across the workspace (table, Event Stream, every graph). */
export const sharedTimeMarkers = (state: MarkerState): TimeMarker[] =>
  state.time.filter((marker) => marker.owner === null).sort((a, b) => a.t - b.t || a.n - b.n);

/** Adds a marker with the next free number and the current colour. A second
 * marker on the same sample for the same audience is not added. */
export function addTimeMarker(
  state: MarkerState,
  t: number,
  seq: number | null,
  owner: string | null,
): MarkerState {
  if (!Number.isFinite(t) || state.time.length >= MAX_TIME_MARKERS) return state;
  if (state.time.some((marker) => marker.t === t && marker.owner === owner)) return state;
  const n = state.time.reduce((highest, marker) => Math.max(highest, marker.n), 0) + 1;
  return {
    ...state,
    time: [...state.time, { id: `M${n}`, n, t, seq, color: state.nextColor, owner }],
  };
}

export const removeTimeMarker = (state: MarkerState, id: string): MarkerState => ({
  ...state,
  time: state.time.filter((marker) => marker.id !== id),
});

export const setTimeMarkerColor = (state: MarkerState, id: string, color: string): MarkerState => ({
  ...state,
  time: state.time.map((marker) => (marker.id === id ? { ...marker, color } : marker)),
});

/** Removes every marker a graph shows; other graphs' local markers stay. */
export const clearTimeMarkers = (state: MarkerState, graphId: string): MarkerState => ({
  ...state,
  time: state.time.filter((marker) => marker.owner !== null && marker.owner !== graphId),
});

export const setNextMarkerColor = (state: MarkerState, color: string): MarkerState => ({
  ...state,
  nextColor: color,
});

export const rowMarkerColor = (state: MarkerState, key: string): string | null =>
  state.rows.find((row) => row.key === key)?.color ?? null;

export const markRow = (state: MarkerState, key: string, color: string): MarkerState => ({
  ...state,
  rows: [...state.rows.filter((row) => row.key !== key), { key, color }],
});

export const unmarkRow = (state: MarkerState, key: string): MarkerState => ({
  ...state,
  rows: state.rows.filter((row) => row.key !== key),
});

export const clearRowMarkers = (state: MarkerState): MarkerState => ({ ...state, rows: [] });

// ── Store ────────────────────────────────────────────────────────────────
// One cached state per storage key so every panel of a workspace reads the
// same object and re-renders together, without any data request.
const cache = new Map<string, MarkerState>();
const listeners = new Set<() => void>();
const EMPTY = emptyMarkers();

function read(key: string): MarkerState {
  const cached = cache.get(key);
  if (cached) return cached;
  let state = EMPTY;
  try {
    state = parseMarkers(localStorage.getItem(key));
  } catch {
    /* storage unavailable: markers stay in memory */
  }
  cache.set(key, state);
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (!event.key || !cache.has(event.key)) return;
    cache.delete(event.key);
    listener();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function updateMarkers(key: string, change: (state: MarkerState) => MarkerState) {
  const next = change(read(key));
  if (next === cache.get(key)) return;
  cache.set(key, next);
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
  for (const listener of [...listeners]) listener();
}

/** Markers of one project / capture / workspace; `null` key = nothing to mark yet. */
export function useMarkers(key: string | null) {
  const state = useSyncExternalStore(
    subscribe,
    () => (key ? read(key) : EMPTY),
    () => EMPTY,
  );
  const update = useCallback(
    (change: (state: MarkerState) => MarkerState) => {
      if (key) updateMarkers(key, change);
    },
    [key],
  );
  return [state, update] as const;
}
