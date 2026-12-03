import type { ProjectKpiCatalog, KpiCatalogItem } from "@/lib/api/project-kpi-schemas";
import { parseMetricSelection } from "./metric-selection";
import type { ApiMeasurementPoint } from "./measurement-point-popup";

/** RSRP coverage classes (dBm, lower bound inclusive). Presentation only. */
export const RSRP_CLASSES = [
  { id: "excellent", min: -80, color: "#16a34a" },
  { id: "good", min: -90, color: "#84cc16" },
  { id: "fair", min: -100, color: "#facc15" },
  { id: "poor", min: -110, color: "#f97316" },
  { id: "bad", min: -Infinity, color: "#dc2626" },
] as const;

/** Serving-cell RSRP metric code (same series as the Signaling RF timeline). */
export const RSRP_METRIC = "cell_rsrp";

/** Metrics selection for LTE Serving in the semantic catalogue contract. */
export const RSRP_SELECTION = `${RSRP_METRIC}@lte-type-0`;

/** Cell index of an RSRP column (`cell_rsrp@2` → 2, bare code → 0); null for any other metric. */
export function rsrpColumnCell(code: string): number | null {
  const selection = parseMetricSelection(code);
  if (!selection || selection.code !== RSRP_METRIC) return null;
  // Bare/legacy codes remain readable for old captures. Semantic codes are
  // accepted only for LTE; NR RSRP is a different radio contract.
  if (selection.system === "NR") return null;
  return selection.cellType ?? 0;
}

/** True for map points of the serving-cell RSRP, whatever cell index the API echoes. */
export function isRsrpPointCode(code: string): boolean {
  return rsrpColumnCell(code) !== null;
}

export type RsrpClassId = (typeof RSRP_CLASSES)[number]["id"];

/** Class of a measured value; null/non-finite stays null (never coerced). */
export function rsrpClass(value: number | null | undefined): RsrpClassId | null {
  if (value == null || !Number.isFinite(value)) return null;
  return RSRP_CLASSES.find((c) => value >= c.min)!.id;
}

type AnalysisLike = {
  map_points?: {
    seq: number;
    lat: number;
    lng: number;
    code: string;
    value: unknown;
    t_rel_s?: number | null | undefined;
    serving_cell_id?: string | null | undefined;
    serving_cell_seq?: number | null | undefined;
    serving_cell_ref_id?: string | null | undefined;
    serving_site_id?: string | null | undefined;
    serving_site_name?: string | null | undefined;
    serving_cell_lat?: number | null | undefined;
    serving_cell_lng?: number | null | undefined;
    serving_cell_pci?: number | null | undefined;
    serving_cell_arfcn?: number | null | undefined;
    serving_link_distance_m?: number | null | undefined;
    serving_link_confidence?: string | null | undefined;
    serving_cell_source?: string | null | undefined;
    probable_serving_cell_ref_id?: string | null | undefined;
    probable_serving_site_id?: string | null | undefined;
    probable_serving_site_name?: string | null | undefined;
    probable_serving_cell_lat?: number | null | undefined;
    probable_serving_cell_lng?: number | null | undefined;
    probable_serving_pci?: number | null | undefined;
    probable_serving_band_mhz?: number | null | undefined;
    probable_serving_distance_m?: number | null | undefined;
    neighbour_links?: ApiMeasurementPoint["neighbour_links"];
    nr_anchor_link?: ApiMeasurementPoint["nr_anchor_link"];
  }[];
  rows?: {
    seq_first: number;
    t_rel_s?: number | null | undefined;
    lat?: number | null | undefined;
    lon?: number | null | undefined;
    values: Record<string, unknown>;
  }[];
};

/** Server position of one capture sequence, as supplied by the Signaling points view. */
export type RsrpPosition = {
  seq: number;
  lat: number | null | undefined;
  lng: number | null | undefined;
};

/**
 * Positions the server tied to capture sequences: per-observation points first,
 * then each grouped marker's own sequence list. Only positions the API already
 * published for this capture — nothing is interpolated or guessed.
 */
export function rsrpPositionsFrom(
  points: readonly { seq: number; lat: number | null; lng: number | null }[],
  markers: readonly { lat: number | null; lng: number | null; seqs: readonly number[] }[] = [],
): RsrpPosition[] {
  const out: RsrpPosition[] = points.map((p) => ({ seq: p.seq, lat: p.lat, lng: p.lng }));
  for (const m of markers) for (const s of m.seqs) out.push({ seq: s, lat: m.lat, lng: m.lng });
  return out;
}

