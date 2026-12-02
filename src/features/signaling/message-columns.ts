import type { SignalingLine } from "@/lib/api/signaling";
import type { ProvenState } from "./state-evidence";

/**
 * Messages table column catalog. `available: false` columns are listed in the
 * column selector so users can see what is planned, but they always render "—"
 * because the VM does not supply the field yet (no derivation from PCI/EARFCN).
 */
export type ColKey =
  | "seq"
  | "t_rel_s"
  | "layer"
  | "direction"
  | "message_name"
  | "info"
  | "band"
  | "technology"
  | "rrc_state"
  | "cell_name"
  | "rsrp"
  | "rsrq"
  | "sinr"
  | "size_bytes"
  | "ecgi"
  | "pci"
  | "source";

export type ColDef = { key: ColKey; available: boolean; sortKey?: string; numeric?: boolean };

export const COLUMNS: readonly ColDef[] = [
  { key: "seq", available: true, sortKey: "seq", numeric: true },
  { key: "t_rel_s", available: true, sortKey: "t_rel_s", numeric: true },
  { key: "layer", available: true, sortKey: "protocol" },
  { key: "direction", available: true },
  { key: "message_name", available: true, sortKey: "message_name" },
  { key: "info", available: true },
  { key: "band", available: false },
  { key: "technology", available: true, sortKey: "technology" },
  { key: "rrc_state", available: true },
  { key: "cell_name", available: false },
  { key: "rsrp", available: true, numeric: true },
  { key: "rsrq", available: true, numeric: true },
  { key: "sinr", available: true, numeric: true },
  { key: "size_bytes", available: true, sortKey: "size_bytes", numeric: true },
  { key: "ecgi", available: true, sortKey: "ecgi" },
  { key: "pci", available: true, sortKey: "pci", numeric: true },
  { key: "source", available: true },
];
export const MANDATORY_COLS: readonly ColKey[] = ["seq", "t_rel_s", "message_name"];
export const DEFAULT_ORDER: readonly ColKey[] = COLUMNS.map((c) => c.key);
export const DEFAULT_VISIBLE: readonly ColKey[] = [
  "seq",
  "t_rel_s",
  "layer",
  "direction",
  "message_name",
  "info",
  "technology",
  "rrc_state",
  "rsrp",
  "rsrq",
  "sinr",
  "size_bytes",
];

// ---------- Metric columns: user-added catalogue metrics ----------
/** A metric column added from the catalogue; `selector` is the semantic selector (`code@event`). */
export type MetricCol = { selector: string; label: string; unit: string };
export const METRIC_COL_PREFIX = "metric:";
export const metricColId = (selector: string) => `${METRIC_COL_PREFIX}${selector}`;
export const isMetricCol = (id: string) => id.startsWith(METRIC_COL_PREFIX);
export const metricSelector = (id: string) => id.slice(METRIC_COL_PREFIX.length);

export type ColumnConfig = { order: string[]; visible: string[]; metrics: MetricCol[] };
export const COLUMNS_STORAGE_KEY = "bc4-signaling-columns-v10";
export const defaultColumns = (): ColumnConfig => ({
  order: [...DEFAULT_ORDER],
  visible: [...DEFAULT_VISIBLE],
  metrics: [],
});

/** Restores a saved config, dropping unknown keys and appending new catalog columns. */
export function parseColumns(raw: string | null): ColumnConfig {
  if (!raw) return defaultColumns();
  try {
    const value = JSON.parse(raw) as Partial<ColumnConfig> & { metrics?: unknown };
    const metrics: MetricCol[] = (Array.isArray(value.metrics) ? value.metrics : [])
      .filter(
        (m): m is MetricCol =>
          !!m &&
          typeof (m as MetricCol).selector === "string" &&
          typeof (m as MetricCol).label === "string",
      )
      .map((m) => ({ selector: m.selector, label: m.label, unit: String(m.unit ?? "") }));
    const known = new Set<string>([...DEFAULT_ORDER, ...metrics.map((m) => metricColId(m.selector))]);
    const order = (Array.isArray(value.order) ? value.order : []).filter(
      (k): k is string => typeof k === "string" && known.has(k),
    );
    const unique = [...new Set(order)];
    for (const k of DEFAULT_ORDER) if (!unique.includes(k)) unique.push(k);
    for (const m of metrics) {
      const id = metricColId(m.selector);
      if (!unique.includes(id)) unique.push(id);
    }
    const visible = (Array.isArray(value.visible) ? value.visible : []).filter(
      (k): k is string => typeof k === "string" && known.has(k),
    );
    for (const k of MANDATORY_COLS) if (!visible.includes(k)) visible.push(k);
    return { order: unique, visible: [...new Set(visible)], metrics };
  } catch {
    return defaultColumns();
  }
}

