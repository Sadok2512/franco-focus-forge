import { z } from "zod";
import { kpiFetch } from "./project-kpi";
import { taskQuery } from "./task-analytics";
import type { KpiQueryFilters } from "./project-kpi-schemas";
import {
  MetricSchema,
  MetricCatalogResponseSchema,
  MetricAnalysisSchema,
  MetricLatestSchema,
  MetricMapResponseSchema,
  MetricSeriesSchema,
  EventsSchema,
  MetricAggregateSchema,
  type MetricAggregate,
} from "./metrics-schemas";
export type { ChronogramData, ChronogramEvents } from "./metrics-schemas";
export const getMetrics = (
  p: string,
  captureIdsOrSignal: string[] | AbortSignal = [],
  requestSignal?: AbortSignal,
) => {
  const captureIds = Array.isArray(captureIdsOrSignal) ? captureIdsOrSignal : [];
  const signal = Array.isArray(captureIdsOrSignal) ? requestSignal : captureIdsOrSignal;
  const query = new URLSearchParams();
  query.set("compact", "true");
  for (const captureId of captureIds) query.append("capture_id", captureId);
  const suffix = `?${query}`;
  return kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics${suffix}`,
    MetricCatalogResponseSchema,
    signal,
  );
};
/** 0.64.0 (F1) — agrégats d'une métrique NMF par groupe. */
export const getMetricAggregate = (
  p: string,
  code: string,
  groupBy: "none" | "operator" | "band" | "operator_band",
  filters: KpiQueryFilters = {},
  signal?: AbortSignal,
): Promise<MetricAggregate> =>
  kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics/${encodeURIComponent(code)}/aggregate?group_by=${groupBy}&${new URLSearchParams(taskQuery(filters))}`,
    MetricAggregateSchema,
    signal,
  );
export const getMetricCaptures = (p: string, f: KpiQueryFilters, signal?: AbortSignal) =>
  kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics/captures${taskQuery(f)}`,
    z.array(
      z.object({
        capture_id: z.string(),
        label: z.string(),
        // 1.92.0 — kind back 0.76.1 : 'ue'|'scanner'|null.
        kind: z.enum(["ue", "scanner"]).nullable().optional(),
      }),
    ),
    signal,
  );

/** Build a metric request query with a single authoritative capture id.
 * `taskQuery` also carries the workspace capture filter; using `set` here
 * prevents the same key being emitted twice when an endpoint requires it as
 * an explicit argument. */
export function metricRequestQuery(
  capture: string,
  filters: KpiQueryFilters,
  values: Record<string, string>,
) {
  const query = new URLSearchParams(taskQuery(filters));
  query.set("capture_id", capture);
  for (const [key, value] of Object.entries(values)) query.set(key, value);
  return query;
}

export const getMetricSeries = (
  p: string,
  capture: string,
  codes: string[],
  signal?: AbortSignal,
  range?: { from_seq: number; to_seq: number },
  filters: KpiQueryFilters = {},
) =>
  kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics/series?${metricRequestQuery(capture, filters, { codes: codes.join(","), max_points: "2000", ...(range ? { from_seq: String(range.from_seq), to_seq: String(range.to_seq) } : {}) })}`,
    MetricSeriesSchema,
    signal,
  );

/** Certified legacy series values without the CSV and verbose tooltips that
 * Signaling never consumes. */
export const getMetricRadioSeries = (
  p: string,
  capture: string,
  codes: string[],
  signal?: AbortSignal,
  maxPoints = 2000,
) =>
  kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics/series?${metricRequestQuery(capture, {}, { codes: codes.join(","), max_points: String(maxPoints), compact: "true" })}`,
    MetricSeriesSchema,
    signal,
  );
export const getCaptureEvents = (
  p: string,
  capture: string,
  signal?: AbortSignal,
  filters: KpiQueryFilters = {},
) =>
  kpiFetch(
    `/projects/${encodeURIComponent(p)}/captures/${encodeURIComponent(capture)}/events?types=task,ho,rlf,rrc&${new URLSearchParams(taskQuery(filters))}`,
    EventsSchema,
    signal,
  );

export const getMetricAnalysis = (
  p: string,
  capture: string,
  codes: string[],
  filters: KpiQueryFilters,
  options: {
    group_by: string;
    include_map: boolean;
    x?: string;
    page?: number;
    page_size?: number;
    table_only?: boolean;
    cell_pci?: number;
    cell_arfcn?: number;
    from_seq?: number;
    to_seq?: number;
  },
  signal?: AbortSignal,
) =>
  kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics/table?${metricRequestQuery(capture, filters, { codes: codes.join(","), group_by: options.group_by, include_map: String(options.include_map), table_only: String(options.table_only ?? false), page: String(options.page ?? 1), page_size: String(options.page_size ?? 25), ...(options.x ? { x: options.x } : {}), ...(options.cell_pci != null ? { cell_pci: String(options.cell_pci) } : {}), ...(options.cell_arfcn != null ? { cell_arfcn: String(options.cell_arfcn) } : {}), ...(options.from_seq != null ? { from_seq: String(options.from_seq) } : {}), ...(options.to_seq != null ? { to_seq: String(options.to_seq) } : {}) })}`,
    MetricAnalysisSchema,
    signal,
  );

/** Last row at or before `atSeq` for each code, in one request
 *  (GET /metrics/latest, backend 0.137.0). Without `atSeq`: last row of the
 *  capture. Callers fall back to /metrics/table on 404/405 (older backend). */
export const getMetricLatest = (
  p: string,
  capture: string,
  codes: string[],
  filters: KpiQueryFilters,
  atSeq: number | null | undefined,
  signal?: AbortSignal,
) =>
  kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics/latest?${metricRequestQuery(capture, filters, { codes: codes.join(","), ...(atSeq != null ? { at_seq: String(atSeq) } : {}) })}`,
    MetricLatestSchema,
    signal,
  );

/** Load every geolocated point without running table, histogram or CSV work. */
export const getMetricMap = (
  p: string,
  capture: string,
  codes: string[],
  filters: KpiQueryFilters,
  signal?: AbortSignal,
) =>
  kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics/map?${metricRequestQuery(capture, filters, { codes: codes.join(","), compact: "true" })}`,
    MetricMapResponseSchema,
    signal,
  );
