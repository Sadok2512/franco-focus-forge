// Unified workspace panel layout: one ordered collection of heterogeneous
// panels (KPI cards + Metrics cards) per workspace tab. Presentation only —
// never alters codes, filters, queries or data. Persisted in localStorage.
import { useEffect, useState } from "react";

export type PanelSpan = 1 | 2 | 3;
/** 1.162.0 — the workspace is a fluid 12-column grid. A panel width is a
 * number of twelfths, snapped to these stops (¼, ⅓, ½, ⅔, ¾, full). */
export const GRID_COLS = 12;
export const SPAN_STOPS = [3, 4, 6, 8, 9, 12] as const;
export interface PanelLayoutState {
  order: string[];
  /** Legacy width (thirds of a 3-column grid), read once as span × 4. */
  span: Record<string, PanelSpan>;
  /** 1.162.0 — width in twelfths. */
  span12: Record<string, number>;
  height: Record<string, number>;
  collapsed: Record<string, boolean>;
  titles: Record<string, string>;
  syncTime: boolean;
}
export const EMPTY_LAYOUT: PanelLayoutState = {
  order: [],
  span: {},
  span12: {},
  height: {},
  collapsed: {},
  titles: {},
  syncTime: false,
};

const key = (ws: string) => `bc4.panelLayout.${ws}`;
const EVT = "bc4-panel-layout";

export function loadLayout(ws: string): PanelLayoutState {
  try {
    const raw = localStorage.getItem(key(ws));
    if (raw) return { ...EMPTY_LAYOUT, ...(JSON.parse(raw) as Partial<PanelLayoutState>) };
  } catch {
    /* ignore */
  }
  return EMPTY_LAYOUT;
}
export function saveLayout(ws: string, s: PanelLayoutState) {
  try {
    localStorage.setItem(key(ws), JSON.stringify(s));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(EVT, { detail: ws }));
}

/** Position of a panel: saved order first, unknown panels keep natural order after. */
export function panelOrder(s: PanelLayoutState, id: string, natural: number): number {
  const i = s.order.indexOf(id);
  return i < 0 ? 1000 + natural : i;
}

/** Nearest width stop (¼, ⅓, ½, ⅔, ¾, full) to a requested number of twelfths. */
export function snapSpan12(requested: number, minSpan: number = SPAN_STOPS[0]): number {
  const allowed: number[] = SPAN_STOPS.filter((stop) => stop >= minSpan);
  return allowed.reduce((best, stop) =>
    Math.abs(stop - requested) < Math.abs(best - requested) ? stop : best,
  );
}

/** Saved width in twelfths, reading a legacy thirds value as span × 4. */
export function storedSpan12(s: PanelLayoutState, id: string): number | undefined {
  const twelfths = s.span12?.[id];
  if (twelfths !== undefined) return twelfths;
  const thirds = s.span?.[id];
  return thirds === undefined ? undefined : thirds * 4;
}

/** 1.162.0 — move `from` to the place of `to` (insertion, not exchange): the
 * panels in between shift by one, like reordering a list. */
export function movePanel(
  s: PanelLayoutState,
  present: string[],
  from: string,
  to: string,
): PanelLayoutState {
  const ids = [...present].sort(
    (a, b) => panelOrder(s, a, present.indexOf(a)) - panelOrder(s, b, present.indexOf(b)),
  );
  const fi = ids.indexOf(from),
    ti = ids.indexOf(to);
  if (fi < 0 || ti < 0 || fi === ti) return s;
  ids.splice(fi, 1);
  ids.splice(ti, 0, from);
  return { ...s, order: ids };
}

export function usePanelLayout(ws: string) {
  const [s, setS] = useState<PanelLayoutState>(() => loadLayout(ws));
  useEffect(() => {
    setS(loadLayout(ws));
    const h = (e: Event) => {
      if ((e as CustomEvent).detail === ws) setS(loadLayout(ws));
    };
    window.addEventListener(EVT, h);
    return () => window.removeEventListener(EVT, h);
  }, [ws]);
  const update = (fn: (prev: PanelLayoutState) => PanelLayoutState) =>
    saveLayout(ws, fn(loadLayout(ws)));
  return [s, update] as const;
}

/** Registry of panel ids currently rendered (for drag reordering across groups). */
export const presentPanels = new Set<string>();
