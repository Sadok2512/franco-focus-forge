import { isProbableCellRef } from "./cell-ref-confidence";
import { legendInterval, legendPercent } from "./legend-format";
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  ExternalLink,
  Inbox,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Table2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import i18n from "@/lib/i18n";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  ColumnColorDialog,
  ColumnHeaderMenu,
  ColumnManager,
  TableSettings,
} from "./MetricTableControls";
import {
  CELL_COLUMN,
  DEFAULT_PINNED_WIDTH,
  TIME_COLUMN,
  arrangeColumns,
  cellColor,
  clampColumnWidth,
  defaultTableLayout,
  parseTableLayout,
  placeColumn,
  readableMetricName,
  setColumnWidth,
  sortPageRows,
  tableLayoutKey,
  type MetricTableLayout,
} from "./metric-table-layout";
import { createPortal } from "react-dom";
import { MapMetricDropTarget } from "./MapMetricDropTarget";
import { useQuery } from "@tanstack/react-query";
import type { ECharts, EChartsOption } from "echarts";
import type { Map as MlMap, GeoJSONSource, ExpressionSpecification } from "maplibre-gl";
import {
  getMetricAnalysis,
  getMetricCaptures,
  getMetricMap,
  getMetricSeries,
  getSignaling,
} from "@/lib/api/client";
import { API_LEAN_STALE_MS, metricCapturesKey, metricMapKey, metricTableKey } from "./query-keys";
import type {
  MetricAnalysis,
  MetricCatalogNode,
  MetricInfo,
  MetricMapResponse,
} from "@/lib/api/metrics-schemas";
import type { KpiQueryFilters } from "@/lib/api/project-kpi-schemas";
import { KpiMapOSM } from "./KpiMapOSM";
import { DriveRsrpLayer, type SelectedDrivePoint } from "./DriveRsrpLayer";
import {
  MapLegendHeaderActions,
  MapLegendList,
  MapLegendRow,
  MapLegendSection,
  MetricLegendSettingsPanel,
} from "./map-legend";
import {
  classOf,
  metricClasses,
  useMetricLegendPresentation,
  useMetricLegendSettings,
  type MetricClass,
} from "./metric-classes";
import { mapScalarLabel, numericMapScalar } from "./map-scalar";
import {
  DEFAULT_MAP_PREFERENCES,
  MAP_PALETTES,
  metricMapPreferenceKey,
  readMetricMapPreferences,
  type MetricMapPalette,
  type MetricMapPreferences,
} from "./metricMapPreferences";
export {
  DEFAULT_MAP_PREFERENCES,
  metricMapPreferenceKey,
  readMetricMapPreferences,
  writeMetricMapPreferences,
} from "./metricMapPreferences";
import { mapLegendScope } from "./map-metric-drop";
import { MetricGraphCard, type MetricView } from "./MetricGraphCard";
import {
  canonicalizeMetricsCsv,
  metricDisplayNameMap,
  resolveMetricDisplayName,
} from "./metric-display-name";
import type { MetricViews, MetricWorkspaceView } from "./metric-views";
import {
  legacyMetricCardPanels,
  readMetricCardPanels,
  writeMetricCardPanels,
  type MetricCardPanel,
  type MetricCardView,
} from "./metric-card-panels";
import {
  readMetricStyles,
  writeMetricStyles,
  type MetricStyle,
  type MetricStyles,
} from "./metric-styles";
import { eventsAt, useActiveEvents } from "./active-events";
import {
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { WorkspacePanelMenu } from "./WorkspacePanelMenu";
import { SharePanelMenuItem } from "./SharePanelMenuItem";
import { PanelShell } from "./PanelShell";
import { downloadCsv } from "./workspace-model";
import { csvFileBase, csvFromRows } from "./panel-export";
import { PanelExportSubmenu } from "./PanelExportSubmenu";
import { QueryErrorState } from "./QueryErrorState";
import { TABLE_PANEL_ORDER } from "./workspace-grid";
import {
  pointCellLinks,
  preferredCertifiedPoint,
  type CellLinkKind,
} from "./measurement-point-popup";
type MetricLinkKind = CellLinkKind;
import {
  automaticTimeAxisMode,
  formatTick,
  timeAxisLabel,
  timeAxisMetaFromPayload,
  tooltipTriple,
  type TimeAxisMeta,
  type TimeAxisMode,
} from "./time-axis";
import { parseMetricSelection } from "./metric-selection";
import { MAP_METRIC_MIME, readMapMetric } from "./map-metric-drop";
import { pointMatchesRange, usePointSync, type SyncedPoint } from "./point-sync";
import { Flag } from "lucide-react";
import { MarkerContextMenu, MarkerMenuItem, MarkerPalette } from "./MarkerControls";
import {
  clearRowMarkers,
  markRow,
  markersKey,
  rowMarkerColor,
  sharedTimeMarkers,
  unmarkRow,
  useMarkers,
} from "./markers";
import { openAuthenticatedTab } from "@/lib/api/http";
import { cellSummary, columnShape, formatFixed } from "./metric-table-format";
import { RadioSnapshotPanel } from "./RadioSnapshotPanel";

// 1.88.0 (lot Time/GPS) — plus de parsing côté front : le back expose
// `rows[].time_local` et `rows[].time_utc` directement (format HH:MM:SS.mmm)
// + `capture_date` (YYYY-MM-DD) au niveau top. Aucune date devinée depuis
// le nom de capture : si `capture_date` ou `time_*` est null, cellule
// grisée avec tooltip indiquant la raison (`reason` ou champ absent).
// 1.91.1 — tooltip localisé via i18n `metrics.reason.<code>`. Clés en défaut
// (lot BC1), traductions fr fournies. Fallback = code brut si clé manquante
// (ne cache jamais un reason inconnu).
function useReasonLabel() {
  const { t: translate } = useTranslation();
  return (reason: string | null | undefined): string | undefined => {
    if (!reason) return undefined;
    const key = `metrics.reason.${reason}`;
    const translated = translate(key);
    return translated === key ? reason : translated;
  };
}
function fmtLatLng(v: number | null | undefined): string {
  return v == null ? "" : v.toFixed(6);
}
const GRID_COLUMN_MIME = "application/x-bc4-table-column";
// "All": the largest page the table API accepts (page_size ≤ 5000). A longer
// capture still pages, and the pager keeps saying so.
const ALL_ROWS_PAGE_SIZE = 5000;
type TablePageSize = 25 | 50 | 100 | typeof ALL_ROWS_PAGE_SIZE;
const COLORS = ["#60a5fa", "#34d399", "#fbbf24", "#c084fc", "#fb7185", "#22d3ee", "#fb923c"];
export type View = "table" | "graph" | "histogram" | "scatter" | "map";
export type MetricPane = "charts" | "table" | "overlay";

export function metricPaneStorageKey(workspaceId?: string) {
  return workspaceId ? `bc3.metrics.pane.${workspaceId}` : "bc3.metrics.pane";
}

export function readMetricPane(workspaceId?: string): MetricPane {
  try {
    const stored = localStorage.getItem(metricPaneStorageKey(workspaceId));
    if (stored === "charts" || stored === "table" || stored === "overlay") return stored;
  } catch {
    /* storage unavailable */
  }
  return "charts";
}

export function writeMetricPane(workspaceId: string, pane: MetricPane) {
  try {
    localStorage.setItem(metricPaneStorageKey(workspaceId), pane);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent("bc4-metric-pane", { detail: workspaceId }));
}
const LABELS: Record<View, string> = {
  get table() {
    return i18n.t("metrics.e86755d376aa");
  },
  get graph() {
    return i18n.t("metrics.a7947fb8c07b");
  },
  get histogram() {
    return i18n.t("metrics.86eb05ab111d");
  },
  get scatter() {
    return i18n.t("metrics.388e3e33d196");
  },
  get map() {
    return i18n.t("metrics.8ae525330384");
  },
};
const fmt = (v: unknown) =>
  v === null || v === undefined
    ? "—"
    : typeof v === "number"
      ? v.toLocaleString(i18n.resolvedLanguage === "fr" ? "fr-FR" : "en-GB", {
          maximumFractionDigits: 3,
        })
      : String(v);

type MetricMapData = Pick<MetricMapResponse, "map_points">;

function Plot({ option, label }: { option: EChartsOption; label: string }) {
  useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts | null>(null);
  const latest = useRef(option);
  latest.current = option;
  const [error, setError] = useState<string>();
  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    void import("echarts")
      .then((e) => {
        if (disposed || !host.current) return;
        chart.current = e.init(host.current);
        chart.current.setOption(latest.current);
        observer = new ResizeObserver(() => chart.current?.resize());
        observer.observe(host.current);
      })
      .catch((e) => setError(String(e)));
    return () => {
      disposed = true;
      observer?.disconnect();
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    chart.current?.setOption(option, { notMerge: true });
  }, [option]);
  return error ? (
    <p role="alert">{error}</p>
  ) : (
    <div
      ref={host}
      style={{ height: 420 }}
      role="img"
      aria-label={label}
      data-testid="metrics-v3-plot"
    />
  );
}
export function metricMapNumericExtent(data: MetricMapData): [number, number] {
  const values = data.map_points
    .map((point) => numericMapScalar(point.value))
    .filter((value): value is number => value !== null);
  if (!values.length) return [0, 1];
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? [min - 1, max + 1] : [min, max];
}

export function metricMapFeatures(
  data: MetricMapData,
  categories: Array<{ value: number; label: string }> | null = null,
) {
  const categoryByLabel = new Map(categories?.map((category) => [category.label, category.value]));
  return data.map_points.map((point) => ({
    type: "Feature" as const,
    geometry: {
      type: "Point" as const,
      coordinates: [point.lng, point.lat] as [number, number],
    },
    properties: {
      tooltip: point.tooltip || `${point.code} · seq ${point.seq} · ${String(point.value)}`,
      code: point.code,
      seq: point.seq,
      serving_cell_id: point.serving_cell_id,
      serving_cell_ref_id: point.serving_cell_ref_id,
      serving_site_id: point.serving_site_id,
      serving_site_name: point.serving_site_name,
      serving_cell_source: point.serving_cell_source,
      t_rel_s: point.t_rel_s,
      ...(() => {
        const label = mapScalarLabel(point.value);
        const value = categories
          ? label === null
            ? null
            : (categoryByLabel.get(label) ?? null)
          : numericMapScalar(point.value);
        return value === null ? {} : { value, value_label: label ?? String(value) };
      })(),
    },
  }));
}

export function metricMapLinkFeatures(data: MetricMapData) {
  return data.map_points.flatMap((point) => {
    return pointCellLinks(point).map((link) => ({
      type: "Feature" as const,
      geometry: {
        type: "LineString" as const,
        coordinates: [
          [point.lng, point.lat],
          [link.lng, link.lat],
        ],
      },
      properties: {
        link_type: link.kind,
        source: link.source ?? "",
        confidence: link.confidence,
        seq: point.seq,
      },
    }));
  });
}

export type MetricMapPointIdentity = {
  projectId: string;
  captureId: string;
  seq: number;
};

function sameMetricMapPoint(
  selected: MetricMapPointIdentity | null,
  projectId: string,
  captureId: string,
  seq: number,
): boolean {
  return (
    selected?.projectId === projectId && selected.captureId === captureId && selected.seq === seq
  );
}

export function toggleMetricMapPoint(
  selected: MetricMapPointIdentity | null,
  projectId: string,
  captureId: string,
  seq: number,
): MetricMapPointIdentity | null {
  return sameMetricMapPoint(selected, projectId, captureId, seq)
    ? null
    : { projectId, captureId, seq };
}

type MetricMapClickCandidate = {
  seq: number;
  distancePx: number;
};

/** Keep only the exact rendered measurements nearest to the pointer.
 *
 * MapLibre returns every circle whose painted radius contains the click. A
 * previously selected circle can therefore be present in the hit stack even
 * when the user is clicking an adjacent measurement. Resolving the nearest
 * rendered centre prevents that old selection from swallowing the new click;
 * coincident measurements remain together so the certified-evidence chooser
 * can resolve them deterministically.
 */
export function nearestMetricMapClickSequences(
  candidates: readonly MetricMapClickCandidate[],
  tolerancePx = 0.75,
): number[] {
  const valid = candidates.filter(
    (candidate) => Number.isFinite(candidate.seq) && Number.isFinite(candidate.distancePx),
  );
  const nearest = Math.min(...valid.map((candidate) => candidate.distancePx));
  if (!Number.isFinite(nearest)) return [];
  return [
    ...new Set(
      valid
        .filter((candidate) => candidate.distancePx <= nearest + tolerancePx)
        .map((candidate) => candidate.seq),
    ),
  ];
}

/** Resolve a table/graph selection to a point that is actually rendered by this map.
 *
 * Aggregated table rows describe a sequence interval while map-capable metrics can
 * be sampled on a different record inside the same one-second bucket. Prefer the
 * exact interval, then the certified source-time bucket, then identical GPS
 * coordinates. Deliberately avoid a generic "nearest" fallback: it could select
 * an unrelated radio sample and display a false serving relation.
 */
export function metricMapPointForSelection(
  points: MetricMapData["map_points"],
  selection: SyncedPoint,
): MetricMapData["map_points"][number] | undefined {
  const seqLast = selection.seqLast ?? selection.seq;
  const byTimeDistance = (
    left: MetricMapData["map_points"][number],
    right: MetricMapData["map_points"][number],
  ) => {
    if (selection.tRelS != null) {
      const leftDistance = Math.abs((left.t_rel_s ?? Number.POSITIVE_INFINITY) - selection.tRelS);
      const rightDistance = Math.abs((right.t_rel_s ?? Number.POSITIVE_INFINITY) - selection.tRelS);
      if (leftDistance !== rightDistance) return leftDistance - rightDistance;
    }
    return left.seq - right.seq;
  };

  const exact = points
    .filter((point) => point.seq >= selection.seq && point.seq <= seqLast)
    .sort(byTimeDistance)[0];
  if (exact) return exact;

  if (selection.tRelS != null && Number.isFinite(selection.tRelS)) {
    const timeBucket = Math.floor(selection.tRelS);
    const sameBucket = points
      .filter((point) => point.t_rel_s != null && Math.floor(point.t_rel_s) === timeBucket)
      .sort(byTimeDistance)[0];
    if (sameBucket) return sameBucket;
  }

  if (
    selection.lat != null &&
    selection.lng != null &&
    Number.isFinite(selection.lat) &&
    Number.isFinite(selection.lng)
  ) {
    return points.find(
      (point) =>
        Math.abs(point.lat - selection.lat!) <= 1e-7 &&
        Math.abs(point.lng - selection.lng!) <= 1e-7,
    );
  }
  return undefined;
}

