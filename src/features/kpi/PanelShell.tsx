// Common panel frame: bidirectional grid-width/height resize, collapse,
// duplicate when supported (titles are fixed: no rename). Wraps the
// existing KPI/Metrics cards so their header, Chart Settings, export and
// fullscreen stay the single source of truth. `bare` suppresses only the
// shell chrome: maps still use the same persisted resize affordance as
// graphs and histograms.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { GripVertical } from "lucide-react";

export const PanelGridContext = createContext<{ cols: number; minSpan?: number }>({ cols: 12 });
export const MapPanelWidthContext = createContext<{
  wide: boolean;
  toggle: () => void;
} | null>(null);
import { useTranslation } from "react-i18next";

const MIN_PANEL_HEIGHT = 180;
// A panel may be taller than the viewport (the workspace scrolls). The ceiling
// only rejects a corrupt stored height (older builds could persist millions of
// pixels); it is not a layout limit.
export const MAX_PANEL_HEIGHT = 8000;
const RESIZE_SCROLL_EDGE = 36;
const RESIZE_SCROLL_STEP = 9;

export function clampPanelHeight(height: number): number {
  if (!Number.isFinite(height)) return MIN_PANEL_HEIGHT;
  return Math.max(MIN_PANEL_HEIGHT, Math.min(Math.round(height), MAX_PANEL_HEIGHT));
}

/** Nearest ancestor that scrolls vertically, else the page itself. */
function verticalScroller(element: HTMLElement): HTMLElement | null {
  const candidates: HTMLElement[] = [];
  for (let node = element.parentElement; node; node = node.parentElement) {
    const overflow = window.getComputedStyle(node).overflowY;
    if (overflow !== "auto" && overflow !== "scroll") continue;
    candidates.push(node);
    // `overflow-x: auto` computes overflow-y to `auto` too. Do not stop at
    // such a non-scrolling horizontal viewport when its vertical workspace
    // ancestor is the element that actually owns the scroll range.
    if (node.scrollHeight > node.clientHeight + 1) return node;
  }
  return (
    candidates.at(-1) ?? (document.scrollingElement as HTMLElement | null) ?? null
  );
}

import { effectiveSpan12, sunkPanelOrder } from "./workspace-grid";
import {
  GRID_COLS,
  movePanel,
  panelOrder,
  presentPanels,
  snapSpan12,
  storedSpan12,
  usePanelLayout,
  type PanelLayoutState,
  type PanelSpan,
} from "./panel-layout";

/** 1.162.0 — FLIP reflow: panels glide to their new place after a move or a
 * resize instead of jumping. Display only; skipped for reduced motion. */
function animateReflow(commit: () => void) {
  const shells = () =>
    Array.from(document.querySelectorAll<HTMLElement>(".kpi-panel-shell[data-panel-id]"));
  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const before = new Map(
    reduced ? [] : shells().map((el) => [el.dataset["panelId"], el.getBoundingClientRect()]),
  );
  commit();
  if (reduced) return;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const el of shells()) {
        const from = before.get(el.dataset["panelId"]);
        if (!from || typeof el.animate !== "function") continue;
        const to = el.getBoundingClientRect();
        const dx = from.left - to.left;
        const dy = from.top - to.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
          duration: 200,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        });
      }
    }),
  );
}