export type DriveRsrpPoint = {
  seq: number;
  lat: number;
  lng: number;
  value: number | null;
  cell: number;
  t_rel_s?: number | null | undefined;
  serving_cell_id?: string | undefined;
  serving_cell_seq?: number | undefined;
  serving_cell_ref_id?: string | undefined;
  serving_site_id?: string | undefined;
  serving_site_name?: string | undefined;
  serving_cell_lat?: number | undefined;
  serving_cell_lng?: number | undefined;
  serving_cell_pci?: number | undefined;
  serving_cell_arfcn?: number | undefined;
  serving_link_distance_m?: number | undefined;
  serving_link_confidence?: string | undefined;
  serving_cell_source?: string | undefined;
  probable_serving_cell_ref_id?: string | undefined;
  probable_serving_site_id?: string | undefined;
  probable_serving_site_name?: string | undefined;
  probable_serving_cell_lat?: number | undefined;
  probable_serving_cell_lng?: number | undefined;
  probable_serving_pci?: number | undefined;
  probable_serving_band_mhz?: number | undefined;
  probable_serving_distance_m?: number | undefined;
  neighbour_links?: ApiMeasurementPoint["neighbour_links"];
  nr_anchor_link?: ApiMeasurementPoint["nr_anchor_link"];
  /**
   * Where the position came from: an API map point, the row's own GPS, or the
   * capture's GPS log at the very same sequence. Never a guessed position.
   */
  position_source: "map" | "row" | "capture";
};

const validPos = (lat: unknown, lng: unknown): boolean =>
  typeof lat === "number" &&
  typeof lng === "number" &&
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  Math.abs(lat) <= 90 &&
  Math.abs(lng) <= 180;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

type AnalysisMapPoint = NonNullable<AnalysisLike["map_points"]>[number];

/** Copy only API-published radio evidence. Keeping this in one mapper prevents
 * host metric maps and the dedicated RSRP map from drifting apart. */
function radioEvidence(point: AnalysisMapPoint): Partial<DriveRsrpPoint> {
  return {
    ...((point.serving_link_confidence || point.serving_cell_source) &&
    validPos(point.serving_cell_lat, point.serving_cell_lng)
      ? {
          serving_cell_id: point.serving_cell_id ?? undefined,
          serving_cell_seq: point.serving_cell_seq ?? undefined,
          serving_cell_ref_id: point.serving_cell_ref_id ?? undefined,
          serving_site_id: point.serving_site_id ?? undefined,
          serving_site_name: point.serving_site_name ?? undefined,
          serving_cell_lat: point.serving_cell_lat as number,
          serving_cell_lng: point.serving_cell_lng as number,
          serving_cell_source: point.serving_cell_source ?? undefined,
          serving_cell_pci: point.serving_cell_pci ?? undefined,
          serving_cell_arfcn: point.serving_cell_arfcn ?? undefined,
          serving_link_distance_m: point.serving_link_distance_m ?? undefined,
          serving_link_confidence: point.serving_link_confidence ?? undefined,
        }
      : {}),
    ...(point.probable_serving_cell_ref_id &&
    validPos(point.probable_serving_cell_lat, point.probable_serving_cell_lng)
      ? {
          probable_serving_cell_ref_id: point.probable_serving_cell_ref_id,
          probable_serving_site_id: point.probable_serving_site_id ?? undefined,
          probable_serving_site_name: point.probable_serving_site_name ?? undefined,
          probable_serving_cell_lat: point.probable_serving_cell_lat as number,
          probable_serving_cell_lng: point.probable_serving_cell_lng as number,
          probable_serving_pci: point.probable_serving_pci ?? undefined,
          probable_serving_band_mhz: point.probable_serving_band_mhz ?? undefined,
          probable_serving_distance_m: point.probable_serving_distance_m ?? undefined,
          // 1.164.6 — the UE-measured EARFCN at this point (API 0.138.6) also
          // travels with a probable link; it was dropped here, so the tooltip
          // read N/D although the API published it.
          serving_cell_arfcn: point.serving_cell_arfcn ?? undefined,
        }
      : {}),
    neighbour_links: point.neighbour_links,
    nr_anchor_link: point.nr_anchor_link,
  };
}

/** Radio-link carrier for a KPI map. A host map may display EARFCN, throughput,
 * a categorical KPI, or RSRP; link selection must therefore not discard its
 * exact API point merely because the visible metric is not `cell_rsrp`. */
export function metricMapEvidencePoints(data: AnalysisLike | undefined): DriveRsrpPoint[] {
  return (data?.map_points ?? [])
    .filter((point) => validPos(point.lat, point.lng))
    .map((point) => ({
      seq: point.seq,
      lat: point.lat,
      lng: point.lng,
      value: num(point.value) ? point.value : null,
      cell: rsrpColumnCell(point.code) ?? 0,
      t_rel_s: point.t_rel_s,
      position_source: "map" as const,
      ...radioEvidence(point),
    }));
}