type MetricTablePage = {
  page: number;
  total_pages: number;
  rows: Array<{ seq_first: number; seq_last: number; t_rel_s: number }>;
};

/** Locate a synchronized graph/map point in the server-paginated table.
 *
 * Table rows are ordered capture-local seconds. Move by the measured temporal
 * span of the current page, then refine after the requested page arrives. This
 * avoids downloading every preceding page and remains correct for sparse KPI
 * series because every step uses the actual first/last row returned by the API.
 */
export function metricTablePageForSelection(selection: SyncedPoint, data: MetricTablePage): number {
  if (
    data.rows.some((row) =>
      pointMatchesRange(
        selection,
        selection.projectId,
        selection.captureId,
        row.seq_first,
        row.seq_last,
        row.t_rel_s,
      ),
    )
  )
    return data.page;
  if (selection.tRelS == null || !Number.isFinite(selection.tRelS) || !data.rows.length)
    return data.page;
  const times = data.rows.map((row) => row.t_rel_s).filter(Number.isFinite);
  if (!times.length) return data.page;
  const first = Math.min(...times);
  const last = Math.max(...times);
  const pageSpan = Math.max(1, Math.floor(last) - Math.floor(first) + 1);
  const target = Math.floor(selection.tRelS);
  const firstBucket = Math.floor(first);
  const lastBucket = Math.floor(last);
  const deltaPages =
    target < firstBucket
      ? -Math.ceil((firstBucket - target) / pageSpan)
      : target > lastBucket
        ? Math.ceil((target - lastBucket) / pageSpan)
        : 0;
  return Math.max(1, Math.min(data.total_pages, data.page + deltaPages));
}

/** Keep at most the serving segment for the exact point selected in this KPI map. */
export function activeMetricMapServingLink(
  features: ReturnType<typeof metricMapLinkFeatures>,
  selected: MetricMapPointIdentity | null,
  projectId: string,
  captureId: string,
) {
  if (!selected || selected.projectId !== projectId || selected.captureId !== captureId) return [];
  const link = features.find(
    (feature) =>
      feature.properties.seq === selected.seq && feature.properties.link_type === "serving",
  );
  return link
    ? [
        {
          ...link,
          properties: { ...link.properties, selected: true, has_selection: true },
        },
      ]
    : [];
}

/** Publish every API-proven link enabled for the exact selected map point.
 * Keeping the selection scope avoids drawing thousands of segments while
 * making the existing serving/neighbour/NR-anchor switches effective. */
export function activeMetricMapCellLinks(
  features: ReturnType<typeof metricMapLinkFeatures>,
  selected: MetricMapPointIdentity | null,
  projectId: string,
  captureId: string,
  enabled: Record<MetricLinkKind, boolean>,
) {
  if (!selected || selected.projectId !== projectId || selected.captureId !== captureId) return [];
  return features
    .filter(
      (feature) => feature.properties.seq === selected.seq && enabled[feature.properties.link_type],
    )
    .map((feature) => ({
      ...feature,
      properties: { ...feature.properties, selected: true, has_selection: true },
    }));
}

/** Distinct categorical colours (one per code, e.g. DCI format). */
export const CATEGORY_COLORS = [
  "#2563eb",
  "#16a34a",
  "#f59e0b",
  "#dc2626",
  "#9333ea",
  "#0891b2",
  "#db2777",
  "#65a30d",
  "#ea580c",
  "#475569",
];

/** Code-valued metrics (DCI format…) are categories, not a quality scale. */
export function isCategoricalMetric(label: string): boolean {
  return /\bformat\b/i.test(label);
}

export function metricCategories(
  data: MetricMapData,
): Array<{ value: number; label: string; count: number; color: string }> {
  const counts = new Map<string, number>();
  for (const point of data.map_points) {
    const label = mapScalarLabel(point.value);
    if (label !== null) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => {
      const an = numericMapScalar(a[0]);
      const bn = numericMapScalar(b[0]);
      return an !== null && bn !== null ? an - bn : a[0].localeCompare(b[0]);
    })
    .map(([label, count], index) => ({
      value: index,
      label,
      count,
      color: CATEGORY_COLORS[index % CATEGORY_COLORS.length]!,
    }));
}

export function categoryColorExpression(
  categories: Array<{ value: number; color: string }>,
): ExpressionSpecification {
  if (!categories.length) return "#94a3b8" as unknown as ExpressionSpecification;
  return [
    "match",
    ["to-number", ["get", "value"], -99999],
    ...categories.flatMap((category) => [category.value, category.color]),
    "#94a3b8",
  ] as unknown as ExpressionSpecification;
}

function metricColorExpression(
  minValue: number,
  maxValue: number,
  palette: MetricMapPalette,
): ExpressionSpecification {
  const colors = MAP_PALETTES[palette];
  return [
    "interpolate",
    ["linear"],
    ["to-number", ["get", "value"], minValue],
    minValue,
    colors[0],
    minValue + (maxValue - minValue) * 0.25,
    colors[1],
    minValue + (maxValue - minValue) * 0.5,
    colors[2],
    minValue + (maxValue - minValue) * 0.75,
    colors[3],
    maxValue,
    colors[4],
  ] as ExpressionSpecification;
}

/** Same zoom-scaled radius as the Signaling drive points (4→6→9 px); the
 * point-size setting scales it, so the default 3 matches Signaling exactly. */
export function metricRadiusExpression(pointSize = 3): ExpressionSpecification {
  const k = pointSize / 3;
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    9,
    4 * k,
    14,
    6 * k,
    18,
    9 * k,
  ] as ExpressionSpecification;
}

/** Enlarge only the exact selected measurement while retaining the metric's
 * own colour. The selection remains sequence-scoped and does not affect any
 * other GPS fix sharing the same coordinates. */
export function selectedMetricRadiusExpression(
  pointSize = 3,
  selectedSeq?: number,
): ExpressionSpecification {
  const normal = metricRadiusExpression(pointSize);
  if (selectedSeq === undefined) return normal;
  const k = pointSize / 3;
  return [
    "case",
    ["==", ["get", "seq"], selectedSeq],
    ["interpolate", ["linear"], ["zoom"], 9, 8 * k, 14, 11 * k, 18, 15 * k],
    normal,
  ] as ExpressionSpecification;
}

/** The selected overlay is already filtered to one exact sequence, so its
 * radius can be unconditional and cannot be reset by another point layer. */
export function activeMetricRadiusExpression(pointSize = 3): ExpressionSpecification {
  const k = pointSize / 3;
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    9,
    8 * k,
    14,
    11 * k,
    18,
    15 * k,
  ] as ExpressionSpecification;
}

const SELECTED_METRIC_LAYER = "metrics-v3-selected";

export function installMetricMapSource(
  map: MlMap,
  features: ReturnType<typeof metricMapFeatures>,
  minValue: number,
  maxValue: number,
  palette: MetricMapPalette = "coverage",
  pointSize = 3,
) {
  const geo = { type: "FeatureCollection" as const, features };
  map.addSource("metrics-v3", { type: "geojson", data: geo });
  map.addLayer({
    id: "metrics-v3",
    type: "circle",
    source: "metrics-v3",
    paint: {
      // Ordinary measurements use only their data colour. Selection has its
      // own dedicated ring and must remain the only outlined point.
      "circle-radius": metricRadiusExpression(pointSize),
      "circle-opacity": 1,
      "circle-color": metricColorExpression(minValue, maxValue, palette),
      "circle-stroke-width": 0,
    },
  });
}

