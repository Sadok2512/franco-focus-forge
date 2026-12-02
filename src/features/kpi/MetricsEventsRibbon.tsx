/** 1.97.0 (Phase 2 Charts) — Ribbon horizontal au-dessus de la grille de
 * cartes Metrics. Affiche les markers RRC / HO / RLF / Task du capture
 * actif comme icônes positionnées sur l'axe temporel (t_rel_s). Partage
 * `syncId` Recharts avec les cartes → le curseur de hover se synchronise
 * entre ribbon et toutes les cartes.
 *
 * Source back : `GET /projects/{p}/captures/{cap}/events?types=task,ho,rlf,rrc`.
 * Jamais fabriqué : si l'endpoint ne retourne rien, le ribbon est masqué.
 */
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { getCaptureEvents } from "@/lib/api/client";
import type { KpiQueryFilters } from "@/lib/api/project-kpi-schemas";
import {
  formatTick as formatTimeTick,
  tooltipTriple,
  type TimeAxisMeta,
  type TimeAxisMode,
} from "./time-axis";

import { eventColor, eventId, useActiveEvents } from "./active-events";

type Pt = { id: string; t_rel_s: number; y: number; label: string; type: string };

export function MetricsEventsRibbon({
  projectId,
  captureId,
  filters,
  syncId,
  timeAxisMode,
  timeMeta,
}: {
  projectId: string;
  captureId: string;
  filters: KpiQueryFilters;
  syncId?: string | undefined;
  timeAxisMode?: TimeAxisMode | undefined;
  timeMeta?: TimeAxisMeta | undefined;
}) {
  const q = useQuery({
    queryKey: ["capture-events", projectId, captureId, filters],
    queryFn: ({ signal }) => getCaptureEvents(projectId, captureId, signal, filters),
    enabled: !!captureId,
  });
  // Un group par type pour affecter une couleur et une "lane" y fixe.
  const { t } = useTranslation();
  const { isActive, toggle } = useActiveEvents();
  const [hover, setHover] = useState<string | null>(null);
  const byType = useMemo(() => {
    const buckets: Record<string, Pt[]> = {
      task: [],
      ho: [],
      rlf: [],
      rrc: [],
    };
    // One aligned row: X stays the real timestamp, no lanes.
    const yByType: Record<string, number> = { task: 1, ho: 1, rlf: 1, rrc: 1 };
    for (const m of q.data?.markers ?? []) {
      const y = yByType[m.type] ?? 1;
      (buckets[m.type] ??= []).push({
        id: eventId(captureId, m.type, m.seq),
        t_rel_s: m.t_rel_s,
        y,
        label: m.label,
        type: m.type,
      });
    }
    return buckets;
  }, [q.data, captureId]);
  const totalMarkers = (q.data?.markers ?? []).length;
  const header = t("eventsRibbon.header", { count: totalMarkers });
  // 1.161.14 — no "Loading events…" bar at start-up: the ribbon appears only
  // once markers exist, so the page does not jump when it loads.
  if (q.isPending) return null;
  if (q.isError) {
    return (
      <div className="kpi-metrics-events-ribbon" data-testid="metrics-events-ribbon">
        <small className="text-muted-foreground">
          {t("eventsRibbon.unavailable", { message: q.error.message })}
        </small>
      </div>
    );
  }
  if (totalMarkers === 0) return null;
  return (
    <div
      className="kpi-metrics-events-ribbon"
      data-testid="metrics-events-ribbon"
      data-markers={totalMarkers}
    >
      <small className="kpi-metrics-events-header text-muted-foreground">{header}</small>
      <div style={{ height: 28 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart
            margin={{ top: 6, right: 14, left: 4, bottom: 0 }}
            {...(syncId ? { syncId } : {})}
          >
            <XAxis
              type="number"
              dataKey="t_rel_s"
              domain={[0, "dataMax"]}
              tickCount={6}
              tick={{ fontSize: 9, fill: "#64748b", dy: 2 }}
              tickSize={0}
              axisLine={false}
              height={12}
              tickFormatter={(v: number) =>
                typeof v === "number"
                  ? formatTimeTick(v, timeAxisMode ?? "capture", timeMeta)
                  : String(v)
              }
            />
            <YAxis type="number" dataKey="y" domain={[0.5, 1.5]} hide />
            <Tooltip
              cursor={{ stroke: "#94a3b8", strokeDasharray: "2 2" }}
              contentStyle={{ fontSize: 10, padding: "3px 6px" }}
              formatter={(_v, _n, item: unknown) => {
                const d = (item as { payload?: { label?: string; type?: string } })?.payload;
                return [d?.label ?? "", d?.type?.toUpperCase() ?? ""];
              }}
              labelFormatter={(l: number) => {
                if (typeof l !== "number") return String(l);
                const trip = tooltipTriple(l, timeMeta);
                return [
                  trip.local && `Local ${trip.local}`,
                  trip.utc && `UTC ${trip.utc}`,
                  trip.capture,
                ]
                  .filter(Boolean)
                  .join(" · ");
              }}
            />
            {Object.entries(byType).map(([type, pts]) =>
              pts.length === 0 ? null : (
                <Scatter
                  key={type}
                  data={pts}
                  fill={eventColor(type)}
                  isAnimationActive={false}
                  cursor="pointer"
                  onClick={(d: unknown) => {
                    const p = ((d as { payload?: Pt }).payload ?? d) as Pt;
                    if (!p?.id) return;
                    toggle({
                      id: p.id,
                      captureId,
                      t_rel_s: p.t_rel_s,
                      label: p.label,
                      type: p.type,
                      color: eventColor(p.type),
                    });
                  }}
                  shape={(props: unknown) => {
                    const { cx, cy, payload } = props as { cx: number; cy: number; payload: Pt };
                    const on = isActive(payload.id);
                    const hov = hover === payload.id;
                    const c = eventColor(payload.type);
                    const r = on ? 5.5 : hov ? 5.75 : 4.75;
                    return (
                      <g
                        data-event-id={payload.id}
                        data-active={on || undefined}
                        style={{ cursor: "pointer" }}
                        onMouseEnter={() => setHover(payload.id)}
                        onMouseLeave={() => setHover((h) => (h === payload.id ? null : h))}
                      >
                        <rect x={cx - 12} y={cy - 12} width={24} height={24} fill="transparent" />
                        {on && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={r + 2.5}
                            fill="none"
                            stroke={c}
                            strokeOpacity={0.55}
                            strokeWidth={2}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill={c}
                          fillOpacity={on || hov ? 1 : 0.8}
                          stroke="#fff"
                          strokeWidth={1}
                        />
                      </g>
                    );
                  }}
                />
              ),
            )}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
