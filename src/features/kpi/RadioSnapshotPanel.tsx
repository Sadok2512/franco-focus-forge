import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Clock3,
  GripVertical,
  Loader2,
  Plus,
  Radio,
  RotateCcw,
  Settings2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { getMetricAnalysis, getMetricLatest } from "@/lib/api/client";
import { ApiHttpError } from "@/lib/api/http";
import type { MetricInfo } from "@/lib/api/metrics-schemas";
import type { KpiQueryFilters } from "@/lib/api/project-kpi-schemas";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { WorkspacePanelMenu } from "./WorkspacePanelMenu";
import { PanelExportSubmenu } from "./PanelExportSubmenu";
import { csvFileBase, csvFromRows, type CsvCell } from "./panel-export";
import { downloadCsv } from "./workspace-model";
import { MAP_METRIC_MIME, readMapMetric } from "./map-metric-drop";
import { usePointSync } from "./point-sync";
import {
  CARRIER_FIELDS,
  CARRIER_FRESH_S,
  CARRIER_MEASURES,
  CARRIER_STATE_FIELDS,
  carrierFresh,
  carrierLabel,
  carrierThreshold,
  radioSummary,
  snapshotCarriers,
  snapshotLayout,
  type CarrierField,
  type CarrierMeasure,
  type CarrierTech,
  type SnapshotCarrier,
  type SnapshotLayout,
} from "./radio-snapshot-carriers";

export type SnapshotThreshold = {
  min: number;
  max: number;
  warning: number;
  good: number;
  direction: "higher" | "lower";
  colors: [string, string, string];
};

export type RadioSnapshotConfiguration = {
  metrics: string[];
  showBadges: boolean;
  thresholds: Record<string, SnapshotThreshold>;
};

export const DEFAULT_SNAPSHOT_METRICS = [
  "cell_rsrp@lte-type-0",
  "cell_rsrq@lte-type-0",
  "cell_sinr@lte-type-0",
  "cell_rsrp@nr-type-199",
  "cell_rsrq@nr-type-199",
  "cell_sinr@nr-type-199",
] as const;

const DEFAULT_COLORS: [string, string, string] = ["#ef4444", "#f59e0b", "#22c55e"];

/** Last row that really carries `code`, by sequence. Rows without a value for
 * the metric are ignored; nothing is interpolated or borrowed from another row. */
export function lastSnapshotSample<
  Row extends { seq_last: number; values: Record<string, unknown> },
>(rows: readonly Row[], code: string): Row | undefined {
  let best: Row | undefined;
  for (const row of rows) {
    if (row.values[code] == null) continue;
    if (!best || row.seq_last > best.seq_last) best = row;
  }
  return best;
}

export function defaultSnapshotThreshold(code: string): SnapshotThreshold {
  const key = code.toLowerCase();
  if (key.includes("rsrp"))
    return {
      min: -140,
      max: -40,
      warning: -110,
      good: -90,
      direction: "higher",
      colors: DEFAULT_COLORS,
    };
  if (key.includes("rsrq"))
    return {
      min: -30,
      max: 0,
      warning: -20,
      good: -10,
      direction: "higher",
      colors: DEFAULT_COLORS,
    };
  if (key.includes("sinr") || key.includes("snr"))
    return { min: -20, max: 40, warning: 0, good: 15, direction: "higher", colors: DEFAULT_COLORS };
  if (key.includes("cqi"))
    return { min: 0, max: 15, warning: 5, good: 10, direction: "higher", colors: DEFAULT_COLORS };
  if (key.includes("bler"))
    return { min: 0, max: 100, warning: 10, good: 2, direction: "lower", colors: DEFAULT_COLORS };
  return { min: 0, max: 100, warning: 35, good: 70, direction: "higher", colors: DEFAULT_COLORS };
}

export function snapshotMetricAvailable(metric: MetricInfo) {
  return (
    metric.available &&
    metric.n_in_project > 0 &&
    (metric.kind === "numeric" || metric.kind === "KPI")
  );
}

/** Metrics a user may add by hand: anything the project really carries with a
 * value per sample. Events and dimensions have no sample value to show. */
export function snapshotMetricPickable(metric: MetricInfo) {
  return (
    // Capture metadata (file name, size, decoder version…) has no value at an
    // instant: it is not a radio snapshot metric.
    !metric.code.startsWith("cap_file_") &&
    metric.tech !== "CAPTURE" &&
    metric.available &&
    metric.n_in_project > 0 &&
    metric.kind !== "event" &&
    metric.kind !== "DIMENSION"
  );
}

/** Sources used by the fixed carrier tables. Configuration identifiers such
 * as band, bandwidth and beam index are DIMENSION metrics in the catalogue,
 * so they must remain eligible even though users cannot add arbitrary
 * dimensions to My Metrics. */
export function snapshotFixedMetricAvailable(metric: MetricInfo) {
  return metric.available && metric.n_in_project > 0 && metric.kind !== "event";
}

export function defaultSnapshotConfiguration(
  catalog: MetricInfo[],
  initialMetric?: string,
): RadioSnapshotConfiguration {
  const available = new Set(catalog.filter(snapshotMetricAvailable).map((metric) => metric.code));
  const metrics = DEFAULT_SNAPSHOT_METRICS.filter((code) => available.has(code));
  if (initialMetric && available.has(initialMetric) && !metrics.includes(initialMetric as never)) {
    metrics.push(initialMetric as (typeof DEFAULT_SNAPSHOT_METRICS)[number]);
  }
  const selected = metrics.length
    ? [...metrics]
    : initialMetric && available.has(initialMetric)
      ? [initialMetric]
      : [];
  return {
    metrics: selected,
    showBadges: true,
    thresholds: Object.fromEntries(selected.map((code) => [code, defaultSnapshotThreshold(code)])),
  };
}

export function radioSnapshotStorageKey(workspaceId: string, panelId: string) {
  return `bc4.radio-snapshot.v1.${workspaceId}.${panelId}`;
}