export function toggleColumn(config: ColumnConfig, key: string): ColumnConfig {
  if ((MANDATORY_COLS as readonly string[]).includes(key)) return config;
  const visible = config.visible.includes(key)
    ? config.visible.filter((k) => k !== key)
    : [...config.visible, key];
  return { ...config, visible };
}

/** Adds a metric column (or re-shows it when already present). */
export function addMetricColumn(config: ColumnConfig, col: MetricCol): ColumnConfig {
  const id = metricColId(col.selector);
  if (config.metrics.some((m) => m.selector === col.selector))
    return config.visible.includes(id) ? config : { ...config, visible: [...config.visible, id] };
  return {
    order: [...config.order, id],
    visible: [...config.visible, id],
    metrics: [...config.metrics, col],
  };
}

export function removeMetricColumn(config: ColumnConfig, selector: string): ColumnConfig {
  const id = metricColId(selector);
  return {
    order: config.order.filter((k) => k !== id),
    visible: config.visible.filter((k) => k !== id),
    metrics: config.metrics.filter((m) => m.selector !== selector),
  };
}

export function moveColumn(config: ColumnConfig, key: string, delta: -1 | 1): ColumnConfig {
  const i = config.order.indexOf(key);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= config.order.length) return config;
  const order = [...config.order];
  [order[i], order[j]] = [order[j]!, order[i]!];
  return { ...config, order };
}

const KNOWN_COLS = new Set<string>(COLUMNS.map((c) => c.key));
const knownIds = (config: ColumnConfig) =>
  new Set<string>([...KNOWN_COLS, ...config.metrics.map((m) => metricColId(m.selector))]);

/** Ordered visible columns; keys absent from the catalog are ignored. */
export const visibleColumns = (config: ColumnConfig) => {
  const known = knownIds(config);
  return config.order.filter((k) => known.has(k) && config.visible.includes(k));
};

/** Configured order restricted to catalog columns. */
export const knownOrder = (config: ColumnConfig) => {
  const known = knownIds(config);
  return config.order.filter((k) => known.has(k));
};

// ---------- Info: backend procedures only ----------
type Proc = {
  id: string;
  type: string;
  outcome: string;
  seq_start: number;
  boundary_seqs: number[];
};
export type InfoRole = "info" | "success" | "warning" | "error" | "event" | "neutral";
export type MessageInfo = { label: string; outcome: string; role: InfoRole; kind: InfoKind };
export type InfoKind = "setup" | "release" | "scg" | "handover" | "measurement" | "other";

export function infoKind(type: string): InfoKind {
  const t = type.toLowerCase();
  if (/scg|endc|en-dc/.test(t)) return "scg";
  if (/handover|\bho\b|mobility/.test(t)) return "handover";
  if (/release|detach/.test(t)) return "release";
  if (/measure/.test(t)) return "measurement";
  if (/setup|connection|attach|establish|request/.test(t)) return "setup";
  return "other";
}

/**
 * Classification shown in the Info column. Only procedures supplied by the VM
 * whose start or boundary is this message are shown; colour of failure comes
 * from the VM `outcome`, never from the message name.
 */
export function messageInfo(row: Pick<SignalingLine, "seq" | "procedure_ids">, procedures: Proc[]) {
  const p = procedures.find(
    (q) => row.procedure_ids.includes(q.id) && (q.seq_start === row.seq || q.boundary_seqs.includes(row.seq)),
  );
  if (!p) return null;
  const kind = infoKind(p.type);
  const role: InfoRole =
    p.outcome === "fail"
      ? "error"
      : p.outcome === "incomplete"
        ? "warning"
        : kind === "scg"
          ? "event"
          : kind === "handover"
            ? "warning"
            : kind === "release"
              ? "neutral"
              : p.outcome === "ok" && p.seq_start !== row.seq
                ? "success"
                : "info";
  return { label: p.type, outcome: p.outcome, role, kind } satisfies MessageInfo;
}

// ---------- RRC state: proven intervals only ----------
export type RrcState = "CONNECTED" | "IDLE";
export function rrcStateAt(t: number | null | undefined, states: ProvenState[]) {
  if (t == null) return null;
  const hit = states.find(
    (s) =>
      s.track === "RRC_STATE" &&
      (s.state === "CONNECTED" || s.state === "IDLE") &&
      t >= s.startS &&
      t <= s.endS,
  );
  return hit ? { state: hit.state as RrcState, sessionId: hit.sessionId } : null;
}

