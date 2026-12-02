/** Shared premium network-map chrome used by the Map page and Signaling View.
 * It only drives the existing MapLibre instance and the shared Sites layer
 * state: no second map implementation, no fabricated counters. */
import type { GeoJSONSource, Map as MlMap, MapMouseEvent } from "maplibre-gl";
import {
  ChevronDown,
  ChevronLeft,
  ExternalLink,
  ArrowLeftRight,
  Layers,
  List,
  LocateFixed,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Ruler,
  Search,
  SlidersHorizontal,
  Spline,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  BASEMAPS,
  BASEMAP_PREVIEW,
  applyBasemap,
  readBasemap,
  writeBasemap,
  type BasemapId,
} from "./basemaps";
import { type SitesLayerControlsProps } from "./SitesLayerControls";
import { MAP_HEIGHT_OPTIONS, type MapHeightSetting } from "./map-height";
import { BeamDisplayControls } from "./BeamDisplayControls";
import { useMapRfPanel } from "./map-rf-panel";
import {
  BAND_CODES,
  LTE_COLOR,
  NETWORK_BANDS,
  NR_COLOR,
  TECHNO_CODES,
  bandColor,
  formatArea,
  formatDistance,
  isActive,
  pathLength,
  polygonArea,
  scaleBar,
  searchNetwork,
  toggleWithin,
  type SearchableFeature,
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  availableNetworkBands,
  availableTechnologies,
  clampSidebarWidth,
} from "./network-map-model";
import { georefBandKey } from "./georef-cell-geometry";

export type NetworkMapChromeProps = SitesLayerControlsProps & {
  map?: MlMap | null;
  onToggleDisplay?: (key: "beams" | "labels", v: boolean) => void;
  onSetTechnos?: (v: string[]) => void;
  onSetBands?: (v: string[]) => void;
  sitesFeatures?: SearchableFeature[] | undefined;
  cellsFeatures?: SearchableFeature[] | undefined;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
  fullscreenLevel?: number;
  onRestore?: (() => void) | undefined;
  wide?: boolean;
  onToggleWide?: (() => void) | undefined;
  onRecenter?: () => void;
  status?: SitesLayerControlsProps["status"];
  /** Metric legend (classes, colours, counts) shown first in the Layers panel. */
  layersLegend?: ReactNode;
  /** Workspace map height preference shown in the Settings dialog. */
  mapHeight?: MapHeightSetting | undefined;
  onMapHeightChange?: ((value: MapHeightSetting) => void) | undefined;
  /** Opens this metric map in its own authenticated browser tab. */
  onOpenNewTab?: (() => void) | undefined;
};

type MeasureMode = "none" | "distance" | "area";
const MEASURE_SRC = "bc4-measure";

const glass = "border border-border/70 bg-card/90 shadow-lg backdrop-blur-md";