export function readRadioSnapshotConfiguration(
  workspaceId: string,
  panelId: string,
  catalog: MetricInfo[],
  initialMetric?: string,
): RadioSnapshotConfiguration {
  const fallback = defaultSnapshotConfiguration(catalog, initialMetric);
  try {
    const parsed = JSON.parse(
      localStorage.getItem(radioSnapshotStorageKey(workspaceId, panelId)) ?? "null",
    ) as Partial<RadioSnapshotConfiguration> | null;
    if (!parsed || !Array.isArray(parsed.metrics)) return fallback;
    const available = new Set(catalog.filter(snapshotMetricPickable).map((metric) => metric.code));
    const metrics = parsed.metrics.filter(
      (code): code is string => typeof code === "string" && available.has(code),
    );
    return {
      metrics,
      showBadges: parsed.showBadges !== false,
      thresholds: Object.fromEntries(
        metrics.map((code) => [code, parsed.thresholds?.[code] ?? defaultSnapshotThreshold(code)]),
      ),
    };
  } catch {
    return fallback;
  }
}

export function writeRadioSnapshotConfiguration(
  workspaceId: string,
  panelId: string,
  configuration: RadioSnapshotConfiguration,
) {
  try {
    localStorage.setItem(
      radioSnapshotStorageKey(workspaceId, panelId),
      JSON.stringify(configuration),
    );
  } catch {
    /* The mounted panel remains authoritative when storage is unavailable. */
  }
}

export function snapshotBarPosition(value: number, threshold: SnapshotThreshold) {
  if (!Number.isFinite(value) || threshold.max <= threshold.min) return 0;
  return Math.max(
    0,
    Math.min(100, ((value - threshold.min) / (threshold.max - threshold.min)) * 100),
  );
}

export function snapshotValueColor(value: number, threshold: SnapshotThreshold) {
  if (threshold.direction === "lower") {
    if (value <= threshold.good) return threshold.colors[2];
    if (value <= threshold.warning) return threshold.colors[1];
    return threshold.colors[0];
  }
  if (value >= threshold.good) return threshold.colors[2];
  if (value >= threshold.warning) return threshold.colors[1];
  return threshold.colors[0];
}

export function reorderSnapshotMetrics(metrics: string[], from: string, to: string) {
  if (from === to || !metrics.includes(from) || !metrics.includes(to)) return metrics;
  const fromIndex = metrics.indexOf(from);
  const toIndex = metrics.indexOf(to);
  const next = [...metrics];
  next.splice(fromIndex, 1);
  next.splice(toIndex, 0, from);
  return next;
}

function unique(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

const SNAPSHOT_CONCURRENCY = 4;
/** Delay before a new selection is read (ms). */
const SNAPSHOT_SETTLE_MS = 400;

/**
 * Name of a cell as the cell reference publishes it: site name and sector.
 * Null when the API did not identify the cell; nothing is matched here.
 */
/** True when the API matched the cell as a candidate, not a proven identity. */
export function isProbableCell(confidence: string | null | undefined): boolean {
  return !!confidence && /probable|nearest/.test(confidence);
}

export function referenceCellName(
  row:
    | {
        cell_name?: string | null | undefined;
        cell_site_name?: string | null | undefined;
        cell_sector?: string | null | undefined;
      }
    | undefined,
): string | null {
  // The reference's own cell name wins; site · sector is the fallback.
  const name = row?.cell_name?.trim();
  if (name) return name;
  const site = row?.cell_site_name?.trim();
  if (!site) return null;
  const sector = row?.cell_sector?.trim();
  return sector ? `${site} · ${sector}` : site;
}

/** Band number from the value the API publishes. The decoder encodes the
 * band as 70000 + n for LTE and 90000 + n for NR (seen live: 70007 = B7 on
 * EARFCN 3350, 90078 = n78). A plain band number is kept; any other value is
 * not a band we can read and stays null ("—"). */
export function decodeBand(raw: number, tech: "LTE" | "NR"): number | null {
  if (!Number.isInteger(raw) || raw <= 0) return null;
  const base = tech === "LTE" ? 70000 : 90000;
  if (raw > base && raw < base + 1000) return raw - base;
  if (raw < 1000) return raw;
  return null;
}

/** Codes per GET /metrics/latest request (backend limit: 64). */
export const SNAPSHOT_LATEST_MAX_CODES = 64;

/** Set once the API answered 404/405 on /metrics/latest: this page then keeps
 *  the per-metric table reads instead of probing the endpoint on every click. */
let latestEndpointMissing = false;

/** Sequence span read before the clicked point before falling back to the
 *  whole capture start (see the Radio Snapshot rule in AGENTS.md). */
export const SNAPSHOT_SEQ_WINDOW = 20_000;

/** Ranges tried in order to find the last sample at or before `targetSeq`. */
export function snapshotReadRanges(
  targetSeq: number | null | undefined,
): Array<{ from_seq?: number; to_seq?: number }> {
  if (targetSeq == null || !Number.isFinite(targetSeq)) return [{}];
  const full = { from_seq: 0, to_seq: targetSeq };
  const windowStart = Math.max(0, targetSeq - SNAPSHOT_SEQ_WINDOW);
  return windowStart === 0 ? [full] : [{ from_seq: windowStart, to_seq: targetSeq }, full];
}

/** Runs `task` over `items`, `size` at a time, keeping the input order. */
async function inBatches<T, R>(
  items: readonly T[],
  size: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += size) {
    results.push(...(await Promise.all(items.slice(start, start + size).map(task))));
  }
  return results;
}