/** First sequence → position; the first fix seen for a sequence wins, nothing is interpolated. */
function positionBySeq(positions: RsrpPosition[] | undefined): Map<number, RsrpPosition> {
  const m = new Map<number, RsrpPosition>();
  for (const p of positions ?? []) {
    if (Number.isFinite(p.seq) && validPos(p.lat, p.lng) && !m.has(p.seq)) m.set(p.seq, p);
  }
  return m;
}

/** Numeric RSRP of a table row, preferring the lowest cell index that carries a measurement. */
function rowRsrp(values: Record<string, unknown>): { value: number; cell: number } | null {
  const columns = Object.keys(values)
    .map((code) => ({ code, cell: rsrpColumnCell(code) }))
    .filter((c): c is { code: string; cell: number } => c.cell !== null)
    .sort((a, b) => a.cell - b.cell);
  for (const c of columns) {
    const v = values[c.code];
    if (num(v)) return { value: v, cell: c.cell };
  }
  return null;
}

/**
 * RSRP points with a real position. The API `map_points` come first; when they
 * carry none, the measurements-table rows that hold both a server GPS position
 * and a measured RSRP are used, and rows whose own position is empty are placed
 * on the capture's GPS log at the exact same sequence (no interpolation, no
 * nearest-in-time match, nothing invented).
 */
export function driveRsrpPoints(
  data: AnalysisLike | undefined,
  positions?: RsrpPosition[],
): DriveRsrpPoint[] {
  if (!data) return [];
  const fromMap = (data.map_points ?? [])
    .filter((p) => isRsrpPointCode(p.code) && num(p.value) && validPos(p.lat, p.lng))
    .map((p) => ({
      seq: p.seq,
      lat: p.lat,
      lng: p.lng,
      value: p.value as number,
      cell: rsrpColumnCell(p.code) ?? 0,
      t_rel_s: p.t_rel_s,
      position_source: "map" as const,
      ...radioEvidence(p),
    }));
  if (fromMap.length) return fromMap;
  const gps = positionBySeq(positions);
  return (data.rows ?? []).flatMap((r): DriveRsrpPoint[] => {
    const rsrp = rowRsrp(r.values);
    if (!rsrp) return [];
    if (validPos(r.lat, r.lon))
      return [
        {
          seq: r.seq_first,
          lat: r.lat as number,
          lng: r.lon as number,
          value: rsrp.value,
          cell: rsrp.cell,
          t_rel_s: r.t_rel_s,
          position_source: "row" as const,
        },
      ];
    const p = gps.get(r.seq_first);
    if (!p || !validPos(p.lat, p.lng)) return [];
    return [
      {
        seq: r.seq_first,
        lat: p.lat as number,
        lng: p.lng as number,
        value: rsrp.value,
        cell: rsrp.cell,
        t_rel_s: r.t_rel_s,
        position_source: "capture" as const,
      },
    ];
  });
}

/** What the server actually sent, so an empty map can say which part is missing. */
export type DriveRsrpDiagnostics = {
  rows: number;
  rowsWithRsrp: number;
  rowsWithGps: number;
  paired: number;
  mapPoints: number;
  rsrpMapPoints: number;
};

export function driveRsrpDiagnostics(
  data: AnalysisLike | undefined,
  positions?: RsrpPosition[],
): DriveRsrpDiagnostics {
  const rows = data?.rows ?? [];
  const mapPoints = data?.map_points ?? [];
  const gps = positionBySeq(positions);
  let rowsWithRsrp = 0;
  let rowsWithGps = 0;
  let paired = 0;
  for (const r of rows) {
    const hasRsrp = rowRsrp(r.values) !== null;
    if (hasRsrp) rowsWithRsrp++;
    if (validPos(r.lat, r.lon)) rowsWithGps++;
    else if (hasRsrp && gps.has(r.seq_first)) paired++;
  }
  return {
    rows: rows.length,
    rowsWithRsrp,
    rowsWithGps,
    paired,
    mapPoints: mapPoints.length,
    rsrpMapPoints: mapPoints.filter((p) => isRsrpPointCode(p.code)).length,
  };
}

/** First RSRP KPI exposed by the project catalogue (LTE first, available first). */
export function findRsrpKpi(catalog: ProjectKpiCatalog | undefined): KpiCatalogItem | null {
  const items = (catalog?.tree ?? []).flatMap((techno) =>
    techno.families.flatMap((f) => f.kpis.map((k) => ({ k, lte: /lte|4g/i.test(techno.techno) }))),
  );
  const rsrp = items.filter(({ k }) => /rsrp/i.test(`${k.code} ${k.name}`));
  rsrp.sort(
    (a, b) =>
      Number(b.k.available !== false) - Number(a.k.available !== false) ||
      Number(b.lte) - Number(a.lte),
  );
  return rsrp[0]?.k ?? null;
}