export function NetworkMapChrome(props: NetworkMapChromeProps) {
  const { t, i18n } = useTranslation();
  const {
    map,
    enabled,
    cellsEnabled,
    cellsAvailable,
    filters,
    onToggleEnabled,
    onToggleCells,
    onToggleTechno,
    onToggleBand,
    onSetTechnos,
    onSetBands,
    onReset,
    display = { beams: true, labels: false },
    onToggleDisplay,
    status,
  } = props;
  const locale = i18n.resolvedLanguage === "fr" ? "fr-FR" : "en-GB";
  const rootRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1200, height: 700 });
  const compact = size.width < 760 || size.height < 440;
  const [panelOpen, setPanelOpenState] = useState<boolean | null>(() => {
    try {
      const saved = localStorage.getItem("bc4.map.chrome.sidebar.v1");
      return saved === "open" ? true : saved === "closed" ? false : null;
    } catch {
      return null;
    }
  });
  const setPanelOpen = (open: boolean) => {
    setPanelOpenState(open);
    try {
      localStorage.setItem("bc4.map.chrome.sidebar.v1", open ? "open" : "closed");
    } catch {
      /* storage unavailable */
    }
    requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("bc4:workspace-resize")));
  };
  const showPanel = panelOpen ?? !compact;
  // 1.164.0 — resizable sidebar (300–420 px), width kept per browser.
  const [panelWidth, setPanelWidthState] = useState<number>(() => {
    try {
      return clampSidebarWidth(Number(localStorage.getItem("bc4.map.chrome.sidebar.width.v1")));
    } catch {
      return SIDEBAR_DEFAULT_WIDTH;
    }
  });
  const setPanelWidth = (width: number) => {
    const next = clampSidebarWidth(width);
    setPanelWidthState(next);
    try {
      localStorage.setItem("bc4.map.chrome.sidebar.width.v1", String(next));
    } catch {
      /* storage unavailable */
    }
  };
  const seenBands = useRef(new Set<string>());
  const seenTechs = useRef(new Set<string>());
  const cellAndSiteFeatures = [...(props.sitesFeatures ?? []), ...(props.cellsFeatures ?? [])];
  for (const key of availableNetworkBands(cellAndSiteFeatures, georefBandKey))
    seenBands.current.add(key);
  for (const tech of availableTechnologies(cellAndSiteFeatures)) seenTechs.current.add(tech);
  const bandList = NETWORK_BANDS.filter(
    (b) =>
      seenBands.current.size === 0 ||
      seenBands.current.has(b.key) ||
      filters.bands.includes(b.code),
  );
  const rfPanel = useMapRfPanel();
  const [panelTab, setPanelTab] = useState<"layers" | "legend" | "rf">("layers");
  // 1.164.0 — the three tabs are always shown; an empty one says so.
  const tabs = ["layers", "legend", "rf"] as const;
  const tab = tabs.includes(panelTab) ? panelTab : "layers";
  // A new point selection brings its RF details forward in the same sidebar.
  const selectionTick = rfPanel?.selectionTick ?? 0;
  useEffect(() => {
    if (selectionTick === 0) return;
    setPanelTab("rf");
    setPanelOpen(true);
  }, [selectionTick]);
  const closeTick = rfPanel?.closeTick ?? 0;
  useEffect(() => {
    if (closeTick === 0) return;
    setPanelOpen(false);
  }, [closeTick]);
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [liveZoom, setLiveZoom] = useState<number | null>(null);
  const [centerLat, setCenterLat] = useState(46.6);
  const [mode, setMode] = useState<MeasureMode>("none");
  const [points, setPoints] = useState<Array<[number, number]>>([]);
  const [basemapOpen, setBasemapOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const fullscreenLabel = t(
    props.fullscreenLevel === 2
      ? "mapWorkspace.exitFullscreen"
      : props.fullscreen
        ? "mapWorkspace.totalFullscreen"
        : "mapWorkspace.frameFullscreen",
  );
  const [basemap, setBasemap] = useState<BasemapId>(() => readBasemap());
  const chooseBasemap = (id: BasemapId) => {
    setBasemap(id);
    writeBasemap(id);
    if (map) applyBasemap(map, id);
  };

  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(
      ([entry]) =>
        entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  // On a compact map an explicitly opened floating panel behaves like a
  // popover: a click back on the map closes it. Desktop keeps the persisted
  // panel open until its own Close control is used.
  useEffect(() => {
    if (!map || !compact || panelOpen !== true) return;
    const close = () => setPanelOpen(false);
    map.on("click", close);
    return () => {
      map.off("click", close);
    };
  }, [compact, map, panelOpen]);

  useEffect(() => {
    if (!map || tab !== "legend" || !props.layersLegend) return;
    const closeLegend = () => setPanelTab("layers");
    map.on("click", closeLegend);
    return () => {
      map.off("click", closeLegend);
    };
  }, [map, props.layersLegend, tab]);

  // Live zoom / scale from the real map state.
  useEffect(() => {
    if (!map) return;
    const view = () => {
      setLiveZoom(map.getZoom());
      const c = map.getCenter?.();
      if (c) setCenterLat(c.lat);
    };
    view();
    map.on("move", view);
    return () => {
      map.off("move", view);
    };
  }, [map]);

  // Measurement tools (distance / area) drawn in their own GeoJSON source.
  useEffect(() => {
    if (!map || mode === "none") return;
    const click = (e: MapMouseEvent) => setPoints((p) => [...p, [e.lngLat.lng, e.lngLat.lat]]);
    map.getCanvas().style.cursor = "crosshair";
    map.doubleClickZoom?.disable();
    map.on("click", click);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMode("none");
    window.addEventListener("keydown", esc);
    return () => {
      map.off("click", click);
      map.getCanvas().style.cursor = "";
      map.doubleClickZoom?.enable();
      window.removeEventListener("keydown", esc);
    };
  }, [map, mode]);

  useEffect(() => {
    if (!map?.getStyle) return;
    const coords = mode === "area" && points.length > 2 ? [...points, points[0]!] : points;
    const data: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        ...(coords.length > 1
          ? [
              {
                type: "Feature" as const,
                properties: {},
                geometry: { type: "LineString" as const, coordinates: coords },
              },
            ]
          : []),
        ...(mode === "area" && points.length > 2
          ? [
              {
                type: "Feature" as const,
                properties: {},
                geometry: { type: "Polygon" as const, coordinates: [coords] },
              },
            ]
          : []),
        ...points.map((c) => ({
          type: "Feature" as const,
          properties: {},
          geometry: { type: "Point" as const, coordinates: c },
        })),
      ],
    };
    const src = map.getSource(MEASURE_SRC) as GeoJSONSource | undefined;
    if (src) return void src.setData(data);
    if (!points.length) return;
    map.addSource(MEASURE_SRC, { type: "geojson", data });
    map.addLayer({
      id: "bc4-measure-fill",
      type: "fill",
      source: MEASURE_SRC,
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": "#2563eb", "fill-opacity": 0.12 },
    });
    map.addLayer({
      id: "bc4-measure-line",
      type: "line",
      source: MEASURE_SRC,
      filter: ["==", ["geometry-type"], "LineString"],
      paint: { "line-color": "#2563eb", "line-width": 2, "line-dasharray": [2, 1] },
    });
    map.addLayer({
      id: "bc4-measure-pt",
      type: "circle",
      source: MEASURE_SRC,
      filter: ["==", ["geometry-type"], "Point"],
      paint: {
        "circle-radius": 4,
        "circle-color": "#ffffff",
        "circle-stroke-color": "#2563eb",
        "circle-stroke-width": 2,
      },
    });
  }, [map, points, mode]);

  const startMeasure = (next: MeasureMode) => {
    setPoints([]);
    setMode((m) => (m === next ? "none" : next));
  };

  const hits = useMemo(
    () => searchNetwork(query, props.sitesFeatures ?? [], props.cellsFeatures ?? []),
    [query, props.sitesFeatures, props.cellsFeatures],
  );
  const zoom = liveZoom ?? status?.zoom ?? 11;
  const scale = scaleBar(zoom, centerLat);
  const fmt = (n: number | undefined) => (n == null ? "—" : n.toLocaleString(locale));

  const setTechnos = (values: string[]) =>
    onSetTechnos
      ? onSetTechnos(toggleWithin(filters.technos, values, TECHNO_CODES))
      : values.forEach(onToggleTechno);
  const setBand = (code: string) =>
    onSetBands ? onSetBands(toggleWithin(filters.bands, [code], BAND_CODES)) : onToggleBand(code);
  const measureValue =
    mode === "distance"
      ? formatDistance(pathLength(points))
      : mode === "area"
        ? formatArea(polygonArea(points))
        : "";

  const railBtn = (on = false) =>
    `flex ${compact ? "h-7 w-7" : "h-8 w-8"} shrink-0 items-center justify-center rounded-lg transition ${on ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"}`;

  // MAP UI V1 — floating compact legend: technology, band colours and symbols
  // only. The "site colour = operator" row is removed by design.
  const legend = (
    <div className={compact ? "space-y-1.5 text-[10px]" : "flex gap-4 text-[10px]"}>
      <LegendRow>
        <Swatch
          color={NR_COLOR}
          label="5G NR"
          active={isActive(filters.technos, ["5G"])}
          onClick={() => setTechnos(["5G"])}
        />
        <Swatch
          color={LTE_COLOR}
          label="4G LTE"
          active={isActive(filters.technos, ["4G", "LTE"])}
          onClick={() => setTechnos(["4G", "LTE"])}
        />
      </LegendRow>
      <LegendRow>
        {NETWORK_BANDS.map((b) => (
          <Swatch
            key={b.key}
            color={bandColor(b.key)}
            label={b.key}
            hideLabel={!compact}
            active={isActive(filters.bands, [b.code])}
            onClick={() => setBand(b.code)}
          />
        ))}
      </LegendRow>
      <LegendRow>
        <button
          type="button"
          aria-pressed={enabled}
          onClick={() => onToggleEnabled(!enabled)}
          className={`inline-flex items-center gap-1 rounded px-0.5 transition hover:bg-muted ${enabled ? "" : "opacity-40 line-through"}`}
        >
          <span className="h-2.5 w-2.5 rounded-full border-2 border-card bg-muted-foreground ring-1 ring-border" />
          {t("mapWorkspace.site")}
        </button>
        <button
          type="button"
          aria-pressed={cellsEnabled}
          onClick={() => onToggleCells(!cellsEnabled)}
          disabled={!enabled}
          className={`inline-flex items-center gap-1 rounded px-0.5 transition hover:bg-muted disabled:cursor-not-allowed ${cellsEnabled && enabled ? "" : "opacity-40 line-through"}`}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
            <path d="M6 11 L1 2 A6 6 0 0 1 11 2 Z" fill="currentColor" opacity="0.5" />
          </svg>
          {t("mapWorkspace.cellSector")}
        </button>
      </LegendRow>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 z-20"
      data-testid="network-map-chrome"
    >
      {/* Left — collapsible Layers panel */}
      {showPanel ? (
        <aside
          aria-label={t("mapWorkspace.layers")}
          data-testid="map-sidebar"
          style={{ width: `min(${panelWidth}px, calc(100% - 4rem))` }}
          className={`pointer-events-auto absolute left-2 top-2 flex flex-col overflow-hidden rounded-xl ${glass} bottom-12`}
        >
          <div className="flex items-center gap-2 border-b px-2 py-1.5">
            <div role="tablist" className="flex min-w-0 flex-1 gap-1 text-xs font-semibold">
              {tabs.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  data-testid={`map-panel-tab-${id}`}
                  onClick={() => setPanelTab(id)}
                  className={`whitespace-nowrap rounded px-2 py-1 ${tab === id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                >
                  {t(
                    id === "layers"
                      ? "mapWorkspace.layers"
                      : id === "legend"
                        ? "mapWorkspace.legend"
                        : "mapWorkspace.rfTab",
                  )}
                </button>
              ))}
            </div>
            <span aria-hidden="true" className="h-5 w-px shrink-0 bg-border" />
            <button
              type="button"
              aria-label={t("mapWorkspace.collapse")}
              title={t("mapWorkspace.collapse")}
              data-testid="map-sidebar-collapse"
              onClick={() => setPanelOpen(false)}
              className="shrink-0 rounded p-1 hover:bg-muted"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2 text-[11px]">
            {/* RF host stays mounted so the selected point survives tab switches. */}
            {rfPanel && (
              <div className={tab === "rf" ? "" : "hidden"} data-testid="map-rf-panel">
                <div ref={rfPanel.setHost} className="peer" />
                <p className="hidden text-muted-foreground peer-empty:block">
                  {t("mapWorkspace.rfEmpty")}
                </p>
              </div>
            )}
            {tab === "rf" ? (
              rfPanel ? null : (
                <p className="text-muted-foreground">{t("mapWorkspace.rfEmpty")}</p>
              )
            ) : tab === "legend" ? (
              (props.layersLegend ?? (
                <p className="text-muted-foreground">{t("mapWorkspace.legendEmpty")}</p>
              ))
            ) : (
              <>
                <Section title={t("mapWorkspace.sitesAndCells")}>
                  <Check
                    label={t("mapWorkspace.sites")}
                    checked={enabled}
                    onChange={onToggleEnabled}
                  />
                  <Check
                    label={t("mapWorkspace.cellSectors")}
                    checked={cellsEnabled}
                    onChange={onToggleCells}
                    hint={cellsAvailable ? undefined : t("mapSites.cellsFromZoom")}
                  />
                  <Check
                    label={t("mapWorkspace.beams")}
                    checked={display.beams}
                    disabled={!onToggleDisplay}
                    onChange={(v) => onToggleDisplay?.("beams", v)}
                  />
                  <Check
                    label={t("mapWorkspace.labels")}
                    checked={display.labels}
                    disabled={!onToggleDisplay}
                    onChange={(v) => onToggleDisplay?.("labels", v)}
                  />
                  <BeamDisplayControls
                    display={display}
                    onSetBeamDisplay={props.onSetBeamDisplay}
                  />
                </Section>
                <Section title={t("mapWorkspace.technology")}>
                  <Check
                    label="5G NR"
                    color={NR_COLOR}
                    checked={isActive(filters.technos, ["5G"])}
                    onChange={() => setTechnos(["5G"])}
                  />
                  <Check
                    label="4G LTE"
                    color={LTE_COLOR}
                    checked={isActive(filters.technos, ["4G", "LTE"])}
                    onChange={() => setTechnos(["4G", "LTE"])}
                  />
                  {seenTechs.current.has("3G") && (
                    <Check label="3G" checked={false} disabled onChange={() => {}} />
                  )}
                </Section>
                <Section title={t("mapWorkspace.bands")}>
                  {bandList.map((b) => (
                    <Check
                      key={b.key}
                      label={b.key}
                      color={bandColor(b.key)}
                      checked={isActive(filters.bands, [b.code])}
                      onChange={() => setBand(b.code)}
                    />
                  ))}
                </Section>
                {compact && <Section title={t("mapWorkspace.legend")}>{legend}</Section>}
              </>
            )}
          </div>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t("mapWorkspace.resizeSidebar")}
            aria-valuemin={SIDEBAR_MIN_WIDTH}
            aria-valuemax={SIDEBAR_MAX_WIDTH}
            aria-valuenow={panelWidth}
            tabIndex={0}
            data-testid="map-sidebar-resize"
            className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize hover:bg-primary/30 focus-visible:bg-primary/40"
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") setPanelWidth(panelWidth - 10);
              if (event.key === "ArrowRight") setPanelWidth(panelWidth + 10);
            }}
            onPointerDown={(event) => {
              event.preventDefault();
              const startX = event.clientX;
              const startWidth = panelWidth;
              const move = (e: PointerEvent) => setPanelWidth(startWidth + e.clientX - startX);
              const up = () => {
                window.removeEventListener("pointermove", move);
                window.removeEventListener("pointerup", up);
                window.dispatchEvent(new CustomEvent("bc4:workspace-resize"));
              };
              window.addEventListener("pointermove", move);
              window.addEventListener("pointerup", up);
            }}
          />
        </aside>
      ) : (
        /* MAP UI V1 — collapsed sidebar keeps a compact vertical icon rail;
           each icon reopens the panel, filters keep their values. */
        <div
          role="toolbar"
          aria-orientation="vertical"
          aria-label={t("mapWorkspace.layers")}
          className={`pointer-events-auto absolute left-2 top-2 flex flex-col gap-1 rounded-xl p-1 ${glass}`}
        >
          <button
            type="button"
            className={railBtn()}
            aria-label={t("mapWorkspace.expandLayers")}
            onClick={() => setPanelOpen(true)}
          >
            <Layers className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={railBtn()}
            aria-label={t("mapWorkspace.moreFilters")}
            onClick={() => setPanelOpen(true)}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={railBtn()}
            aria-label={t("mapWorkspace.legend")}
            onClick={() => {
              setPanelTab("legend");
              setPanelOpen(true);
            }}
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={railBtn()}
            aria-label={t("mapWorkspace.search")}
            onClick={() => {
              if (compact) setSearchOpen(true);
              searchInputRef.current?.focus();
            }}
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top-right — floating search */}
      {(!compact || searchOpen) && (
        <div
          className={`pointer-events-auto absolute top-2 ${compact ? "left-11 right-12" : "right-12 w-[min(300px,calc(100%-22rem))]"}`}
        >
          <label className={`flex h-10 items-center gap-2 rounded-xl px-3 ${glass}`}>
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("mapWorkspace.searchPlaceholder")}
              aria-label={t("mapWorkspace.search")}
              className="min-w-0 flex-1 bg-transparent text-[11px] outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button
                type="button"
                aria-label={t("mapWorkspace.clearSearch")}
                onClick={() => setQuery("")}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </label>
          {query.trim() && (
            <ul role="listbox" className={`mt-1 max-h-72 overflow-auto rounded-xl p-1 ${glass}`}>
              {hits.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => {
                      map?.flyTo({
                        center: h.center,
                        zoom: Math.max(map.getZoom(), h.kind === "coords" ? 14 : 15),
                      });
                      setQuery("");
                      setSearchOpen(false);
                    }}
                    className="flex w-full flex-col rounded-lg px-2 py-1.5 text-left text-[11px] hover:bg-muted"
                  >
                    <span className="font-semibold">
                      {h.kind === "coords"
                        ? t("mapWorkspace.goToCoordinates", { v: h.title })
                        : h.title}
                    </span>
                    {h.subtitle && (
                      <span className="text-[10px] text-muted-foreground">{h.subtitle}</span>
                    )}
                  </button>
                </li>
              ))}
              {!hits.length && (
                <li className="px-2 py-1.5 text-[11px] text-muted-foreground">
                  {t("mapWorkspace.searchNoResult")}
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      {/* Right — vertical map tools */}
      <div
        className={`pointer-events-auto absolute right-2 top-2 flex max-h-[calc(100%-3.5rem)] flex-col gap-0.5 overflow-y-auto rounded-xl p-1 ${glass}`}
        role="toolbar"
        aria-orientation="vertical"
        aria-label={t("mapWorkspace.tools")}
      >
        {compact && (
          <button
            type="button"
            className={railBtn(searchOpen)}
            aria-label={t("mapWorkspace.search")}
            onClick={() => setSearchOpen((v) => !v)}
          >
            <Search className="h-4 w-4" />
          </button>
        )}
        {props.onOpenNewTab && (
          <Button
            variant="ghost"
            size="icon"
            className={railBtn()}
            aria-label={t("panel.openMapTab")}
            title={t("panel.openMapTab")}
            data-testid="metric-map-open-tab-button"
            onClick={props.onOpenNewTab}
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
        )}
        {/* 1.162.1 — no full-screen / restore button on maps (owner decision). */}
        <button
          type="button"
          className={railBtn(settingsOpen)}
          aria-label={t("mapWorkspace.mapSettings")}
          title={t("mapWorkspace.mapSettings")}
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((value) => !value)}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={railBtn()}
          aria-label={t("mapWorkspace.zoomIn")}
          onClick={() => map?.zoomIn()}
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={railBtn()}
          aria-label={t("mapWorkspace.zoomOut")}
          onClick={() => map?.zoomOut()}
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={railBtn()}
          aria-label={t("mapWorkspace.centerRoute")}
          title={t("mapWorkspace.centerRoute")}
          onClick={props.onRecenter}
        >
          <LocateFixed className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={railBtn(mode === "distance")}
          aria-pressed={mode === "distance"}
          aria-label={t("mapWorkspace.distance")}
          onClick={() => startMeasure("distance")}
        >
          <Ruler className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={railBtn(mode === "area")}
          aria-pressed={mode === "area"}
          aria-label={t("mapWorkspace.area")}
          onClick={() => startMeasure("area")}
        >
          <Spline className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={railBtn(basemapOpen)}
          aria-expanded={basemapOpen}
          aria-label={t("mapWorkspace.basemap")}
          onClick={() => setBasemapOpen((v) => !v)}
        >
          <Layers className="h-4 w-4" />
        </button>
      </div>

      {settingsOpen && (
        <div
          role="dialog"
          aria-label={t("mapWorkspace.mapSettings")}
          className={`pointer-events-auto absolute right-11 top-2 max-h-[calc(100%-3.5rem)] w-56 max-w-[calc(100%-3.5rem)] overflow-y-auto rounded-lg p-3 ${glass}`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <strong className="text-xs">{t("mapWorkspace.mapSettings")}</strong>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label={t("mapWorkspace.closeSettings")}
              onClick={() => setSettingsOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full text-xs"
            disabled={props.fullscreen || !props.onToggleWide}
            aria-pressed={props.wide ?? false}
            onClick={props.onToggleWide}
          >
            <ArrowLeftRight className="h-4 w-4" />
            {t(props.wide ? "mapWorkspace.restoreWidth" : "mapWorkspace.increaseWidth")}
          </Button>
          {props.onMapHeightChange && (
            <div className="mt-2 border-t border-border/60 pt-2">
              <p className="mb-1.5 text-[11px] font-semibold">{t("mapWorkspace.mapHeight")}</p>
              <div
                className="grid grid-cols-2 gap-1"
                role="radiogroup"
                aria-label={t("mapWorkspace.mapHeight")}
              >
                {MAP_HEIGHT_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={(props.mapHeight ?? "default") === option}
                    onClick={() => props.onMapHeightChange?.(option)}
                    className={`rounded-md border px-2 py-1 text-[11px] transition ${
                      (props.mapHeight ?? "default") === option
                        ? "border-primary bg-primary/10 font-semibold"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    {t(`mapWorkspace.mapHeightOption.${option}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Basemap selector — 2 × 2 grid opened from the rail Layers button */}
      {basemapOpen && (
        <div
          role="radiogroup"
          aria-label={t("mapWorkspace.basemap")}
          className={`pointer-events-auto absolute right-11 w-56 max-w-[calc(100%-3.5rem)] rounded-xl p-2 ${glass}`}
          style={{ top: compact ? 56 : 300 }}
        >
          <p className="mb-1.5 px-1 text-[11px] font-semibold">{t("mapWorkspace.basemap")}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {BASEMAPS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={basemap === id}
                onClick={() => chooseBasemap(id)}
                className={`overflow-hidden rounded-lg border-2 text-left text-[10px] font-semibold transition ${basemap === id ? "border-primary" : "border-transparent hover:border-border"}`}
              >
                <img
                  src={BASEMAP_PREVIEW[id].src}
                  alt=""
                  loading="lazy"
                  className="h-14 w-full object-cover"
                  style={
                    BASEMAP_PREVIEW[id].filter ? { filter: BASEMAP_PREVIEW[id].filter } : undefined
                  }
                />
                <span className="block px-1.5 py-1">{t(`mapWorkspace.basemaps.${id}`)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Measurement read-out */}
      {mode !== "none" && (
        <div
          className={`pointer-events-auto absolute left-1/2 top-16 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1.5 text-[11px] ${glass}`}
          role="status"
        >
          <Ruler className="h-3.5 w-3.5 text-primary" />
          <strong className="tabular-nums">
            {points.length ? measureValue : t("mapWorkspace.measureHint")}
          </strong>
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => setPoints([])}
          >
            {t("mapWorkspace.clearMeasure")}
          </button>
          <button
            type="button"
            aria-label={t("mapWorkspace.select")}
            onClick={() => setMode("none")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top — interactive legend: click an item to show/hide it. */}
      {!compact && (
        <div
          className="pointer-events-none absolute top-3 flex justify-center"
          style={{ left: showPanel ? 248 : 64, right: 380 }}
        >
          <div
            data-testid="map-workspace-legend"
            className={`pointer-events-auto rounded-xl px-3 py-2 ${glass}`}
            aria-label={t("mapWorkspace.legend")}
          >
            {legend}
          </div>
        </div>
      )}

      {/* Bottom — status bar centred horizontally, state dot at the right. */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 flex max-w-[calc(100%-7rem)] -translate-x-1/2 items-end justify-center">
        <div
          data-testid="map-workspace-statusbar"
          className={`pointer-events-auto flex min-w-0 max-w-full items-center gap-2.5 overflow-x-auto whitespace-nowrap rounded-xl px-2.5 py-0.5 text-[11px] ${glass}`}
        >
          <Stat value={fmt(status?.n_sites)} label={t("mapWorkspace.visibleSites")} />
          <Stat value={fmt(status?.n_cells)} label={t("mapWorkspace.visibleCells")} />
          <span className="tabular-nums">
            <span className="text-muted-foreground">Z </span>
            <strong className="text-sm">{zoom.toFixed(1)}</strong>
          </span>
          <Stat value={scale.label} label={t("mapWorkspace.statusDistance")} />
        </div>
      </div>
      <div
        className={`pointer-events-auto absolute bottom-3 right-3 flex items-center rounded-xl px-2.5 py-1 ${glass}`}
      >
        {/* MAP UI V1 — the measure/recenter tools live only in the right
            rail; the duplicated Tools dropdown is removed. */}
        <span
          className={`h-2 w-2 rounded-full ${status?.loading ? "animate-pulse bg-primary" : status?.error ? "bg-destructive" : "bg-muted-foreground/40"}`}
          title={
            status?.error ?? (status?.loading ? t("mapSites.loading") : t("mapWorkspace.ready"))
          }
        />
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="mb-1 flex w-full items-center justify-between font-semibold"
      >
        {title}
        <ChevronDown className={`h-3 w-3 transition ${open ? "" : "-rotate-90"}`} />
      </button>
      {open && <div className="space-y-0.5 pl-1">{children}</div>}
    </section>
  );
}

function Check({
  label,
  checked,
  onChange,
  disabled,
  color,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  color?: string;
  hint?: string | undefined;
}) {
  return (
    <label
      className={`flex items-center gap-2 rounded px-1 py-0.5 ${disabled ? "opacity-50" : "cursor-pointer hover:bg-muted"}`}
      title={hint}
    >
      <input
        type="checkbox"
        className="h-3.5 w-3.5 accent-primary"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {color && <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />}
      <span className="flex-1">{label}</span>
    </label>
  );
}

function MenuCheck({
  label,
  checked,
  onClick,
  color,
}: {
  label: string;
  checked: boolean;
  onClick: () => void;
  color?: string;
}) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] hover:bg-muted"
    >
      {color && <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />}
      <span className="flex-1">{label}</span>
      <span aria-hidden className="text-primary">
        {checked ? "✓" : ""}
      </span>
    </button>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <span className="flex items-baseline gap-1 leading-none">
      <strong className="text-sm tabular-nums">{value}</strong>
      <span className="text-[10px] text-muted-foreground">: {label}</span>
    </span>
  );
}

function LegendRow({ children }: { children: ReactNode }) {
  return (
    <div>
      <div className="flex flex-wrap gap-x-2 gap-y-0.5">{children}</div>
    </div>
  );
}

function Swatch({
  color,
  label,
  round,
  hideLabel,
  active = true,
  onClick,
}: {
  color: string;
  label: string;
  round?: boolean;
  hideLabel?: boolean;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1 rounded px-0.5 transition hover:bg-muted ${active ? "" : "opacity-30"}`}
    >
      <span
        className={`h-2.5 w-2.5 ${round ? "rounded-full" : "rounded-sm"}`}
        style={{ background: color }}
      />
      {!hideLabel && <span className={active ? "" : "line-through"}>{label}</span>}
    </button>
  );
}