export function RadioSnapshotPanel({
  projectId,
  captureId,
  workspaceId,
  panelId,
  title,
  initialMetric,
  catalog,
  displayNames,
  filters,
  onRemove,
}: {
  projectId: string;
  captureId: string;
  workspaceId: string;
  panelId: string;
  title: string;
  initialMetric: string;
  catalog: MetricInfo[];
  displayNames?: ReadonlyMap<string, string>;
  filters: KpiQueryFilters;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const displayName = (code: string, fallback: string) => displayNames?.get(code) ?? fallback;
  const pointSync = usePointSync();
  const rootRef = useRef<HTMLElement>(null);
  const [layout, setLayout] = useState<SnapshotLayout>("large");
  useEffect(() => {
    const element = rootRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    // The widget's own width decides the layout, never the screen width.
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) setLayout(snapshotLayout(width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [configuration, setConfiguration] = useState(() =>
    readRadioSnapshotConfiguration(workspaceId, panelId, catalog, initialMetric),
  );
  const [addOpen, setAddOpen] = useState(false);
  const [configuredMetric, setConfiguredMetric] = useState<string | null>(null);
  const [metricSearch, setMetricSearch] = useState("");
  const [dropOver, setDropOver] = useState(false);

  useEffect(() => {
    if (!catalog.length) return;
    setConfiguration(readRadioSnapshotConfiguration(workspaceId, panelId, catalog, initialMetric));
  }, [catalog, initialMetric, panelId, workspaceId]);

  const save = (next: RadioSnapshotConfiguration) => {
    setConfiguration(next);
    writeRadioSnapshotConfiguration(workspaceId, panelId, next);
  };
  const availableMetrics = useMemo(() => catalog.filter(snapshotMetricPickable), [catalog]);
  const metricByCode = useMemo(
    () => new Map(availableMetrics.map((metric) => [metric.code, metric])),
    [availableMetrics],
  );
  const addMetric = (code: string) => {
    if (!metricByCode.has(code) || configuration.metrics.includes(code)) return;
    save({
      ...configuration,
      metrics: [...configuration.metrics, code],
      thresholds: {
        ...configuration.thresholds,
        [code]: defaultSnapshotThreshold(code),
      },
    });
  };
  const removeMetric = (code: string) => {
    const thresholds = { ...configuration.thresholds };
    delete thresholds[code];
    save({
      ...configuration,
      metrics: configuration.metrics.filter((metric) => metric !== code),
      thresholds,
    });
  };
  const moveMetric = (from: string, to: string) => {
    const metrics = reorderSnapshotMetrics(configuration.metrics, from, to);
    if (metrics !== configuration.metrics) save({ ...configuration, metrics });
  };
  const selectedPoint =
    pointSync.selection?.projectId === projectId && pointSync.selection.captureId === captureId
      ? pointSync.selection
      : null;
  // With point sync active the snapshot follows the clicked point; otherwise it
  // shows the end of the capture. Each metric is read on its own, because
  // metrics of different cells never share one table row and are not sampled
  // at the same sequences: a metric shows its last real sample at or before
  // the target sequence, and that sample's own sequence stays visible.
  // The selection can move many times a second (time cursor, graph hover
  // clicks). The snapshot waits until it settles before reading its metrics,
  // so a moving selection does not send a burst of requests to the API.
  const liveSeq = selectedPoint?.seq;
  const liveTime = selectedPoint?.tRelS ?? null;
  // Sequence and instant settle together: the freshness of a sample is always
  // judged against the instant its data was read for.
  const [target, setTarget] = useState({ seq: liveSeq, tRelS: liveTime });
  useEffect(() => {
    const timer = setTimeout(() => setTarget({ seq: liveSeq, tRelS: liveTime }), SNAPSHOT_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [liveSeq, liveTime]);
  const targetSeq = target.seq;
  // Fixed LTE / NR blocks: serving carriers recognised from the API's metric
  // names. They are always read and cannot be removed; the user's own list
  // below holds every other metric.
  const fixedCarriers = useMemo(
    () =>
      // Band, bandwidth and SSB are categorical / dimension metrics in the
      // catalogue: every non-event metric the project carries is eligible
      // (a carrier itself still exists only through its RSRP/RSRQ/SINR).
      snapshotCarriers(
        catalog.filter(snapshotFixedMetricAvailable),
        (code, fallback) => displayNames?.get(code) ?? fallback,
      ),
    [catalog, displayNames],
  );
  // Band, bandwidth, RSSI and SSB codes are read only through /metrics/latest
  // (one request); the per-metric fallback keeps to RSRP / RSRQ / SINR.
  const fieldCodes = useMemo(
    () =>
      new Set(
        fixedCarriers.flatMap((carrier) =>
          CARRIER_FIELDS.flatMap((field) => carrier.fields[field] ?? []),
        ),
      ),
    [fixedCarriers],
  );
  const fixedCodes = useMemo(
    () =>
      new Set(
        fixedCarriers.flatMap((carrier) =>
          [...CARRIER_MEASURES.flatMap((measure) => carrier.codes[measure] ?? [])].concat(
            CARRIER_FIELDS.flatMap((field) => carrier.fields[field] ?? []),
          ),
        ),
      ),
    [fixedCarriers],
  );
  const userMetrics = configuration.metrics.filter((code) => !fixedCodes.has(code));
  const queryCodes = unique([...fixedCodes, ...userMetrics]);
  const samples = useQuery({
    queryKey: [
      "radio-snapshot-samples",
      projectId,
      captureId,
      targetSeq ?? null,
      queryCodes,
      filters,
    ],
    queryFn: async ({ signal }) => {
      // One request for every metric when the API has /metrics/latest.
      const latest = await readLatest(queryCodes, signal);
      if (latest) return latest;
      // Older API: at most four metrics are read at a time; the fixed blocks
      // add a dozen metrics and firing them all at once could overload it.
      const tableCodes = queryCodes.filter((code) => !fieldCodes.has(code));
      return inBatches(tableCodes, SNAPSHOT_CONCURRENCY, async (code) => {
        // One metric failing (a carrier this capture does not carry, a
        // refused selector) must not blank the whole panel: that metric
        // reads N/D and the others keep their values.
        try {
          return await readSample(code, signal);
        } catch (cause) {
          if (signal.aborted) throw cause;
          return { code, row: undefined, column: undefined, failed: true as const };
        }
      });
    },
    enabled: queryCodes.length > 0,
    staleTime: 60_000,
    retry: false,
    // Keep the previous instant on screen while the next one loads: no blank
    // panel and no layout jump when the cursor moves.
    placeholderData: keepPreviousData,
  });
  /** Samples from GET /metrics/latest, or `null` when this API has no such
   *  endpoint (404/405): the caller then uses the per-metric table reads. */
  async function readLatest(codes: string[], signal: AbortSignal) {
    if (latestEndpointMissing) return null;
    const results = [];
    try {
      for (let i = 0; i < codes.length; i += SNAPSHOT_LATEST_MAX_CODES) {
        const chunk = codes.slice(i, i + SNAPSHOT_LATEST_MAX_CODES);
        const answer = await getMetricLatest(projectId, captureId, chunk, filters, targetSeq, signal);
        const byCode = new Map(answer.items.map((item) => [item.code, item]));
        for (const code of chunk) {
          const item = byCode.get(code);
          const row = item?.row && item.row.values[code] != null ? item.row : undefined;
          results.push({
            code,
            row,
            column: item?.column ?? undefined,
            failed: item === undefined,
          });
        }
      }
    } catch (cause) {
      if (cause instanceof ApiHttpError && (cause.status === 404 || cause.status === 405)) {
        latestEndpointMissing = true;
        return null;
      }
      throw cause;
    }
    return results;
  }

  async function readSample(code: string, signal: AbortSignal) {
    let last: Awaited<ReturnType<typeof getMetricAnalysis>> | undefined;
    // Read a short window before the clicked point first; only an empty
    // window falls back to the whole capture, so the answer is unchanged.
    for (const range of snapshotReadRanges(targetSeq)) {
      const first = await getMetricAnalysis(
        projectId,
        captureId,
        [code],
        filters,
        {
          group_by: "none",
          include_map: false,
          table_only: true,
          page: 1,
          page_size: 25,
          ...range,
        },
        signal,
      );
      last =
        first.total_pages <= 1
          ? first
          : await getMetricAnalysis(
              projectId,
              captureId,
              [code],
              filters,
              {
                group_by: "none",
                include_map: false,
                table_only: true,
                page: first.total_pages,
                page_size: 25,
                ...range,
              },
              signal,
            );
      if (lastSnapshotSample(last.rows, code)) break;
    }
    const row = last ? lastSnapshotSample(last.rows, code) : undefined;
    return {
      code,
      row,
      column: last?.columns.find((column) => column.code === code),
      failed: false as const,
    };
  }
  const loadedTime = useRef<number | null>(null);
  const sampleByCode = new Map((samples.data ?? []).map((sample) => [sample.code, sample]));
  const columns = new Map(
    (samples.data ?? []).flatMap((sample) =>
      sample.column ? [[sample.code, sample.column] as const] : [],
    ),
  );
  const populatedRows = (samples.data ?? [])
    .flatMap((sample) => (sample.row ? [sample.row] : []))
    .sort((a, b) => b.seq_last - a.seq_last);
  const timeRow = populatedRows[0];
  const loading = samples.isFetching && queryCodes.length > 0;
  // Snapshot instant: the instant the shown data was read for (while the next
  // instant loads, the previous values stay with their own instant), else the
  // newest sample read. Comparing old values to the new click made every
  // carrier look stale ("No service") during each load.
  if (samples.data && !samples.isPlaceholderData) loadedTime.current = target.tRelS;
  const targetTime =
    (samples.isPlaceholderData ? loadedTime.current : target.tRelS) ??
    populatedRows.reduce<number | null>(
      (latest, row) => (latest === null || row.t_rel_s > latest ? row.t_rel_s : latest),
      null,
    );
  /** Newest sample row of a carrier: carries its PCI / ARFCN as published. */
  const carrierRow = (carrier: SnapshotCarrier) =>
    CARRIER_MEASURES.flatMap((measure) => {
      const code = carrier.codes[measure];
      const row = code ? sampleByCode.get(code)?.row : undefined;
      return row ? [row] : [];
    }).sort((a, b) => b.seq_last - a.seq_last)[0];
  // A carrier is present when one of its samples is recent enough.
  const present = fixedCarriers.filter((carrier) =>
    carrierFresh(carrierRow(carrier)?.t_rel_s, targetTime),
  );
  const summary = radioSummary(present);
  const mode = summary.mode;
  const unitOf = (code: string) => columns.get(code)?.unit ?? metricByCode.get(code)?.unit ?? "";
  const oneDecimal = (value: number) =>
    value.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  /** Text of a secondary carrier field, or null when it has no valid value.
   * Band and bandwidth are configuration states (last value at or before the
   * instant); RSSI and SSB are measurements and must be fresh. */
  const fieldText = (carrier: SnapshotCarrier, field: CarrierField): string | null => {
    const code = carrier.fields[field];
    if (!code) return null;
    const row = sampleByCode.get(code)?.row;
    const raw = row?.values[code];
    if (raw == null || raw === "") return null;
    if (!CARRIER_STATE_FIELDS.has(field) && !carrierFresh(row?.t_rel_s, targetTime)) return null;
    // Categorical metrics arrive as text ("70007.0"): read the number they carry.
    const numeric = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
    if (typeof numeric === "string") return numeric;
    if (!Number.isFinite(numeric)) return typeof raw === "string" ? raw : null;
    return formatField(carrier, field, code, numeric);
  };
  const formatField = (
    carrier: SnapshotCarrier,
    field: CarrierField,
    code: string,
    raw: number,
  ): string | null => {
    // A band or an SSB index is an identifier: a non-integer value is an
    // average over the second (several values), not a real one. Show "—".
    if ((field === "band" || field === "ssb") && !Number.isInteger(raw)) return null;
    const unit = unitOf(code);
    if (field === "band") {
      const band = decodeBand(raw, carrier.tech);
      return band == null ? null : `${carrier.tech === "LTE" ? "B" : "n"}${band}`;
    }
    if (field === "ssb") return String(raw);
    const text = field === "rssi" ? oneDecimal(raw) : raw.toLocaleString();
    return unit ? `${text} ${unit}` : text;
  };
  const measureLabel = (tech: CarrierTech, measure: CarrierMeasure | "rssi") =>
    t(
      `radioSnapshot.columns.${
        tech === "NR" && measure !== "rssi"
          ? `ss${measure[0]!.toUpperCase()}${measure.slice(1)}`
          : measure
      }`,
    );
  /** One radio value: colour dot, value, unit and (optionally) its level bar.
   * A missing or stale sample reads "—" in grey, never zero. */
  const measureCell = (
    carrier: SnapshotCarrier,
    measure: CarrierMeasure | "rssi",
    withBar: boolean,
  ): ReactNode => {
    const code = measure === "rssi" ? carrier.fields.rssi : carrier.codes[measure];
    const row = code ? sampleByCode.get(code)?.row : undefined;
    const raw = code ? row?.values[code] : undefined;
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    const fresh = carrierFresh(row?.t_rel_s, targetTime);
    const sampleTitle = row
      ? t("radioSnapshot.sampleAt", { seq: row.seq_last, time: row.time_local ?? row.time_label })
      : undefined;
    if (!code || value == null || !fresh) {
      return (
        <span
          className="rs-value is-missing"
          data-snapshot-code={code}
          data-sample-seq={row?.seq_last}
          title={
            value != null && !fresh && sampleTitle
              ? `${t("radioSnapshot.staleHint", { seconds: CARRIER_FRESH_S })} ${sampleTitle}`
              : undefined
          }
        >
          —
        </span>
      );
    }
    const threshold: SnapshotThreshold = {
      ...carrierThreshold(measure, carrier.tech),
      direction: "higher",
      colors: DEFAULT_COLORS,
    };
    const color = snapshotValueColor(value, threshold);
    const unit = unitOf(code);
    return (
      <span
        className="rs-value"
        data-snapshot-code={code}
        data-sample-seq={row?.seq_last}
        title={sampleTitle}
      >
        <span className="rs-num">
          <i aria-hidden="true" style={{ backgroundColor: color }} />
          {oneDecimal(value)}
          {unit ? <small> {unit}</small> : null}
        </span>
        {withBar && (
          <span className="rs-bar" role="img" aria-label={t("radioSnapshot.rangePosition")}>
            <span
              style={{
                width: `${snapshotBarPosition(value, threshold)}%`,
                backgroundColor: color,
              }}
            />
          </span>
        )}
      </span>
    );
  };
  /** ⋮ → Export › CSV: the values this panel shows, one row per value —
   * each present carrier (PCI, ARFCN, cell, band/BW/SSB as displayed, then its
   * measures) and each added metric. A value the panel shows as "—" (missing
   * or stale) is an empty cell, never 0; numbers are written unrounded. */
  const snapshotCsv = (): string => {
    const rows: CsvCell[][] = [];
    const push = (
      section: string,
      carrier: string,
      metric: string,
      value: CsvCell,
      unit: string,
      row: { seq_last: number; t_rel_s: number } | undefined,
    ) => rows.push([captureId, section, carrier, metric, value, unit, row?.seq_last, row?.t_rel_s]);
    for (const tech of ["LTE", "NR"] as const) {
      const hasField = (field: CarrierField) =>
        fixedCarriers.some((carrier) => carrier.tech === tech && carrier.fields[field]);
      for (const carrier of present.filter((item) => item.tech === tech)) {
        const identity = carrierRow(carrier);
        const label = carrierLabel(carrier.id);
        push(tech, label, t("radioSnapshot.columns.pci"), identity?.cell_pci, "", identity);
        push(
          tech,
          label,
          t(`radioSnapshot.columns.${tech === "LTE" ? "earfcn" : "nrArfcn"}`),
          identity?.cell_arfcn,
          "",
          identity,
        );
        push(tech, label, t("radioSnapshot.cellName"), referenceCellName(identity), "", identity);
        for (const field of ["band", "bw", "ssb"] as const) {
          if (!hasField(field)) continue;
          const code = carrier.fields[field];
          push(
            tech,
            label,
            t(`radioSnapshot.columns.${field}`),
            fieldText(carrier, field),
            "",
            code ? sampleByCode.get(code)?.row : undefined,
          );
        }
        const measures: Array<CarrierMeasure | "rssi"> = [
          ...CARRIER_MEASURES,
          ...(tech === "LTE" && hasField("rssi") ? (["rssi"] as const) : []),
        ];
        for (const measure of measures) {
          const code = measure === "rssi" ? carrier.fields.rssi : carrier.codes[measure];
          const row = code ? sampleByCode.get(code)?.row : undefined;
          const raw = code ? row?.values[code] : undefined;
          const shown =
            typeof raw === "number" && Number.isFinite(raw) && carrierFresh(row?.t_rel_s, targetTime);
          push(
            tech,
            label,
            measureLabel(tech, measure),
            shown ? raw : null,
            code ? unitOf(code) : "",
            row,
          );
        }
      }
    }
    for (const code of userMetrics) {
      const row = sampleByCode.get(code)?.row;
      const raw = row?.values[code];
      const value =
        typeof raw === "number" && Number.isFinite(raw)
          ? raw
          : typeof raw === "string" && raw
            ? raw
            : null;
      const info = metricByCode.get(code);
      push(
        "metric",
        "",
        displayName(code, columns.get(code)?.label ?? info?.label ?? code),
        value,
        columns.get(code)?.unit ?? info?.unit ?? "",
        row,
      );
    }
    return csvFromRows(
      ["capture_id", "section", "carrier", "metric", "value", "unit", "seq", "t_rel_s"],
      rows,
    );
  };
  // The panel reports an error only when nothing at all could be read.
  const failedCodes = (samples.data ?? []).filter((sample) => sample.failed).length;
  const error =
    samples.error ?? (queryCodes.length > 0 && failedCodes === queryCodes.length ? true : null);
  const choices = availableMetrics.filter((metric) => {
    if (configuration.metrics.includes(metric.code) || fixedCodes.has(metric.code)) return false;
    const query = metricSearch.trim().toLocaleLowerCase();
    return (
      !query ||
      `${displayName(metric.code, metric.label)} ${metric.code} ${metric.tech}`
        .toLocaleLowerCase()
        .includes(query)
    );
  });

  return (
    <article
      ref={rootRef}
      data-layout={layout}
      className={`radio-snapshot-panel${dropOver ? " is-drop" : ""}`}
      data-testid="radio-snapshot-panel"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(MAP_METRIC_MIME)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setDropOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropOver(false);
      }}
      onDrop={(event) => {
        setDropOver(false);
        const metric = readMapMetric(event.dataTransfer.getData(MAP_METRIC_MIME));
        if (!metric || metric.kind !== "metric") return;
        event.preventDefault();
        addMetric(metric.code);
      }}
    >
      <header className="radio-snapshot-header">
        <div className="rs-head-main">
          <h3>
            <Radio size={15} /> {title}
            {loading && (
              <Loader2
                size={12}
                className="rs-busy animate-spin"
                aria-label={t("radioSnapshot.loading")}
              />
            )}
          </h3>
          <div className="radio-snapshot-badges rs-head-badges">
            <span
              className={
                mode === "LTE" ? "is-blue" : mode === "NSA" ? "is-violet" : mode ? "is-green" : "is-off"
              }
              data-testid="radio-snapshot-mode"
              data-mode={mode ?? "unknown"}
              title={t("radioSnapshot.modeHint", { seconds: CARRIER_FRESH_S })}
            >
              {mode ? t(`radioSnapshot.techBadge.${mode}`) : t("radioSnapshot.noRecentSample")}
            </span>
            {summary.configs.map((config) => (
              <span key={config} data-testid={`radio-snapshot-config-${config}`}>
                {t(`radioSnapshot.config.${config}`)}
              </span>
            ))}
            {mode && (
              <span data-testid="radio-snapshot-cc">
                {mode === "NSA"
                  ? t("radioSnapshot.cc.nsa", { lte: summary.lte, nr: summary.nr })
                  : mode === "SA"
                    ? t("radioSnapshot.cc.nr", { n: summary.nr })
                    : t("radioSnapshot.cc.lte", { n: summary.lte })}
              </span>
            )}
          </div>
        </div>
        <p data-testid="radio-snapshot-time">
          <Clock3 size={11} />
          {timeRow ? (timeRow.time_local ?? timeRow.time_label) : "—"}
          <span className="rs-seq">
            {selectedPoint
              ? t("radioSnapshot.seq", { seq: targetSeq ?? selectedPoint.seq })
              : t("radioSnapshot.latestSample")}
          </span>
        </p>
        <WorkspacePanelMenu label={t("radioSnapshot.panelMenu")}>
          <DropdownMenuItem data-testid="radio-snapshot-add" onSelect={() => setAddOpen(true)}>
            <Plus size={14} /> {t("radioSnapshot.addMetric")}
          </DropdownMenuItem>
          <DropdownMenuItem
            data-testid="radio-snapshot-configure"
            disabled={userMetrics.length === 0}
            onSelect={() => setConfiguredMetric(userMetrics[0] ?? null)}
          >
            <Settings2 size={14} /> {t("radioSnapshot.configure")}
          </DropdownMenuItem>
          <DropdownMenuItem
            data-testid="radio-snapshot-reset"
            onSelect={() => save(defaultSnapshotConfiguration(catalog, initialMetric))}
          >
            <RotateCcw size={14} /> {t("radioSnapshot.reset")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <PanelExportSubmenu
            testId="radio-snapshot"
            disabled={!samples.data}
            onCsv={() =>
              downloadCsv(snapshotCsv(), csvFileBase("radio_snapshot", captureId))
            }
          />
          <DropdownMenuSeparator />
          <DropdownMenuItem
            data-testid="radio-snapshot-remove"
            onSelect={onRemove}
            className="text-destructive"
          >
            <X size={14} /> {t("radioSnapshot.close")}
          </DropdownMenuItem>
        </WorkspacePanelMenu>
      </header>

      {(["LTE", "NR"] as const).map((tech) => {
        const active = present.filter((carrier) => carrier.tech === tech);
        if (active.length === 0) {
          return (
            <section
              key={tech}
              className="rs-block rs-block-off"
              data-tech={tech}
              data-testid={`radio-snapshot-block-${tech}`}
              data-carriers={0}
            >
              <header>
                <strong>{tech}</strong>
                <span>
                  {mode
                    ? t("radioSnapshot.notConnected")
                    : t("radioSnapshot.noRecentSampleTech", { seconds: CARRIER_FRESH_S })}
                </span>
              </header>
            </section>
          );
        }
        // Optional columns exist only when the API publishes a source for
        // them on at least one carrier of this technology.
        const hasField = (field: CarrierField) =>
          fixedCarriers.some((carrier) => carrier.tech === tech && carrier.fields[field]);
        const optional = CARRIER_FIELDS.filter(hasField);
        const measures: Array<CarrierMeasure | "rssi"> = [
          ...CARRIER_MEASURES,
          ...(tech === "LTE" && optional.includes("rssi") ? (["rssi"] as const) : []),
        ];
        return (
          <section
            key={tech}
            className="rs-block"
            data-tech={tech}
            data-layout={layout}
            data-testid={`radio-snapshot-block-${tech}`}
            data-carriers={active.length}
          >
            {layout === "small" ? (
              <div className="rs-cards">
                <header>
                  <strong>{tech}</strong>
                </header>
                {active.map((carrier) => {
                  const identity = carrierRow(carrier);
                  const cellName = referenceCellName(identity);
                  return (
                    <div
                      key={carrier.id}
                      className="rs-card"
                      data-testid={`radio-snapshot-carrier-${tech}-${carrier.id}`}
                      data-present="true"
                    >
                      <div className="rs-card-id">
                        <strong>{carrierLabel(carrier.id)}</strong>
                        {optional.includes("band") && <span>{fieldText(carrier, "band") ?? "—"}</span>}
                        <span>
                          {t("radioSnapshot.columns.pci")} {identity?.cell_pci ?? "—"}
                        </span>
                        <span>
                          {t(`radioSnapshot.columns.${tech === "LTE" ? "earfcn" : "nrArfcn"}`)}{" "}
                          {identity?.cell_arfcn ?? "—"}
                        </span>
                        {optional.includes("bw") && (
                          <span>
                            {t("radioSnapshot.columns.bw")} {fieldText(carrier, "bw") ?? "—"}
                          </span>
                        )}
                        {optional.includes("ssb") && (
                          <span>
                            {t("radioSnapshot.columns.ssb")} {fieldText(carrier, "ssb") ?? "—"}
                          </span>
                        )}
                      </div>
                      <div className="rs-card-cell" title={cellName ?? t("radioSnapshot.cellNameMissing")}>
                        {cellName && isProbableCell(identity?.cell_ref_confidence) ? "≈ " : ""}
                        {cellName ?? "—"}
                      </div>
                      <div className="rs-card-kpis">
                        {measures.map((measure) => (
                          <div key={measure} className="rs-card-kpi">
                            <small>{measureLabel(tech, measure)}</small>
                            {measureCell(carrier, measure, true)}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th className="rs-tech-head">{tech}</th>
                    {layout === "large" && optional.includes("band") && (
                      <th>{t("radioSnapshot.columns.band")}</th>
                    )}
                    {layout === "large" ? (
                      <>
                        <th>{t("radioSnapshot.columns.pci")}</th>
                        <th>{t(`radioSnapshot.columns.${tech === "LTE" ? "earfcn" : "nrArfcn"}`)}</th>
                      </>
                    ) : (
                      <th>
                        {t("radioSnapshot.columns.pci")} /{" "}
                        {t(`radioSnapshot.columns.${tech === "LTE" ? "earfcn" : "nrArfcn"}`)}
                      </th>
                    )}
                    <th className="rs-cell-head">{t("radioSnapshot.cellName")}</th>
                    {layout === "large" && optional.includes("bw") && (
                      <th>{t("radioSnapshot.columns.bw")}</th>
                    )}
                    {layout === "large" && optional.includes("ssb") && (
                      <th>{t("radioSnapshot.columns.ssb")}</th>
                    )}
                    {(layout === "large" ? measures : CARRIER_MEASURES).map((measure) => (
                      <th key={measure}>{measureLabel(tech, measure)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {active.map((carrier) => {
                    const identity = carrierRow(carrier);
                    const cellName = referenceCellName(identity);
                    return (
                      <tr
                        key={carrier.id}
                        data-testid={`radio-snapshot-carrier-${tech}-${carrier.id}`}
                        data-present="true"
                      >
                        <th scope="row">
                          {carrierLabel(carrier.id)}
                        </th>
                        {layout === "large" && optional.includes("band") && (
                          <td>{fieldText(carrier, "band") ?? "—"}</td>
                        )}
                        {layout === "large" ? (
                          <>
                            <td>{identity?.cell_pci ?? "—"}</td>
                            <td>{identity?.cell_arfcn ?? "—"}</td>
                          </>
                        ) : (
                          <td>
                            {identity?.cell_pci ?? "—"}
                            <small> / {identity?.cell_arfcn ?? "—"}</small>
                          </td>
                        )}
                        <td
                          className="rs-cell-name"
                          data-testid={`radio-snapshot-cell-name-${tech}-${carrier.id}`}
                          data-confidence={identity?.cell_ref_confidence ?? undefined}
                          title={
                            cellName
                              ? `${cellName} — ${t("radioSnapshot.cellNameHint", {
                                  confidence: identity?.cell_ref_confidence ?? "—",
                                })}`
                              : t("radioSnapshot.cellNameMissing")
                          }
                        >
                          {cellName && isProbableCell(identity?.cell_ref_confidence) ? "≈ " : ""}
                          {cellName ?? "—"}
                        </td>
                        {layout === "large" && optional.includes("bw") && (
                          <td>{fieldText(carrier, "bw") ?? "—"}</td>
                        )}
                        {layout === "large" && optional.includes("ssb") && (
                          <td>{fieldText(carrier, "ssb") ?? "—"}</td>
                        )}
                        {(layout === "large" ? measures : CARRIER_MEASURES).map((measure) => (
                          <td key={measure} className="rs-value-cell">
                            {measureCell(carrier, measure, true)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        );
      })}

      <div className="rs-user-head" data-empty={userMetrics.length === 0 ? "true" : "false"}>
        <strong>{t("radioSnapshot.userMetrics")}</strong>
        <button type="button" className="radio-snapshot-add" onClick={() => setAddOpen(true)}>
          <Plus size={12} /> {t("radioSnapshot.addMetric")}
        </button>
      </div>

      {addOpen && (
        <section className="radio-snapshot-picker" data-testid="radio-snapshot-picker">
          <div className="radio-snapshot-picker-head">
            <strong>{t("radioSnapshot.addMetric")}</strong>
            <button
              type="button"
              className="kpi-icon"
              onClick={() => setAddOpen(false)}
              aria-label={t("radioSnapshot.closePicker")}
            >
              <X size={14} />
            </button>
          </div>
          <input
            autoFocus
            value={metricSearch}
            onChange={(event) => setMetricSearch(event.target.value)}
            placeholder={t("radioSnapshot.searchMetrics")}
            aria-label={t("radioSnapshot.searchMetrics")}
          />
          <div className="radio-snapshot-picker-list">
            {choices.slice(0, 200).map((metric) => (
              <button key={metric.code} type="button" onClick={() => addMetric(metric.code)}>
                <span>{displayName(metric.code, metric.label)}</span>
                <small>
                  {metric.tech} · {metric.unit}
                </small>
              </button>
            ))}
            {!choices.length && <p>{t("radioSnapshot.noAvailableMetric")}</p>}
          </div>
        </section>
      )}

      {error && (
        <p className="radio-snapshot-state" role="alert">
          {t("radioSnapshot.loadError")}
        </p>
      )}
      {samples.isPending && queryCodes.length > 0 && (
        <p className="radio-snapshot-state" role="status">
          {t("radioSnapshot.loading")}
        </p>
      )}
      {!error && userMetrics.length > 0 && (
        <div className="radio-snapshot-metrics" aria-busy={loading}>
          {userMetrics.map((code) => {
            const info = metricByCode.get(code);
            const column = columns.get(code);
            const row = sampleByCode.get(code)?.row;
            const raw = row?.values[code];
            const value = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
            const threshold = configuration.thresholds[code] ?? defaultSnapshotThreshold(code);
            const color = value == null ? "#94a3b8" : snapshotValueColor(value, threshold);
            const position = value == null ? 0 : snapshotBarPosition(value, threshold);
            return (
              <div className="radio-snapshot-metric-wrap" key={code}>
                <div
                  className="radio-snapshot-metric"
                  data-testid={`radio-snapshot-metric-${code}`}
                  data-snapshot-code={code}
                >
                  <div
                    className="radio-snapshot-metric-name"
                    title={displayName(code, column?.label ?? info?.label ?? code)}
                  >
                    <strong>{displayName(code, column?.label ?? info?.label ?? code)}</strong>
                    {info?.tech ? <small>{info.tech}</small> : null}
                  </div>
                  <div
                    className={`radio-snapshot-value${value == null && !(typeof raw === "string" && raw) ? " is-missing" : ""}`}
                    data-sample-seq={row?.seq_last}
                    title={
                      row
                        ? t("radioSnapshot.sampleAt", {
                            seq: row.seq_last,
                            time: row.time_local ?? row.time_label,
                          })
                        : undefined
                    }
                  >
                    {value != null
                      ? value.toLocaleString(undefined, { maximumFractionDigits: 2 })
                      : typeof raw === "string" && raw
                        ? raw
                        : "—"}
                    {value != null && (column?.unit ?? info?.unit) ? (
                      <small> {column?.unit ?? info?.unit}</small>
                    ) : null}
                  </div>
                  {value != null ? (
                    <div
                      className="radio-snapshot-bar"
                      aria-label={t("radioSnapshot.rangePosition")}
                    >
                      <span style={{ width: `${position}%`, backgroundColor: color }} />
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="radio-snapshot-row-grip"
                    aria-label={t("radioSnapshot.reorderMetric", {
                      metric: displayName(code, info?.label ?? code),
                    })}
                    title={t("radioSnapshot.reorderMetric", {
                      metric: displayName(code, info?.label ?? code),
                    })}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      event.preventDefault();
                      event.stopPropagation();
                      const source =
                        event.currentTarget.closest<HTMLElement>(".radio-snapshot-metric");
                      source?.classList.add("is-dragging");
                      let target: HTMLElement | null = null;
                      const clearTarget = () => {
                        target?.classList.remove("is-drop-target");
                        target = null;
                      };
                      const onMove = (moveEvent: PointerEvent) => {
                        const next = document
                          .elementFromPoint(moveEvent.clientX, moveEvent.clientY)
                          ?.closest<HTMLElement>(".radio-snapshot-metric");
                        if (next === target) return;
                        clearTarget();
                        if (next?.dataset["snapshotCode"] !== code) {
                          target = next ?? null;
                          target?.classList.add("is-drop-target");
                        }
                      };
                      const finish = (upEvent?: PointerEvent) => {
                        if (upEvent) onMove(upEvent);
                        window.removeEventListener("pointermove", onMove);
                        window.removeEventListener("pointerup", onUp);
                        window.removeEventListener("pointercancel", onCancel);
                        const targetCode = target?.dataset["snapshotCode"];
                        clearTarget();
                        source?.classList.remove("is-dragging");
                        if (targetCode) moveMetric(code, targetCode);
                      };
                      const onUp = (upEvent: PointerEvent) => finish(upEvent);
                      const onCancel = () => finish();
                      window.addEventListener("pointermove", onMove);
                      window.addEventListener("pointerup", onUp);
                      window.addEventListener("pointercancel", onCancel);
                    }}
                  >
                    <GripVertical size={13} aria-hidden="true" />
                  </button>
                  <div className="radio-snapshot-row-menu">
                    <WorkspacePanelMenu
                      label={t("radioSnapshot.metricMenu", {
                        metric: displayName(code, info?.label ?? code),
                      })}
                    >
                      <DropdownMenuItem onSelect={() => setConfiguredMetric(code)}>
                        <Settings2 size={13} /> {t("radioSnapshot.configure")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => removeMetric(code)}
                        className="text-destructive"
                      >
                        <X size={13} />
                        {t("radioSnapshot.removeMetric", {
                          metric: displayName(code, info?.label ?? code),
                        })}
                      </DropdownMenuItem>
                    </WorkspacePanelMenu>
                  </div>
                </div>
                {configuredMetric === code && (
                  <div
                    className="radio-snapshot-thresholds"
                    data-testid={`radio-snapshot-thresholds-${code}`}
                  >
                    {(["min", "max", "warning", "good"] as const).map((field) => (
                      <label key={field}>
                        {t(`radioSnapshot.${field}`)}
                        <input
                          type="number"
                          step="any"
                          value={threshold[field]}
                          onChange={(event) =>
                            save({
                              ...configuration,
                              thresholds: {
                                ...configuration.thresholds,
                                [code]: { ...threshold, [field]: Number(event.target.value) },
                              },
                            })
                          }
                        />
                      </label>
                    ))}
                    <label>
                      {t("radioSnapshot.direction")}
                      <select
                        value={threshold.direction}
                        onChange={(event) =>
                          save({
                            ...configuration,
                            thresholds: {
                              ...configuration.thresholds,
                              [code]: {
                                ...threshold,
                                direction: event.target.value as "higher" | "lower",
                              },
                            },
                          })
                        }
                      >
                        <option value="higher">{t("radioSnapshot.higherIsBetter")}</option>
                        <option value="lower">{t("radioSnapshot.lowerIsBetter")}</option>
                      </select>
                    </label>
                    {threshold.colors.map((valueColor, colorIndex) => (
                      <label key={colorIndex}>
                        {t("radioSnapshot.color", { n: colorIndex + 1 })}
                        <input
                          type="color"
                          value={valueColor}
                          onChange={(event) => {
                            const colors = [...threshold.colors] as [string, string, string];
                            colors[colorIndex] = event.target.value;
                            save({
                              ...configuration,
                              thresholds: {
                                ...configuration.thresholds,
                                [code]: { ...threshold, colors },
                              },
                            });
                          }}
                        />
                      </label>
                    ))}
                    <button
                      type="button"
                      className="radio-snapshot-settings-close"
                      onClick={() => setConfiguredMetric(null)}
                    >
                      {t("radioSnapshot.done")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
