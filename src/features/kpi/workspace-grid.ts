import type { WorkspaceLayout } from "./workspace-tabs";

export const GRID_GAP = 16;
export const AUTO_PANEL_WIDTH = 420;
export const MIN_PANEL_WIDTH = 260;

/** Derived from the available workspace container, never the browser viewport. */
export function workspaceColumns(layout: WorkspaceLayout, width: number, count: number): number {
  if (layout !== "auto") return Number(layout);
  return Math.max(
    1,
    Math.min(Math.max(1, count), Math.floor((width + GRID_GAP) / (AUTO_PANEL_WIDTH + GRID_GAP))),
  );
}

/** 1.162.0 — narrowest width (in twelfths) a panel may take in a work area of
 * this width: one panel per row below 720 px, two below 1100 px. An unknown
 * width (0, before the first measure) keeps the full range. */
export function minSpanForWidth(width: number): number {
  if (width > 0 && width < 720) return 12;
  if (width > 0 && width < 1100) return 6;
  return 3;
}

/** 1.162.0 — width actually drawn, in twelfths. */
export function effectiveSpan12(fullRow: boolean, saved: number, minSpan: number): number {
  if (fullRow) return 12;
  return Math.max(minSpan, Math.min(12, Math.round(saved)));
}

export function panelColumns(span: number | "full", cols: number): number {
  return span === "full" ? cols : Math.max(1, Math.min(span, cols));
}

/** A table cannot inherit a graph's previously saved narrow span. */
export function effectivePanelSpan(fullRow: boolean, savedSpan: number | "full"): number | "full" {
  return fullRow ? "full" : savedSpan;
}

/** Higher than any panel order a workspace can hold: tables sink below graphs. */
export const TABLE_PANEL_ORDER = 100_000;

/** A table keeps its place among other tables but never rises above a graph. */
export function sunkPanelOrder(fullRow: boolean, order: number): number {
  return fullRow ? TABLE_PANEL_ORDER + order : order;
}