function MetricMap({
  data,
  projectId,
  captureId,
  label,
  unit,
  center,
  preferences,
  onPreferences,
  loading,
  error,
  onRetry,
  routeCoordinates = [],
  dropContext,
  heightKey,
  onOpenNewTab,
}: {
  data?: MetricMapData | undefined;
  projectId: string;
  captureId: string;
  label: string;
  unit: string;
  center?: [number, number] | undefined;
  preferences: MetricMapPreferences;
  onPreferences: (next: MetricMapPreferences) => void;
  loading: boolean;
  error?: Error | null | undefined;
  onRetry: () => void;
  routeCoordinates?: Array<[number, number]> | undefined;
  dropContext?: { selection: string; workspaceId: string; filters: KpiQueryFilters };
  heightKey?: string;
  onOpenNewTab?: (() => void) | undefined;
}) {
  const { t: translate } = useTranslation();
  const pointSync = usePointSync();
  const [map, setMap] = useState<MlMap | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  // Classes unchecked in the legend are hidden on the map, never deleted.
  const [hiddenCategories, setHiddenCategories] = useState<number[]>([]);
  const [closed, setClosed] = useState(false);
  const metricCode = dropContext?.selection ?? label;
  const legendScope = mapLegendScope(projectId, dropContext?.workspaceId ?? heightKey ?? "map", {
    kind: "metric",
    code: metricCode,
  });
  const [presentation, setPresentation] = useMetricLegendPresentation(legendScope, metricCode);
  const [legendSettings, setLegendSettings] = useMetricLegendSettings(metricCode, legendScope);
  // Legend tab host for the drive layer's RSRP classes and cell-link toggles,
  // same wiring as the Signaling and KPI measurement maps.
  const [driveLegendHost, setDriveLegendHost] = useState<HTMLDivElement | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<SelectedDrivePoint | null>(null);
  const selectedPointRef = useRef<SelectedDrivePoint | null>(null);
  // DriveRsrpLayer reports every externalSelection update through its normal
  // callback. Remember the point applied from the shared cursor so that this
  // map does not publish its single seq back and overwrite the originating
  // table interval (which would immediately remove the table highlight).
  const sharedSelectionSeqRef = useRef<number | null>(null);
  useEffect(() => {
    if (!settingsOpen) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!settingsRef.current?.contains(target)) {
        setSettingsOpen(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [settingsOpen]);
  const [minValue, maxValue] = useMemo(
    () => (data ? metricMapNumericExtent(data) : [0, 1]),
    [data],
  );
  const categories = useMemo(
    () =>
      data &&
      (isCategoricalMetric(label) ||
        data.map_points.some(
          (point) => mapScalarLabel(point.value) !== null && numericMapScalar(point.value) === null,
        ))
        ? metricCategories(data)
        : null,
    [data, label],
  );
  const features = useMemo(
    () => (data ? metricMapFeatures(data, categories) : []),
    [categories, data],
  );
  const numericClasses = useMemo(
    () =>
      categories
        ? []
        : metricClasses(
            metricCode,
            features.map((feature) => Number(feature.properties.value)),
            legendSettings,
          ),
    [categories, features, legendSettings, metricCode],
  );
  const mapFeaturesWithClasses = useMemo(
    () =>
      categories
        ? features
        : features.flatMap((feature) => {
            const item = classOf(numericClasses, Number(feature.properties.value));
            return item
              ? [
                  {
                    ...feature,
                    properties: { ...feature.properties, color: item.color, cls: item.id },
                  },
                ]
              : [];
          }),
    [categories, features, numericClasses],
  );
  useEffect(() => {
    if (presentation.hidden.some((id) => !numericClasses.some((item) => item.id === id)))
      setPresentation({ ...presentation, hidden: [] });
    // Only stale class identifiers are reset; valid user filters persist.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numericClasses.length]);
  // A new capture or a new metric shows every class again.
  useEffect(() => setHiddenCategories([]), [categories]);
  const metricCoordinates = useMemo(
    () => features.map((feature) => feature.geometry.coordinates),
    [features],
  );
  useEffect(() => {
    if (!map) return;
    const geo = { type: "FeatureCollection" as const, features: mapFeaturesWithClasses };
    const source = map.getSource("metrics-v3") as GeoJSONSource | undefined;
    if (source) {
      source.setData(geo);
      map.setPaintProperty(
        "metrics-v3",
        "circle-color",
        categories ? categoryColorExpression(categories) : ["get", "color"],
      );
      // Keep the hit target at its normal radius. The dedicated selected
      // overlay below owns the enlarged visual ring and is intentionally not
      // queried for clicks, so it cannot block an adjacent measurement.
      map.setPaintProperty(
        "metrics-v3",
        "circle-radius",
        metricRadiusExpression(preferences.pointSize),
      );
      map.setPaintProperty("metrics-v3", "circle-stroke-width", 0);
    } else {
      installMetricMapSource(
        map,
        mapFeaturesWithClasses,
        minValue,
        maxValue,
        preferences.palette,
        preferences.pointSize,
      );
      if (categories)
        map.setPaintProperty("metrics-v3", "circle-color", categoryColorExpression(categories));
      else map.setPaintProperty("metrics-v3", "circle-color", ["get", "color"]);
    }
    if (!map.getLayer(SELECTED_METRIC_LAYER)) {
      map.addLayer({
        id: SELECTED_METRIC_LAYER,
        type: "circle",
        source: "metrics-v3",
        filter: ["==", ["get", "seq"], -1],
        paint: {
          "circle-radius": activeMetricRadiusExpression(preferences.pointSize),
          "circle-color": categories ? categoryColorExpression(categories) : ["get", "color"],
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#ffffff",
          "circle-opacity": 1,
        },
      });
    }
    map.setFilter(SELECTED_METRIC_LAYER, ["==", ["get", "seq"], selectedPoint?.seq ?? -1]);
    map.setPaintProperty(
      SELECTED_METRIC_LAYER,
      "circle-radius",
      activeMetricRadiusExpression(preferences.pointSize),
    );
    map.setPaintProperty(
      SELECTED_METRIC_LAYER,
      "circle-color",
      categories ? categoryColorExpression(categories) : ["get", "color"],
    );
    // Site and sector overlays are mounted independently; selection must stay
    // visible above them without changing their own stacking or hit testing.
    map.moveLayer(SELECTED_METRIC_LAYER);
    // Legend controls affect presentation only; the measurements stay mounted.
    if (typeof map.setFilter === "function")
      map.setFilter(
        "metrics-v3",
        categories
          ? hiddenCategories.length
            ? ["!", ["in", ["to-number", ["get", "value"], -99999], ["literal", hiddenCategories]]]
            : null
          : presentation.hidden.length
            ? ["!", ["in", ["get", "cls"], ["literal", presentation.hidden]]]
            : null,
      );
    if (typeof map.setLayoutProperty === "function") {
      map.setLayoutProperty(
        "metrics-v3",
        "visibility",
        presentation.visible && !closed ? "visible" : "none",
      );
    }
  }, [
    map,
    mapFeaturesWithClasses,
    minValue,
    maxValue,
    preferences.palette,
    preferences.pointSize,
    categories,
    hiddenCategories,
    presentation.hidden,
    presentation.visible,
    closed,
    selectedPoint?.seq,
  ]);
  // This host owns the visible metric circles, so it also owns their click
  // contract. DriveRsrpLayer receives the resulting exact identity only to
  // render certified links; it must not register a second handler that can
  // toggle the same click back off.
  useEffect(() => {
    if (!map) return;
    const click = (event: import("maplibre-gl").MapMouseEvent) => {
      // Test layer existence at event time, not effect-install time. Metric or
      // capture changes can recreate the source after this handler mounts.
      if (!map.getLayer("metrics-v3")) return;
      const features = map.queryRenderedFeatures(event.point, { layers: ["metrics-v3"] });
      if (!features.length) return;
      const sequences = nearestMetricMapClickSequences(
        features.map((feature) => {
          const coordinates =
            feature.geometry.type === "Point" ? feature.geometry.coordinates : [NaN, NaN];
          const rendered = map.project(coordinates as [number, number]);
          return {
            seq: Number(feature.properties?.["seq"]),
            distancePx: Math.hypot(rendered.x - event.point.x, rendered.y - event.point.y),
          };
        }),
      );
      const active = sequences.some((seq) =>
        sameMetricMapPoint(selectedPointRef.current, projectId, captureId, seq),
      );
      if (active) {
        selectedPointRef.current = null;
        setSelectedPoint(null);
        pointSync.select(null);
        return;
      }
      const point = preferredCertifiedPoint(data?.map_points ?? [], sequences);
      if (!point) return;
      const selection: SelectedDrivePoint = {
        projectId,
        captureId,
        seq: point.seq,
        lng: point.lng,
        lat: point.lat,
      };
      selectedPointRef.current = selection;
      setSelectedPoint(selection);
      pointSync.select({
        projectId,
        workspaceId: dropContext?.workspaceId ?? heightKey ?? "map",
        captureId,
        seq: point.seq,
        seqLast: point.seq,
        tRelS: point.t_rel_s,
        lat: point.lat,
        lng: point.lng,
        source: "map",
      });
    };
    const pointer = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const noPointer = () => {
      map.getCanvas().style.cursor = "";
    };
    map.on("click", click);
    // The click handler is always live. Cursor decoration is optional during
    // the brief interval where a metric/capture transition has no layer.
    const layerReady = Boolean(map.getLayer("metrics-v3"));
    if (layerReady) {
      map.on("mouseenter", "metrics-v3", pointer);
      map.on("mouseleave", "metrics-v3", noPointer);
    }
    return () => {
      map.off("click", click);
      if (layerReady) {
        map.off("mouseenter", "metrics-v3", pointer);
        map.off("mouseleave", "metrics-v3", noPointer);
      }
    };
  }, [captureId, data, dropContext?.workspaceId, heightKey, map, pointSync.select, projectId]);
  // Scope reset first, then re-apply the shared point: a new map instance
  // (resize, fullscreen) must not drop the ring while Sync is ON.
  useEffect(() => {
    selectedPointRef.current = null;
    setSelectedPoint(null);
  }, [captureId, map, projectId]);
  useEffect(() => {
    if (!pointSync.enabled) return;
    const shared = pointSync.selection;
    if (!shared) {
      selectedPointRef.current = null;
      setSelectedPoint(null);
      return;
    }
    if (shared.projectId !== projectId || shared.captureId !== captureId) return;
    const point = data ? metricMapPointForSelection(data.map_points, shared) : undefined;
    if (!point) return;
    const next = { projectId, captureId, seq: point.seq, lng: point.lng, lat: point.lat };
    sharedSelectionSeqRef.current = point.seq;
    selectedPointRef.current = next;
    setSelectedPoint(next);
  }, [captureId, data, map, pointSync.enabled, pointSync.selection, projectId]);
  const first = data?.map_points[0];
  const onDriveSelection = useCallback(
    (selection: SelectedDrivePoint | null) => {
      const previous = selectedPointRef.current;
      // DriveRsrpLayer reports its initial null state on mount. The metric map
      // owns the interactive point layer, so this is not a user deselection
      // and must not erase a Graph/Table selection already on the shared bus.
      if (!selection && !previous) return;
      selectedPointRef.current = selection;
      setSelectedPoint(selection);
      sharedSelectionSeqRef.current = null;
      // The layer is not interactive here (`selectionInteractive={false}`):
      // a point it reports is only the echo of the selection this map gave
      // it. Publishing that echo again made two panels with different point
      // sets answer each other forever. Only a real map click (handled
      // above) publishes a point; the layer may still clear the selection.
      if (!selection) pointSync.select(null);
    },
    [pointSync.select],
  );
  // The metric legend lives in the Layers panel's Legend tab, like the
  // Signaling map — nothing floats over the map itself.
  const legend = (
    <div className="space-y-1" data-testid="metric-map-legend">
      {closed ? null : (
        <MapLegendSection
          title={
            <span className="map-legend-title" title={label}>
              <span className="block break-words">{readableMetricName(label)}</span>
              <span className="block text-[10px] font-normal text-muted-foreground">
                {[
                  unit || null,
                  translate("mapLegend.samples", {
                    count: mapFeaturesWithClasses.length,
                    formatted: mapFeaturesWithClasses.length.toLocaleString(),
                  }),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
          }
          action={
            <>
              <MapLegendHeaderActions
                expanded={presentation.expanded}
                onToggleExpanded={() =>
                  setPresentation({ ...presentation, expanded: !presentation.expanded })
                }
                visible={presentation.visible}
                onToggleVisible={() =>
                  setPresentation({ ...presentation, visible: !presentation.visible })
                }
                settingsOpen={settingsOpen}
                onToggleSettings={() => setSettingsOpen((open) => !open)}
                settingsLabel={translate("metrics.mapSettings")}
                onClose={() => setClosed(true)}
                visibilityLabel={translate("mapWorkspace.legendVisibility", { metric: label })}
                closeLabel={translate("mapWorkspace.legendClose", { metric: label })}
              />
            </>
          }
        >
          {presentation.expanded && categories ? (
            <MapLegendList label={translate("mapWorkspace.metricLegend")}>
              {categories.map((c) => (
                <MapLegendRow
                  key={c.value}
                  color={c.color}
                  label={c.label}
                  meta={c.count}
                  checked={!hiddenCategories.includes(c.value)}
                  onToggle={() =>
                    setHiddenCategories((h) =>
                      h.includes(c.value) ? h.filter((x) => x !== c.value) : [...h, c.value],
                    )
                  }
                />
              ))}
            </MapLegendList>
          ) : presentation.expanded ? (
            <>
              <MapLegendList label={label}>
                {[...numericClasses].reverse().map((item) => {
                  const count = mapFeaturesWithClasses.filter(
                    (feature) => "cls" in feature.properties && feature.properties.cls === item.id,
                  ).length;
                  const cells: string[] = [];
                  if (legendSettings.showCount) cells.push(count.toLocaleString());
                  if (legendSettings.showPercent)
                    cells.push(legendPercent(count, mapFeaturesWithClasses.length));
                  return (
                    <MapLegendRow
                      key={item.id}
                      color={item.color}
                      label={legendInterval(item.min, item.max)}
                      cells={cells}
                      checked={!presentation.hidden.includes(item.id)}
                      onToggle={() =>
                        setPresentation({
                          ...presentation,
                          hidden: presentation.hidden.includes(item.id)
                            ? presentation.hidden.filter((id) => id !== item.id)
                            : [...presentation.hidden, item.id],
                        })
                      }
                    />
                  );
                })}
              </MapLegendList>
              {legendSettings.gradient && numericClasses.length > 0 && (
                <span
                  className="kpi-metric-map-scale"
                  aria-hidden="true"
                  style={{
                    background: `linear-gradient(90deg, ${numericClasses.map((item) => item.color).join(", ")})`,
                  }}
                />
              )}
            </>
          ) : null}

          {settingsOpen && (
            <div ref={settingsRef} className="space-y-2" data-testid="metric-map-settings">
              <MetricLegendSettingsPanel
                metric={readableMetricName(label)}
                classes={numericClasses}
                settings={legendSettings}
                onChange={setLegendSettings}
                onClose={() => setSettingsOpen(false)}
                numeric={!categories}
                extra={
                  <div className="kpi-metric-map-settings is-inline">
                <label>
                  {translate("metrics.mapPalette")}
                  <select
                    value={preferences.palette}
                    onChange={(event) => {
                      const paletteName = event.target.value as MetricMapPalette;
                      const colours = MAP_PALETTES[paletteName];
                      setLegendSettings({
                        ...legendSettings,
                        colors: Object.fromEntries(
                          numericClasses.map((_, index) => [
                            index,
                            colours[
                              Math.round(
                                (index * (colours.length - 1)) /
                                  Math.max(1, numericClasses.length - 1),
                              )
                            ]!,
                          ]),
                        ) as Record<number, string>,
                      });
                      onPreferences({ ...preferences, palette: paletteName });
                    }}
                  >
                    <option value="coverage">{translate("metrics.mapPaletteCoverage")}</option>
                    <option value="viridis">Viridis</option>
                    <option value="ocean">{translate("metrics.mapPaletteOcean")}</option>
                  </select>
                </label>
                <label>
                  {translate("metrics.mapPointSize")} · {preferences.pointSize}
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="1"
                    value={preferences.pointSize}
                    onChange={(event) =>
                      onPreferences({ ...preferences, pointSize: Number(event.target.value) })
                    }
                  />
                </label>
                  </div>
                }
              />
            </div>
          )}
        </MapLegendSection>
      )}
    </div>
  );

  const content = (addedLegend: ReactNode) => (
    <KpiMapOSM
      center={center ?? (first ? [first.lng, first.lat] : [2.4, 46.6])}
      layersLegend={
        <>
          {legend}
          {addedLegend}
          <div ref={setDriveLegendHost} />
        </>
      }
      zoom={first ? 13 : 5}
      showOperatorLegend={false}
      flush
      workspace
      contextLabel={translate("metrics.b7ef3d32472c")}
      onMapReady={setMap}
      routeCoordinates={routeCoordinates.length ? routeCoordinates : metricCoordinates}
      measurementStatus={null}
      onOpenNewTab={onOpenNewTab}
      {...(heightKey ? { heightKey } : {})}
    >
      <DriveRsrpLayer
        map={map}
        projectId={projectId}
        activeCaptureId={captureId}
        autoFrame={false}
        hidePoints
        hideControls
        legendHost={driveLegendHost}
        selectionLayerId="metrics-v3"
        selectionInteractive={false}
        // The map's own cell links must always follow its selected point.
        // Workspace Sync only controls propagation to the other panels; it
        // must not disable Serving / neighbour / NR-anchor selection locally.
        externalSelection={selectedPoint}
        onSelectedChange={onDriveSelection}
        hostMapData={data}
        pointMetrics={(seq) => {
          const point = data?.map_points.find((candidate) => candidate.seq === seq);
          return point ? [{ label, unit, value: point.value, active: true }] : [];
        }}
        linkVisibility={preferences.links}
        onLinkVisibilityChange={(links) => onPreferences({ ...preferences, links })}
      />
      {loading && (
        <div className="kpi-metric-map-status" role="status" data-testid="metric-map-loading">
          <LoaderCircle className="animate-spin" size={15} /> {translate("metrics.eb724a908f1f")}
        </div>
      )}
      {error && (
        <div className="kpi-metric-map-status is-error" role="alert">
          <span>{translate("metrics.mapLoadError")}</span>
          <button type="button" onClick={onRetry}>
            {translate("common.retry")}
          </button>
        </div>
      )}
    </KpiMapOSM>
  );
  return dropContext ? (
    <MapMetricDropTarget
      base={{ kind: "metric", code: dropContext.selection, label, unit }}
      map={map}
      projectId={projectId}
      captureId={captureId}
      filters={dropContext.filters}
      workspaceId={dropContext.workspaceId}
    >
      {content}
    </MapMetricDropTarget>
  ) : (
    content(null)
  );
}
/** Map card ⋮ → Export › CSV: every plotted point of the card's metric, in
 * source order (seq). Missing value or time → empty cell, never 0. */
export function metricMapCsv(
  captureId: string,
  points: ReadonlyArray<{
    seq: number;
    t_rel_s: number | null;
    lat: number;
    lng: number;
    value: number | string | null;
  }>,
  unit: string,
): string {
  return csvFromRows(
    ["capture_id", "seq", "t_rel_s", "lat", "lng", unit ? `value (${unit})` : "value"],
    [...points]
      .sort((a, b) => a.seq - b.seq)
      .map((point) => [
        captureId,
        point.seq,
        point.t_rel_s,
        point.lat,
        point.lng,
        typeof point.value === "string" && point.value.trim() === "" ? null : point.value,
      ]),
  );
}

function MetricMapCard({
  selection,
  projectId,
  captureId,
  title,
  unit,
  data,
  loading,
  error,
  onRetry,
  onRemove,
  workspaceId,
  projectCenter,
  routeCoordinates,
  filters,
}: {
  selection: string;
  projectId: string;
  captureId: string;
  title: string;
  unit: string;
  data?: MetricMapData | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  onRemove: () => void;
  workspaceId: string;
  projectCenter?: [number, number] | undefined;
  routeCoordinates?: Array<[number, number]> | undefined;
  filters: KpiQueryFilters;
}) {
  const { t: translate } = useTranslation();
  const panelRef = useRef<HTMLElement>(null);
  const detached =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("map_panel") === selection;
  useEffect(() => {
    if (!detached) return;
    panelRef.current?.scrollIntoView({ block: "start" });
  }, [detached]);
  const openMapTab = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("map_panel", selection);
    url.searchParams.set("map_workspace", workspaceId);
    openAuthenticatedTab(url.toString());
  };
  const [preferences, setPreferences] = useState(() =>
    readMetricMapPreferences(workspaceId, selection),
  );
  useEffect(() => {
    const onTemplatePreferences = (event: Event) => {
      const detail = (event as CustomEvent<{ workspaceId: string; selection: string }>).detail;
      if (detail?.workspaceId === workspaceId && detail.selection === selection) {
        setPreferences(readMetricMapPreferences(workspaceId, selection));
      }
    };
    window.addEventListener("bc4-metric-map-preferences", onTemplatePreferences);
    return () => window.removeEventListener("bc4-metric-map-preferences", onTemplatePreferences);
  }, [selection, workspaceId]);
  useEffect(() => {
    try {
      localStorage.setItem(
        metricMapPreferenceKey(workspaceId, selection),
        JSON.stringify(preferences),
      );
    } catch {
      /* storage unavailable */
    }
  }, [preferences, selection, workspaceId]);
  const metricData = useMemo(
    () =>
      data
        ? { ...data, map_points: data.map_points.filter((point) => point.code === selection) }
        : undefined,
    [data, selection],
  );
  const card = (
    <article
      ref={panelRef}
      className={`kpi-graph-card kpi-metric-map-card${detached ? " is-browser-tab" : ""}`}
      data-metric-code={selection}
      data-view="map"
      data-point-count={metricData?.map_points.length ?? 0}
    >
      <div className="kpi-metric-map-menu">
        {/* Order shared by every panel ⋮: Views · Data · Style · Tools · Share · Remove. */}
        <WorkspacePanelMenu label={`${title} · actions`}>
          <DropdownMenuItem data-testid="metric-map-open-tab" onSelect={openMapTab}>
            <ExternalLink size={14} />
            {translate("panel.openMapTab")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <PanelExportSubmenu
            testId="metric-map"
            disabled={!metricData?.map_points.length}
            onCsv={() => {
              if (!metricData) return;
              downloadCsv(
                metricMapCsv(captureId, metricData.map_points, unit),
                csvFileBase("map", selection, captureId),
              );
            }}
          />
          <DropdownMenuSeparator />
          <SharePanelMenuItem projectId={projectId} testId="metric-map-share" />
          <DropdownMenuSeparator />
          <DropdownMenuItem data-testid="metric-map-remove" onSelect={onRemove}>
            <X size={14} />
            {translate("panel.remove")}
          </DropdownMenuItem>
        </WorkspacePanelMenu>
      </div>
      {loading && !metricData ? (
        <div className="kpi-metric-map-placeholder" data-testid="metric-map-loading">
          <LoaderCircle className="animate-spin" size={18} />
          <span>{translate("metrics.eb724a908f1f")}</span>
        </div>
      ) : (
        <MetricMap
          data={metricData}
          projectId={projectId}
          captureId={captureId}
          label={title}
          unit={unit}
          center={projectCenter}
          preferences={preferences}
          onPreferences={setPreferences}
          loading={loading}
          error={error}
          onRetry={onRetry}
          routeCoordinates={routeCoordinates}
          dropContext={{ selection, workspaceId, filters }}
          heightKey={workspaceId}
          onOpenNewTab={detached ? undefined : openMapTab}
        />
      )}
    </article>
  );
  return detached && typeof document !== "undefined" ? createPortal(card, document.body) : card;
}
export function MetricsWorkspace({
  projectId,
  captureId,
  onCaptureChange,
  selections,
  catalog,
  catalogNodes = [],
  filters,
  onClear,
  view: externalView,
  onViewChange,
  // 1.91.0 — props Lovable introduites 1.89→1.90 (⚙ Apply + per-card view).
  // Acceptées pour satisfaire le contrat KpiWorkspace mais no-op dans la
  // version BC3 (le per-card view + Apply draft ne sont pas portés —
  // conflits avec le Time/GPS lot). Si nécessaire plus tard, implémenter
  // le state cardViews + onRemove dans un lot dédié.
  onTablePaneChange,
  onCardPanelCountChange,
  views: viewsProp,
  workspaceId: _workspaceId,
  projectCenter,
  onColumnsChange: _onColumnsChange,
  paneRequest,
  cardViewRequest,
  onRemove,
  onTableClose,
  onVisualization,
  mapFillsAvailable = false,
  showEvents = true,
  scopeLabel,
  panelIdSuffix = "",
}: {
  projectId: string;
  captureId: string | undefined;
  onCaptureChange: (c: string) => void;
  selections: string[];
  catalog: MetricInfo[];
  catalogNodes?: MetricCatalogNode[];
  filters: KpiQueryFilters;
  onClear: () => void;
  view?: View | undefined;
  onViewChange?: ((v: View) => void) | undefined;
  onTablePaneChange?: ((open: boolean) => void) | undefined;
  onCardPanelCountChange?: ((count: number) => void) | undefined;
  views?: MetricViews | undefined;
  workspaceId?: string;
  projectCenter?: [number, number] | undefined;
  onColumnsChange?: unknown;
  paneRequest?: number;
  cardViewRequest?:
    | { workspaceId: string; id: string; code: string; view: string; n: number }
    | undefined;
  onRemove?: ((code: string) => void) | undefined;
  onTableClose?: ((preservedCodes: string[]) => void) | undefined;
  onVisualization?: ((code: string, view: MetricWorkspaceView) => void) | undefined;
  mapFillsAvailable?: boolean;
  showEvents?: boolean;
  scopeLabel?: string | undefined;
  panelIdSuffix?: string | undefined;
}) {
  const { t: translate } = useTranslation();
  const metricDisplayNames = useMemo(
    () => metricDisplayNameMap(catalogNodes, catalog),
    [catalog, catalogNodes],
  );
  const metricDisplayName = useCallback(
    (selection: string, fallback: string) =>
      resolveMetricDisplayName(metricDisplayNames, selection, fallback),
    [metricDisplayNames],
  );
  const pointSync = usePointSync();
  const reasonLabel = useReasonLabel();
  const legacyMapSelection = selections[0] ?? "metric";
  const [legacyMapPreferences, setLegacyMapPreferences] = useState(() =>
    readMetricMapPreferences(_workspaceId ?? "metrics", legacyMapSelection),
  );
  useEffect(() => {
    try {
      localStorage.setItem(
        metricMapPreferenceKey(_workspaceId ?? "metrics", legacyMapSelection),
        JSON.stringify(legacyMapPreferences),
      );
    } catch {
      /* storage unavailable */
    }
  }, [_workspaceId, legacyMapPreferences, legacyMapSelection]);
  const [internalView, setInternalView] = useState<View>("table");
  const view = externalView ?? internalView;
  const setView = (v: View) => {
    setInternalView(v);
    onViewChange?.(v);
  };
  // The table is a real workspace panel, independent from every metric card.
  // Keep its state per tab and make it available before query activation is
  // computed so a restored table can never remain on an inert loading state.
  const [pane, setPaneRaw] = useState<MetricPane>(() => readMetricPane(_workspaceId));
  useEffect(() => {
    const onTemplatePane = (event: Event) => {
      if ((event as CustomEvent).detail === _workspaceId) {
        setPaneRaw(readMetricPane(_workspaceId));
      }
    };
    window.addEventListener("bc4-metric-pane", onTemplatePane);
    return () => window.removeEventListener("bc4-metric-pane", onTemplatePane);
  }, [_workspaceId]);
  const tablePanelRef = useRef<HTMLDivElement>(null);
  // 1.162.2 — the measurements table can be enlarged to the KPI work area,
  // inside the app layout (never the browser full screen). Escape restores.
  const [tableEnlarged, setTableEnlarged] = useState(false);
  useEffect(() => {
    if (!tableEnlarged) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTableEnlarged(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tableEnlarged]);
  const [tableDropOver, setTableDropOver] = useState(false);
  const tableOnlyDismissed = useRef(false);
  const setPane = (next: MetricPane) => {
    if (next !== "table") tableOnlyDismissed.current = true;
    setPaneRaw(next);
    try {
      localStorage.setItem(metricPaneStorageKey(_workspaceId), next);
    } catch {
      /* storage unavailable */
    }
    if (next === "table") setView("table");
    else if (next === "overlay") setView("graph");
    onTablePaneChange?.(next === "table");
  };
  const [groupBy, setGroupBy] = useState("operator");
  const [x, setX] = useState("");
  const cardPanelWorkspace = _workspaceId ?? "metrics";
  const loadCardPanels = () => {
    const stored = readMetricCardPanels(cardPanelWorkspace);
    if (stored) return stored;
    // A catalogue action can select the first metric and mount this workspace
    // in the same React batch. In that case the request below is the source of
    // truth; migrating the just-written legacy view as well would create the
    // same panel twice.
    if (cardViewRequest?.workspaceId === cardPanelWorkspace) return [];
    return legacyMetricCardPanels(selections, viewsProp ?? {});
  };
  const [cardPanelState, setCardPanelState] = useState<{
    workspaceId: string;
    panels: MetricCardPanel[];
  }>(() => ({ workspaceId: cardPanelWorkspace, panels: loadCardPanels() }));
  if (cardPanelState.workspaceId !== cardPanelWorkspace) {
    setCardPanelState({ workspaceId: cardPanelWorkspace, panels: loadCardPanels() });
  }
  const cardPanels = cardPanelState.panels;
  const closeTablePanel = () => {
    const cardCodes = new Set(cardPanels.map((panel) => panel.code));
    setPane("charts");
    onTableClose?.(selections.filter((code) => cardCodes.has(code)));
  };
  const graphCodes = useMemo(
    () => [
      ...new Set(cardPanels.filter((panel) => panel.view === "graph").map((panel) => panel.code)),
    ],
    [cardPanels],
  );
  // One endpoint call can return every visible graph series. Previously each
  // MetricGraphCard mounted its own request, repeating capture clock/context
  // work and producing a burst of parallel responses on workspace restore.
  const sharedGraphSeries = useQuery({
    queryKey: ["metric-series-workspace", projectId, captureId, graphCodes],
    queryFn: ({ signal }) => getMetricSeries(projectId, captureId!, graphCodes, signal),
    enabled: Boolean(captureId) && graphCodes.length > 0,
    retry: false,
  });
  const graphSeriesByCode = useMemo(() => {
    const result = new Map<string, NonNullable<typeof sharedGraphSeries.data>>();
    if (!sharedGraphSeries.data) return result;
    for (const code of graphCodes) {
      result.set(code, {
        ...sharedGraphSeries.data,
        series: sharedGraphSeries.data.series.filter((series) => series.code === code),
      });
    }
    return result;
  }, [graphCodes, sharedGraphSeries.data]);
  const saveCardPanels = useCallback(
    (next: MetricCardPanel[]) => {
      setCardPanelState({ workspaceId: cardPanelWorkspace, panels: next });
      writeMetricCardPanels(cardPanelWorkspace, next);
    },
    [cardPanelWorkspace],
  );
  useEffect(() => {
    const allowed = new Set(selections);
    const next = cardPanels.filter((panel) => allowed.has(panel.code));
    if (next.length !== cardPanels.length) saveCardPanels(next);
  }, [cardPanels, saveCardPanels, selections]);
  useEffect(() => {
    onCardPanelCountChange?.(cardPanels.length);
  }, [cardPanels.length, onCardPanelCountChange]);
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState<TablePageSize>(25);
  const [page, setPage] = useState(1);
  const [cellPciFilter, setCellPciFilter] = useState("");
  const [cellArfcnFilter, setCellArfcnFilter] = useState("");
  const mapSelections = [
    ...new Set(cardPanels.filter((panel) => panel.view === "map").map((panel) => panel.code)),
  ];
  const captureRouteQuery = useQuery({
    queryKey: ["metrics-map-route", projectId, captureId],
    queryFn: ({ signal }) => getSignaling(projectId, "points", { capture_id: captureId! }, signal),
    enabled: Boolean(captureId) && (mapSelections.length > 0 || view === "map"),
    staleTime: 60_000,
  });
  const captureRouteCoordinates = useMemo(
    () =>
      captureRouteQuery.data
        ? captureRouteQuery.data.markers
            .filter((point) => point.lng !== null && point.lat !== null)
            .map((point) => [point.lng!, point.lat!] as [number, number])
        : [],
    [captureRouteQuery.data],
  );
  const parsedCellPci = /^\d+$/.test(cellPciFilter) ? Number(cellPciFilter) : undefined;
  const parsedCellArfcn = /^\d+$/.test(cellArfcnFilter) ? Number(cellArfcnFilter) : undefined;
  const paginationScopeKey = JSON.stringify([
    captureId,
    selections,
    filters,
    groupBy,
    parsedCellPci,
    parsedCellArfcn,
  ]);
  useEffect(() => setPage(1), [paginationScopeKey]);
  // KPI data grid layout (order, pins, widths, page sort, precision, naming):
  // presentation state kept per workspace tab, never part of a request.
  const tableLayoutStorageKey = tableLayoutKey(_workspaceId);
  const [tableLayout, setTableLayout] = useState<MetricTableLayout>(defaultTableLayout);
  useEffect(() => {
    try {
      setTableLayout(parseTableLayout(localStorage.getItem(tableLayoutStorageKey)));
    } catch {
      setTableLayout(defaultTableLayout());
    }
  }, [tableLayoutStorageKey]);
  const updateTableLayout = useCallback(
    (change: (layout: MetricTableLayout) => MetricTableLayout) => {
      setTableLayout((current) => {
        const next = change(current);
        try {
          localStorage.setItem(tableLayoutStorageKey, JSON.stringify(next));
        } catch {
          /* storage unavailable */
        }
        return next;
      });
    },
    [tableLayoutStorageKey],
  );
  const gridDropMark = useRef<HTMLElement | null>(null);
  const [colorColumn, setColorColumn] = useState<string | null>(null);
  // Row markers and shared time markers (see markers.ts): presentation only.
  const [markerState, updateMarkerState] = useMarkers(
    captureId ? markersKey(projectId, captureId, _workspaceId ?? "metrics") : null,
  );
  const sharedMarkers = useMemo(() => sharedTimeMarkers(markerState), [markerState]);
  const [rowMenu, setRowMenu] = useState<{ key: string; x: number; y: number } | null>(null);
  const closeRowMenu = useCallback(() => setRowMenu(null), []);
  // Marked row last clicked: Delete removes its marker (never the data row).
  const [activeMarkedRow, setActiveMarkedRow] = useState<string | null>(null);
  useEffect(() => {
    if (!activeMarkedRow) return;
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Delete") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))
        return;
      event.preventDefault();
      updateMarkerState((current) => unmarkRow(current, activeMarkedRow));
      setActiveMarkedRow(null);
    };
    const press = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest?.("[data-row-key], .kpi-marker-menu")) return;
      setActiveMarkedRow(null);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", press);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", press);
    };
  }, [activeMarkedRow, updateMarkerState]);
  type LeanColumn = "time_local" | "cell" | "time_utc" | "task" | "lat" | "lon";
  const columnViewKey = `${_workspaceId ?? "metrics"}:${captureId ?? ""}:${selections.join(",")}`;
  const [visibleLeanColumns, setVisibleLeanColumns] = useState<Set<LeanColumn>>(
    () => new Set(["time_local", "cell"]),
  );
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`bc4.metrics.columns.${columnViewKey}`);
      setVisibleLeanColumns(
        new Set(raw ? (JSON.parse(raw) as LeanColumn[]) : ["time_local", "cell"]),
      );
    } catch {
      setVisibleLeanColumns(new Set(["time_local", "cell"]));
    }
  }, [columnViewKey]);
  const toggleLeanColumn = (column: LeanColumn) => {
    setVisibleLeanColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) next.delete(column);
      else next.add(column);
      try {
        localStorage.setItem(`bc4.metrics.columns.${columnViewKey}`, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  };
  const captureQuery = useQuery({
    queryKey: metricCapturesKey(projectId, filters),
    queryFn: ({ signal }) => getMetricCaptures(projectId, filters, signal),
    staleTime: API_LEAN_STALE_MS,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  // One lean geographic response feeds every map card. The map chrome mounts
  // independently while the dedicated endpoint loads all points at once.
  const mapQuery = useQuery({
    queryKey: metricMapKey(projectId, captureId ?? null, mapSelections, filters),
    queryFn: ({ signal }) => getMetricMap(projectId, captureId!, mapSelections, filters, signal),
    enabled: !!captureId && mapSelections.length > 0,
    staleTime: 60_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const query = useQuery({
    queryKey: metricTableKey([
      projectId,
      captureId,
      selections,
      filters,
      groupBy,
      view === "map",
      view === "scatter" ? x : "",
      page,
      pageSize,
      parsedCellPci,
      parsedCellArfcn,
    ]),
    queryFn: ({ signal }) =>
      getMetricAnalysis(
        projectId,
        captureId!,
        selections,
        filters,
        {
          group_by: groupBy,
          include_map: view === "map",
          table_only: view === "table",
          page,
          page_size: pageSize,
          ...(parsedCellPci != null ? { cell_pci: parsedCellPci } : {}),
          ...(parsedCellArfcn != null ? { cell_arfcn: parsedCellArfcn } : {}),
          ...(view === "scatter" && x ? { x } : {}),
        },
        signal,
      ),
    // A map-only workspace already has everything it needs in mapQuery. Keep
    // the table request dormant unless the user explicitly opens that pane.
    // The analysis response feeds only the measurements table. Graph,
    // histogram and map cards own lean endpoints and must never start this
    // heavier request while their panel state is being committed.
    enabled: !!captureId && selections.length > 0 && pane === "table",
    staleTime: 60_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    retryOnMount: false,
    retry: false,
    // Adding/removing a parameter keeps the current table on screen (veiled)
    // instead of blanking it; a capture or filter change never reuses old rows.
    placeholderData: (prev, prevQuery) =>
      prevQuery &&
      prevQuery.queryKey[2] === captureId &&
      JSON.stringify(prevQuery.queryKey[4]) === JSON.stringify(filters)
        ? prev
        : undefined,
  });
  const data = query.data;
  const refreshing = query.isPlaceholderData && query.isFetching;

  // ── KPI data grid: derived presentation of the current page ──────────────
  const gridSource = data?.columns ?? [];
  const gridCodes = gridSource.map((column) => column.code);
  const gridColumnByCode = new Map(gridSource.map((column) => [column.code, column]));
  const gridArranged = arrangeColumns(gridCodes, tableLayout);
  const gridRows = data ? sortPageRows(data.rows, tableLayout.sort) : [];
  const gridLocale = i18n.resolvedLanguage === "fr" ? "fr-FR" : "en-GB";
  const gridTechnicalName = (code: string) =>
    metricDisplayName(code, gridColumnByCode.get(code)?.label ?? code);
  const gridLabel = (code: string) =>
    tableLayout.naming === "display"
      ? readableMetricName(gridTechnicalName(code))
      : gridTechnicalName(code);
  const gridFixed = (width: number | undefined): CSSProperties | undefined =>
    width == null ? undefined : { width, minWidth: width, maxWidth: width };
  const gridTimeSticky = visibleLeanColumns.has("time_local") && tableLayout.timePinned;
  const gridTimeWidth = tableLayout.widths[TIME_COLUMN] ?? 176;
  const gridTimeStyle: CSSProperties | undefined = gridTimeSticky
    ? { ...gridFixed(gridTimeWidth), position: "sticky", left: 0 }
    : gridFixed(tableLayout.widths[TIME_COLUMN]);
  const gridCellStyle = gridFixed(tableLayout.widths[CELL_COLUMN]);
  const gridStyles = new Map<string, CSSProperties | undefined>();
  {
    let offset = gridTimeSticky ? gridTimeWidth : 0;
    for (const code of gridArranged.left) {
      const width = tableLayout.widths[code] ?? DEFAULT_PINNED_WIDTH;
      gridStyles.set(code, { ...gridFixed(width), position: "sticky", left: offset });
      offset += width;
    }
    for (const code of gridArranged.center) {
      gridStyles.set(code, gridFixed(tableLayout.widths[code]));
    }
    offset = 0;
    for (const code of [...gridArranged.right].reverse()) {
      const width = tableLayout.widths[code] ?? DEFAULT_PINNED_WIDTH;
      gridStyles.set(code, { ...gridFixed(width), position: "sticky", right: offset });
      offset += width;
    }
  }
  const gridPinClass = (code: string) =>
    gridArranged.left.includes(code)
      ? " is-pinned is-pinned-left"
      : gridArranged.right.includes(code)
        ? " is-pinned is-pinned-right"
        : "";
  const gridColumnCells = (column: string): HTMLElement[] =>
    Array.from(
      tablePanelRef.current?.querySelectorAll<HTMLElement>(
        `table [data-col="${CSS.escape(column)}"]`,
      ) ?? [],
    );
  // Auto-fit: measure the column with its width constraints lifted (full header
  // name, widest value of the page) and keep that width.
  const gridAutoFit = (column: string) => {
    const cells = gridColumnCells(column);
    const head = cells[0];
    if (!head) return;
    const saved = cells.map((cell) => cell.style.cssText);
    for (const cell of cells) {
      cell.style.width = cell.style.minWidth = cell.style.maxWidth = "";
      cell.classList.add("is-measuring");
    }
    const measured = head.getBoundingClientRect().width;
    cells.forEach((cell, index) => {
      cell.classList.remove("is-measuring");
      cell.style.cssText = saved[index] ?? "";
    });
    updateTableLayout((layout) => setColumnWidth(layout, column, Math.ceil(measured) + 1));
  };
  // Mouse resize: the width follows the pointer once per frame on the cells
  // themselves and is stored on release; a cancelled gesture restores it.
  const gridResizeStart = (column: string) => (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget;
    const cells = gridColumnCells(column);
    const head = cells[0];
    if (!head) return;
    const saved = cells.map((cell) => cell.style.cssText);
    const startX = event.clientX;
    const startWidth = head.getBoundingClientRect().width;
    let width = startWidth;
    let frame = 0;
    const paint = () => {
      frame = 0;
      for (const cell of cells) {
        cell.style.width = cell.style.minWidth = cell.style.maxWidth = `${width}px`;
      }
    };
    const move = (moveEvent: PointerEvent) => {
      width = clampColumnWidth(startWidth + moveEvent.clientX - startX);
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const end = (endEvent: PointerEvent) => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      if (frame) cancelAnimationFrame(frame);
      document.body.classList.remove("kpi-grid-resizing");
      const moved = Math.abs(width - startWidth) >= 1;
      if (endEvent.type === "pointerup" && moved) {
        paint();
        updateTableLayout((layout) => setColumnWidth(layout, column, width));
      } else {
        cells.forEach((cell, index) => (cell.style.cssText = saved[index] ?? ""));
      }
    };
    handle.setPointerCapture(event.pointerId);
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    document.body.classList.add("kpi-grid-resizing");
  };
  const gridResizeHandle = (column: string) => (
    <span
      className="kpi-grid-resize"
      aria-hidden="true"
      data-testid={`grid-resize-${column}`}
      onPointerDown={gridResizeStart(column)}
      onDoubleClick={(event) => {
        event.stopPropagation();
        gridAutoFit(column);
      }}
      onClick={(event) => event.stopPropagation()}
    />
  );
  // Column drag & drop uses its own MIME so it never reaches the catalogue drop.
  const clearGridDrop = () => {
    gridDropMark.current?.removeAttribute("data-drop");
    gridDropMark.current = null;
  };
  const gridDragOver = (event: ReactDragEvent<HTMLTableCellElement>) => {
    if (!event.dataTransfer.types.includes(GRID_COLUMN_MIME)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    const target = event.currentTarget;
    const box = target.getBoundingClientRect();
    if (gridDropMark.current !== target) clearGridDrop();
    target.dataset["drop"] = event.clientX < box.left + box.width / 2 ? "before" : "after";
    gridDropMark.current = target;
  };
  const gridDrop = (code: string) => (event: ReactDragEvent<HTMLTableCellElement>) => {
    if (!event.dataTransfer.types.includes(GRID_COLUMN_MIME)) return;
    event.preventDefault();
    event.stopPropagation();
    const dragged = event.dataTransfer.getData(GRID_COLUMN_MIME);
    const before = event.currentTarget.dataset["drop"] !== "after";
    clearGridDrop();
    if (!dragged || !gridCodes.includes(dragged)) return;
    updateTableLayout((layout) => placeColumn(gridCodes, layout, dragged, code, before));
  };
  const gridHeaderCell = (code: string) => {
    const column = gridColumnByCode.get(code);
    if (!column || !data) return null;
    const technical = gridTechnicalName(code);
    const label = gridLabel(code);
    const sorted = tableLayout.sort?.code === code ? tableLayout.sort.direction : null;
    return (
      <th
        key={code}
        data-col={code}
        data-testid={`grid-column-${code}`}
        aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
        title={technical === code ? technical : `${technical}\n${code}`}
        className={`numeric kpi-grid-th${columnShape(data.rows, code).empty ? " is-empty" : ""}${gridPinClass(code)}`}
        style={gridStyles.get(code)}
        onDragOver={gridDragOver}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) clearGridDrop();
        }}
        onDrop={gridDrop(code)}
      >
        <div
          className="kpi-grid-th-label"
          draggable
          onDragStart={(event) => {
            event.stopPropagation();
            event.dataTransfer.setData(GRID_COLUMN_MIME, code);
            event.dataTransfer.effectAllowed = "move";
          }}
          onDragEnd={clearGridDrop}
        >
          <span className="kpi-grid-th-name">
            {sorted === "asc" && <ArrowUp size={11} aria-hidden="true" />}
            {sorted === "desc" && <ArrowDown size={11} aria-hidden="true" />}
            {label}
          </span>
          <small className="block">{column.unit || "—"}</small>
        </div>
        <ColumnHeaderMenu
          code={code}
          label={label}
          codes={gridCodes}
          layout={tableLayout}
          update={updateTableLayout}
          onAutoFit={() => gridAutoFit(code)}
          onColor={() => setColorColumn(code)}
        />
        {gridResizeHandle(code)}
      </th>
    );
  };
  useEffect(() => {
    const selection = pointSync.selection;
    if (
      !pointSync.enabled ||
      !selection ||
      selection.source === "table" ||
      selection.projectId !== projectId ||
      selection.captureId !== captureId ||
      pane !== "table" ||
      !data ||
      query.isPlaceholderData
    )
      return;
    const targetPage = metricTablePageForSelection(selection, data);
    if (targetPage !== page) setPage(targetPage);
  }, [
    captureId,
    data,
    page,
    pane,
    pointSync.enabled,
    pointSync.selection,
    projectId,
    query.isPlaceholderData,
  ]);
  // The table request is intentionally dormant in a graph-only workspace.
  // Restore the same certified clock from the lean series response instead
  // of falling back to 0/1000/2000 seconds after navigation.
  const timeMeta: TimeAxisMeta | undefined = timeAxisMetaFromPayload(
    data ?? sharedGraphSeries.data,
  );
  // Repli automatique si l'utilisateur a préféré Clock mais la capture n'a
  // pas de meta #START/#UT (null). Jamais une heure inventée.
  const effectiveTimeAxisMode: TimeAxisMode = automaticTimeAxisMode(timeMeta);
  const timeScatter = x === "" || x === "t_rel_s";
  const option = useMemo<EChartsOption>(() => {
    if (!data) return {};
    const base: EChartsOption = {
      color: COLORS,
      animation: false,
      textStyle: { color: "#94a3b8" },
      tooltip: { trigger: "axis", confine: true, renderMode: "richText" },
      legend: { type: "scroll", top: 0, textStyle: { color: "#94a3b8" } },
      grid: { left: 70, right: 95, top: 55, bottom: 70 },
    };
    if (view === "histogram") {
      const hasDistribution = data.histogram.some(
        (h) =>
          h.distribution.length && data.columns.find((c) => c.code === h.code)?.kind !== "event",
      );
      if (hasDistribution) {
        const rows = data.histogram.flatMap((h) =>
          h.distribution.map((d) => ({
            label: `${h.operator ?? translate("metrics.51d3aaf58c26")} · ${h.label} · ${d.value}`,
            n: d.n,
          })),
        );
        return {
          ...base,
          xAxis: {
            type: "category",
            data: rows.map((r) => r.label),
            axisLabel: { rotate: 25, fontSize: 10 },
          },
          yAxis: { type: "value", name: "Occurrences" },
          series: [{ type: "bar", data: rows.map((r) => r.n) }],
        };
      }
      const units = [
        ...new Set(
          data.columns
            .filter((c) => c.kind !== "categorical")
            .map((c) => (c.kind === "event" ? translate("metrics.4e1802024d49") : c.unit)),
        ),
      ];
      return {
        ...base,
        xAxis: {
          type: "category",
          data: data.histogram.map(
            (h) =>
              `${h.operator ?? translate("metrics.51d3aaf58c26")}${h.band ? " · " + h.band : ""} · ${h.label}`,
          ),
          axisLabel: { rotate: 20, fontSize: 10 },
        },
        yAxis: units.map((unit, i) => ({
          type: "value" as const,
          name: unit,
          position: i === 0 ? ("left" as const) : ("right" as const),
          offset: i > 1 ? (i - 1) * 48 : 0,
        })),
        series: data.columns
          .filter((c) => c.kind !== "categorical")
          .flatMap((c) =>
            (c.kind === "event" ? ["per_connected_hour"] : ["p10", "p50", "p90"]).map((k) => ({
              type: "bar" as const,
              name: `${c.label} ${k}`,
              yAxisIndex: units.indexOf(
                c.kind === "event" ? translate("metrics.4e1802024d49") : c.unit,
              ),
              data: data.histogram.map((h) =>
                h.code === c.code ? h[k as "p10" | "p50" | "p90" | "per_connected_hour"] : null,
              ),
            })),
          ),
      };
    }

    if (view === "scatter")
      return {
        ...base,
        tooltip: { trigger: "item", confine: true },
        xAxis: {
          type: "value",
          name: timeScatter ? timeAxisLabel(effectiveTimeAxisMode, timeMeta) : x,
          scale: true,
          ...(timeScatter
            ? {
                axisLabel: {
                  formatter: (v: number) => formatTick(v, effectiveTimeAxisMode, timeMeta),
                },
              }
            : {}),
        },
        yAxis: { type: "value", scale: true },
        series: data.columns.map((c) => ({
          type: "scatter" as const,
          name: c.label,
          data: data.scatter.filter((p) => p.code === c.code).map((p) => [p.x, p.value, p.seq_gap]),
          symbolSize: 5,
        })),
      };
    const numeric = data.series.filter((s) => s.kind === "numeric");
    const units = [...new Set(numeric.map((s) => s.unit))];
    const cats = data.series.filter((s) => s.kind === "categorical");
    const events = data.series.filter((s) => s.kind === "event");
    const yAxes: NonNullable<EChartsOption["yAxis"]> = units.length
      ? units.map((u, i) => ({
          type: "value" as const,
          name: u,
          scale: true,
          position: i === 0 ? ("left" as const) : ("right" as const),
          offset: i > 1 ? (i - 1) * 48 : 0,
          splitLine: { show: i === 0 },
        }))
      : [{ type: "value", name: translate("metrics.81c7cdb0866e") }];
    const lines = numeric.map((s, i) => ({
      name: s.label,
      type: "line" as const,
      yAxisIndex: units.indexOf(s.unit),
      showSymbol: false,
      connectNulls: false,
      lineStyle: {
        width: 1.5,
        type: s.cell !== "all" && s.cell !== "0" ? ("dashed" as const) : ("solid" as const),
      },
      data: s.points.map((p) => [p.t_rel_s, p.value]),
      ...(i === 0
        ? {
            markLine: {
              symbol: "none",
              silent: false,
              data: events.flatMap((e) =>
                e.points.map((p) => ({
                  xAxis: p.t_rel_s,
                  name: e.label,
                  label: { formatter: e.label, fontSize: 9 },
                  tooltip: { formatter: () => p.tooltip },
                })),
              ),
            },
          }
        : {}),
    }));
    const eventSeries = events.map((s) => ({
      name: s.label,
      type: "scatter" as const,
      symbol: "diamond",
      symbolSize: 7,
      data: s.points.map((p) => [p.t_rel_s, p.value]),
    }));
    const categorical = cats.map((s) => ({
      name: s.label,
      type: "scatter" as const,
      xAxisIndex: 1,
      yAxisIndex: units.length || 1,
      symbol: "rect",
      symbolSize: [7, 14],
      label: {
        show: true,
        formatter: (params: { data?: { label?: string } }) => params.data?.label ?? "",
        position: "top" as const,
        fontSize: 9,
      },
      data: s.points.map((p) => ({
        value: [p.t_rel_s, String(p.value)],
        label: p.label ?? String(p.value),
        tooltipText: p.tooltip,
      })),
    }));
    if (cats.length)
      (yAxes as object[]).push({
        type: "category",
        gridIndex: 1,
        data: [...new Set(cats.flatMap((s) => s.states))],
        axisLabel: { fontSize: 9 },
      });
    const timeFormatter = (v: number) => formatTick(v, effectiveTimeAxisMode, timeMeta);
    const axisName = timeAxisLabel(effectiveTimeAxisMode, timeMeta);
    const timeTooltip: EChartsOption["tooltip"] = {
      trigger: "axis",
      confine: true,
      renderMode: "richText",
      formatter: (p: unknown) => {
        const arr = (Array.isArray(p) ? p : [p]) as Array<{
          axisValue?: number;
          seriesName?: string;
          value?: unknown;
          data?: unknown;
        }>;
        const xv =
          typeof arr[0]?.axisValue === "number" && Number.isFinite(arr[0]!.axisValue!)
            ? arr[0]!.axisValue!
            : NaN;
        const trip = Number.isFinite(xv) ? tooltipTriple(xv, timeMeta) : null;
        const head = trip
          ? trip.local && trip.utc
            ? `${trip.local} · UTC ${trip.utc} · t ${trip.capture}`
            : `t ${trip.capture}`
          : "";
        const rows = arr
          .map((s) => {
            const raw = Array.isArray(s.data) ? (s.data[1] ?? "—") : (s.value ?? "—");
            return `${s.seriesName ?? ""}: ${typeof raw === "number" ? raw : String(raw)}`;
          })
          .join("\n");
        return head ? `${head}\n${rows}` : rows;
      },
    };
    return {
      ...base,
      tooltip: timeTooltip,
      grid: cats.length
        ? [
            { left: 70, right: 100, top: 55, bottom: 155 },
            { left: 70, right: 100, height: 65, bottom: 65 },
          ]
        : base.grid,
      xAxis: cats.length
        ? [
            {
              type: "value",
              min: 0,
              name: axisName,
              axisLabel: { formatter: timeFormatter },
            },
            {
              type: "value",
              min: 0,
              gridIndex: 1,
              axisLabel: { formatter: timeFormatter },
            },
          ]
        : {
            type: "value",
            min: 0,
            name: axisName,
            axisLabel: { formatter: timeFormatter },
          },
      yAxis: yAxes,
      dataZoom: [
        { type: "inside", xAxisIndex: cats.length ? [0, 1] : [0] },
        { type: "slider", xAxisIndex: cats.length ? [0, 1] : [0], bottom: 10 },
      ],
      series: [...lines, ...(!numeric.length ? eventSeries : []), ...categorical],
    };
  }, [translate, data, view, x, effectiveTimeAxisMode, timeMeta, timeScatter]);
  // 1.81.0 — Spec Premium Adaptive Metrics Table Phase 1 :
  // - Supprimé : titre "Metrics - cells and events", sous-titre Light/Deep,
  //   Capture select, View select, Reset btn, Export CSV dupliqué, Search time.
  //   Services backend conservés (captureQuery, data, exportCsv restent côté
  //   JS). Si plusieurs captures : sélecteur discret dans toolbar via menu
  //   Columns (Phase 2+). Pour l'instant, prend la 1re capture dispo si
  //   captureId null.
  useEffect(() => {
    if (!captureId && captureQuery.data?.[0]) {
      onCaptureChange(captureQuery.data[0].capture_id);
    }
  }, [captureId, captureQuery.data, onCaptureChange]);
  // 1.88.0 — date absolue vient uniquement du back (`data.capture_date`).
  // Plus de regex sur le nom de capture.
  const captureDate = data?.capture_date ?? null;
  // 1.92.0 — kind back 0.76.1 pour badge "Scanner" + désactivation UE metrics
  // sur captures scanner. Jamais caché (visibilité utilisateur requise).
  const captureKind = captureQuery.data?.find((c) => c.capture_id === captureId)?.kind ?? null;
  const isScannerCapture = captureKind === "scanner";
  // 1.82.0 — BC3_METRICS_NATIVE_CHARTS_V2 Phase 1 + V3 corrections
  // Pagination effectuée par /metrics/table ; le navigateur ne reçoit que la page.
  // 1.102.0 — le menu ⋮ du tableau des mesures (export, plein écran, fermeture).
  // 1.106.2 — dernier paneRequest « table » appliqué : une ouverture explicite
  // du tableau (⋮ → Tableau) ne doit pas être refermée par l'auto-fermeture
  // « vue map » (1.105.8).
  const tablePaneRequestRef = useRef<number>(-1);
  // 1.94.0 — la barre [View ▾ | Per row ▾ | Export CSV | Fullscreen] est
  // supprimée. Le mode du panneau vient des demandes du catalogue Metrics :
  // ⋮ → Tableau ouvre le grand tableau, ⋮ → Graphique/Histogramme/Carte y
  // ramène. Rien d'autre ne change le mode.
  useEffect(() => {
    if (paneRequest) {
      tablePaneRequestRef.current = paneRequest;
      setPane("table");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paneRequest]);
  const cardViewRequestRef = useRef<number>(-1);
  useEffect(() => {
    if (
      !cardViewRequest ||
      cardViewRequest.workspaceId !== cardPanelWorkspace ||
      cardViewRequest.n === cardViewRequestRef.current
    )
      return;
    cardViewRequestRef.current = cardViewRequest.n;
    if (cardPanels.some((panel) => panel.id === cardViewRequest.id)) return;
    if (
      cardViewRequest.view === "graph" ||
      cardViewRequest.view === "histogram" ||
      cardViewRequest.view === "map" ||
      cardViewRequest.view === "snapshot"
    ) {
      saveCardPanels([
        ...cardPanels,
        {
          id: cardViewRequest.id,
          code: cardViewRequest.code,
          view: cardViewRequest.view,
        },
      ]);
    }
  }, [cardPanelWorkspace, cardPanels, cardViewRequest, saveCardPanels]);
  // 1.101.0 — le mode mémorisé à l'ouverture de l'onglet est signalé au parent

  // (le compteur de panneaux de KpiWorkspace part du tableau des mesures).
  useEffect(() => {
    onTablePaneChange?.(pane === "table");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Décoder chaque selection "code@cell" en { code, cell }
  const parsedSelections = useMemo(
    () => selections.map((s) => parseMetricSelection(s) ?? { full: s, code: "", cell: "all" }),
    [selections],
  );
  const metricInfoByCode = useMemo(() => {
    const m = new Map<string, MetricInfo>();
    for (const info of catalog) m.set(info.code, info);
    return m;
  }, [catalog]);
  // 1.101.0 — une métrique demandée en « Tableau » dans le catalogue ⋮ n'a pas
  // de carte graphique : elle n'existe que dans le grand tableau des mesures.
  // Style de graphe (tracé + couleur) par métrique, mémorisé par onglet de
  // workspace — le même pattern que les visualisations.
  const [styles, setStyles] = useState<MetricStyles>(() => readMetricStyles(_workspaceId));
  useEffect(() => {
    setStyles(readMetricStyles(_workspaceId));
  }, [_workspaceId]);
  const writeStyle = (code: string, style: MetricStyle) => {
    setStyles((prev) => {
      const next = { ...prev, [code]: style };
      writeMetricStyles(_workspaceId, next);
      return next;
    });
  };
  const visibleGridPanels = useMemo(
    () =>
      cardPanels.map((panel) => ({
        panel,
        selection: parseMetricSelection(panel.code) ?? {
          full: panel.code,
          code: panel.code,
          cell: "all",
        },
      })),
    [cardPanels],
  );

  // 1.105.1 — plus de message « The selected metrics are shown in the
  // measurements table » ni de bouton : quand il n'y a rien à grapher, le
  // grand tableau s'ouvre seul, en haut du workspace. Une fermeture volontaire
  // n'est pas rouverte tant qu'aucun graphe ne revient.
  useEffect(() => {
    if (cardPanels.length > 0) {
      tableOnlyDismissed.current = false;
      return;
    }
    // An explicit Graph/Map action selects the metric and creates its card in
    // the same commit. Do not let the legacy "selection without graph" helper
    // flash/open a table while that card request is being applied.
    if (cardViewRequest?.workspaceId === cardPanelWorkspace) return;
    if (parsedSelections.length > 0 && pane !== "table" && !tableOnlyDismissed.current) {
      setPane("table");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardPanelWorkspace, cardPanels.length, cardViewRequest, parsedSelections.length, pane]);
  const activeEvents = useActiveEvents();
  return (
    <article
      className={`kpi-metrics-table-premium kpi-unified-contents ${tableDropOver ? "is-table-drop-target" : ""}`}
      data-pane={pane}
      data-testid="metrics-v3-workspace"
      data-table-drop-target={pane === "table" ? "true" : undefined}
      onDragOver={(event) => {
        if (pane !== "table" || !event.dataTransfer.types.includes(MAP_METRIC_MIME)) return;
        const metric = readMapMetric(event.dataTransfer.getData(MAP_METRIC_MIME));
        if (metric && metric.kind !== "metric") return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setTableDropOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setTableDropOver(false);
        }
      }}
      onDrop={(event) => {
        if (pane !== "table" || !event.dataTransfer.types.includes(MAP_METRIC_MIME)) return;
        const metric = readMapMetric(event.dataTransfer.getData(MAP_METRIC_MIME));
        setTableDropOver(false);
        if (!metric || metric.kind !== "metric" || !onVisualization) return;
        event.preventDefault();
        event.stopPropagation();
        onVisualization(metric.code, "table");
      }}
    >
      {scopeLabel && <p className="kpi-capture-boundary">{scopeLabel}</p>}
      {captureId && parsedSelections.length === 0 && (
        <p className="kpi-chart-state" data-testid="metrics-no-selection">
          {translate("metrics.pickFromCatalogue")}
        </p>
      )}
      {captureId && visibleGridPanels.length > 0 && (
        <section className="kpi-metrics-charts-grid" data-testid="metrics-charts-grid">
          {visibleGridPanels.map(({ panel, selection: s }, i) => {
            const info = metricInfoByCode.get(s.full) ?? metricInfoByCode.get(s.code);
            const title = metricDisplayName(s.full, info?.label ?? s.code);
            const metricView = panel.view;
            const remove = () => {
              const next = cardPanels.filter((candidate) => candidate.id !== panel.id);
              saveCardPanels(next);
              if (!next.some((candidate) => candidate.code === s.full) && pane !== "table") {
                const remaining = selections.filter((code) => code !== s.full);
                if (!remaining.length) onClear();
                else onRemove?.(s.full);
              }
            };
            return (
              <PanelShell
                key={panel.id}
                workspaceId={_workspaceId ?? "metrics"}
                id={`${panel.id}${panelIdSuffix}`}
                natural={100 + i}
                defaultTitle={
                  metricView === "snapshot"
                    ? translate("radioSnapshot.title")
                    : `${i + 1}. ${title}`
                }
                fullRow={mapFillsAvailable && metricView === "map"}
                bare={metricView === "map"}
                {...(metricView === "map" ? { defaultHeight: 420 } : {})}
              >
                {(panelTitle) =>
                  metricView === "map" ? (
                    <MetricMapCard
                      selection={s.full}
                      filters={filters}
                      projectId={projectId}
                      captureId={captureId!}
                      title={title}
                      unit={info?.unit ?? ""}
                      data={mapQuery.data as MetricMapData | undefined}
                      loading={mapQuery.isPending}
                      error={mapQuery.isError ? mapQuery.error : null}
                      onRetry={() => void mapQuery.refetch()}
                      onRemove={remove}
                      workspaceId={_workspaceId ?? "metrics"}
                      projectCenter={projectCenter}
                      routeCoordinates={captureRouteCoordinates}
                    />
                  ) : metricView === "snapshot" ? (
                    <RadioSnapshotPanel
                      projectId={projectId}
                      captureId={captureId!}
                      workspaceId={_workspaceId ?? "metrics"}
                      panelId={panel.id}
                      title={panelTitle}
                      initialMetric={s.full}
                      catalog={catalog}
                      displayNames={metricDisplayNames}
                      filters={filters}
                      onRemove={remove}
                    />
                  ) : (
                    <MetricGraphCard
                      panelId={panel.id}
                      panelNumber={i + 1}
                      displayNames={metricDisplayNames}
                      projectId={projectId}
                      code={s.full}
                      label={panelTitle}
                      unit={info?.unit ?? ""}
                      tech={info?.tech ?? ""}
                      category={info?.category_label ?? null}
                      eventCode={info?.event_code ?? s.code}
                      appliedFilters={filters}
                      onRemove={remove}
                      view={metricView}
                      onViewChange={(next) => {
                        // 1.164.1 — Table shows this card's own table; the
                        // big measurements table has its own "Open" item.
                        saveCardPanels(
                          cardPanels.map((candidate) =>
                            candidate.id === panel.id
                              ? { ...candidate, view: next as MetricCardView }
                              : candidate,
                          ),
                        );
                      }}
                      onOpenTable={() => setPane("table")}
                      syncId={captureId ? `metrics-charts-${captureId}` : undefined}
                      timeAxisMode={effectiveTimeAxisMode}
                      eventsCaptureId={captureId}
                      workspaceId={_workspaceId}
                      style={styles[s.full]}
                      onStyleChange={(next) => writeStyle(s.full, next)}
                      prefetchedSeries={graphSeriesByCode.get(s.full)}
                      batchSeries
                      prefetchedSeriesPending={sharedGraphSeries.isPending}
                      prefetchedSeriesError={sharedGraphSeries.error}
                      onPrefetchedSeriesRetry={() => void sharedGraphSeries.refetch()}
                    />
                  )
                }
              </PanelShell>
            );
          })}
        </section>
      )}
      {isScannerCapture && (
        <div
          role="alert"
          className="m-2 rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
          data-testid="metrics-scanner-banner"
        >
          <strong>Scanner capture</strong> · UE cell metrics (RSRP, CA, throughput par couche) not
          available in scanner mode — captures Ibflex-Scanner exposent uniquement les events
          <code> SCANCONFIG / STARTSCAN / CELLSCAN / OFDMSCAN</code>. Les cellules UE du catalogue
          sont désactivées (jamais cachées). Un lot "Scanner view" dédié est ouvert pour exposer
          RSRP/RSRQ par PCI scanné + OFDM power — voir CHANGELOG back 0.76.1.
        </div>
      )}
      {!captureId ? (
        // 1.105.4 — Si captureQuery pending ou >=1 capture dispo, l'auto-select
        // useEffect:502 va piquer la 1re capture dans la même frame. Affiche
        // un petit loader discret au lieu du prompt "Select capture". Prompt
        // visible uniquement si captures vraiment vides (projet jamais ingéré).
        captureQuery.isError ? (
          <QueryErrorState
            error={captureQuery.error}
            title={translate("metrics.d854ce90120a")}
            onRetry={() => void captureQuery.refetch()}
          />
        ) : captureQuery.isPending || (captureQuery.data?.length ?? 0) > 0 ? (
          <div className="kpi-chart-state" role="status" aria-busy="true">
            <span
              className="kpi-measurements-progress"
              aria-label={translate("metrics.eb724a908f1f")}
            >
              <span />
            </span>
          </div>
        ) : (
          <div className="kpi-chart-state">{translate("metrics.568f4197970b")}</div>
        )
      ) : pane !== "table" ? null : selections.length === 0 ? (
        <div
          role="status"
          className="kpi-measurements-empty"
          data-testid="metrics-empty-state"
          style={{ order: TABLE_PANEL_ORDER }}
        >
          <Inbox aria-hidden="true" />
          <span>
            <strong>{translate("metrics.emptyTitle")}</strong>
            <small>{translate("metrics.emptyDescription")}</small>
          </span>
        </div>
      ) : query.isPending ? (
        <div
          className="kpi-measurements-loading"
          role="status"
          aria-busy="true"
          style={{ order: TABLE_PANEL_ORDER }}
          data-testid="metrics-table-loading"
        >
          <div className="kpi-measurements-loading-label">
            <LoaderCircle className="kpi-measurements-loading-icon" aria-hidden="true" />
            <span>{translate("metrics.eb724a908f1f")}</span>
            <span className="kpi-loading-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div
            className="kpi-measurements-progress"
            role="progressbar"
            aria-label={translate("metrics.eb724a908f1f")}
          >
            <span />
          </div>
          <div
            className="kpi-measurements-skeleton"
            data-testid="metrics-loading-skeleton"
            aria-hidden="true"
          >
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      ) : query.isError ? (
        <div style={{ order: TABLE_PANEL_ORDER }}>
          <QueryErrorState
            error={query.error}
            title={translate("metrics.f1d7675032b2")}
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : (
        data && (
          <>
            {/* Une réponse 200 sans ligne est un état métier compact. Les
                détails de projection restent dans l'API et les journaux. */}
            {data.rows.length === 0 && (
              <div
                role="status"
                className="kpi-measurements-empty"
                data-testid="metrics-empty-state"
                style={{ order: TABLE_PANEL_ORDER }}
              >
                <Inbox aria-hidden="true" />
                <span>
                  <strong>{translate("metrics.emptyTitle")}</strong>
                  <small>{translate("metrics.emptyDescription")}</small>
                </span>
              </div>
            )}
            {data.rows.length > 0 &&
              (view === "table" ? (
                <PanelShell
                  workspaceId={_workspaceId ?? "metrics"}
                  id={`metrics-table${panelIdSuffix}`}
                  natural={TABLE_PANEL_ORDER}
                  defaultTitle={translate("dataGrid.title")}
                  defaultSpan="full"
                  bare
                >
                  {() => (
                    <div
                      className={`kpi-data-table kpi-metrics-table-body relative${
                        tableEnlarged ? " is-frame-max" : ""
                      }`}
                      data-testid="metrics-table-panel"
                      aria-busy={refreshing}
                      ref={tablePanelRef}
                    >
                      {refreshing && (
                        <div className="kpi-panel-veil" data-testid="metrics-table-refreshing">
                          <span className="kpi-measurements-refresh-label" role="status">
                            {translate("metrics.eb724a908f1f")}
                          </span>
                          <div
                            className="kpi-measurements-progress kpi-measurements-progress-overlay"
                            role="progressbar"
                            aria-label={translate("metrics.eb724a908f1f")}
                          >
                            <span />
                          </div>
                        </div>
                      )}
                      <div
                        className="kpi-metrics-table-head kpi-grid-toolbar"
                        data-testid="grid-toolbar"
                      >
                        <div
                          className="kpi-grid-title"
                          title={translate("panel.move")}
                          data-testid="grid-move-handle"
                          onPointerDown={(event) => {
                            // The title bar moves the panel: hand the gesture to
                            // the shell's own grip so both behave identically.
                            if (event.button !== 0) return;
                            const grip = event.currentTarget
                              .closest(".kpi-panel-shell")
                              ?.querySelector<HTMLElement>(":scope > .kpi-panel-grip");
                            if (!grip) return;
                            event.preventDefault();
                            grip.dispatchEvent(
                              new PointerEvent("pointerdown", {
                                bubbles: true,
                                cancelable: true,
                                button: 0,
                                pointerId: event.pointerId,
                                clientX: event.clientX,
                                clientY: event.clientY,
                              }),
                            );
                          }}
                        >
                          <Table2 size={15} aria-hidden="true" />
                          <strong>{translate("dataGrid.title")}</strong>
                          <small data-testid="grid-counts">
                            {translate("dataGrid.rows", {
                              total: (data.total_rows ?? data.rows.length).toLocaleString(
                                gridLocale,
                              ),
                            })}
                            {" · "}
                            {translate("dataGrid.kpis", { shown: gridArranged.visible.length })}
                          </small>
                        </div>
                        <div className="kpi-grid-tools">
                          <ColumnManager
                            codes={gridCodes}
                            labelOf={gridLabel}
                            layout={tableLayout}
                            update={updateTableLayout}
                          />
                          <TableSettings layout={tableLayout} update={updateTableLayout} />
                          <WorkspacePanelMenu label={translate("panel.actions")}>
                            {(
                              [
                                "time_local",
                                "cell",
                                "time_utc",
                                "task",
                                "lat",
                                "lon",
                              ] as LeanColumn[]
                            ).map((column) => (
                              <DropdownMenuCheckboxItem
                                key={column}
                                checked={visibleLeanColumns.has(column)}
                                onSelect={(event) => event.preventDefault()}
                                onCheckedChange={() => toggleLeanColumn(column)}
                              >
                                <Columns3 size={14} /> {translate(`metrics.tableColumns.${column}`)}
                              </DropdownMenuCheckboxItem>
                            ))}
                            <DropdownMenuSeparator />
                            <div
                              className="grid grid-cols-2 gap-2 px-2 py-1.5"
                              onKeyDown={(event) => event.stopPropagation()}
                            >
                              <label className="text-[10px] text-muted-foreground">
                                {translate("metrics.cellFilters.pci")}
                                <input
                                  className="mt-1 w-full rounded border bg-background px-1.5 py-1 text-xs text-foreground"
                                  inputMode="numeric"
                                  value={cellPciFilter}
                                  onChange={(event) =>
                                    setCellPciFilter(event.target.value.replace(/\D/g, ""))
                                  }
                                  onClick={(event) => event.stopPropagation()}
                                  data-testid="metrics-cell-pci-filter"
                                />
                              </label>
                              <label className="text-[10px] text-muted-foreground">
                                {translate("metrics.cellFilters.arfcn")}
                                <input
                                  className="mt-1 w-full rounded border bg-background px-1.5 py-1 text-xs text-foreground"
                                  inputMode="numeric"
                                  value={cellArfcnFilter}
                                  onChange={(event) =>
                                    setCellArfcnFilter(event.target.value.replace(/\D/g, ""))
                                  }
                                  onClick={(event) => event.stopPropagation()}
                                  data-testid="metrics-cell-arfcn-filter"
                                />
                              </label>
                            </div>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              data-testid="metrics-table-enlarge"
                              onSelect={() => {
                                tablePanelRef.current
                                  ?.closest(".kpi-analysis-scroll")
                                  ?.scrollTo({ top: 0 });
                                setTableEnlarged((value) => !value);
                              }}
                            >
                              {tableEnlarged ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{" "}
                              {translate(tableEnlarged ? "panel.frameRestore" : "panel.frameMax")}
                            </DropdownMenuItem>
                            <PanelExportSubmenu
                              testId="metrics-table"
                              disabled={!data.csv}
                              onCsv={() =>
                                downloadCsv(
                                  canonicalizeMetricsCsv(
                                    data.csv,
                                    data.columns,
                                    metricDisplayNames,
                                  ),
                                  `metrics_${data.capture_id}`,
                                )
                              }
                            />
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              data-testid="metrics-table-remove"
                              onSelect={closeTablePanel}
                            >
                              <X size={14} /> {translate("panel.remove")}
                            </DropdownMenuItem>
                          </WorkspacePanelMenu>
                        </div>
                      </div>
                      <div className="kpi-table-scroll">
                        <table>
                          <thead>
                            <tr>
                              {visibleLeanColumns.has("time_local") && (
                                <th
                                  className={`col-time${gridTimeSticky ? " is-pinned is-pinned-left" : ""}`}
                                  data-col={TIME_COLUMN}
                                  style={gridTimeStyle}
                                >
                                  {translate("metrics.tableColumns.time_local")}
                                  <small className="block">
                                    {captureDate ?? "—"} · hh:mm:ss.sss
                                  </small>
                                  {gridResizeHandle(TIME_COLUMN)}
                                </th>
                              )}
                              {gridArranged.left.map(gridHeaderCell)}
                              {visibleLeanColumns.has("cell") && (
                                <th
                                  className="col-cell"
                                  data-col={CELL_COLUMN}
                                  style={gridCellStyle}
                                >
                                  {translate("metrics.tableColumns.cell")}
                                  {gridResizeHandle(CELL_COLUMN)}
                                </th>
                              )}
                              {visibleLeanColumns.has("time_utc") && (
                                <th className="col-time">
                                  {translate("metrics.tableColumns.time_utc")}
                                  <small className="block">
                                    {captureDate ?? "—"}
                                    {data.utc_offset_min != null
                                      ? ` · UTC${data.utc_offset_min >= 0 ? "+" : "−"}${Math.abs(data.utc_offset_min / 60)}h`
                                      : " · offset —"}
                                  </small>
                                </th>
                              )}
                              {visibleLeanColumns.has("lat") && (
                                <th className="col-geo numeric">
                                  {translate("metrics.tableColumns.lat")}
                                  <small className="block">°</small>
                                </th>
                              )}
                              {visibleLeanColumns.has("lon") && (
                                <th className="col-geo numeric">
                                  {translate("metrics.tableColumns.lon")}
                                  <small className="block">°</small>
                                </th>
                              )}
                              {visibleLeanColumns.has("task") && (
                                <th
                                  className="col-task"
                                  title="CMDREQ → CMDCOMP par (capture_id, seq ≤)"
                                >
                                  {translate("metrics.tableColumns.task")}
                                  <small className="block">name [index]</small>
                                </th>
                              )}
                              {gridArranged.center.map(gridHeaderCell)}
                              {gridArranged.right.map(gridHeaderCell)}
                            </tr>
                          </thead>
                          <tbody>
                            {gridRows.map((r, rowIndex) => {
                              const rowReason = reasonLabel(r.reason);
                              // 1.161.26 — the cell is named from cell_ref when the API
                              // publishes a proven match (cell_name, else site · sector);
                              // PCI / ARFCN are shown only when no reference matched.
                              const radioIdOf = (row: typeof r) =>
                                cellSummary([
                                  row.cell_pci != null ? `PCI ${row.cell_pci}` : null,
                                  row.cell_arfcn != null ? `ARFCN ${row.cell_arfcn}` : null,
                                ]);
                              const referenceNameOf = (row: typeof r) =>
                                row.cell_name?.trim() ||
                                cellSummary([row.cell_site_name, row.cell_sector]) ||
                                null;
                              const cellOf = (row: typeof r) =>
                                cellSummary([
                                  row.cell_label ?? data.columns[0]?.cell_label,
                                  row.cell_system ?? data.columns[0]?.cell_system,
                                  referenceNameOf(row) ?? radioIdOf(row),
                                ]);
                              const cellText = cellOf(r);
                              const cellTitle = referenceNameOf(r)
                                ? cellSummary([cellText, radioIdOf(r)])
                                : cellText;
                              const previousRow = rowIndex > 0 ? gridRows[rowIndex - 1] : undefined;
                              // The cell is written on every row; a repeat is muted so a
                              // serving-cell change stands out without any ditto mark.
                              const cellRepeated =
                                previousRow !== undefined && cellOf(previousRow) === cellText;
                              const cellChanged = previousRow !== undefined && !cellRepeated;
                              const utcMissing = r.time_utc == null;
                              const utcTooltip =
                                utcMissing && rowReason
                                  ? rowReason
                                  : `seq ${r.seq_first}–${r.seq_last} · t_rel ${r.t_rel_s}s`;
                              const gpsTooltip =
                                r.lat == null
                                  ? (rowReason ?? "—")
                                  : r.gps_source === "previous_fix" && r.gps_age_s != null
                                    ? `previous fix · Δt ${r.gps_age_s.toFixed(1)}s`
                                    : "exact fix";
                              const rowEvents = eventsAt(activeEvents.active, captureId, r.t_rel_s);
                              const hit = rowEvents[0];
                              const rowSelected =
                                pointSync.enabled &&
                                pointMatchesRange(
                                  pointSync.selection,
                                  projectId,
                                  captureId,
                                  r.seq_first,
                                  r.seq_last,
                                  r.t_rel_s,
                                );
                              const gridValueCell = (code: string) => {
                                const c = gridColumnByCode.get(code);
                                if (!c) return null;
                                const shape = columnShape(data.rows, code);
                                const cellValue = r.values[code];
                                const numeric =
                                  typeof cellValue === "number" && Number.isFinite(cellValue);
                                const tint = cellColor(tableLayout.colors[code], cellValue);
                                return (
                                  <td
                                    className={`numeric${shape.empty ? " is-empty" : ""}${cellValue == null ? " is-missing" : ""}${gridPinClass(code)}`}
                                    key={code}
                                    data-col={code}
                                    data-cell-color={tint ?? undefined}
                                    style={
                                      tint
                                        ? {
                                            ...gridStyles.get(code),
                                            background: `color-mix(in srgb, ${tint} 22%, var(--grid-surface))`,
                                            boxShadow: `inset 3px 0 0 ${tint}`,
                                            fontWeight: 600,
                                          }
                                        : gridStyles.get(code)
                                    }
                                    title={`n = ${r.counts[code] ?? "—"}${numeric ? ` · ${String(cellValue)}` : ""}`}
                                  >
                                    {c.kind === "event"
                                      ? cellValue === 1
                                        ? "1"
                                        : ""
                                      : cellValue == null
                                        ? "—"
                                        : numeric
                                          ? formatFixed(
                                              cellValue as number,
                                              tableLayout.precision === "original"
                                                ? shape.digits
                                                : tableLayout.precision,
                                              gridLocale,
                                            )
                                          : fmt(cellValue)}
                                  </td>
                                );
                              };
                              // Stable record id (never the display index).
                              const rowKey = `${r.seq_first}:${r.cell_arfcn ?? ""}:${r.cell_pci ?? ""}`;
                              const rowMark = rowMarkerColor(markerState, rowKey);
                              const rowTimeMarkers = sharedMarkers.filter((marker) =>
                                pointMatchesRange(
                                  {
                                    projectId,
                                    workspaceId: _workspaceId ?? "metrics",
                                    captureId,
                                    seq: marker.seq ?? -1,
                                    tRelS: marker.t,
                                    source: "graph",
                                  },
                                  projectId,
                                  captureId,
                                  r.seq_first,
                                  r.seq_last,
                                  r.t_rel_s,
                                ),
                              );
                              return (
                                <tr
                                  key={rowKey}
                                  data-row-key={rowKey}
                                  data-row-mark={rowMark ?? undefined}
                                  data-row-mark-active={
                                    rowMark && activeMarkedRow === rowKey ? "true" : undefined
                                  }
                                  onContextMenu={(event) => {
                                    event.preventDefault();
                                    if (rowMark) setActiveMarkedRow(rowKey);
                                    setRowMenu({ key: rowKey, x: event.clientX, y: event.clientY });
                                  }}
                                  data-second={r.second}
                                  data-event-active={
                                    hit ? rowEvents.map((e) => e.id).join(" ") : undefined
                                  }
                                  title={
                                    hit ? rowEvents.map((e) => e.label).join(" · ") : undefined
                                  }
                                  aria-selected={rowSelected}
                                  data-point-selected={rowSelected ? "true" : undefined}
                                  data-seq-first={r.seq_first}
                                  data-seq-last={r.seq_last}
                                  onClick={() => {
                                    setActiveMarkedRow(rowMark ? rowKey : null);
                                    if (!pointSync.enabled) return;
                                    if (rowSelected) {
                                      pointSync.select(null);
                                      return;
                                    }
                                    pointSync.select({
                                      projectId,
                                      workspaceId: _workspaceId ?? "metrics",
                                      captureId,
                                      seq: r.seq_first,
                                      seqLast: r.seq_last,
                                      tRelS: r.t_rel_s,
                                      ...(r.lat != null ? { lat: r.lat } : {}),
                                      ...(r.lon != null ? { lng: r.lon } : {}),
                                      source: "table",
                                    });
                                  }}
                                  style={{
                                    ...(hit && !rowSelected
                                      ? {
                                          boxShadow: `inset 3px 0 0 ${hit.color}`,
                                          background: `color-mix(in srgb, ${hit.color} 9%, transparent)`,
                                        }
                                      : {}),
                                    ...(rowMark
                                      ? ({ "--row-mark": rowMark } as CSSProperties)
                                      : {}),
                                  }}
                                >
                                  {visibleLeanColumns.has("time_local") && (
                                    <td
                                      className={`col-time font-mono text-[11px]${gridTimeSticky ? " is-pinned is-pinned-left" : ""}`}
                                      data-col={TIME_COLUMN}
                                      style={gridTimeStyle}
                                      title={`seq ${r.seq_first}–${r.seq_last} · t_rel ${r.t_rel_s}s`}
                                    >
                                      <button
                                        type="button"
                                        className={`kpi-row-flag${rowMark ? " is-marked" : ""}`}
                                        style={rowMark ? { color: rowMark } : undefined}
                                        aria-pressed={Boolean(rowMark)}
                                        aria-label={translate(
                                          rowMark ? "markers.removeRow" : "markers.markRow",
                                        )}
                                        title={translate(
                                          rowMark ? "markers.rowFlagOn" : "markers.rowFlagOff",
                                        )}
                                        data-testid="grid-row-flag"
                                        onClick={(event) => {
                                          // Marks or unmarks this row; never selects it.
                                          event.stopPropagation();
                                          updateMarkerState((current) =>
                                            rowMark
                                              ? unmarkRow(current, rowKey)
                                              : markRow(current, rowKey, current.nextColor),
                                          );
                                          setActiveMarkedRow(rowMark ? null : rowKey);
                                        }}
                                      >
                                        <Flag
                                          size={11}
                                          fill={rowMark ? "currentColor" : "none"}
                                          aria-hidden="true"
                                        />
                                      </button>
                                      {r.time_local ?? r.time_label}
                                      {rowTimeMarkers.map((marker) => (
                                        <span
                                          key={marker.id}
                                          className="kpi-row-time-marker"
                                          style={{ color: marker.color, borderColor: marker.color }}
                                          title={`${marker.id} · ${marker.t.toFixed(3)} s`}
                                          data-testid={`grid-row-marker-${marker.id}`}
                                        >
                                          {marker.id}
                                        </span>
                                      ))}
                                    </td>
                                  )}
                                  {gridArranged.left.map(gridValueCell)}
                                  {visibleLeanColumns.has("cell") && (
                                    <td
                                      className={`col-cell${cellRepeated ? " is-repeat" : ""}${cellChanged ? " is-change" : ""}`}
                                      title={cellTitle ?? undefined}
                                      data-col={CELL_COLUMN}
                                      style={gridCellStyle}
                                      data-cell-changed={cellChanged ? "true" : undefined}
                                    >
                                      {cellText ?? "—"}
                                      {referenceNameOf(r) && isProbableCellRef(r.cell_ref_confidence) && (
                                        <span
                                          className="kpi-cell-probable"
                                          data-testid="kpi-cell-probable"
                                          title={translate("kpi.cellProbableHint")}
                                        >
                                          {translate("kpi.cellProbable")}
                                        </span>
                                      )}
                                    </td>
                                  )}
                                  {visibleLeanColumns.has("time_utc") && (
                                    <td
                                      className={`col-time font-mono text-[11px] ${utcMissing ? "text-muted-foreground opacity-60" : ""}`}
                                      title={utcTooltip}
                                    >
                                      {r.time_utc ?? "—"}
                                    </td>
                                  )}
                                  {visibleLeanColumns.has("lat") && (
                                    <td
                                      className={`col-geo numeric font-mono text-[11px] ${r.lat == null ? "text-muted-foreground opacity-60" : ""}`}
                                      title={gpsTooltip}
                                    >
                                      {r.lat == null ? "—" : fmtLatLng(r.lat)}
                                    </td>
                                  )}
                                  {visibleLeanColumns.has("lon") && (
                                    <td
                                      className={`col-geo numeric font-mono text-[11px] ${r.lon == null ? "text-muted-foreground opacity-60" : ""}`}
                                      title={gpsTooltip}
                                    >
                                      {r.lon == null ? "—" : fmtLatLng(r.lon)}
                                    </td>
                                  )}
                                  {visibleLeanColumns.has("task") && (
                                    <td
                                      className={`col-task font-mono text-[11px] ${r.task_name == null ? "text-muted-foreground opacity-60" : ""}`}
                                      title={
                                        r.task_name == null
                                          ? "hors tâche"
                                          : `CMDREQ seq ≤ ${r.seq_last}`
                                      }
                                    >
                                      {r.task_name == null
                                        ? "—"
                                        : r.task_index != null
                                          ? `${r.task_name} [${r.task_index}]`
                                          : r.task_name}
                                    </td>
                                  )}
                                  {gridArranged.center.map(gridValueCell)}
                                  {gridArranged.right.map(gridValueCell)}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      {rowMenu && (
                        <MarkerContextMenu
                          x={rowMenu.x}
                          y={rowMenu.y}
                          onClose={closeRowMenu}
                          testId="grid-row-menu"
                        >
                          {!rowMarkerColor(markerState, rowMenu.key) && (
                            <MarkerMenuItem
                              testId="grid-row-mark"
                              onSelect={() => {
                                updateMarkerState((current) =>
                                  markRow(current, rowMenu.key, current.nextColor),
                                );
                                setActiveMarkedRow(rowMenu.key);
                                setRowMenu(null);
                              }}
                            >
                              <Flag size={14} /> {translate("markers.markRow")}
                            </MarkerMenuItem>
                          )}
                          <div className="kpi-marker-menu-row">
                            <span>{translate("markers.changeColor")}</span>
                            <MarkerPalette
                              value={rowMarkerColor(markerState, rowMenu.key)}
                              label={translate("markers.changeColor")}
                              onPick={(color) => {
                                updateMarkerState((current) =>
                                  markRow(current, rowMenu.key, color),
                                );
                                setActiveMarkedRow(rowMenu.key);
                                setRowMenu(null);
                              }}
                            />
                          </div>
                          <MarkerMenuItem
                            testId="grid-row-unmark"
                            disabled={!rowMarkerColor(markerState, rowMenu.key)}
                            onSelect={() => {
                              updateMarkerState((current) => unmarkRow(current, rowMenu.key));
                              setRowMenu(null);
                            }}
                          >
                            <X size={14} /> {translate("markers.removeRow")}
                          </MarkerMenuItem>
                          <MarkerMenuItem
                            danger
                            testId="grid-row-clear"
                            disabled={markerState.rows.length === 0}
                            onSelect={() => {
                              updateMarkerState(clearRowMarkers);
                              setRowMenu(null);
                            }}
                          >
                            <X size={14} /> {translate("markers.clearRows")}
                          </MarkerMenuItem>
                        </MarkerContextMenu>
                      )}
                      <ColumnColorDialog
                        code={colorColumn}
                        label={colorColumn ? gridLabel(colorColumn) : ""}
                        unit={(colorColumn && gridColumnByCode.get(colorColumn)?.unit) || ""}
                        layout={tableLayout}
                        update={updateTableLayout}
                        onClose={() => setColorColumn(null)}
                      />
                      {/* V3 §8 : pagination 25/50/100 + "Showing X-Y of N rows" */}
                      <div className="kpi-metrics-table-pager" data-testid="metrics-table-pager">
                        <label>
                          Rows per page
                          <select
                            value={pageSize}
                            onChange={(e) => {
                              setPageSize(Number(e.target.value) as TablePageSize);
                              setPage(1);
                            }}
                          >
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                            <option value={ALL_ROWS_PAGE_SIZE}>
                              {translate("dataGrid.allRows")}
                            </option>
                          </select>
                        </label>
                        <span>
                          {translate("metrics.tableShowing", {
                            from: Math.min(
                              (page - 1) * pageSize + 1,
                              data.total_rows ?? data.rows.length,
                            ),
                            to: Math.min(page * pageSize, data.total_rows ?? data.rows.length),
                            total: data.total_rows ?? data.rows.length,
                          })}
                        </span>
                        <span className="kpi-grid-status" data-testid="grid-status">
                          {translate("dataGrid.kpisShown", {
                            shown: gridArranged.visible.length,
                            total: gridCodes.length,
                          })}
                          {gridArranged.hidden.length + gridArranged.removed.length > 0 &&
                            ` · ${translate("dataGrid.hiddenColumns", {
                              hidden: gridArranged.hidden.length + gridArranged.removed.length,
                            })}`}
                          {tableLayout.sort &&
                            gridCodes.includes(tableLayout.sort.code) &&
                            ` · ${translate("dataGrid.sortedPage", {
                              column: gridLabel(tableLayout.sort.code),
                            })}`}
                        </span>
                        <span className="pager-nav">
                          <button
                            className="kpi-button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                          >
                            Prev
                          </button>
                          <button
                            className="kpi-button"
                            disabled={page >= data.total_pages}
                            onClick={() => setPage((p) => p + 1)}
                          >
                            Next
                          </button>
                        </span>
                      </div>
                    </div>
                  )}
                </PanelShell>
              ) : view === "map" ? (
                <MetricMap
                  data={data as unknown as MetricMapData}
                  projectId={projectId}
                  captureId={captureId!}
                  label={data.columns[0]?.label ?? selections[0] ?? "Metric"}
                  unit={data.columns[0]?.unit ?? ""}
                  center={projectCenter}
                  preferences={legacyMapPreferences}
                  onPreferences={setLegacyMapPreferences}
                  loading={false}
                  onRetry={() => void query.refetch()}
                  routeCoordinates={captureRouteCoordinates}
                />
              ) : (
                <Plot
                  option={option}
                  label={translate("metrics.cefbbf406bba", { v0: LABELS[view] })}
                />
              ))}
            {view === "histogram" && data.columns.some((c) => c.kind === "event") && (
              <div className="p-3 text-xs">
                <p>
                  {" "}
                  {translate("metrics.91b5e7f9e272")} {fmt(data.connected_seconds)} s{" "}
                  {data.connected_reason}
                </p>
                {data.pair_rates.map((p) => (
                  <p key={p.type}>
                    {p.type} : {p.success}/{p.known_outcomes} {translate("metrics.8df97de2b567")}{" "}
                    {fmt(p.success_pct)} % · {p.attempts} {translate("metrics.5ed4837057bd")}{" "}
                  </p>
                ))}
              </div>
            )}
            {/* 1.83.1 — Panel "Information · #UUID" supprimé partout (Charts,
                Table, Overlay). Les métadonnées (result_id, aggregation,
                time_policy, pairing, decoder_version, decode_level, gaps)
                restent accessibles côté API /metrics/table response et
                via le tooltip title du row (`seq N–M · t_rel Xs`). */}
          </>
        )
      )}
    </article>
  );
}
