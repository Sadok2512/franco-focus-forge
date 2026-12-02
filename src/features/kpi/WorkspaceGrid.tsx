import { useEffect, useRef, useState, type ReactNode } from "react";
import { PanelGridContext } from "./PanelShell";
import { minSpanForWidth } from "./workspace-grid";
import type { WorkspaceLayout } from "./workspace-tabs";

export function WorkspaceGrid({
  layout,
  count,
  hidden,
  fillAvailable = false,
  children,
}: {
  layout: WorkspaceLayout;
  count: number;
  hidden?: boolean;
  fillAvailable?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setWidth(entry.contentRect.width);
        // MapLibre/ECharts panels can have been hidden, collapsed or moved.
        // Notify mounted visualisations after the grid owns its new size so
        // reactivation never leaves a stale canvas or misplaced overlays.
        requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("bc4:workspace-resize")));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // 1.162.0 — fluid 12-column grid; the old "n per row" layout is gone.
  // Each panel owns its width (¼ … full); `dense` packing back-fills holes.
  const minSpan = minSpanForWidth(width);
  const density = minSpan >= 12 ? 1 : minSpan >= 6 ? 2 : 3;
  void layout;
  void count;
  return (
    <div
      ref={ref}
      className={`kpi-workspace-grid-viewport${fillAvailable ? " is-map-only" : ""}`}
      hidden={hidden}
    >
      <div
        className="kpi-graph-grid"
        data-columns={density}
        data-unified="true"
        data-testid="workspace-panel-grid"
        style={{
          gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
          gridAutoFlow: "row dense",
        }}
      >
        <PanelGridContext.Provider value={{ cols: 12, minSpan }}>
          {children}
        </PanelGridContext.Provider>
      </div>
    </div>
  );
}