// ---------- Radio: previous real observation, never interpolated ----------
type SeriesPoint = { seq: number; t_rel_s: number; value: number | string };
export type RadioReading = { value: number; dtS: number; seq: number; t: number };
/** Latest numeric observation at or before `t`; points must be sorted by time. */
export function radioAt(points: SeriesPoint[] | undefined, t: number | null | undefined) {
  if (!points?.length || t == null) return null;
  let lo = 0,
    hi = points.length - 1,
    found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid]!.t_rel_s <= t) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  for (let i = found; i >= 0; i--) {
    const p = points[i]!;
    if (typeof p.value === "number" && Number.isFinite(p.value))
      return { value: p.value, dtS: t - p.t_rel_s, seq: p.seq, t: p.t_rel_s } satisfies RadioReading;
  }
  return null;
}

/** Page numbers with ellipses: 1 … 4 5 6 … 137 */
export function pageItems(page: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const from = Math.max(2, page - 1),
    to = Math.min(pages - 1, page + 1);
  if (from > 2) out.push("…");
  for (let i = from; i <= to; i++) out.push(i);
  if (to < pages - 1) out.push("…");
  out.push(pages);
  return out;
}

/**
 * 1.161.18 — One measurement, one row. Each row looks up the last sample at
 * or before its time; when several rows fall on the same sample, only the row
 * closest after it (smallest Δt, then smallest seq) shows the value. The
 * other rows show "—": a value is never repeated down the table.
 */
export function radioOwners(
  rows: readonly { seq: number; t_rel_s: number | null }[],
  points: SeriesPoint[] | undefined,
): Map<number, RadioReading> {
  const best = new Map<number, { row: number; reading: RadioReading }>();
  for (const row of rows) {
    const reading = radioAt(points, row.t_rel_s);
    if (!reading) continue;
    const current = best.get(reading.seq);
    if (
      !current ||
      reading.dtS < current.reading.dtS ||
      (reading.dtS === current.reading.dtS && row.seq < current.row)
    )
      best.set(reading.seq, { row: row.seq, reading });
  }
  const owners = new Map<number, RadioReading>();
  for (const { row, reading } of best.values()) owners.set(row, reading);
  return owners;
}

/**
 * 1.162.3 — LTE RRC messages that TS 36.331 carries only on DCCH (SRB1/SRB2).
 * A UE sends or receives them only in RRC_CONNECTED, so the message itself
 * proves the state at its own instant — no interval is inferred around it.
 * RRCConnectionRelease is the last DCCH message of a connection: the UE is
 * still connected when it receives it.
 */
const LTE_DCCH_ONLY = new Set([
  "RRCConnectionReconfiguration",
  "RRCConnectionReconfigurationComplete",
  "RRCConnectionSetupComplete",
  "RRCConnectionReestablishmentComplete",
  "RRCConnectionRelease",
  "SecurityModeCommand",
  "SecurityModeComplete",
  "SecurityModeFailure",
  "UECapabilityEnquiry",
  "UECapabilityInformation",
  "MeasurementReport",
  "DLInformationTransfer",
  "ULInformationTransfer",
  "CounterCheck",
  "CounterCheckResponse",
  "UEInformationRequest",
  "UEInformationResponse",
  "ProximityIndication",
  "MobilityFromEUTRACommand",
  "HandoverFromEUTRAPreparationRequest",
  "ULHandoverPreparationTransfer",
  "UEAssistanceInformation",
  "SCGFailureInformationNR",
]);

export function messageProvesConnected(row: {
  technology?: string | null;
  message_name: string;
}): boolean {
  if ((row.technology ?? "").toUpperCase() !== "LTE") return false;
  const name = row.message_name.replace(/-r\d+$/i, "").trim();
  return LTE_DCCH_ONLY.has(name);
}

/** 1.162.3 — content of an RRCConnectionReconfiguration, as published by the
 * API (decoded ASN.1 paths). Display only; absent = nothing shown. */
export type ReconfTag = {
  kind:
    | "HO_INTRA_FREQ"
    | "HO_INTER_FREQ"
    | "SCG_ADD"
    | "SCG_MOD"
    | "SCG_RELEASE"
    | "SCELL_ADD"
    | "SCELL_RELEASE"
    | "MEAS_CONFIG"
    | "DRB_SETUP"
    | "DRB_RELEASE";
  n?: number | null;
  target_pci?: number | null;
  target_arfcn?: number | null;
};
