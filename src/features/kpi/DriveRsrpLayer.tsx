import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import type {
  Map as MlMap,
  FilterSpecification,
  ExpressionSpecification,
  GeoJSONSource,
  MapLayerMouseEvent,
} from "maplibre-gl";
import { getMetricAnalysis, getMetricMap, getSignaling } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { RsrpDiagnosisDialog } from "./RsrpDiagnosisDialog";
import { SelectedPointCard } from "./SelectedPointCard";
import { RfParametersPanel } from "./RfParametersPanel";
import { useMapRfPanel, type RfPointMetric } from "./map-rf-panel";
import { metricRadius, metricRingRadius, useMetricSize } from "./metric-display";
import {
  RSRP_CLASSES,
  RSRP_SELECTION,
  driveRsrpDiagnostics,
  driveRsrpPoints,
  metricMapEvidencePoints,
  rsrpClass,
  rsrpPositionsFrom,
  type DriveRsrpPoint,
  type RsrpClassId,
  type RsrpPosition,
} from "./drive-rsrp";
import {
  certifiedPointCellLinks,
  preferredCertifiedPoint,
  pointDetails,
  type CellLinkKind,
  type RadioCellLink,
} from "./measurement-point-popup";
import { MapLegendList, MapLegendRow, MapLegendSection, MapLegendSettings } from "./map-legend";
import { metricMapKey } from "./query-keys";
import {
  LINK_BASE_WIDTH,
  LINK_COLORS,
  LINK_DASH,
  LINK_GROUPS,
  buildLinkFeatures,
  groupKind,
  groupVisible,
  linkRole,
  roleGroup,
  sectorFocusOf,
  type LinkDisplayMode,
  type LinkGroup,
} from "./cell-link-model";
import { setSectorFocus } from "./sector-focus";
import { readPreferencesWithLinkReset } from "./mapLinkPreferenceMigration";
import type { MetricMapResponse } from "@/lib/api/metrics-schemas";

const SOURCE = "bc4-drive-rsrp";
const LAYER = "bc4-drive-rsrp-points";
const SELECTED_LAYER = "bc4-drive-rsrp-selected";
const SERVING_SITE_SOURCE = "bc4-drive-rsrp-serving-site";
const SERVING_SITE_LAYER = "bc4-drive-rsrp-serving-site";
const LINK_SOURCE = "bc4-drive-rsrp-serving-links";

/** 1.164.0 — one line layer (and its outline) per link group, painted
 * neighbours → NR → LTE so the LTE PCell is on top. Probable links share the
 * group style but are faded (`alpha`), never painted like a proof. */
export const DRIVE_CELL_LINK_LAYER_SPECS = [
  { id: "bc4-drive-link-neighbour", group: "neighbour" },
  { id: "bc4-drive-link-nr", group: "nr" },
  { id: "bc4-drive-link-lte", group: "lte" },
] as const satisfies readonly { id: string; group: LinkGroup }[];

export function cellLinkHaloLayerId(layerId: string) {
  return `${layerId}-halo`;
}

/**
 * A measurement's own legend colour. The selection ring borrows it so the
 * point is never framed in a colour that is not its own.
 */
const RSRP_COLOR_EXPRESSION = [
  "match",
  ["get", "rsrp_class"],
  ...RSRP_CLASSES.flatMap((c) => [c.id, c.color]),
  "#94a3b8",
] as unknown as ExpressionSpecification;
// v4 is a one-time preference migration. It keeps LTE/NR links enabled while
// restoring Neighbour to its safe default OFF; subsequent user choices remain
// stored and are respected.
const STORE = "bc4.map.driveRsrp.v4";

type Prefs = {
  on: boolean;
  opacity: number;
  hidden: RsrpClassId[];
  links: Record<CellLinkKind, boolean>;
  /** 1.164.0 — which points draw their links (default: selected only). */
  linkMode: LinkDisplayMode;
  /** Line width scale in % (50–200) and opacity in % (20–100). */
  linkWidth: number;
  linkOpacity: number;
};
const DEFAULT: Prefs = {
  on: true,
  opacity: 90,
  hidden: [],
  links: { serving: true, neighbour: false, nr_anchor: true },
  linkMode: "selected",
  linkWidth: 100,
  linkOpacity: 100,
};
const LAST_CAPTURE_STORE = "bc4.driveRsrp.lastCapture";

export type MeasurementPointIdentity = {
  projectId: string;
  captureId: string;
  seq: number;
};

/** The selected point plus its published position, so a host map can match it. */
export type SelectedDrivePoint = MeasurementPointIdentity & { lng: number; lat: number };

type PointLinkEntry = { point: DriveRsrpPoint; links: RadioCellLink[] };

/** A host KPI map already paints every measurement. Keep only the selected
 * feature in the Drive source so MapLibre does not parse and index the same
 * thousands of points a second time merely to draw the selection ring. */
export function driveSourceFeatures<T extends { properties: { seq: number } }>(
  features: T[],
  hostOwnsPoints: boolean,
  selectedSeq?: number,
): T[] {
  if (!hostOwnsPoints) return features;
  if (selectedSeq === undefined) return [];
  const selected = features.find((feature) => feature.properties.seq === selectedSeq);
  return selected ? [selected] : [];
}

/** Return every backend-published cell link for the exact active point. */
export function activePointCellLinks(
  entries: readonly PointLinkEntry[],
  selected: MeasurementPointIdentity | null,
  projectId: string,
  captureId?: string,
): PointLinkEntry | undefined {
  if (
    !selected ||
    !captureId ||
    selected.projectId !== projectId ||
    selected.captureId !== captureId
  )
    return undefined;
  return entries.find(({ point }) => point.seq === selected.seq);
}

/** Return at most the serving evidence for the exact active measurement point. */
export function activeServingPointLink(
  entries: readonly PointLinkEntry[],
  selected: MeasurementPointIdentity | null,
  projectId: string,
  captureId?: string,
): { point: DriveRsrpPoint; link: RadioCellLink } | undefined {
  const entry = activePointCellLinks(entries, selected, projectId, captureId);
  const link = entry?.links.find((candidate) => candidate.kind === "serving");
  return entry && link ? { point: entry.point, link } : undefined;
}

/** Resolve a click stack deterministically. Several measurements often share
 * one GPS pixel; prefer the API-published Serving evidence instead of the
 * arbitrary first MapLibre feature, otherwise a valid link can disappear. */
export function preferredPointFromClickStack(
  points: readonly DriveRsrpPoint[],
  sequences: readonly number[],
): DriveRsrpPoint | undefined {
  const candidates = sequences
    .map((seq) => points.find((point) => point.seq === seq))
    .filter((point): point is DriveRsrpPoint => point !== undefined);
  return preferredCertifiedPoint(
    candidates,
    candidates.map((point) => point.seq),
  );
}