export function PanelShell({
  workspaceId,
  id,
  natural,
  defaultTitle,
  fullRow,
  defaultSpan,
  defaultHeight,
  minHeight,
  perRow,
  onDuplicate,
  bare: _bare = false,
  children,
}: {
  workspaceId: string;
  id: string;
  natural: number;
  defaultTitle: string;
  fullRow?: boolean;
  defaultSpan?: PanelSpan | "full";
  defaultHeight?: number;
  /** Smallest useful height of this panel's content (px). The corner cannot
   * shrink it further and a smaller stored height is raised to it. */
  minHeight?: number;
  perRow?: 1 | 2 | 3;
  onDuplicate?: (() => void) | undefined;
  bare?: boolean;
  children: (title: string) => ReactNode;
}) {
  const { t } = useTranslation();
  const { minSpan = 3 } = useContext(PanelGridContext);
  const [s, update] = usePanelLayout(workspaceId);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    presentPanels.add(id);
    return () => {
      presentPanels.delete(id);
    };
  }, [id]);
  // Panel titles are fixed (user decision): no rename, and a title stored by
  // an older build is ignored so every panel shows its real name.
  const title = defaultTitle;
  // 1.162.0 — width in twelfths of the work area. Tables always take the row.
  const defaultSpan12 =
    perRow !== undefined
      ? 12 / perRow
      : defaultSpan === "full"
        ? 12
        : (defaultSpan ?? 1) * 4;
  const span = effectiveSpan12(!!fullRow, storedSpan12(s, id) ?? defaultSpan12, minSpan);
  const saveSpan = (p: PanelLayoutState, next: number): PanelLayoutState => ({
    ...p,
    span12: { ...(p.span12 ?? {}), [id]: next },
  });
  const collapsed = !!s.collapsed[id];
  const storedHeight = s.height[id] ?? defaultHeight;
  const height =
    storedHeight === undefined
      ? undefined
      : Math.max(minHeight ?? 0, clampPanelHeight(storedHeight));
  // Older Timeline builds could persist a runaway height (tens of millions
  // of pixels). Normalise it once so the panel does not stay an apparently
  // empty, impossible-to-resize block on every reload.
  useEffect(() => {
    if (storedHeight === undefined || height === undefined || storedHeight === height) return;
    update((previous) => ({
      ...previous,
      height: { ...previous.height, [id]: height },
    }));
  }, [height, id, storedHeight, update]);
  return (
    <div
      className={`kpi-panel-shell kpi-panel-enter${dragging ? " is-dragging" : ""}${collapsed ? " is-collapsed" : ""}`}
      data-panel-id={id}
      data-testid={`panel-${id}`}
      data-sized={!collapsed && height ? "true" : undefined}
      data-spanned={storedSpan12(s, id) !== undefined ? "true" : undefined}
      data-span={span}
      style={{
        order: sunkPanelOrder(!!fullRow, panelOrder(s, id, natural)),
        gridColumn: fullRow ? "1 / -1" : `span ${span}`,
        height: !collapsed && height ? `${height}px` : undefined,
      }}
    >
      <button
        type="button"
        className="kpi-panel-grip"
        title={t("panel.move")}
        aria-label={t("panel.move")}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.stopPropagation();
          setDragging(true);
          let target: HTMLElement | null = null;
          const clearTarget = () => {
            target?.classList.remove("is-drop");
            target = null;
          };
          const onMove = (moveEvent: PointerEvent) => {
            const next = document
              .elementFromPoint(moveEvent.clientX, moveEvent.clientY)
              ?.closest<HTMLElement>(".kpi-panel-shell");
            if (next === target) return;
            clearTarget();
            if (next?.dataset["panelId"] && next.dataset["panelId"] !== id) {
              target = next;
              target.classList.add("is-drop");
            }
          };
          const onUp = (upEvent: PointerEvent) => {
            onMove(upEvent);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onCancel);
            const targetId = target?.dataset["panelId"];
            clearTarget();
            setDragging(false);
            if (targetId && targetId !== id) {
              animateReflow(() => update((p) => movePanel(p, [...presentPanels], id, targetId)));
            }
          };
          const onCancel = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onCancel);
            clearTarget();
            setDragging(false);
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
          window.addEventListener("pointercancel", onCancel);
        }}
      >
        <GripVertical size={14} aria-hidden="true" />
      </button>
      <MapPanelWidthContext.Provider
        value={{
          wide: span === 12,
          toggle: () => animateReflow(() => update((p) => saveSpan(p, span === 12 ? 6 : 12))),
        }}
      >
        {children(title)}
      </MapPanelWidthContext.Provider>
      {!collapsed && (
        <span
          className="kpi-panel-resize"
          title={t("panel.resize")}
          aria-label={t("panel.resize")}
          onPointerDown={(e) => {
            const el = e.currentTarget.parentElement as HTMLElement;
            // Metric cards sit below a `display: contents` wrapper, whose
            // bounding box is empty. Always measure the real workspace grid.
            const grid = el.closest<HTMLElement>(".kpi-graph-grid") ?? el.parentElement;
            const startRect = el.getBoundingClientRect();
            const startX = e.clientX;
            const startY = e.clientY;
            const startH = startRect.height;
            const startColumns = span;
            const gridWidth = grid?.getBoundingClientRect().width ?? startRect.width;
            const gridStyle = grid ? window.getComputedStyle(grid) : null;
            const gap = Number.parseFloat(gridStyle?.columnGap ?? "0") || 0;
            const columnWidth = (gridWidth - gap * (GRID_COLS - 1)) / GRID_COLS;
            let resizedColumns = startColumns;
            // Restored if the gesture is cancelled, so an interrupted drag
            // never leaves a half-applied size on screen.
            const previousHeight = el.style.height;
            const previousColumn = el.style.gridColumn;
            let frame = 0;
            let latest: { x: number; y: number } | null = null;
            // Growing past the bottom of the screen: the workspace scrolls with
            // the pointer and the scrolled distance counts as drag distance.
            // Only the distance scrolled by this gesture's own auto-scroll is
            // counted. Reading the scroller's position instead made a panel at
            // the bottom of the workspace collapse: shrinking it shortens the
            // page, the browser pulls the scroll position back, and that pull
            // was mistaken for more dragging.
            const scroller = verticalScroller(el);
            let autoScrolled = 0;
            e.preventDefault();
            el.classList.add("is-resizing");
            document.body.classList.add("kpi-panel-resizing");
            const apply = (x: number, y: number) => {
              const h = Math.max(
                minHeight ?? 0,
                clampPanelHeight(startH + y - startY + autoScrolled),
              );
              el.style.height = `${h}px`;
              if (!fullRow && minSpan < 12 && columnWidth > 0) {
                const requestedWidth = startRect.width + x - startX;
                // Snap to ¼, ⅓, ½, ⅔, ¾ or full of the work area.
                resizedColumns = snapSpan12(
                  (requestedWidth + gap) / (columnWidth + gap),
                  minSpan,
                );
                el.style.gridColumn = `span ${resizedColumns}`;
              }
              // Live size read-out drawn by CSS next to the handle.
              el.dataset["resizeSize"] =
                `${fullRow ? 12 : resizedColumns}/12 · ${Math.round(h)} px`;
              window.dispatchEvent(new CustomEvent("bc4:workspace-resize"));
              return h;
            };
            // One layout pass per animation frame: pointermove can fire several
            // times per frame, and every pass makes the charts re-measure.
            const step = () => {
              frame = 0;
              if (!latest) return;
              apply(latest.x, latest.y);
              // Held near the bottom edge: keep scrolling (and growing) without
              // needing further pointer movement.
              // The bottom edge that matters is the scrolling area's own (the
              // workspace sits above the tab bar), not only the window's.
              const edge =
                scroller && scroller !== document.scrollingElement
                  ? Math.min(window.innerHeight, scroller.getBoundingClientRect().bottom)
                  : window.innerHeight;
              if (scroller && latest.y > edge - RESIZE_SCROLL_EDGE) {
                // Grow first so the page has room to scroll, then follow it.
                autoScrolled += RESIZE_SCROLL_STEP;
                apply(latest.x, latest.y);
                const before = scroller.scrollTop;
                scroller.scrollTop = before + RESIZE_SCROLL_STEP;
                const moved = scroller.scrollTop - before;
                if (moved !== RESIZE_SCROLL_STEP) {
                  // The page did not scroll that far: count only what it did.
                  autoScrolled += moved - RESIZE_SCROLL_STEP;
                  apply(latest.x, latest.y);
                }
                if (moved > 0) frame = window.requestAnimationFrame(step);
              }
            };
            const onMove = (m: PointerEvent) => {
              latest = { x: m.clientX, y: m.clientY };
              if (!frame) frame = window.requestAnimationFrame(step);
            };
            const finish = () => {
              window.removeEventListener("pointermove", onMove);
              window.removeEventListener("pointerup", onUp);
              window.removeEventListener("pointercancel", onCancel);
              if (frame) window.cancelAnimationFrame(frame);
              frame = 0;
              el.classList.remove("is-resizing");
              document.body.classList.remove("kpi-panel-resizing");
              delete el.dataset["resizeSize"];
            };
            const onUp = (m: PointerEvent) => {
              finish();
              // Apply the release position synchronously so the saved size is
              // exactly what the pointer ended on, even if a frame was pending.
              const h = apply(m.clientX, m.clientY);
              delete el.dataset["resizeSize"];
              const committed = (p: PanelLayoutState): PanelLayoutState => ({
                ...(fullRow ? p : saveSpan(p, resizedColumns)),
                height: { ...p.height, [id]: h },
              });
              if (resizedColumns !== startColumns) animateReflow(() => update(committed));
              else update(committed);
              window.dispatchEvent(new CustomEvent("bc4:workspace-resize"));
            };
            const onCancel = () => {
              finish();
              el.style.height = previousHeight;
              el.style.gridColumn = previousColumn;
              window.dispatchEvent(new CustomEvent("bc4:workspace-resize"));
            };
            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
            window.addEventListener("pointercancel", onCancel);
          }}
        />
      )}
    </div>
  );
}