function samePoint(
  selected: MeasurementPointIdentity | null,
  projectId: string,
  captureId: string,
  seq: number,
): boolean {
  return (
    selected?.projectId === projectId && selected.captureId === captureId && selected.seq === seq
  );
}

export function readDriveRsrpPrefs(store: string, defaults: Prefs = DEFAULT): Prefs {
  try {
    return readPreferencesWithLinkReset(store, store.replace(/\.v4$/, ".v3"), defaults);
  } catch {
    return defaults;
  }
}

/** Toggleable drive RSRP points with legend and per-class visibility. */
const GPS_POINT_COLOR = "#9ca3af";

export function sameDrivePointIdentity(
  left: SelectedDrivePoint | null,
  right: SelectedDrivePoint | null,
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return (
    left.projectId === right.projectId &&
    left.captureId === right.captureId &&
    left.seq === right.seq
  );
}

export function DriveRsrpLayer({
  map,
  projectId,
  activeCaptureId,
  autoFrame = true,
  positions,
  onRouteChange,
  hidePoints = false,
  hideControls = false,
  selectedRingColor,
  onSelectedChange,
  externalSelection,
  hostMapData,
  legendHost,
  selectionLayerId,
  selectionInteractive = true,
  pointMetrics,
  linkVisibility,
  onLinkVisibilityChange,
}: {
  map: MlMap | null;
  projectId: string;
  activeCaptureId?: string;
  autoFrame?: boolean;
  /** Capture positions the page already holds, used when a row carries no GPS of its own. */
  positions?: RsrpPosition[];
  onRouteChange?: (coordinates: Array<[number, number]>) => void;
  /** Hide the RSRP-coloured points (KPI maps draw their own metric points). */
  hidePoints?: boolean;
  /** Hide the Drive RSRP control card; the layer stays on. */
  hideControls?: boolean;
  /** Colour the selection ring borrows from the host map's own legend. */
  selectedRingColor?: string | undefined;
  /** The selected point with its position, so the host map can match colours. */
  onSelectedChange?: (selected: SelectedDrivePoint | null) => void;
  /** Selection imposed by the KPI workspace sync contract. Undefined keeps
   * this layer autonomous; null explicitly clears the shared selection. */
  externalSelection?: SelectedDrivePoint | null | undefined;
  /** Exact API points already loaded by a host KPI map. Sharing them keeps
   * selection and radio evidence on one dataset and avoids a duplicate map
   * request with a different filter scope. */
  hostMapData?:
    | Pick<
        MetricMapResponse,
        "map_points" | "origin_ts" | "nmf_start_at" | "capture_date" | "utc_offset_min"
      >
    | undefined;
  /** Host map legend panel element the RSRP rows are rendered into. */
  legendHost?: HTMLDivElement | null;
  /** Host point layer whose exact-sequence clicks select this drive evidence. */
  selectionLayerId?: string | undefined;
  /** A host may own the click contract while this layer owns link rendering. */
  selectionInteractive?: boolean;
  /** Host-map metric values for an exact sequence, listed in RF Parameters → Metrics. */
  pointMetrics?: ((seq: number) => RfPointMetric[]) | undefined;
  /** Workspace maps control these three switches with their persisted panel
   * preferences. Standalone maps retain their own local preferences. */
  linkVisibility?: Record<CellLinkKind, boolean> | undefined;
  onLinkVisibilityChange?: ((next: Record<CellLinkKind, boolean>) => void) | undefined;
}) {
  const rfPanel = useMapRfPanel();
  const { t } = useTranslation();
  const [metricSize] = useMetricSize();
  const embedded = activeCaptureId !== undefined;
  const store = embedded ? "bc4.signaling.driveRsrp.v4" : STORE;
  const [storedPrefs, setPrefs] = useState<Prefs>(DEFAULT);
  const prefs = useMemo(
    () => (hideControls ? { ...storedPrefs, on: true } : storedPrefs),
    [hideControls, storedPrefs],
  );
  const [open, setOpen] = useState(false);
  const [captureId, setCaptureId] = useState<string>();
  const [diagOpen, setDiagOpen] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<SelectedDrivePoint | null>(null);
  const selectedPointRef = useRef<SelectedDrivePoint | null>(null);
  const explicitCapture = useRef(false);
  const automaticRecoveryAttempted = useRef(false);
  const previousProjectId = useRef(projectId);
  const [automaticRecovery, setAutomaticRecovery] = useState<{
    from: string;
    to: string;
  }>();
  useEffect(() => setPrefs(readDriveRsrpPrefs(store, DEFAULT)), [store]);
  // Controlled mode: the host owns the selection. The layer mirrors it and
  // never resets or re-announces it on its own (1.161.8 map loop).
  const controlled = externalSelection !== undefined;
  const controlledRef = useRef(controlled);
  controlledRef.current = controlled;
  useEffect(() => {
    if (externalSelection === undefined) return;
    selectedPointRef.current = externalSelection;
    setSelectedPoint(externalSelection);
  }, [externalSelection]);
  useEffect(() => {
    if (previousProjectId.current === projectId) return;
    previousProjectId.current = projectId;
    explicitCapture.current = false;
    automaticRecoveryAttempted.current = false;
    setAutomaticRecovery(undefined);
    setCaptureId(undefined);
  }, [projectId]);
  const update = (patch: Partial<Prefs>) =>
    setPrefs((p) => {
      const next = { ...p, ...patch };
      localStorage.setItem(store, JSON.stringify(next));
      return next;
    });
  const effectiveLinkVisibility = linkVisibility ?? prefs.links;
  const updateLinkVisibility = (kind: CellLinkKind) => {
    const next = { ...effectiveLinkVisibility, [kind]: !effectiveLinkVisibility[kind] };
    if (onLinkVisibilityChange) onLinkVisibilityChange(next);
    else update({ links: next });
  };

  const captures = useQuery({
    queryKey: ["map-captures", projectId],
    queryFn: ({ signal }) =>
      getSignaling(projectId, "captures", {}, signal).then((response) => response.captures),
    enabled: !embedded && (prefs.on || Boolean(onRouteChange)),
  });
  const lastKey = `${LAST_CAPTURE_STORE}.${projectId}`;
  const preferredCapture = useMemo(() => {
    if (embedded || !captures.data?.length) return undefined;
    const fromUrl = new URLSearchParams(window.location.search).get("capture_id");
    const last = localStorage.getItem(lastKey);
    const has = (id: string | null) => captures.data.find((c) => c.capture_id === id)?.capture_id;
    const urlCapture = has(fromUrl);
    return urlCapture
      ? { id: urlCapture, explicit: true }
      : has(last)
        ? { id: has(last)!, explicit: false }
        : undefined;
  }, [captures.data, embedded, lastKey]);
  useEffect(() => {
    if (embedded || captureId || !captures.data?.length) return;
    // Environment is source metadata. Prefer one drive capture, then load
    // only that capture's rows; never probe every session for GPS.
    const drive = captures.data.find((capture) => capture.env === "incar")?.capture_id;
    explicitCapture.current = preferredCapture?.explicit ?? false;
    setCaptureId(preferredCapture?.id ?? drive ?? captures.data[0]?.capture_id);
  }, [captureId, captures.data, embedded, preferredCapture]);
  const effectiveCaptureId = activeCaptureId ?? captureId;
  const mapAnalysis = useQuery({
    // Share the exact cache/in-flight request with a host metric map. The
    // previous private key issued the same /metrics/map request twice.
    queryKey: metricMapKey(projectId, effectiveCaptureId ?? null, [RSRP_SELECTION], {}),
    queryFn: ({ signal }) => {
      if (!effectiveCaptureId) throw new Error("Missing capture");
      return getMetricMap(projectId, effectiveCaptureId, [RSRP_SELECTION], {}, signal);
    },
    enabled: prefs.on && !!effectiveCaptureId && !hostMapData,
    staleTime: 60_000,
  });
  // Old decoded captures can have no lean map points while the legacy table
  // still carries same-sequence GPS rows. Keep that compatibility path, but
  // never make the normal Map/Signaling load wait for the heavy table route.
  const needsLegacyFallback =
    !hostMapData && mapAnalysis.isSuccess && mapAnalysis.data.map_points.length === 0;
  const legacyAnalysis = useQuery({
    queryKey: ["drive-rsrp-legacy", projectId, effectiveCaptureId],
    queryFn: ({ signal }) => {
      if (!effectiveCaptureId) throw new Error("Missing capture");
      return getMetricAnalysis(
        projectId,
        effectiveCaptureId,
        [RSRP_SELECTION],
        {},
        { group_by: "operator", include_map: true },
        signal,
      );
    },
    enabled: prefs.on && !!effectiveCaptureId && needsLegacyFallback,
    staleTime: 60_000,
  });
  const analysis = needsLegacyFallback ? legacyAnalysis : mapAnalysis;
  const analysisData = hostMapData ?? analysis.data;
  const analysisReady = hostMapData !== undefined || analysis.isSuccess;
  const analysisSettled = analysisReady || analysis.isError;
  /** What arrived before any pairing: decides whether the capture's GPS log is even needed. */
  const bare = useMemo(() => driveRsrpDiagnostics(analysisData), [analysisData]);
  const needsGps =
    prefs.on && !embedded && !positions?.length && bare.rowsWithRsrp > 0 && bare.rowsWithGps === 0;

  /** Positions the server published for this capture (the same view the Signaling map draws). */
  const gps = useQuery({
    queryKey: ["drive-rsrp-gps", projectId, effectiveCaptureId],
    queryFn: ({ signal }) => {
      if (!effectiveCaptureId) throw new Error("Missing capture");
      return getSignaling(projectId, "points", { capture_id: effectiveCaptureId }, signal);
    },
    // Fetch the GPS stream only when map rows cannot be positioned.  When
    // `/metrics/map` already carries exact/previous-fix coordinates, those
    // same proven points frame the route and a second multi-megabyte
    // `/signaling/points` response would duplicate the data.
    enabled: !!effectiveCaptureId && needsGps,
    staleTime: 60_000,
  });
  const allPositions = useMemo<RsrpPosition[]>(() => {
    if (positions?.length) return positions;
    if (!gps.data) return [];
    return rsrpPositionsFrom(gps.data.points, gps.data.markers);
  }, [positions, gps.data]);
  const drivePoints = useMemo(
    () =>
      hostMapData
        ? metricMapEvidencePoints(hostMapData)
        : driveRsrpPoints(analysisData, allPositions),
    [analysisData, allPositions, hostMapData],
  );
  const features = useMemo(
    () =>
      drivePoints.map((p) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] as [number, number] },
        properties: {
          value: p.value,
          t_rel_s: p.t_rel_s,
          seq: p.seq,
          capture_id: effectiveCaptureId,
          unit: "dBm",
          rsrp_class: rsrpClass(p.value),
          cell: p.cell,
          position_source: p.position_source,
          serving_cell_id: p.serving_cell_id,
          serving_cell_seq: p.serving_cell_seq,
          serving_cell_ref_id: p.serving_cell_ref_id,
          serving_site_id: p.serving_site_id,
          serving_site_name: p.serving_site_name,
        },
      })),
    [drivePoints, effectiveCaptureId],
  );
  const hostOwnsPoints = hidePoints && Boolean(selectionLayerId);
  const sourceFeatures = useMemo(
    () => driveSourceFeatures(features, hostOwnsPoints, selectedPoint?.seq),
    [features, hostOwnsPoints, selectedPoint?.seq],
  );
  useEffect(() => {
    if (!analysisSettled || (needsGps && gps.isPending)) return;
    const routePositions = gps.data?.markers?.length ? gps.data.markers : allPositions;
    const captureRoute = routePositions
      .filter(
        (point): point is RsrpPosition & { lng: number; lat: number } =>
          typeof point.lng === "number" &&
          Number.isFinite(point.lng) &&
          typeof point.lat === "number" &&
          Number.isFinite(point.lat),
      )
      .map((point) => [point.lng, point.lat] as [number, number]);
    onRouteChange?.(
      captureRoute.length ? captureRoute : features.map((feature) => feature.geometry.coordinates),
    );
  }, [allPositions, analysisSettled, features, gps.data?.markers, gps.isPending, needsGps, onRouteChange]);
  const pointLinks = useMemo(
    () => drivePoints.map((point) => ({ point, links: certifiedPointCellLinks(point) })),
    [drivePoints],
  );
  const activeServing = useMemo(
    () => activeServingPointLink(pointLinks, selectedPoint, projectId, effectiveCaptureId),
    [effectiveCaptureId, pointLinks, projectId, selectedPoint],
  );
  const activeLinks = useMemo(
    () => activePointCellLinks(pointLinks, selectedPoint, projectId, effectiveCaptureId),
    [effectiveCaptureId, pointLinks, projectId, selectedPoint],
  );
  // 1.164.0 — viewport for the "visible points" mode (updated on moveend).
  const [linkBounds, setLinkBounds] = useState<{
    west: number;
    south: number;
    east: number;
    north: number;
  } | null>(null);
  useEffect(() => {
    if (!map || prefs.linkMode !== "visible") return;
    const read = () => {
      const b = map.getBounds?.();
      if (b)
        setLinkBounds({
          west: b.getWest(),
          south: b.getSouth(),
          east: b.getEast(),
          north: b.getNorth(),
        });
    };
    read();
    map.on("moveend", read);
    return () => {
      map.off("moveend", read);
    };
  }, [map, prefs.linkMode]);
  const linkFeatures = useMemo(() => {
    if (!effectiveCaptureId) return [];
    const selectedSeq =
      selectedPoint &&
      selectedPoint.projectId === projectId &&
      selectedPoint.captureId === effectiveCaptureId
        ? selectedPoint.seq
        : null;
    if (prefs.linkMode === "selected" && selectedSeq == null) return [];
    return buildLinkFeatures(pointLinks, {
      mode: prefs.linkMode,
      selectedSeq,
      visibility: effectiveLinkVisibility,
      bounds: linkBounds,
    });
  }, [
    effectiveCaptureId,
    effectiveLinkVisibility,
    linkBounds,
    pointLinks,
    prefs.linkMode,
    projectId,
    selectedPoint,
  ]);
  // Highlight the selected point's serving sectors and dim the others.
  useEffect(() => {
    if (!map) return;
    setSectorFocus(map, prefs.on ? sectorFocusOf(linkFeatures) : []);
  }, [map, linkFeatures, prefs.on]);
  useEffect(() => {
    if (!map) return;
    return () => setSectorFocus(map, []);
  }, [map]);
  const linkCounts = useMemo(
    () =>
      pointLinks
        .flatMap(({ links }) => links)
        .reduce<Record<LinkGroup, number>>(
          (counts, link) => {
            const group = roleGroup(linkRole(link));
            return { ...counts, [group]: counts[group] + 1 };
          },
          { lte: 0, nr: 0, neighbour: 0 },
        ),
    [pointLinks],
  );

  const diag = useMemo(
    () => driveRsrpDiagnostics(analysisData, allPositions),
    [analysisData, allPositions],
  );

  // A remembered/default capture may be a valid session with no geolocated
  // RSRP. Try drive captures one at a time until one produces real points.
  // URL and dropdown choices are explicit and are therefore never replaced.
  useEffect(() => {
    if (
      embedded ||
      explicitCapture.current ||
      automaticRecoveryAttempted.current ||
      !effectiveCaptureId ||
      !analysisReady ||
      (needsGps && !gps.isSuccess) ||
      features.length > 0
    )
      return;

    automaticRecoveryAttempted.current = true;
    localStorage.removeItem(lastKey);
    const driveCaptures = captures.data?.filter((capture) => capture.env === "incar") ?? [];
    const currentIndex = driveCaptures.findIndex(
      (capture) => capture.capture_id === effectiveCaptureId,
    );
    const next = driveCaptures[currentIndex >= 0 ? currentIndex + 1 : 0]?.capture_id;
    if (!next) return;

    setAutomaticRecovery({ from: effectiveCaptureId, to: next });
    setCaptureId(next);
  }, [
    analysisReady,
    captures.data,
    effectiveCaptureId,
    embedded,
    features.length,
    gps.isSuccess,
    lastKey,
    needsGps,
  ]);

  // The capture investigated in Signaling (or picked on Map) is reused by the
  // other map, so switching pages keeps showing the same drive — but only when
  // it really produced points: an empty capture must never come back as default.
  useEffect(() => {
    if (effectiveCaptureId && features.length) localStorage.setItem(lastKey, effectiveCaptureId);
  }, [effectiveCaptureId, features.length, lastKey]);

  // Source + layer (added once the style is parsed, kept across basemap changes).
  useEffect(() => {
    if (!map) return;
    let promoteFrame: number | undefined;
    const promoteCellLinkLayers = () => {
      // Site/sector layers are installed by the shared map chrome after this
      // measurement component. Keep every selected radio link above those
      // overlays; serving remains last in the declared order. Point circles
      // remain independently clickable through layer-specific hit testing.
      const ordered = DRIVE_CELL_LINK_LAYER_SPECS;
      for (const spec of ordered) {
        const haloId = cellLinkHaloLayerId(spec.id);
        if (map.getLayer(haloId)) map.moveLayer(haloId);
        if (map.getLayer(spec.id)) map.moveLayer(spec.id);
      }
      if (map.getLayer(SELECTED_LAYER)) map.moveLayer(SELECTED_LAYER);
      // The endpoint is part of the selected-link affordance. Keep it above
      // sectors, measurements and the line itself so short links remain clear.
      if (map.getLayer(SERVING_SITE_LAYER)) map.moveLayer(SERVING_SITE_LAYER);
    };
    const add = () => {
      if (!map.getSource(LINK_SOURCE)) {
        map.addSource(LINK_SOURCE, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
      }
      const widthScale = prefs.linkWidth / 100;
      const opacityScale = prefs.linkOpacity / 100;
      for (const spec of DRIVE_CELL_LINK_LAYER_SPECS) {
        const dasharray = LINK_DASH[spec.group];
        const filter: FilterSpecification = ["==", ["get", "group"], spec.group];
        const width = LINK_BASE_WIDTH[spec.group] * widthScale;
        const alpha = ["*", opacityScale, ["get", "alpha"]] as unknown as number;
        const haloId = cellLinkHaloLayerId(spec.id);
        if (!map.getLayer(haloId)) {
          map.addLayer({
            id: haloId,
            type: "line",
            source: LINK_SOURCE,
            filter,
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              // Subtle contrasting outline: keeps the line readable on
              // satellite imagery without changing its colour.
              "line-color": "rgba(255,255,255,0.9)",
              "line-width": width + 2.5,
              "line-opacity": alpha,
              "line-offset": ["get", "offset"],
            },
          });
        }
        if (!map.getLayer(spec.id)) {
          map.addLayer({
            id: spec.id,
            type: "line",
            source: LINK_SOURCE,
            filter,
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              "line-color": LINK_COLORS[spec.group],
              "line-width": width,
              "line-opacity": alpha,
              "line-offset": ["get", "offset"],
              ...(dasharray ? { "line-dasharray": dasharray } : {}),
            },
          });
        }
        map.setFilter(haloId, filter);
        map.setFilter(spec.id, filter);
        // Width / opacity settings change paint only (no source rebuild).
        map.setPaintProperty?.(haloId, "line-width", width + 2.5);
        map.setPaintProperty?.(haloId, "line-opacity", alpha);
        map.setPaintProperty?.(spec.id, "line-width", width);
        map.setPaintProperty?.(spec.id, "line-opacity", alpha);
      }
      if (!map.getSource(SOURCE)) {
        map.addSource(SOURCE, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
      }
      if (!hostOwnsPoints && !map.getLayer(LAYER)) {
        const before = map.getStyle()?.layers?.find((l) => l.id.startsWith("bc4-sites"))?.id;
        map.addLayer(
          {
            id: LAYER,
            type: "circle",
            source: SOURCE,
            filter: ["!=", ["get", "rsrp_class"], null],
            paint: {
              "circle-radius": metricRadius(metricSize),
              "circle-color": [
                "match",
                ["get", "rsrp_class"],
                ...RSRP_CLASSES.flatMap((c) => [c.id, c.color]),
                "#94a3b8",
              ] as unknown as string,
              "circle-stroke-width": 0,
            },
          },
          before,
        );
      }
      if (!map.getLayer(SELECTED_LAYER)) {
        map.addLayer({
          id: SELECTED_LAYER,
          type: "circle",
          source: SOURCE,
          filter: ["==", ["get", "seq"], -1],
          paint: {
            // A hollow ring drawn just outside the point: the point itself is
            // never repainted nor enlarged, and the ring borrows its colour.
            "circle-radius": metricRingRadius(metricSize),
            "circle-color": "transparent",
            "circle-stroke-width": 2.5,
            "circle-stroke-color": selectedRingColor ?? RSRP_COLOR_EXPRESSION,
            "circle-opacity": 1,
          },
        });
      }
      map.moveLayer(SELECTED_LAYER);
      const source = map.getSource(SOURCE) as GeoJSONSource | undefined;
      source?.setData({ type: "FeatureCollection", features: prefs.on ? sourceFeatures : [] });
      const linkSource = map.getSource(LINK_SOURCE) as GeoJSONSource | undefined;
      linkSource?.setData({
        type: "FeatureCollection",
        features: prefs.on ? linkFeatures : [],
      });
      for (const spec of DRIVE_CELL_LINK_LAYER_SPECS) {
        const haloId = cellLinkHaloLayerId(spec.id);
        if (map.getLayer(haloId))
          map.setLayoutProperty(haloId, "visibility", prefs.on ? "visible" : "none");
        if (map.getLayer(spec.id))
          map.setLayoutProperty(spec.id, "visibility", prefs.on ? "visible" : "none");
      }
      if (map.getLayer(LAYER)) {
        map.setLayoutProperty(LAYER, "visibility", prefs.on ? "visible" : "none");
        applyGpsOnly();
        map.setPaintProperty(LAYER, "circle-radius", metricRadius(metricSize));
        map.setFilter(LAYER, [
          "all",
          ["!=", ["get", "rsrp_class"], null],
          ["!", ["in", ["get", "rsrp_class"], ["literal", prefs.hidden]]],
        ]);
      }
      map.setLayoutProperty(SELECTED_LAYER, "visibility", prefs.on ? "visible" : "none");
      map.setFilter(SELECTED_LAYER, [
        "all",
        ["==", ["get", "seq"], selectedPoint?.seq ?? -1],
        ["!", ["in", ["get", "rsrp_class"], ["literal", prefs.hidden]]],
      ]);
      promoteCellLinkLayers();
      map.once("idle", promoteCellLinkLayers);
      promoteFrame = window.requestAnimationFrame(() => {
        promoteFrame = window.requestAnimationFrame(promoteCellLinkLayers);
      });
    };
    if (map.getStyle?.() || map.isStyleLoaded()) add();
    else map.once("load", add);
    return () => {
      map.off("load", add);
      map.off("idle", promoteCellLinkLayers);
      if (promoteFrame !== undefined) window.cancelAnimationFrame(promoteFrame);
    };
  }, [map, sourceFeatures, linkFeatures, prefs, metricSize, selectedPoint, hostOwnsPoints]);

  // 1.164.0 — link tooltip (hover; a click pins it): role, PCI, channel,
  // band, site, distance and mapping confidence of that exact link.
  useEffect(() => {
    if (!map) return;
    let popup: { remove: () => void } | null = null;
    let pinned = false;
    const layers = DRIVE_CELL_LINK_LAYER_SPECS.map((spec) => spec.id);
    const html = (props: Record<string, unknown>) => {
      const role = String(props["role"] ?? "");
      const channel = props["channel"];
      const nr = role === "nr_pscell" || role === "nr_pcell";
      const rows: Array<[string, unknown]> = [
        [t("mapLinks.pci"), props["pci"]],
        [nr ? "NR-ARFCN" : "EARFCN", channel],
        [t("mapLinks.band"), props["band"]],
        [t("mapLinks.site"), props["site"]],
        [
          t("mapLinks.distance"),
          typeof props["distance_m"] === "number"
            ? `${Math.round(props["distance_m"] as number)} m`
            : null,
        ],
      ];
      const root = document.createElement("div");
      root.className = "bc4-link-tip";
      const title = document.createElement("strong");
      title.textContent = t(`mapLinks.role.${role}`);
      root.append(title);
      const conf = document.createElement("span");
      conf.className = `bc4-link-tip-conf is-${String(props["confidence"])}`;
      conf.textContent = t(`mapLinks.confidence.${String(props["confidence"])}`);
      root.append(conf);
      for (const [label, value] of rows) {
        const row = document.createElement("div");
        const k = document.createElement("span");
        k.textContent = label;
        const v = document.createElement("b");
        v.textContent = value == null || value === "" ? "N/D" : String(value);
        row.append(k, v);
        root.append(row);
      }
      return root;
    };
    const show = async (e: MapLayerMouseEvent, pin: boolean) => {
      const feature = e.features?.[0];
      if (!feature) return;
      if (pinned && !pin) return;
      const { Popup } = await import("maplibre-gl");
      popup?.remove();
      pinned = pin;
      const next = new Popup({
        closeButton: pin,
        closeOnClick: pin,
        offset: 8,
        className: "bc4-link-popup",
      })
        .setLngLat(e.lngLat)
        .setDOMContent(html(feature.properties ?? {}))
        .addTo(map);
      next.on?.("close", () => {
        pinned = false;
      });
      popup = next;
    };
    const enter = (e: MapLayerMouseEvent) => {
      map.getCanvas().style.cursor = "pointer";
      void show(e, false);
    };
    const leave = () => {
      map.getCanvas().style.cursor = "";
      if (!pinned) {
        popup?.remove();
        popup = null;
      }
    };
    const click = (e: MapLayerMouseEvent) => void show(e, true);
    for (const id of layers) {
      map.on("mousemove", id, enter);
      map.on("mouseleave", id, leave);
      map.on("click", id, click);
    }
    return () => {
      for (const id of layers) {
        map.off("mousemove", id, enter);
        map.off("mouseleave", id, leave);
        map.off("click", id, click);
      }
      popup?.remove();
    };
  }, [map, t]);

  // Serving site circle: a pulsing ring at the API-published serving cell
  // position of the selected point (never inferred).
  useEffect(() => {
    if (!map) return;
    const site = prefs.on && effectiveLinkVisibility.serving ? activeServing?.link : undefined;
    const data = {
      type: "FeatureCollection" as const,
      features: site
        ? [
            {
              type: "Feature" as const,
              geometry: { type: "Point" as const, coordinates: [site.lng, site.lat] },
              properties: {},
            },
          ]
        : [],
    };
    let timer: number | undefined;
    const install = () => {
      if (!map.getSource(SERVING_SITE_SOURCE))
        map.addSource(SERVING_SITE_SOURCE, { type: "geojson", data });
      else (map.getSource(SERVING_SITE_SOURCE) as GeoJSONSource).setData(data);
      if (!map.getLayer(SERVING_SITE_LAYER))
        map.addLayer({
          id: SERVING_SITE_LAYER,
          type: "circle",
          source: SERVING_SITE_SOURCE,
          paint: {
            "circle-radius": 7,
            "circle-color": "rgba(37,99,235,0.16)",
            "circle-opacity": 1,
            "circle-stroke-width": 2.5,
            "circle-stroke-color": LINK_COLORS.lte,
          },
        });
      map.moveLayer(SERVING_SITE_LAYER);
      if (!site) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let pulse = 0;
      const paint = () => {
        if (!map.getLayer(SERVING_SITE_LAYER)) return;
        map.setPaintProperty(SERVING_SITE_LAYER, "circle-radius", pulse ? 11 : 7);
        map.setPaintProperty(SERVING_SITE_LAYER, "circle-stroke-opacity", pulse ? 0.6 : 1);
        pulse = pulse ? 0 : 1;
      };
      paint();
      if (!reduced) timer = window.setInterval(paint, 500);
    };
    if (map.getStyle?.() || map.isStyleLoaded()) install();
    else map.once("load", install);
    return () => {
      map.off("load", install);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [map, activeServing, effectiveLinkVisibility.serving, prefs.on]);

  useEffect(() => {
    if (!map || !selectedPoint || !prefs.on) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pulse = 0;
    const paint = () => {
      if (!map.getLayer(SELECTED_LAYER)) return;
      // Only the ring breathes; the selected point keeps its own size and colour.
      map.setPaintProperty(SELECTED_LAYER, "circle-radius", metricRingRadius(metricSize, pulse));
      map.setPaintProperty(SELECTED_LAYER, "circle-stroke-opacity", pulse ? 0.35 : 1);
      pulse = pulse ? 0 : 1;
    };
    paint();
    if (reduced) return;
    const timer = window.setInterval(paint, 500);
    return () => window.clearInterval(timer);
  }, [map, selectedPoint, metricSize, prefs.on]);

  useEffect(() => {
    const src = map?.getSource(SOURCE) as GeoJSONSource | undefined;
    src?.setData({ type: "FeatureCollection", features: prefs.on ? sourceFeatures : [] });
    const links = map?.getSource(LINK_SOURCE) as GeoJSONSource | undefined;
    links?.setData({ type: "FeatureCollection", features: prefs.on ? linkFeatures : [] });
  }, [map, sourceFeatures, linkFeatures, prefs.on]);

  const frame = () => {
    if (!map || !features.length) return;
    const xs = features.map((f) => f.geometry.coordinates[0]);
    const ys = features.map((f) => f.geometry.coordinates[1]);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    if (minX === maxX && minY === maxY)
      map.easeTo({ center: [minX, minY], zoom: 14, duration: 350 });
    else
      map.fitBounds(
        [
          [minX, minY],
          [maxX, maxY],
        ],
        // Keep enough geographic context for the independently loaded site
        // layer. Zoom 15 framed this short drive so tightly that every nearby
        // reference site sat just outside the requested bbox.
        { padding: 60, maxZoom: 13, duration: 350 },
      );
  };

  // Zoom auto sur la zone des points RSRP à chaque activation ou changement de capture.
  useEffect(() => {
    if (!autoFrame || !prefs.on) return;
    frame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, prefs.on, effectiveCaptureId, features.length, autoFrame]);

  useEffect(() => {
    if (!map?.getLayer(LAYER)) return;
    map.setLayoutProperty(LAYER, "visibility", prefs.on ? "visible" : "none");
    for (const spec of DRIVE_CELL_LINK_LAYER_SPECS) {
      const haloId = cellLinkHaloLayerId(spec.id);
      if (map.getLayer(haloId))
        map.setLayoutProperty(haloId, "visibility", prefs.on ? "visible" : "none");
      if (map.getLayer(spec.id))
        map.setLayoutProperty(spec.id, "visibility", prefs.on ? "visible" : "none");
    }
    applyGpsOnly();
    map.setFilter(
      LAYER,
      prefs.hidden.length
        ? [
            "all",
            ["!=", ["get", "rsrp_class"], null],
            ["!", ["in", ["get", "rsrp_class"], ["literal", prefs.hidden]]],
          ]
        : ["!=", ["get", "rsrp_class"], null],
    );
  }, [map, prefs, features]);

  // MAP UI V1 — the click no longer opens a large map popup: it selects the
  // point and the compact RF card rendered below the layer panel takes over.
  useEffect(() => {
    if (!map || !selectionInteractive) return;
    let lastClick: MouseEvent | undefined;
    const click = (e: MapLayerMouseEvent) => {
      if (e.originalEvent && lastClick === e.originalEvent) return;
      lastClick = e.originalEvent;
      // Several measurements can share one GPS fix. Keep the already-active
      // identity when it is part of the clicked stack so a second click on
      // that visual point reliably deselects it instead of selecting another
      // overlapping sequence.
      const activeFeature = e.features?.find((feature) => {
        const seq = Number(feature.properties?.["seq"]);
        return (
          effectiveCaptureId &&
          Number.isFinite(seq) &&
          samePoint(selectedPointRef.current, projectId, effectiveCaptureId, seq)
        );
      });
      if (activeFeature && effectiveCaptureId) {
        selectedPointRef.current = null;
        setSelectedPoint(null);
        return;
      }
      const sequences = (e.features ?? [])
        .map((feature) => Number(feature.properties?.["seq"]))
        .filter((seq) => Number.isFinite(seq));
      const point = preferredPointFromClickStack(drivePoints, sequences);
      if (!point || !effectiveCaptureId) return;
      const identity: SelectedDrivePoint = {
        projectId,
        captureId: effectiveCaptureId,
        seq: point.seq,
        lng: point.lng,
        lat: point.lat,
      };
      selectedPointRef.current = identity;
      setSelectedPoint(identity);
    };
    const clickLayers = [
      hostOwnsPoints ? undefined : LAYER,
      SELECTED_LAYER,
      selectionLayerId,
    ].filter((layer, index, layers): layer is string => !!layer && layers.indexOf(layer) === index);
    for (const layer of clickLayers) map.on("click", layer, click);
    return () => {
      for (const layer of clickLayers) map.off("click", layer, click);
    };
  }, [
    drivePoints,
    effectiveCaptureId,
    hostOwnsPoints,
    map,
    projectId,
    selectionInteractive,
    selectionLayerId,
  ]);

  // A selection is scoped to one project/capture/map workspace. Never carry
  // its line or card into another context, even when sequence numbers match.
  useEffect(() => {
    // A controlled host scopes its own selection; resetting here emitted a
    // null the host read as a user deselection and cleared the shared bus.
    if (controlledRef.current) return;
    selectedPointRef.current = null;
    setSelectedPoint(null);
  }, [effectiveCaptureId, map, projectId]);

  // The ring always borrows the colour of the point it surrounds: the drive
  // layer's own RSRP class colour, or the metric legend colour the host map
  // resolves for that same point (KPI maps draw their own coloured points).
  useEffect(() => {
    if (!map?.getLayer(SELECTED_LAYER)) return;
    map.setPaintProperty(
      SELECTED_LAYER,
      "circle-stroke-color",
      selectedRingColor ?? RSRP_COLOR_EXPRESSION,
    );
  }, [map, selectedRingColor, selectedPoint]);

  // Tell the host map which point is selected so it can match the ring to the
  // colour of the point it actually shows at that position.
  useEffect(() => {
    if (externalSelection !== undefined) {
      // Non-interactive controlled layer: everything it holds came from the
      // host, so there is nothing to report back.
      if (!selectionInteractive) return;
      // Interactive controlled layer: report only a real local change, never
      // the echo of the host's own selection.
      if (sameDrivePointIdentity(selectedPoint, externalSelection)) return;
    }
    onSelectedChange?.(selectedPoint);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSelectedChange, selectedPoint]);
  const notifyRf = rfPanel?.notifySelection;
  const selectedSeq = selectedPoint?.seq;
  useEffect(() => {
    if (selectedSeq !== undefined) notifyRf?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSeq]);

  const clearSelection = () => {
    selectedPointRef.current = null;
    setSelectedPoint(null);
  };

  const selectedDetails = useMemo(() => {
    if (!selectedPoint) return null;
    const point = drivePoints.find((candidate) => candidate.seq === selectedPoint.seq);
    const timeMeta = analysisData?.origin_ts
      ? {
          origin_ts: analysisData.origin_ts,
          nmf_start_at: analysisData.nmf_start_at,
          capture_date: analysisData.capture_date,
          utc_offset_min: analysisData.utc_offset_min,
        }
      : undefined;
    return point ? pointDetails(point, t("mapWorkspace.driveRsrp"), "dBm", timeMeta) : null;
  }, [analysisData, drivePoints, selectedPoint, t]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of features)
      if (f.properties.rsrp_class)
        c[f.properties.rsrp_class] = (c[f.properties.rsrp_class] ?? 0) + 1;
    return c;
  }, [features]);

  const diagStatus = useMemo(
    () => ({
      capture: effectiveCaptureId ?? null,
      request: analysis.isError
        ? "error"
        : analysis.isLoading
          ? "loading"
          : analysisData
            ? "ok"
            : "idle",
      rows: analysisData ? diag.rows : null,
      rowsWithRsrp: analysisData ? diag.rowsWithRsrp : null,
      rowsWithGps: analysisData ? diag.rowsWithGps : null,
      pairedPositions: analysisData ? diag.paired : null,
      mapPoints: analysisData ? diag.mapPoints : null,
      rsrpPoints: analysisData ? diag.rsrpMapPoints : null,
      numericRsrp: analysisData ? driveRsrpPoints(analysisData).length : null,
      displayed: analysisData ? features.length : null,
      servingLinks: analysisData ? linkFeatures.length : null,
      gpsMarkers: allPositions.length,
    }),
    [
      analysisData,
      analysis.isError,
      analysis.isLoading,
      effectiveCaptureId,
      features.length,
      linkFeatures.length,
      diag,
      allPositions.length,
    ],
  );

  // KPI maps show the drive trajectory as neutral grey GPS points below the
  // metric layer: the RSRP colours and legend belong to Signaling only.
  function applyGpsOnly() {
    if (!map?.getLayer(LAYER)) return;
    map.setPaintProperty(LAYER, "circle-opacity", prefs.opacity / 100);
    if (!hidePoints) return;
    map.setPaintProperty(LAYER, "circle-color", GPS_POINT_COLOR);
    map.setPaintProperty(LAYER, "circle-stroke-opacity", 0);
    if (selectionLayerId && map.getLayer(selectionLayerId)) map.moveLayer(LAYER, selectionLayerId);
  }

  const status = !prefs.on
    ? null
    : (!embedded && captures.isError) || analysis.isError || (needsGps && gps.isError)
      ? t("mapWorkspace.driveRsrpError")
      : (!embedded && captures.isLoading) || analysis.isLoading || (needsGps && gps.isLoading)
        ? t("mapWorkspace.driveRsrpLoading")
        : !embedded && !captures.data?.length
          ? t("mapWorkspace.driveRsrpNone")
          : features.length
            ? t("mapWorkspace.driveRsrpCount", { count: features.length })
            : !diag.rows && !diag.rsrpMapPoints
              ? t("mapWorkspace.driveRsrpNoRows")
              : !diag.rowsWithRsrp && !diag.rsrpMapPoints
                ? t("mapWorkspace.driveRsrpNoValue")
                : t("mapWorkspace.driveRsrpNoGps");

  // Legend rows shared by the control card and the host map's own legend panel:
  // the RSRP classes (click to hide or show them) and the proven cell links.
  const cellLinkLegend = (
    <MapLegendSettings title={t("mapLinks.title")}>
      <MapLegendList>
        {LINK_GROUPS.map((group) => {
          const kind = groupKind(group);
          return (
            <MapLegendRow
              key={group}
              swatch="line"
              color={LINK_COLORS[group]}
              lineStyle={group === "lte" ? "solid" : group === "nr" ? "dashed" : "dotted"}
              lineWidth={Math.max(1, LINK_BASE_WIDTH[group])}
              label={t(`mapLinks.group.${group}`)}
              meta={linkCounts[group]}
              checked={groupVisible(group, effectiveLinkVisibility)}
              onToggle={() => updateLinkVisibility(kind)}
            />
          );
        })}
      </MapLegendList>
      <p className="bc4-link-legend-note">{t("mapLinks.probableNote")}</p>
      <div className="bc4-link-legend-controls">
        <label>
          <span>{t("mapLinks.mode")}</span>
          <select
            value={prefs.linkMode}
            onChange={(event) => update({ linkMode: event.target.value as LinkDisplayMode })}
            data-testid="map-link-mode"
          >
            <option value="selected">{t("mapLinks.modeSelected")}</option>
            <option value="visible">{t("mapLinks.modeVisible")}</option>
            <option value="all">{t("mapLinks.modeAll")}</option>
          </select>
        </label>
        <label>
          <span>{t("mapLinks.width")}</span>
          <input
            type="range"
            min={50}
            max={200}
            step={10}
            value={prefs.linkWidth}
            onChange={(event) => update({ linkWidth: Number(event.target.value) })}
          />
          <output>{prefs.linkWidth} %</output>
        </label>
        <label>
          <span>{t("mapLinks.opacity")}</span>
          <input
            type="range"
            min={20}
            max={100}
            step={5}
            value={prefs.linkOpacity}
            onChange={(event) => update({ linkOpacity: Number(event.target.value) })}
          />
          <output>{prefs.linkOpacity} %</output>
        </label>
      </div>
    </MapLegendSettings>
  );
  const legendRows = (
    <div className="space-y-2">
      <MapLegendList label={t("mapWorkspace.driveRsrpLegend")}>
        {RSRP_CLASSES.map((c, i) => {
          const upper = RSRP_CLASSES[i - 1]?.min;
          const range =
            upper === undefined
              ? `≥ ${c.min}`
              : c.min === -Infinity
                ? `< ${upper}`
                : `${c.min} … ${upper}`;
          const hidden = prefs.hidden.includes(c.id);
          return (
            <MapLegendRow
              key={c.id}
              color={c.color}
              label={t(`mapWorkspace.rsrp_${c.id}`)}
              meta={`${range} dBm${prefs.on && counts[c.id] ? ` · ${counts[c.id]}` : ""}`}
              checked={!hidden}
              onToggle={() =>
                update({
                  hidden: hidden ? prefs.hidden.filter((h) => h !== c.id) : [...prefs.hidden, c.id],
                })
              }
            />
          );
        })}
      </MapLegendList>
      {cellLinkLegend}
    </div>
  );
  // The host map's legend panel (Layers → Legend) receives these rows through a
  // portal: the layer itself stays mounted outside the panel, so switching tabs
  // never hides the points or refetches the capture.
  const legendPanel = legendHost
    ? createPortal(
        <section className="space-y-2" data-map-drive-rsrp-legend="">
          {hidePoints ? (
            <>
              <MapLegendList label={t("mapWorkspace.gpsPoints")}>
                <MapLegendRow
                  color={GPS_POINT_COLOR}
                  label={t("mapWorkspace.gpsPoints")}
                  meta={prefs.on ? features.length : ""}
                  checked={prefs.on}
                  onToggle={() => update({ on: !prefs.on })}
                />
              </MapLegendList>
              {cellLinkLegend}
            </>
          ) : (
            <>
              <div className="font-semibold">{t("mapWorkspace.driveRsrp")}</div>
              {status && (
                <p role="status" className="break-words text-muted-foreground">
                  {status}
                </p>
              )}
              {legendRows}
            </>
          )}
        </section>,
        legendHost,
      )
    : null;

  const rfHost = rfPanel?.host ?? null;
  const rfPortal =
    rfHost && selectedDetails
      ? createPortal(
          <RfParametersPanel
            key={selectedDetails.seq}
            details={selectedDetails}
            position={selectedPoint ? [selectedPoint.lng, selectedPoint.lat] : undefined}
            metrics={pointMetrics?.(selectedDetails.seq) ?? []}
            onClose={() => {
              // 1.164.5 — closing the RF card is an explicit deselection: the
              // point's links and sector focus go with it (was: links stayed).
              clearSelection();
              onSelectedChange?.(null);
              rfPanel?.requestClose();
            }}
          />,
          rfHost,
        )
      : null;

  return (
    <>
      {legendPanel}
      {rfPortal}
      <div
        className={`absolute bottom-12 z-20 flex w-60 max-w-[calc(100%-1rem)] flex-col items-stretch gap-2 ${embedded ? "right-2" : "right-14"}`}
      >
        {selectedDetails && !rfHost && (
          <SelectedPointCard details={selectedDetails} onClose={clearSelection} />
        )}
        {!hideControls && (
          <div className="rounded-lg border bg-card/95 text-[11px] shadow-md">
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-auto px-0 py-0 font-semibold text-foreground"
                aria-expanded={open}
                onClick={() => setOpen((o) => !o)}
              >
                {t("mapWorkspace.driveRsrp")} {open ? "▾" : "▸"}
              </Button>
              <Switch
                aria-label={t("mapWorkspace.driveRsrpToggle")}
                checked={prefs.on}
                onCheckedChange={(on) => {
                  update({ on });
                  if (on) setOpen(true);
                }}
              />
            </div>
            {status && (
              <div className="space-y-1.5 border-t px-3 py-1.5">
                <p role="status" className="break-words text-muted-foreground">
                  {status}
                  {automaticRecovery && features.length > 0
                    ? ` · ${t("mapWorkspace.driveRsrpCaptureRecovered", automaticRecovery)}`
                    : ""}
                  {linkFeatures.length > 0
                    ? ` · ${t("mapWorkspace.driveRsrpServingLinks", { count: linkFeatures.length })}`
                    : ""}
                </p>
                <div className="flex justify-end gap-1.5">
                  {!analysis.isLoading && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 shrink-0 px-2 text-[11px]"
                      onClick={() => setDiagOpen(true)}
                    >
                      {t("rsrpDiagnosis.open")}
                    </Button>
                  )}
                  {features.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 shrink-0 px-2 text-[11px]"
                      onClick={frame}
                    >
                      {t("mapWorkspace.driveRsrpFrame")}
                    </Button>
                  )}
                </div>
              </div>
            )}
            <RsrpDiagnosisDialog open={diagOpen} onOpenChange={setDiagOpen} status={diagStatus} />
            {open && (
              <div className="space-y-2 border-t px-3 py-2">
                {prefs.on && !embedded && !!captures.data?.length && (
                  <select
                    aria-label={t("mapWorkspace.driveRsrpCapture")}
                    className="w-full rounded border bg-background px-1 py-0.5"
                    value={captureId ?? ""}
                    onChange={(e) => {
                      explicitCapture.current = true;
                      setAutomaticRecovery(undefined);
                      setCaptureId(e.target.value);
                    }}
                  >
                    {captures.data.map((c) => (
                      <option key={c.capture_id} value={c.capture_id}>
                        {c.label || c.capture_id}
                      </option>
                    ))}
                  </select>
                )}
                {legendRows}
                <div>
                  <div className="mb-1 flex justify-between">
                    <span>{t("mapWorkspace.driveRsrpOpacity")}</span>
                    <span className="tabular-nums">{prefs.opacity} %</span>
                  </div>
                  <Slider
                    aria-label={t("mapWorkspace.driveRsrpOpacity")}
                    min={0}
                    max={100}
                    step={5}
                    value={[prefs.opacity]}
                    onValueChange={([v]) => update({ opacity: v ?? 0 })}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
