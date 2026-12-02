import { rfProtocolColors } from "@/theme/rf-timeline";
import { useTranslation } from "react-i18next";
import { flowEndpoint, flowLifelines, lifelinePosition } from "./call-flow-lanes";
import { revealRow } from "./reveal-row";
import { followMessage, FULL_CAPTURE_S, useTimeWindow, type TimeWindow } from "./time-window";
import { TimeNavigator } from "./TimeNavigator";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { emptyCursor, eventMessage, type TimelineCursorState } from "./cursor";
import {
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { useQuery } from "@tanstack/react-query";
import type { ECharts } from "echarts";
import type { Map as MlMap, GeoJSONSource } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import {
  getAllSignalingEvents,
  getSignaling,
  getAllSignalingRows,
  getMetricRadioSeries,
  getMetricSeries,
  getProject,
} from "@/lib/api/client";
import {
  type RfEvent,
  type SignalingTimeline,
  type SignalingPoints,
  type SignalingLine,
} from "@/lib/api/signaling";
import { useCaptureContext, setCaptureContext } from "@/lib/capture-context";
import { MapLegendList, MapLegendRow, MapLegendSection } from "@/features/kpi/map-legend";
import { rsrpPositionsFrom } from "@/features/kpi/drive-rsrp";
import { resolveNetworkMapCenter } from "@/features/map/map-center";
import { selectSignalingCapture } from "./capture-selection";
import { usePointSync } from "@/features/kpi/point-sync";

import { Group, Panel, Separator } from "react-resizable-panels";
import type { Layout, PanelImperativeHandle } from "react-resizable-panels";
import {
  Activity,
  ActivitySquare,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CircleX,
  Clock,
  Columns3,
  Download,
  Eye,
  FilterX,
  Gauge,
  LogIn,
  LogOut,
  MapPin,
  MapPinOff,
  Maximize,
  Minimize,
  Plus,
  RadioTower,
  Search,
  SlidersHorizontal,
  X,
  ListTree,
  LineChart,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MetricsCatalogSidebar } from "@/features/kpi/MetricsCatalogSidebar";
import { metricsCatalogQuery } from "@/lib/analytics-bootstrap";
import { DecoderTree } from "./DecoderTree";
import { provenStates } from "./state-evidence";
import {
  COLUMNS,
  COLUMNS_STORAGE_KEY,
  MANDATORY_COLS,
  addMetricColumn,
  defaultColumns,
  isMetricCol,
  messageInfo,
  metricColId,
  metricSelector,
  moveColumn,
  pageItems,
  parseColumns,
  radioAt,
  radioOwners,
  removeMetricColumn,
  rrcStateAt,
  messageProvesConnected,
  toggleColumn,
  visibleColumns,
  knownOrder,
  type ColKey,
  type ColumnConfig,
  type MessageInfo,
  type MetricCol,
} from "./message-columns";
import { isAllowedNetworkEvent } from "./network-events";
import {
  filterMessageRows,
  messageTypes,
  messagePage,
  messageRowsCsv,
  ALL_MESSAGE_FILTERS,
  parseMessageFilter,
  selectionForMessageFilter,
  type MessageFilterState,
  type MessageSelection,
} from "./message-filter";
import { MessageFilterPopover } from "./MessageFilterPopover";
import { MessageColorPopover } from "./MessageColorPopover";
import { messageRowColor, parseMessageColoring, type MessageColoring } from "./message-coloring";
import { HeaderColumnFilter } from "./HeaderColumnFilter";
import "./signaling.css";

const RfTimeline = lazy(() =>
  import("./RfTimeline").then(({ RfTimeline }) => ({ default: RfTimeline })),
);
const EventRibbon = lazy(() =>
  import("./EventRibbon").then(({ EventRibbon }) => ({ default: EventRibbon })),
);
const KpiMapOSM = lazy(() =>
  import("@/features/kpi/KpiMapOSM").then(({ KpiMapOSM }) => ({ default: KpiMapOSM })),
);
type SelectedDrivePoint = import("@/features/kpi/DriveRsrpLayer").SelectedDrivePoint;

const DriveRsrpLayer = lazy(() =>
  import("@/features/kpi/DriveRsrpLayer").then(({ DriveRsrpLayer }) => ({
    default: DriveRsrpLayer,
  })),
);
const SignalingFilters = lazy(() =>
  import("./SignalingFilters").then(({ SignalingFilters }) => ({ default: SignalingFilters })),
);
const SignalingMetricsSection = lazy(() =>
  import("./SignalingMetricsSection").then(({ SignalingMetricsSection }) => ({
    default: SignalingMetricsSection,
  })),
);

const layers = ["RRC LTE", "RRC NR", "NAS", "Événements Nemo", "MAC-RACH"];
const colors = layers.map((layer) => rfProtocolColors[layer]!);
/** Grey of the plotted GPS route line. */
const ROUTE_COLOR = "#64748b";
const shown = (value: unknown) => (value === null || value === undefined ? "—" : String(value));

// V10 column catalog lives in message-columns.ts (catalog, persistence, Info/RRC/radio rules).

// 1.61.0 — Badges couleur par couche. Spec §5 : RRC LTE bleu, RRC NR
// violet, NAS orange, Événements Nemo cyan, MAC-RACH vert. Mapping sur
// les slugs servis par le back (layer) et sur les étiquettes françaises
// (protocol) pour compat avec les lignes anciennes.
const LAYER_BADGE: Record<string, { label: string; className: string }> = {
  "RRC LTE": {
    label: "RRC LTE",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200",
  },
  "RRC NR": {
    label: "RRC NR",
    className: "bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200",
  },
  NAS: {
    label: "NAS",
    className: "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200",
  },
  "Événements Nemo": {
    label: "Nemo",
    className: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/50 dark:text-cyan-200",
  },
  "MAC-RACH": {
    label: "MAC-RACH",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200",
  },
};
function layerBadge(protocol: string | null | undefined) {
  if (!protocol) return <span className="text-muted-foreground">—</span>;
  const b = LAYER_BADGE[protocol];
  if (!b) return <span>{protocol}</span>;
  return (
    <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${b.className}`}>
      {b.label}
    </span>
  );
}

// 1.55.0 — Directional badge. Spec §5 : UL = ↑ vert, DL = ↓ bleu, inconnu = —.
// Jamais déduire du nom du message : on lit uniquement row.direction retourné
// par le back. null/undefined → — (pas d'inversion ni d'invention).
function directionBadge(direction: string | null | undefined) {
  if (direction === "UL")
    return (
      <span className="sig-direction inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
        <ArrowUp size={12} aria-hidden="true" />
        UL
      </span>
    );
  if (direction === "DL")
    return (
      <span className="sig-direction inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
        <ArrowDown size={12} aria-hidden="true" />
        DL
      </span>
    );
  return <span className="text-muted-foreground">—</span>;
}

// 1.56.0 (V3 LOT 3) — « Détails » tab. Reprend tout ce qui était affiché
// au-dessus du payload en 1.55.0 (ECGI, PCI, eNB/gNB, Secteur, GPS, radio
// context + sources et limites). Zéro nouveau fetch — tout vient des
// queries déjà faites par SignalingPage.
type SelectedLike = {
  protocol?: string | undefined;
  direction?: string | null | undefined;
  ecgi?: string | null | undefined;
  pci?: number | null | undefined;
  size_bytes?: number | null | undefined;
  t_rel_s?: number | null | undefined;
};
type RadioVal = {
  value: number | null;
  unit: string;
  source: string;
  seq: number | null;
  seq_gap: number | null;
  time_gap_s?: number | null | undefined;
  temporal_relation?: string | undefined;
  reason?: string | null | undefined;
};
type ContextQuery = {
  isPending: boolean;
  isError: boolean;
  data?:
    | {
        ecgi?: string | null;
        enb_gnb_id?: string | null;
        sector?: string | null;
        identity_reason?: string;
        radio?: Record<string, RadioVal>;
      }
    | undefined;
  refetch: () => unknown;
};
function DetailsPanel({
  selected,
  seq,
  context,
  position,
  pointsData,
  detailsResultId,
  treeSource,
  treeRouteGap,
}: {
  selected: SelectedLike | undefined;
  seq: number;
  context: ContextQuery;
  position?:
    | { lat: number | null; lng: number | null; gps_seq: number | null; seq_gap: number | null }
    | undefined;
  pointsData: unknown;
  detailsResultId?: string | undefined;
  treeSource?: string | undefined;
  treeRouteGap?: string | undefined;
}) {
  return (
    <div className="space-y-3 text-xs" data-testid="inspector-details">
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-3">
        {Object.entries({
          seq,
          Temps: `${timeShown(selected?.t_rel_s)} s`,
          Direction: shown(selected?.direction),
          Couche: shown(selected?.protocol),
          ECGI: context.data?.ecgi ?? selected?.ecgi,
          "PCI message": selected?.pci,
          "Taille (octets)": selected?.size_bytes,
          "eNB/gNB": context.data?.enb_gnb_id,
          Secteur: context.data?.sector,
          "GPS précédent":
            position?.lat != null && position?.lng != null
              ? `${position.lat}, ${position.lng}`
              : null,
        }).map(([k, v]) => (
          <div key={k}>
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="break-all font-mono">{shown(v)}</dd>
          </div>
        ))}
      </dl>
      {context.isPending && <p role="status">Chargement du contexte radio…</p>}
      {context.isError && (
        <p role="alert">
          Contexte radio indisponible.{" "}
          <button onClick={() => void context.refetch()}>Réessayer</button>
        </p>
      )}
      {pointsData != null && (position?.lat == null || position?.lng == null) && (
        <p role="status">Aucune position GPS prouvée pour ce message.</p>
      )}
      {position?.lat != null && position?.lng != null && (
        <p className="text-muted-foreground">
          GPS précédent · seq {shown(position.gps_seq)} · Δseq {shown(position.seq_gap)}. Position
          exacte du message non prouvée ; repère pointillé sur la carte.
        </p>
      )}
      <h3 className="border-t pt-2 font-semibold">Contexte radio précédent</h3>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        {Object.entries(context.data?.radio ?? {}).map(([name, v]) => (
          <div key={name} title={v.reason ?? `${v.source}, seq ${shown(v.seq)}`}>
            <span className="text-muted-foreground">
              {name === "pci"
                ? "PCI précédent"
                : name === "band"
                  ? "Bande"
                  : name === "speed"
                    ? "Vitesse"
                    : name === "bler_mac"
                      ? "BLER MAC"
                      : name.toUpperCase()}
            </span>
            <div>
              {radioShown(v.value, v.unit)} {v.unit}
            </div>
            <small>
              Δseq : {shown(v.seq_gap)} · Δt : {timeShown(v.time_gap_s)}
              {v.time_gap_s == null ? "" : " s"}
            </small>
            <div className="text-xs text-muted-foreground">
              {v.temporal_relation === "same_timestamp"
                ? "Précédente en séquence · même horodatage"
                : v.seq == null
                  ? "Aucune mesure précédente"
                  : "Mesure précédente"}
            </div>
            <div className="truncate text-[10px] text-muted-foreground" title={v.source}>
              Source : {v.source}
            </div>
          </div>
        ))}
      </div>
      <details className="max-h-24 overflow-auto border-t pt-1 text-muted-foreground">
        <summary>Sources et limites</summary>
        <p>{treeSource}</p>
        <p>{treeRouteGap}</p>
        <p>{context.data?.identity_reason}</p>
        <p>result_id : {detailsResultId}</p>
      </details>
    </div>
  );
}

// 1.57.0 (V3 LOT 4) — Call Flow réel. Appartenance prouvée via
// row.procedure_ids + /signaling?procedure=<id>. Aucune proximité
// temporelle utilisée. Spec §11.5 : « Afficher les messages de sa
// procédure lorsque l'appartenance est prouvée. Sinon, afficher une
// fenêtre chronologique bornée autour du message, clairement identifiée
// comme telle. » Ici j'affiche l'appartenance stricte ; la fenêtre
// chronologique reste accessible via la liste principale et sera
// ajoutée explicitement si demandé (pas d'invention).
/** Messages drawn on each side of the selected one in the chronological ladder. */
const CALLFLOW_NEARBY = 12;
type CallFlowRow = {
  seq: number;
  t_rel_s: number | null;
  direction: string | null;
  layer?: string | undefined;
  protocol?: string | undefined;
  message_name: string;
  size_bytes: number | null;
  technology?: string | null | undefined;
  pci?: number | null | undefined;
};

function CallFlowPanel({
  projectId,
  captureId,
  selected,
  procedures,
  onSelect,
  seq,
  nearby,
}: {
  projectId: string;
  captureId: string | undefined;
  selected:
    | {
        procedure_ids?: string[];
        technology?: string | null;
      }
    | undefined;
  procedures: {
    id: string;
    type: string;
    technology: string | null;
    duration_ms: number | null;
    outcome: string;
    cause: string | null;
    seq_start: number;
    seq_end: number | null;
  }[];
  onSelect: (seq: number) => void;
  seq: number;
  /** Rows of the list page on screen: used for the chronological ladder shown
   * when the selected message belongs to no proven procedure. */
  nearby?: CallFlowRow[] | undefined;
}) {
  const { t } = useTranslation();
  const procedureId = selected?.procedure_ids?.[0] ?? null;
  const procedure = procedures.find((p) => p.id === procedureId) ?? null;
  const technology = selected?.technology ?? procedure?.technology ?? null;
  const peerLabel = technology === "NR" ? "gNB" : technology === "LTE" ? "eNB" : "Réseau";

  const callFlow = useQuery({
    queryKey: ["signaling-callflow", projectId, captureId, procedureId],
    enabled: !!captureId && !!procedureId,
    queryFn: ({ signal }) =>
      getSignaling(
        projectId,
        "rows",
        { capture_id: captureId, procedure: procedureId!, size: 500 },
        signal,
      ),
  });

  if (!procedureId) {
    // No proven procedure: draw the real UL/DL messages listed around this one,
    // in list order, and say plainly that it is not a procedure.
    const directed = (nearby ?? [])
      .filter((row) => row.direction === "UL" || row.direction === "DL")
      .sort((a, b) => a.seq - b.seq);
    const at = directed.findIndex((row) => row.seq === seq);
    const around =
      at < 0 ? [] : directed.slice(Math.max(0, at - CALLFLOW_NEARBY), at + CALLFLOW_NEARBY + 1);
    if (around.length > 1) {
      return (
        <div className="space-y-2 text-xs" data-testid="callflow-nearby">
          <header className="flex flex-wrap items-center gap-2 border-b pb-2">
            <span className="font-semibold">{t("sigCallFlow.nearbyTitle", { seq })}</span>
            <span className="text-muted-foreground">
              UE ↔ {peerLabel} · {t("sigCallFlow.nearbyCount", { n: around.length })}
            </span>
          </header>
          <CallFlowLadder rows={around} seq={seq} onSelect={onSelect} />
          <footer className="border-t pt-2 text-[10px] text-muted-foreground">
            {t("sigCallFlow.nearbyNote")}
          </footer>
        </div>
      );
    }
    return (
      <div className="rounded bg-muted p-3 text-xs" data-testid="callflow-no-procedure">
        <strong>Pas de procédure prouvée pour ce message.</strong>
        <p className="mt-1 text-muted-foreground">
          Spec §11.5 : seule l'appartenance prouvée via `procedure_ids` est acceptée. Pour explorer
          la chronologie autour du message, utiliser la liste principale (brosse timeline, filtres).
        </p>
      </div>
    );
  }
  if (callFlow.isPending) return <p role="status">Chargement du Call Flow…</p>;
  if (callFlow.isError)
    return (
      <p role="alert">
        Call Flow indisponible. <button onClick={() => void callFlow.refetch()}>Réessayer</button>
      </p>
    );
  const rows = (callFlow.data?.rows ?? []).slice().sort((a, b) => a.seq - b.seq);
  if (!rows.length)
    return (
      <p role="status" className="rounded bg-muted p-3 text-xs">
        Aucun message prouvé pour cette procédure.
      </p>
    );

  const outcomeBadge = (outcome: string) => {
    const map: Record<string, { label: string; className: string }> = {
      ok: { label: "Normal", className: "bg-emerald-100 text-emerald-800" },
      fail: { label: "Échec", className: "bg-red-100 text-red-800" },
      incomplete: { label: "Incomplet", className: "bg-amber-100 text-amber-800" },
    };
    const b = map[outcome] ?? { label: outcome, className: "bg-muted" };
    return (
      <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${b.className}`}>
        {b.label}
      </span>
    );
  };

  return (
    <div className="space-y-2 text-xs" data-testid="callflow-panel">
      <header className="flex flex-wrap items-center gap-2 border-b pb-2">
        <span className="font-semibold">{procedure?.type ?? "Procédure"}</span>
        <span className="text-muted-foreground">
          UE ↔ {peerLabel} · seq {procedure?.seq_start}
          {procedure?.seq_end ? ` → ${procedure.seq_end}` : ""}
        </span>
        {procedure && outcomeBadge(procedure.outcome)}
        {procedure?.duration_ms != null && (
          <span className="text-muted-foreground">durée {procedure.duration_ms.toFixed(1)} ms</span>
        )}
        {procedure?.cause && (
          <span className="text-red-600" title={procedure.cause}>
            cause: {procedure.cause}
          </span>
        )}
      </header>
      <CallFlowLadder rows={rows} seq={seq} onSelect={onSelect} />
      <footer className="border-t pt-2 text-[10px] text-muted-foreground">
        Appartenance prouvée via `procedure_ids` servi par /signaling. Les délais Δt sont calculés
        depuis `t_rel_s` back ; aucun délai inventé.
      </footer>
    </div>
  );
}

/** Ladder: the UE lifeline, then one lifeline per node the listed messages are
 * exchanged with (each LTE / NR cell by PCI, MME, AMF), and one arrow per
 * message between the UE and its node. */
function CallFlowLadder({
  rows,
  seq,
  onSelect,
}: {
  rows: CallFlowRow[];
  seq: number;
  onSelect: (seq: number) => void;
}) {
  const nodes = flowLifelines(rows);
  const count = nodes.length + 1;
  const positions = Array.from({ length: count }, (_, index) => lifelinePosition(index, count));
  const ladder = useRef<HTMLDivElement>(null);
  const firstSeq = rows[0]?.seq;
  // Centre the selected message inside the Call Flow's own scroll area — the
  // nearest ancestor that really scrolls — once the rows are laid out. Never
  // scrolls the workspace or the page.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const element = ladder.current?.querySelector<HTMLElement>(".sig-flow-row.is-selected");
      if (!element) return;
      let scroller = ladder.current?.parentElement ?? null;
      while (scroller) {
        const overflow = getComputedStyle(scroller).overflowY;
        if (
          (overflow === "auto" || overflow === "scroll") &&
          scroller.scrollHeight > scroller.clientHeight
        )
          break;
        if (scroller.classList.contains("sig-inspector-split")) return;
        scroller = scroller.parentElement;
      }
      if (!scroller) return;
      const box = element.getBoundingClientRect();
      const view = scroller.getBoundingClientRect();
      scroller.scrollTop += box.top - view.top - (view.height - box.height) / 2;
    });
    return () => cancelAnimationFrame(frame);
  }, [seq, rows.length, firstSeq]);
  return (
    <div
      ref={ladder}
      className="sig-flow"
      data-testid="callflow-ladder"
      data-lifelines={count}
      style={count > 3 ? { minWidth: 76 + count * 120 } : undefined}
    >
      <div className="sig-flow-head">
        <span />
        <span>
          {["UE", ...nodes.map((node) => node.label)].map((label, index) => (
            <b
              key={label}
              data-edge={index === 0 ? "first" : index === count - 1 ? "last" : "mid"}
              style={{ left: `${positions[index]}%` }}
            >
              {label}
            </b>
          ))}
        </span>
      </div>
      {rows.map((row, index) => {
        const previous = index > 0 ? rows[index - 1] : null;
        const dt =
          previous && previous.t_rel_s != null && row.t_rel_s != null
            ? (row.t_rel_s - previous.t_rel_s) * 1000
            : null;
        const node = flowEndpoint(row);
        const target = nodes.findIndex((candidate) => candidate.key === node.key) + 1;
        return (
          <CallFlowArrow
            key={row.seq}
            row={row}
            peerLabel={node.label}
            reach={positions[Math.max(1, target)] ?? 100}
            lifelines={positions}
            dtMs={dt}
            selected={row.seq === seq}
            onSelect={onSelect}
          />
        );
      })}
    </div>
  );
}

function CallFlowArrow({
  row,
  peerLabel,
  reach,
  lifelines,
  dtMs,
  selected,
  onSelect,
}: {
  row: CallFlowRow;
  peerLabel: string;
  /** Position (%) of the lifeline this message reaches from the UE. */
  reach: number;
  /** Positions (%) of every lifeline, the UE first. */
  lifelines: number[];
  dtMs: number | null;
  selected: boolean;
  onSelect: (seq: number) => void;
}) {
  const dir = row.direction;
  const isUL = dir === "UL";
  const isDL = dir === "DL";
  const from = isUL ? "UE" : isDL ? peerLabel : "";
  const to = isUL ? peerLabel : isDL ? "UE" : "";
  return (
    <button
      type="button"
      className={`sig-flow-row${selected ? " is-selected" : ""}`}
      data-dir={isUL ? "UL" : isDL ? "DL" : "none"}
      data-peer={peerLabel}
      aria-pressed={selected}
      title={from ? `${row.message_name} · ${from} → ${to}` : row.message_name}
      onClick={() => onSelect(row.seq)}
      data-testid={`callflow-arrow-${row.seq}`}
    >
      <span className="sig-flow-time">
        {row.t_rel_s != null ? `${row.t_rel_s.toFixed(3)} s` : "—"}
        {dtMs != null && <small>+{dtMs.toFixed(0)} ms</small>}
      </span>
      <span className="sig-flow-lane">
        {lifelines.map((position, index) => (
          <i
            key={index}
            className="sig-flow-life"
            data-edge={
              index === 0 ? "first" : index === lifelines.length - 1 ? "last" : "mid"
            }
            style={{ left: `${position}%` }}
            aria-hidden="true"
          />
        ))}
        <span className="sig-flow-seg" style={{ width: `${reach}%` }}>
          <span className="sig-flow-name">{row.message_name}</span>
          <span className="sig-flow-line" aria-hidden="true" />
          <span className="sig-flow-meta">
            {dir ?? "—"} #{row.seq}
            {row.protocol ? ` · ${row.protocol}` : ""}
            {row.size_bytes != null ? ` · ${row.size_bytes} B` : ""}
          </span>
        </span>
      </span>
    </button>
  );
}

type RowLike = {
  message_name: string;
  procedure_ids: string[];
};
type ProcLike = {
  id: string;
  type: string;
  duration_ms: number | null;
  outcome: string;
};
function messageCell(row: RowLike, procedures: ProcLike[]) {
  return (
    <>
      {row.message_name}
      {row.procedure_ids.map((id) => {
        const p = procedures.find((q) => q.id === id);
        return p ? (
          <div key={id} className="text-[10px] text-muted-foreground">
            {p.type} · {p.duration_ms ?? "—"} ms · {p.outcome}
          </div>
        ) : null;
      })}
    </>
  );
}
const fmtInt = (n: number) => new Intl.NumberFormat("en-US").format(n);
const fmtRadio = (n: number) => (n < 0 ? `−${Math.abs(n).toFixed(1)}` : n.toFixed(1));

const INFO_ICONS = {
  setup: LogIn,
  release: LogOut,
  scg: RadioTower,
  handover: ArrowLeftRight,
  measurement: Gauge,
  other: Activity,
} as const;
function InfoBadge({ info }: { info: MessageInfo | null }) {
  if (!info) return <span className="text-muted-foreground">—</span>;
  const Icon =
    info.role === "error" ? CircleX : info.role === "success" ? CircleCheck : INFO_ICONS[info.kind];
  return (
    <span className={`sig-info sig-info-${info.role}`} title={`${info.label} · ${info.outcome}`}>
      <Icon size={12} aria-hidden="true" />
      <span className="truncate">{info.label}</span>
    </span>
  );
}

const timeShown = (value: number | null | undefined) => (value == null ? "—" : value.toFixed(3));
const radioShown = (value: number | null | undefined, unit: string) =>
  value == null
    ? "—"
    : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: unit === "km/h" ? 1 : 2 }).format(
        value,
      );

function Timeline({
  data,
  onRange,
  selectedTime,
  timeWindow,
  duration,
}: {
  timeWindow: TimeWindow;
  duration: number;
  data: SignalingTimeline;
  selectedTime: number | null;
  onRange: (range: [number, number] | undefined) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const instance = useRef<ECharts | undefined>(undefined);
  const view = useRef({ timeWindow, duration });
  view.current = { timeWindow, duration };
  useEffect(() => {
    instance.current?.dispatchAction(
      { type: "dataZoom", startValue: timeWindow[0], endValue: timeWindow[1] },
      { silent: true },
    );
  }, [timeWindow[0], timeWindow[1]]);
  const time = useRef(selectedTime);
  time.current = selectedTime;
  const drawCursor = useCallback(() => {
    instance.current?.setOption({
      series: [
        {
          id: "selection",
          type: "line",
          data: [],
          markLine: {
            symbol: "none",
            silent: true,
            lineStyle: { color: "#dc2626", width: 2 },
            data: time.current === null ? [] : [{ xAxis: time.current }],
          },
        },
      ],
    });
  }, []);
  useEffect(drawCursor, [selectedTime, drawCursor]);
  const callback = useRef(onRange);
  callback.current = onRange;
  useEffect(() => {
    let chart: ECharts | undefined;
    let disposed = false;
    let observer: ResizeObserver | undefined;
    void import("echarts").then((e) => {
      if (disposed || !host.current) return;
      chart = e.init(host.current);
      instance.current = chart;
      chart.setOption({
        animation: false,
        tooltip: { trigger: "axis" },
        legend: { top: 0, left: "center", data: layers, textStyle: { color: "#64748b" } },
        grid: { left: 48, right: 20, top: 40, bottom: 42 },
        xAxis: {
          min: 0,
          max: view.current.duration,
          type: "value",
          name: "Temps capture (s)",
          nameLocation: "middle",
          nameGap: 26,
        },
        yAxis: { type: "value", name: "Messages" },
        dataZoom: [
          {
            type: "inside",
            xAxisIndex: 0,
            disabled: true,
            startValue: view.current.timeWindow[0],
            endValue: view.current.timeWindow[1],
          },
        ],
        brush: { xAxisIndex: 0, brushType: "lineX", toolbox: [] },
        toolbox: { show: false },
        series: layers.map((name, i) => ({
          id: name,
          name,
          type: "bar",
          stack: "protocol",
          barMaxWidth: 8,
          itemStyle: { color: colors[i] },
          data: data.buckets.map((b) => [b.t_rel_s, b.counts[name]]),
        })),
      });
      drawCursor();
      chart.on("brushEnd", (event: unknown) => {
        const area = (event as { areas?: { coordRange?: number[] }[] }).areas?.[0]?.coordRange;
        callback.current(area?.length === 2 ? [area[0]!, area[1]!] : undefined);
      });
      chart.dispatchAction({
        type: "takeGlobalCursor",
        key: "brush",
        brushOption: { brushType: "lineX" },
      });
      observer = new ResizeObserver(() => chart?.resize());
      observer.observe(host.current);
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      chart?.dispose();
      instance.current = undefined;
    };
  }, [data, drawCursor]);
  return (
    <div
      ref={host}
      className="h-full min-h-0 flex-1"
      data-testid="signaling-timeline"
      data-selected-time={selectedTime ?? undefined}
      aria-label="Histogramme temporel, glisser pour filtrer"
    />
  );
}

function SignalMap({
  data,
  events,
  onSelect,
  selectedSeq,
  projectId,
  captureId,
  projectCenter,
}: {
  data: SignalingPoints;
  events: RfEvent[];
  onSelect: (seq: number) => void;
  selectedSeq: number | undefined;
  projectId: string;
  captureId: string;
  projectCenter: [number, number];
}) {
  const [map, setMap] = useState<MlMap>();
  const ready = useCallback((m: MlMap) => setMap(m), []);
  const { t } = useTranslation();
  // The map's own legend panel (Layers → Legend) hosts the drive RSRP rows.
  const [legendHost, setLegendHost] = useState<HTMLDivElement | null>(null);
  // Per-protocol totals of the plotted event points, straight from the markers.
  const protocolTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const marker of data.markers)
      for (const [protocol, count] of Object.entries(marker.counts))
        totals.set(protocol, (totals.get(protocol) ?? 0) + count);
    return totals;
  }, [data.markers]);
  const callback = useRef(onSelect);
  callback.current = onSelect;
  // One selection per map. The RSRP layer (ring + RF Parameters card) follows
  // the signaling selection instead of keeping a second, independent point;
  // a click on an RSRP point selects that sequence for the whole map.
  const lastDriveSelection = useRef<SelectedDrivePoint | null>(null);
  const driveSelection = useMemo<SelectedDrivePoint | null>(() => {
    if (selectedSeq === undefined) return null;
    if (lastDriveSelection.current?.seq === selectedSeq) return lastDriveSelection.current;
    const point = data.points.find((candidate) => candidate.seq === selectedSeq);
    if (!point || point.lat == null || point.lng == null) return null;
    return { projectId, captureId, seq: selectedSeq, lat: point.lat, lng: point.lng };
  }, [captureId, data.points, projectId, selectedSeq]);
  const selectedSeqRef = useRef(selectedSeq);
  selectedSeqRef.current = selectedSeq;
  // A click on a signaling point wins over the RSRP point under the same click.
  const signalingClickAt = useRef(0);
  const onDriveSelection = useCallback(
    (selection: SelectedDrivePoint | null) => {
      // Echo of the selection given above, or the layer's own reset: nothing to do.
      if (!selection || selection.seq === selectedSeqRef.current) return;
      if (performance.now() - signalingClickAt.current < 300) return;
      lastDriveSelection.current = selection;
      callback.current(selection.seq);
    },
    [],
  );
  /** Positions the server already published for this capture, so an RSRP row
   * without its own GPS can still be drawn at its exact sequence. */
  const rsrpPositions = useMemo(() => rsrpPositionsFrom(data.points, data.markers), [data]);
  const eventFeatures = useMemo<FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: events.flatMap((event) => {
        const lat = event.attrs["lat"];
        const lng = event.attrs["lng"];
        if (typeof lat !== "number" || typeof lng !== "number") return [];
        return [
          {
            type: "Feature" as const,
            geometry: { type: "Point" as const, coordinates: [lng, lat] },
            properties: {
              id: event.id,
              seq: event.seq,
              type: event.type,
              color:
                event.outcome === "fail" || event.kind === "fail"
                  ? "#DC2626"
                  : event.outcome === "ok"
                    ? "#16A34A"
                    : "#F97316",
            },
          },
        ];
      }),
    }),
    [events],
  );
  useEffect(() => {
    if (!map) return;
    let disposed = false;
    const render = () => {
      if (disposed || !map.isStyleLoaded()) return;
      const features: FeatureCollection = {
        type: "FeatureCollection",
        features: data.markers
          .filter((p) => p.lat !== null && p.lng !== null)
          .map((p) => ({
            type: "Feature",
            geometry: { type: "Point", coordinates: [p.lng!, p.lat!] },
            properties: {
              seq: p.seq,
              time: timeShown(p.t_rel_s),
              protocol: p.protocol,
              color: colors[layers.indexOf(p.protocol)] ?? "#64748b",
              counts: JSON.stringify(p.counts),
            },
          })),
      };
      const route: FeatureCollection = {
        type: "FeatureCollection",
        features:
          features.features.length > 1
            ? [
                {
                  type: "Feature",
                  properties: {},
                  geometry: {
                    type: "LineString",
                    coordinates: data.markers
                      .filter((p) => p.lat !== null && p.lng !== null)
                      .map((p) => [p.lng!, p.lat!]),
                  },
                },
              ]
            : [],
      };
      const routeSource = map.getSource("signaling-route") as GeoJSONSource | undefined;
      if (routeSource) routeSource.setData(route);
      else {
        map.addSource("signaling-route", { type: "geojson", data: route });
        map.addLayer({
          id: "signaling-route-line",
          type: "line",
          source: "signaling-route",
          paint: { "line-color": ROUTE_COLOR, "line-width": 2, "line-opacity": 0.5 },
        });
      }
      const source = map.getSource("signaling") as GeoJSONSource | undefined;
      if (source) source.setData(features);
      else {
        map.addSource("signaling", { type: "geojson", data: features });
        map.addLayer({
          id: "signaling-points",
          type: "circle",
          source: "signaling",
          paint: {
            "circle-radius": 5,
            "circle-stroke-width": 1,
            "circle-stroke-color": "#fff",
            "circle-color": ["get", "color"],
          },
        });
      }
      const eventSource = map.getSource("signaling-network-events") as GeoJSONSource | undefined;
      if (eventSource) eventSource.setData(eventFeatures);
      else {
        map.addSource("signaling-network-events", { type: "geojson", data: eventFeatures });
        map.addLayer({
          id: "signaling-network-events",
          type: "circle",
          source: "signaling-network-events",
          paint: {
            "circle-radius": 7,
            "circle-color": ["get", "color"],
            "circle-stroke-width": 2,
            "circle-stroke-color": "#fff",
          },
        });
      }
    };
    if (map.isStyleLoaded()) void render();
    else map.once("load", render);
    const click = (e: import("maplibre-gl").MapMouseEvent) => {
      if (map.queryRenderedFeatures(e.point, { layers: ["signaling-network-events"] }).length)
        return;
      const f = map.queryRenderedFeatures(e.point, { layers: ["signaling-points"] })[0];
      if (!f) return;
      signalingClickAt.current = performance.now();
      callback.current(Number(f.properties["seq"]));
      void import("maplibre-gl").then((ml) => {
        if (disposed) return;
        const el = document.createElement("div");
        const counts = JSON.parse(String(f.properties["counts"])) as Record<string, number>;
        el.textContent = `${f.properties["time"]} s · ${Object.entries(counts)
          .map(([k, v]) => `${k}: ${v}`)
          .join(" · ")}`;
        new ml.Popup().setLngLat(e.lngLat).setDOMContent(el).addTo(map);
      });
    };
    const clickEvent = (e: import("maplibre-gl").MapMouseEvent) => {
      const feature = map.queryRenderedFeatures(e.point, {
        layers: ["signaling-network-events"],
      })[0];
      const event = events.find((candidate) => candidate.id === feature?.properties["id"]);
      if (!feature || !event) return;
      signalingClickAt.current = performance.now();
      callback.current(event.seq);
      void import("maplibre-gl").then((ml) => {
        if (disposed) return;
        const card = document.createElement("div");
        card.className = "grid gap-1 text-xs";
        const add = (label: string, value: unknown) => {
          if (value === null || value === undefined || value === "") return;
          const row = document.createElement("div");
          const key = document.createElement("strong");
          key.textContent = `${label}: `;
          row.append(key, document.createTextNode(String(value)));
          card.append(row);
        };
        add(
          t("timeNavigator.tooltip.type"),
          t(`timeNavigator.types.${event.type}`, { defaultValue: event.type }),
        );
        add(
          t("timeNavigator.tooltip.status"),
          event.outcome === "ok"
            ? t("timeNavigator.tooltip.success")
            : event.outcome === "fail" || event.kind === "fail"
              ? t("timeNavigator.tooltip.failure")
              : t("timeNavigator.tooltip.unknown"),
        );
        add(t("timeNavigator.tooltip.cause"), event.cause);
        add(t("timeNavigator.tooltip.sourcePci"), event.attrs["source_pci"]);
        add(t("timeNavigator.tooltip.sourceEarfcn"), event.attrs["source_earfcn"]);
        add(t("timeNavigator.tooltip.targetPci"), event.attrs["target_pci"] ?? event.attrs["pci"]);
        add(
          t("timeNavigator.tooltip.targetEarfcn"),
          event.attrs["target_earfcn"] ?? event.attrs["earfcn"],
        );
        add(t("timeNavigator.tooltip.seq"), event.seq);
        new ml.Popup().setLngLat(e.lngLat).setDOMContent(card).addTo(map);
      });
    };
    map.on("click", "signaling-points", click);
    map.on("click", "signaling-network-events", clickEvent);
    return () => {
      disposed = true;
      map.off("load", render);
      map.off("click", "signaling-points", click);
      map.off("click", "signaling-network-events", clickEvent);
    };
  }, [map, data, eventFeatures, events, t]);
  useEffect(() => {
    if (!map) return;
    let marker: import("maplibre-gl").Marker | undefined;
    let cancelled = false;
    const point = data.points.find((p) => p.seq === selectedSeq);
    if (
      point?.lat !== null &&
      point?.lat !== undefined &&
      point.lng !== null &&
      point.seq_gap === 0 &&
      point.gps_seq === point.seq
    ) {
      void import("maplibre-gl").then((ml) => {
        if (cancelled) return;
        const el = document.createElement("div");
        el.dataset["testid"] = "selected-gps";
        el.dataset["seq"] = String(selectedSeq);
        el.title = `GPS · seq ${point.gps_seq}`;
        el.style.cssText =
          "width:18px;height:18px;border:3px solid var(--signaling-cursor);border-radius:50%;pointer-events:none;background:transparent";
        marker = new ml.Marker({ element: el }).setLngLat([point.lng!, point.lat!]).addTo(map);
      });
    }
    return () => {
      cancelled = true;
      marker?.remove();
    };
  }, [map, data, selectedSeq]);
  if (data.indoor)
    return (
      <div
        role="status"
        className="flex h-full items-center justify-center rounded border bg-muted text-sm"
      >
        plan {data.floorplan_id ?? "non renseigné"}, pas de position
      </div>
    );
  // 1.65.0 — Spec §4 : « Si la position n'est pas disponible, afficher
  // une indication discrète sans inventer de point. » Au lieu d'un bloc
  // texte brut, on affiche la carte OSM centrée sur la France (centroid
  // 2.4/46.6) + bandeau en overlay. L'utilisateur voit bien la carte.
  const hasMarkers = data.markers.length > 0;
  // Paris centre, zoom 10 : reconnaissable visuellement sans inventer de
  // position par capture (spec §4). Pas de centroid France (46.6 → Atlantique
  // moyen, visuellement vide).
  const center: [number, number] = hasMarkers
    ? [data.markers[0]!.lng!, data.markers[0]!.lat!]
    : projectCenter;
  const zoom = hasMarkers ? 13 : 10;
  // 1.66.0 — key force le remount de KpiMapOSM quand le centre/zoom change.
  // Sans ça, le composant garde la position de la capture précédente car son
  // useEffect d'init a [] en deps (voir KpiMapOSM.tsx:71-122).
  const mapKey = hasMarkers
    ? `markers-${data.markers[0]!.lat!.toFixed(3)}-${data.markers[0]!.lng!.toFixed(3)}`
    : "empty";
  return (
    <div className="relative h-full min-h-0 flex-1 overflow-hidden rounded border [&>div]:h-full">
      <KpiMapOSM
        key={mapKey}
        center={center}
        zoom={zoom}
        onMapReady={ready}
        workspace
        showOperatorLegend={false}
        contextLabel="Signalisation"
        measurementStatus={null}
        nPoints={data.positioned_count}
        layersLegend={
          <div className="space-y-3">
            <MapLegendSection title={t("mapWorkspace.signalingPoints")}>
              <MapLegendList label={t("mapWorkspace.signalingPoints")}>
                {layers.map((protocol, i) => (
                  <MapLegendRow
                    key={protocol}
                    color={colors[i] ?? ""}
                    label={protocol}
                    meta={(protocolTotals.get(protocol) ?? 0).toLocaleString()}
                  />
                ))}
              </MapLegendList>
            </MapLegendSection>
            <MapLegendList className="space-y-1 border-t pt-2">
              <MapLegendRow swatch="line" color={ROUTE_COLOR} label={t("mapWorkspace.gpsRoute")} />
              <MapLegendRow
                swatch="ring"
                color="var(--signaling-cursor)"
                label={t("mapWorkspace.selectedPosition")}
              />
            </MapLegendList>
            {/* The drive RSRP classes and cell links are portalled in by the layer. */}
            <div ref={setLegendHost} />
          </div>
        }
        routeCoordinates={data.markers
          .filter((point) => point.lng !== null && point.lat !== null)
          .map((point) => [point.lng!, point.lat!])}
      >
        <DriveRsrpLayer
          map={map ?? null}
          projectId={projectId}
          activeCaptureId={captureId}
          autoFrame
          positions={rsrpPositions}
          hideControls
          legendHost={legendHost}
          externalSelection={driveSelection}
          onSelectedChange={onDriveSelection}
        />
      </KpiMapOSM>
      {!hasMarkers && (
        <span
          role="status"
          className="pointer-events-none absolute bottom-16 left-1/2 z-30 inline-block max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full bg-background/90 px-3 py-1 text-xs shadow"
        >
          Aucun GPS précédent prouvé dans cette capture
        </span>
      )}
    </div>
  );
}

/** 1.161.18 — serving-cell radio columns: LTE PCell, NR PSCell. */
const RADIO_COLUMN_CODES = [
  "cell_rsrp@lte-type-0",
  "cell_rsrq@lte-type-0",
  "cell_sinr@lte-type-0",
  "cell_rsrp@nr-type-199",
  "cell_rsrq@nr-type-199",
  "cell_sinr@nr-type-199",
];

export function SignalingPage({
  projectId,
  initialCapture,
  initialSeq,
  stateTracksV2 = false,
  embedded = false,
  persistenceId,
  syncWorkspaceId,
  onSelectedSeqChange,
}: {
  projectId: string;
  initialCapture?: string | undefined;
  initialSeq?: number | undefined;
  stateTracksV2?: boolean;
  embedded?: boolean;
  persistenceId?: string | undefined;
  syncWorkspaceId?: string | undefined;
  onSelectedSeqChange?: ((seq: number | undefined) => void) | undefined;
}) {
  const { t } = useTranslation();
  const pointSync = usePointSync();
  const workspaceStorageId = `${projectId}.${persistenceId ?? "standalone"}`;
  // v2: the embedded panel stacks the message list above the inspector, so a
  // layout stored for the former side-by-side arrangement is not reused.
  const inspectionLayoutKey = `bc4.signaling.inspection-layout.v2.${projectId}.${persistenceId ?? "standalone"}`;
  const messageFilterKey = `bc4.signaling.message-filter.v2.${workspaceStorageId}`;
  const messageColorKey = `bc4.signaling.message-colors.v1.${workspaceStorageId}`;
  const columnsStorageKey = `${COLUMNS_STORAGE_KEY}.${workspaceStorageId}`;
  const expandedStorageKey = `bc4.signaling.inspection-expanded.v1.${workspaceStorageId}`;
  const [inspectionLayout] = useState<Layout | undefined>(() => {
    if (!embedded || typeof window === "undefined") return undefined;
    try {
      const value = JSON.parse(
        window.localStorage.getItem(inspectionLayoutKey) ?? "null",
      ) as unknown;
      if (!value || typeof value !== "object") return undefined;
      const layout = value as Layout;
      return typeof layout["messages"] === "number" && typeof layout["details"] === "number"
        ? layout
        : undefined;
    } catch {
      return undefined;
    }
  });
  const projectQuery = useQuery({
    queryKey: ["project", projectId],
    queryFn: ({ signal }) => getProject(projectId, signal),
    enabled: !embedded,
    staleTime: 60_000,
  });
  const projectCenter = resolveNetworkMapCenter(projectQuery.data?.center);
  const [compact, setCompact] = useState(false);
  // 1.72.0 (BC3) — Vue timeline : ribbon (BC3 lanes), rf (BC2), compact (histogram).
  // Défaut = ribbon (addendum spec signaling_timeline.html).
  const [timelineView, setTimelineView] = useState<"ribbon" | "rf" | "compact">("rf");
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 900px)");
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  // 1.54.0 (V3 LOT 1) — sidebar filtres repliable. État distinct de la
  // sélection message (P0 1.50.1) : jamais inclus dans les clés React
  // Query, jamais utilisé comme déclencheur de refetch.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const filtersPanelRef = useRef<PanelImperativeHandle>(null);
  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    if (next) filtersPanelRef.current?.collapse();
    else filtersPanelRef.current?.expand();
  };
  // V10 — column visibility + order, persisted locally; never part of a query key.
  const [colConfig, setColConfig] = useState<ColumnConfig>(() =>
    typeof window === "undefined"
      ? defaultColumns()
      : parseColumns(
          window.localStorage.getItem(columnsStorageKey) ??
            window.localStorage.getItem(COLUMNS_STORAGE_KEY),
        ),
  );
  useEffect(() => {
    try {
      window.localStorage.setItem(columnsStorageKey, JSON.stringify(colConfig));
    } catch {
      /* storage unavailable: keep session config */
    }
  }, [colConfig, columnsStorageKey]);
  const shownCols = visibleColumns(colConfig);
  const radioColumnsShown = shownCols.some(
    (column) => column === "rsrp" || column === "rsrq" || column === "sinr",
  );
  // Inspector tab state is independent of selection and of every query key.
  type InspectorTab = "Payload" | "Paramètres" | "Call Flow" | "Détails" | "Hexadécimal";
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("Payload");
  // 1.58.0 (V3 LOT 5) — Toggle Carte ON/OFF, session-local useState.
  // Jamais inclus dans un queryKey (ne déclenche aucun refetch des points).
  // Panel map garde la même instance mountée (collapsedSize=0) pour éviter
  // le bug react-resizable-panels de remount dynamique.
  const [mapVisible, setMapVisible] = useState(!embedded);
  const [timelineVisible, setTimelineVisible] = useState(!embedded);
  const pageRootRef = useRef<HTMLElement | null>(null);
  const expandedFrameRef = useRef<{
    top: number;
    left: number;
    width: number;
    bottomGap: number;
  } | null>(null);
  const [inspectionExpanded, setInspectionExpanded] = useState(
    () =>
      typeof window !== "undefined" && window.localStorage.getItem(expandedStorageKey) === "true",
  );
  useEffect(() => {
    try {
      window.localStorage.setItem(expandedStorageKey, String(inspectionExpanded));
    } catch {
      /* session only */
    }
  }, [expandedStorageKey, inspectionExpanded]);
  const toggleInspectionExpanded = () => {
    if (!inspectionExpanded && embedded) {
      const viewport =
        pageRootRef.current?.closest(".kpi-workspace-grid-viewport") ??
        document.querySelector(".kpi-workspace-grid-viewport");
      const rect = viewport?.getBoundingClientRect();
      const appHeader = document.querySelector(".app-header")?.getBoundingClientRect();
      if (rect)
        expandedFrameRef.current = {
          top: Math.max(8, appHeader?.bottom ?? rect.top),
          left: 8,
          width: Math.max(320, window.innerWidth - 16),
          // Fullscreen owns the remaining viewport. The workspace tabs bar is
          // part of the normal flow and must not reduce the expanded height.
          bottomGap: 12,
        };
    }
    setInspectionExpanded((expanded) => !expanded);
  };
  useLayoutEffect(() => {
    if (!inspectionExpanded || !embedded) return;
    const shell = pageRootRef.current?.closest<HTMLElement>(".kpi-panel-shell");
    if (!shell) return;
    if (!expandedFrameRef.current) {
      const viewport = document.querySelector(".kpi-workspace-grid-viewport");
      const rect = (viewport ?? shell).getBoundingClientRect();
      const appHeader = document.querySelector(".app-header")?.getBoundingClientRect();
      expandedFrameRef.current = {
        top: Math.max(8, appHeader?.bottom ?? rect.top),
        left: 8,
        width: Math.max(320, window.innerWidth - 16),
        bottomGap: 12,
      };
    }
    const applyFrame = () => {
      const frame = expandedFrameRef.current;
      if (!frame) return;
      shell.style.position = "fixed";
      shell.style.inset = "auto";
      shell.style.top = `${frame.top}px`;
      shell.style.left = `${frame.left}px`;
      shell.style.width = `${frame.width}px`;
      shell.style.height = `${Math.max(240, window.innerHeight - frame.top - frame.bottomGap)}px`;
      shell.style.zIndex = "40";
    };
    applyFrame();
    window.addEventListener("resize", applyFrame);
    return () => {
      window.removeEventListener("resize", applyFrame);
      for (const property of ["position", "inset", "top", "left", "width", "height", "z-index"])
        shell.style.removeProperty(property);
    };
  }, [embedded, inspectionExpanded]);
  const [inspectionVisible, setInspectionVisible] = useState(true);
  const [metricsVisible, setMetricsVisible] = useState(false);
  const inspectionPanelRef = useRef<PanelImperativeHandle>(null);
  const metricsPanelRef = useRef<PanelImperativeHandle>(null);
  const togglePanel = (
    ref: RefObject<PanelImperativeHandle | null>,
    current: boolean,
    set: (v: boolean) => void,
  ) => {
    set(!current);
    if (current) ref.current?.collapse();
    else ref.current?.expand();
  };
  useEffect(() => {
    if (!inspectionExpanded) return;
    const restoreInspection = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setInspectionExpanded(false);
      }
    };
    window.addEventListener("keydown", restoreInspection, true);
    return () => window.removeEventListener("keydown", restoreInspection, true);
  }, [inspectionExpanded]);
  const mapPanelRef = useRef<PanelImperativeHandle>(null);
  const timelinePanelRef = useRef<PanelImperativeHandle>(null);
  const overviewPanelRef = useRef<PanelImperativeHandle>(null);
  // Si les deux (timeline + map) sont OFF, on replie aussi la rangée
  // « overview » entière pour libérer verticalement l'espace à l'inspecteur.
  // Toggles compute the next state outside React updaters (no side effects
  // inside setState) and panels report back via onResize, so a section
  // collapsed by dragging and its button always stay coherent.
  const syncOverview = (nextMap: boolean, nextTimeline: boolean) => {
    if (!nextMap && !nextTimeline) overviewPanelRef.current?.collapse();
    else overviewPanelRef.current?.expand();
  };
  const toggleMap = () => {
    const next = !mapVisible;
    setMapVisible(next);
    if (next) mapPanelRef.current?.expand();
    else mapPanelRef.current?.collapse();
    syncOverview(next, timelineVisible);
  };
  const toggleTimeline = () => {
    const next = !timelineVisible;
    setTimelineVisible(next);
    if (next) timelinePanelRef.current?.expand();
    else timelinePanelRef.current?.collapse();
    syncOverview(mapVisible, next);
  };
  const syncFromPanel = (
    ref: RefObject<PanelImperativeHandle | null>,
    current: boolean,
    set: (v: boolean) => void,
  ) => {
    const collapsed = ref.current?.isCollapsed() ?? false;
    if (collapsed === current) set(!collapsed);
  };
  const [sharedCapture, setSharedCapture] = useCaptureContext(projectId);
  const [protocols, setProtocols] = useState(layers),
    [technology, setTechnology] = useState(""),
    [direction, setDirection] = useState(""),
    [search, setSearch] = useState(""),
    [procedure, setProcedure] = useState("");
  const [page, setPage] = useState(1),
    [size, setSize] = useState(100),
    [range, setRange] = useState<[number, number]>(),
    [seq, setSeq] = useState<number | undefined>(initialSeq),
    [sort, setSort] = useState("seq"),
    [order, setOrder] = useState("asc");
  const [excludedEventTypes, setExcludedEventTypes] = useState<string[]>([]);
  const [hover, setHover] = useState<string[]>([]),
    [exportError, setExportError] = useState("");
  const [cursor, setCursor] = useState<TimelineCursorState>({
    ...emptyCursor,
    selectedTimeS: 0,
  });
  const [linkedMessages, setLinkedMessages] = useState<number[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<Partial<SignalingLine>>();
  const selectionCapture = useRef<string | undefined>(undefined);
  const caps = useQuery({
    queryKey: ["signaling-captures", projectId],
    queryFn: ({ signal }) => getSignaling(projectId, "captures", {}, signal),
  });
  const capture = selectSignalingCapture(caps.data?.captures ?? [], sharedCapture);
  // Metric columns added from the catalogue: picker dialog + per-selector series.
  const [metricPickerOpen, setMetricPickerOpen] = useState(false);
  const metricSearchRef = useRef<HTMLInputElement | null>(null);
  const metricCatalog = useQuery({
    ...metricsCatalogQuery(projectId),
    enabled: metricPickerOpen,
    retry: false,
  });
  const toggleMetricColumn = (selector: string) => {
    setColConfig((old) => {
      if (old.metrics.some((m) => m.selector === selector))
        return removeMetricColumn(old, selector);
      const node = metricCatalog.data?.nodes.find((n) => n.selection === selector);
      const label = (node?.label ?? selector)
        .replace(/★/g, "")
        .replace(/\s*\[[A-Z][A-Z0-9]*\s+#\d+\]\s*/g, "")
        .trim();
      return addMetricColumn(old, { selector, label, unit: node?.unit ?? "" });
    });
  };
  const metricSelectors = colConfig.metrics.map((m) => m.selector);
  const metricColSeries = useQuery({
    queryKey: ["signaling-metric-cols", projectId, capture, metricSelectors],
    enabled: !!capture && metricSelectors.length > 0,
    queryFn: ({ signal }) => getMetricSeries(projectId, capture!, metricSelectors, signal),
    staleTime: 60000,
    retry: false,
  });
  const metricSeriesMap = useMemo(() => {
    const map = new Map<string, { seq: number; t_rel_s: number; value: number | string }[]>();
    for (const sel of metricSelectors) {
      const code = sel.split("@", 1)[0];
      const entry = metricColSeries.data?.series.find(
        (s) => s.code === sel || s.code === code || `${s.code}@${s.cell}` === sel,
      );
      map.set(
        sel,
        [...(entry?.points ?? [])].sort((a, b) => a.t_rel_s - b.t_rel_s || a.seq - b.seq),
      );
    }
    return map;
  }, [metricColSeries.data, metricSelectors]);
  const signalingSummary = useQuery({
    queryKey: ["signaling-rf-summary", projectId, capture],
    enabled: !!capture && !embedded,
    queryFn: ({ signal }) =>
      getSignaling(projectId, "eventSummary", { capture_id: capture }, signal),
    staleTime: 60000,
  });
  const signalingOverview = useQuery({
    queryKey: ["signaling-rf-overview", projectId, capture, technology, direction, search],
    enabled: !!capture,
    queryFn: ({ signal }) =>
      getSignaling(
        projectId,
        "timeline",
        {
          capture_id: capture,
          bucket_s: 10,
          technology: technology || undefined,
          direction: direction || undefined,
          q: search || undefined,
        },
        signal,
      ),
    staleTime: 60000,
  });
  const captureRadio = useQuery({
    queryKey: ["signaling-rf-radio", projectId, capture],
    // The standalone page always needs the series (timeline). The embedded
    // panel has no timeline, so it asks only while an RSRP / RSRQ / SINR
    // column is shown — otherwise those columns could never be filled.
    enabled: !!capture && (!embedded || radioColumnsShown),
    queryFn: ({ signal }) => {
      if (!capture) throw new Error("Capture unavailable");
      // 1.161.18 — explicit serving cells (LTE PCell, NR PSCell) at full
      // resolution: the bare "cell_rsrp" code no longer names the serving
      // cell, and a down-sampled series cannot be matched to one message.
      return getMetricRadioSeries(projectId, capture, RADIO_COLUMN_CODES, signal, 100000);
    },
    staleTime: 60000,
  });
  const captureDuration =
    signalingOverview.data?.t_rel_end_s ??
    signalingSummary.data?.t_rel_end_s ??
    captureRadio.data?.duration_s ??
    0;
  const { window: timeWindow, setWindow: setTimeWindow } = useTimeWindow(
    capture,
    captureDuration,
    FULL_CAPTURE_S,
  );
  useEffect(() => {
    if (initialCapture) setCaptureContext(projectId, initialCapture);
  }, [projectId, initialCapture]);
  useEffect(() => {
    if (capture && !sharedCapture) setCaptureContext(projectId, capture);
  }, [capture, sharedCapture, projectId]);
  const base = useMemo(
    () => ({
      capture_id: capture,
      protocols: protocols.join(","),
      technology: technology || undefined,
      direction: direction || undefined,
      q: search || undefined,
      procedure: procedure || undefined,
    }),
    [capture, protocols, technology, direction, search, procedure],
  );
  const filtered = useMemo(
    () => ({ ...base, from_s: range?.[0], to_s: range?.[1] }),
    [base, range],
  );
  const [messageFilter, setMessageFilter] = useState<MessageFilterState>(() =>
    typeof window === "undefined"
      ? ALL_MESSAGE_FILTERS
      : parseMessageFilter(window.localStorage.getItem(messageFilterKey)),
  );
  const [messageColoring, setMessageColoring] = useState<MessageColoring>(() =>
    typeof window === "undefined"
      ? parseMessageColoring(null)
      : parseMessageColoring(window.localStorage.getItem(messageColorKey)),
  );
  const [messagePopover, setMessagePopover] = useState<"filter" | "color" | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => {
    try {
      window.localStorage.setItem(messageFilterKey, JSON.stringify(messageFilter));
    } catch {
      /* session only */
    }
  }, [messageFilter, messageFilterKey]);
  useEffect(() => {
    try {
      window.localStorage.setItem(messageColorKey, JSON.stringify(messageColoring));
    } catch {
      /* session only */
    }
  }, [messageColorKey, messageColoring]);
  const [catalogRequested, setCatalogRequested] = useState(
    messageFilter.categories !== null || messageFilter.names !== null,
  );
  const catalog = useQuery({
    queryKey: ["signaling-message-types", projectId, capture],
    enabled: !!capture && catalogRequested,
    queryFn: ({ signal }) =>
      getAllSignalingRows(projectId, { capture_id: capture, protocols: layers.join(",") }, signal),
    staleTime: Infinity,
    retry: false,
  });
  const types = useMemo(() => messageTypes(catalog.data?.rows ?? []), [catalog.data]);
  const messageSelection: MessageSelection = useMemo(
    () => selectionForMessageFilter(types, messageFilter),
    [messageFilter, types],
  );
  const selectedPopulation = useQuery({
    queryKey: ["signaling-message-population", projectId, filtered, sort, order],
    enabled: !!capture && messageSelection !== null && messageSelection.length > 0,
    queryFn: ({ signal }) => getAllSignalingRows(projectId, { ...filtered, sort, order }, signal),
    staleTime: 60000,
    retry: false,
  });
  const remoteListing = useQuery({
    queryKey: ["signaling", projectId, filtered, page, size, sort, order],
    enabled: !!capture && messageSelection === null,
    queryFn: ({ signal }) =>
      getSignaling(projectId, "rows", { ...filtered, page, size, sort, order }, signal),
  });
  // 1.162.7 — the complete per-type counts load with the page (right after
  // the first table page is shown), not when the message filter is opened.
  const firstPageShown = remoteListing.isSuccess;
  useEffect(() => {
    if (capture && firstPageShown) setCatalogRequested(true);
  }, [capture, firstPageShown]);
  const selectedRows = useMemo(
    () => filterMessageRows(selectedPopulation.data?.rows ?? [], messageSelection),
    [selectedPopulation.data, messageSelection],
  );
  // 1.162.10 — a saved message filter needs the type catalog to resolve. While
  // it loads, the selection is empty ([]) and the table looked empty ("not
  // loaded"): it now shows the loading state until the catalog is there.
  const selectionPending = messageSelection !== null && !catalog.data && !catalog.isError;
  const listing = selectionPending
    ? { ...selectedPopulation, data: undefined, isFetching: true }
    : messageSelection === null
      ? remoteListing
      : {
          ...selectedPopulation,
          data:
            messageSelection.length === 0
              ? {
                  ...remoteListing.data,
                  ...messagePage([], page, size),
                  procedures: remoteListing.data?.procedures ?? [],
                  protocol_counts: remoteListing.data?.protocol_counts ?? {},
                }
              : selectedPopulation.data
                ? { ...selectedPopulation.data, ...messagePage(selectedRows, page, size) }
                : undefined,
          isFetching: messageSelection.length > 0 && selectedPopulation.isFetching,
        };
  // 1.162.10 — column header filters (user request). They edit the same
  // proven filters as the Filters popover; nothing is filtered twice.
  const messageNameOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const type of types) counts.set(type.name, (counts.get(type.name) ?? 0) + type.count);
    return [...counts]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ value: name, label: name, count }));
  }, [types]);
  const headerFilter = (column: string, label: string) => {
    if (column === "layer")
      return (
        <HeaderColumnFilter
          column={column}
          label={label}
          options={layers.map((l) => ({ value: l, label: LAYER_BADGE[l]?.label ?? l }))}
          selected={protocols.length === layers.length ? [] : protocols}
          onChange={(next) => {
            setProtocols(next.length ? layers.filter((l) => next.includes(l)) : layers);
            resetPage();
          }}
        />
      );
    if (column === "direction")
      return (
        <HeaderColumnFilter
          column={column}
          label={label}
          single
          options={[
            { value: "UL", label: "UL" },
            { value: "DL", label: "DL" },
            { value: "unknown", label: t("sigTable.undocumented") },
          ]}
          selected={direction ? [direction] : []}
          onChange={(next) => {
            setDirection(next[0] ?? "");
            resetPage();
          }}
        />
      );
    if (column === "technology")
      return (
        <HeaderColumnFilter
          column={column}
          label={label}
          single
          options={[
            { value: "LTE", label: "LTE" },
            { value: "NR", label: "NR" },
          ]}
          selected={technology ? [technology] : []}
          onChange={(next) => {
            setTechnology(next[0] ?? "");
            resetPage();
          }}
        />
      );
    if (column === "message_name")
      return (
        <HeaderColumnFilter
          column={column}
          label={label}
          options={messageNameOptions}
          loading={!catalog.data}
          selected={messageFilter.names ?? []}
          onChange={(next) => {
            setCatalogRequested(true);
            setMessageFilter({
              ...messageFilter,
              names: next.length ? next : null,
              preset: null,
            });
            resetPage();
          }}
        />
      );
    return null;
  };
  // The Call Flow lists the messages around the selected one. They come from
  // the page that holds it and are kept when the list moves to another page,
  // so the diagram does not empty while the message stays selected.
  const pageRows = listing.data?.rows;
  const [flowRows, setFlowRows] = useState(pageRows);
  useEffect(() => {
    if (pageRows && (seq === undefined || pageRows.some((row) => row.seq === seq)))
      setFlowRows(pageRows);
  }, [pageRows, seq]);
  const tableScroll = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (seq === undefined) return;
    const id = requestAnimationFrame(() => {
      if (tableScroll.current) revealRow(tableScroll.current, seq);
    });
    return () => cancelAnimationFrame(id);
  }, [seq, page, listing.data?.rows]);
  const timeline = useQuery({
    queryKey: ["signaling-timeline", projectId, base],
    enabled: !!capture && compact,
    queryFn: ({ signal }) => getSignaling(projectId, "timeline", base, signal),
  });
  // 1.52.0 — dedicated /signaling/procedures feed for the Procédure filter.
  // Independent of the paginated /signaling response; groups per type.
  const procedures = useQuery({
    queryKey: ["signaling-procedures", projectId, capture],
    enabled: !!capture && !embedded,
    queryFn: ({ signal }) => getSignaling(projectId, "procedures", { capture_id: capture }, signal),
  });
  const availableEventTypes = useMemo(
    () =>
      Object.entries(signalingSummary.data?.event_types ?? {})
        .filter(([type]) => isAllowedNetworkEvent({ type, label: type }))
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([type, count]) => ({ type, count })),
    [signalingSummary.data?.event_types],
  );
  const mapEventTypes = useMemo(
    () => availableEventTypes.map(({ type }) => type),
    [availableEventTypes],
  );
  const eventPopulation = useQuery({
    queryKey: ["signaling-map-events", projectId, capture, mapEventTypes],
    enabled: !!capture && mapVisible && mapEventTypes.length > 0,
    queryFn: ({ signal }) =>
      getAllSignalingEvents(
        projectId,
        {
          capture_id: capture,
          view: "legacy",
          types: mapEventTypes.join(","),
          limit: 2000,
        },
        signal,
      ),
    staleTime: 60000,
  });
  const visibleMapEvents = useMemo(
    () =>
      (eventPopulation.data?.events ?? []).filter(
        (event) => !excludedEventTypes.includes(event.type),
      ),
    [eventPopulation.data?.events, excludedEventTypes],
  );
  const points = useQuery({
    queryKey: ["signaling-points", projectId, filtered, timeWindow],
    // Avoid the transient [0, 0] request made before overview/summary has
    // supplied the real capture duration. It was immediately superseded by
    // the full-window request and only added load to the API and browser.
    enabled:
      !!capture &&
      (!embedded || seq !== undefined) &&
      captureDuration > 0 &&
      timeWindow[1] > timeWindow[0],
    queryFn: ({ signal }) =>
      getSignaling(
        projectId,
        "points",
        { ...filtered, from_s: timeWindow[0], to_s: timeWindow[1], limit: 5000 },
        signal,
      ),
  });
  const context = useQuery({
    queryKey: ["signaling-context", projectId, capture, seq],
    staleTime: 60000,
    enabled: !!capture && seq !== undefined,
    queryFn: ({ signal }) =>
      getSignaling(projectId, "context", { capture_id: capture, seq }, signal),
  });
  const details = useQuery({
    queryKey: ["signaling-details", projectId, capture, seq],
    staleTime: 60000,
    enabled: !!capture && seq !== undefined,
    queryFn: ({ signal }) =>
      getSignaling(projectId, "details", { capture_id: capture, seq }, signal),
  });
  const selectedMessage = useQuery({
    queryKey: ["signaling-selected-message", projectId, capture, seq],
    enabled:
      !!capture &&
      seq !== undefined &&
      !listing.data?.rows.some((candidate) => candidate.seq === seq),
    queryFn: ({ signal }) =>
      getSignaling(projectId, "rows", { capture_id: capture, seq, size: 1 }, signal),
    staleTime: Infinity,
  });
  const selected =
    selectedRecord?.capture_id === capture && selectedRecord?.seq === seq
      ? selectedRecord
      : (listing.data?.rows.find((r) => r.seq === seq) ??
        selectedMessage.data?.rows.find((r) => r.seq === seq));
  useEffect(() => {
    const synced = pointSync.selection;
    if (
      !embedded ||
      !pointSync.enabled ||
      !synced ||
      synced.projectId !== projectId ||
      synced.captureId !== capture ||
      synced.seq === seq
    )
      return;
    setSelectedRecord(undefined);
    setSeq(synced.seq);
    setCursor((current) => ({
      ...current,
      selectedTimeS: synced.tRelS ?? current.selectedTimeS,
      selectedMessageSeq: synced.seq,
    }));
    onSelectedSeqChange?.(synced.seq);
  }, [
    capture,
    embedded,
    onSelectedSeqChange,
    pointSync.enabled,
    pointSync.selection,
    projectId,
    seq,
  ]);
  useEffect(() => {
    if (selectionCapture.current && selectionCapture.current !== capture) {
      setSeq(undefined);
      setSelectedRecord(undefined);
      setCursor({ ...emptyCursor, selectedTimeS: 0 });
      setLinkedMessages([]);
      setExcludedEventTypes([]);
    }
    selectionCapture.current = capture;
  }, [capture]);
  // Message identity/time changes may follow; cursor previews and window drags never do.
  useEffect(() => {
    if (seq === undefined || selected?.t_rel_s == null || captureDuration <= 0) return;
    setTimeWindow(followMessage(timeWindow, selected.t_rel_s, captureDuration));
  }, [seq, selected?.t_rel_s, captureDuration, setTimeWindow]);
  const position = points.data?.points.find((p) => p.seq === seq);
  // Same key and params as RfTimeline: one cached request feeds both the
  // timeline bands and the RRC State column (no extra API call).
  const provenRrc = useMemo(
    () =>
      capture
        ? provenStates(
            (signalingOverview.data?.state_events ?? []) as unknown as RfEvent[],
            capture,
          )
        : [],
    [signalingOverview.data?.state_events, capture],
  );
  const radioSeries = useMemo(() => {
    const series = captureRadio.data?.series ?? [];
    const byCode = (code: string) =>
      [
        ...(series.find((s) => s.code === code || `${s.code}@${s.cell}` === code)?.points ??
          series[RADIO_COLUMN_CODES.indexOf(code)]?.points ??
          []),
      ].sort((a, b) => a.t_rel_s - b.t_rel_s || a.seq - b.seq);
    return {
      LTE: {
        rsrp: byCode("cell_rsrp@lte-type-0"),
        rsrq: byCode("cell_rsrq@lte-type-0"),
        sinr: byCode("cell_sinr@lte-type-0"),
      },
      NR: {
        rsrp: byCode("cell_rsrp@nr-type-199"),
        rsrq: byCode("cell_rsrq@nr-type-199"),
        sinr: byCode("cell_sinr@nr-type-199"),
      },
    };
  }, [captureRadio.data]);
  // 1.161.18 — each measurement is shown on one row only (the first message
  // at or after it); the other rows of the page show "—".
  const radioByRow = useMemo(() => {
    const rows = listing.data?.rows ?? [];
    const result = { rsrp: new Map(), rsrq: new Map(), sinr: new Map() } as Record<
      "rsrp" | "rsrq" | "sinr",
      Map<number, ReturnType<typeof radioAt>>
    >;
    for (const tech of ["LTE", "NR"] as const) {
      const techRows = rows.filter((row) =>
        tech === "NR" ? row.technology === "NR" : row.technology !== "NR",
      );
      for (const key of ["rsrp", "rsrq", "sinr"] as const) {
        for (const [seqKey, reading] of radioOwners(techRows, radioSeries[tech][key]))
          result[key].set(seqKey, reading);
      }
    }
    return result;
  }, [listing.data?.rows, radioSeries]);
  const filtersActive =
    messageSelection !== null ||
    !!search ||
    !!direction ||
    !!technology ||
    !!procedure ||
    !!range ||
    protocols.length !== layers.length;
  const inspectorTabs: InspectorTab[] = ["Payload", "Paramètres", "Call Flow"];
  // Embedded (KPI workspace): the Call Flow is always shown beside the payload,
  // so it is not a tab there.
  const shownInspectorTabs = embedded
    ? inspectorTabs.filter((name) => name !== "Call Flow")
    : inspectorTabs;
  const shownInspectorTab: InspectorTab =
    embedded && inspectorTab === "Call Flow" ? "Payload" : inspectorTab;
  useEffect(() => {
    if (inspectorTab === "Hexadécimal" && details.data && !details.data.hex)
      setInspectorTab("Payload");
  }, [inspectorTab, details.data]);
  const radioCell = (key: "rsrp" | "rsrq" | "sinr", rowSeq: number) => {
    const r = radioByRow[key].get(rowSeq);
    if (!r) return <span className="text-muted-foreground">—</span>;
    const exact = r.dtS === 0;
    return (
      <span
        className={exact ? undefined : "sig-radio-prev"}
        title={
          exact
            ? t("sigTable.metricExact", { seq: r.seq, t: r.t.toFixed(3) })
            : t("sigTable.metricPrev", { seq: r.seq, t: r.t.toFixed(3), dt: r.dtS.toFixed(3) })
        }
      >
        {fmtRadio(r.value)}
      </span>
    );
  };
  const metricCell = (selector: string, time: number | null) => {
    const meta = colConfig.metrics.find((m) => m.selector === selector);
    const r = radioAt(metricSeriesMap.get(selector), time);
    if (!r) return <span className="text-muted-foreground">—</span>;
    const exact = r.dtS === 0;
    return (
      <span
        className={exact ? undefined : "sig-radio-prev"}
        title={
          exact
            ? t("sigTable.metricExact", { seq: r.seq, t: r.t.toFixed(3) })
            : t("sigTable.metricPrev", { seq: r.seq, t: r.t.toFixed(3), dt: r.dtS.toFixed(3) })
        }
      >
        {fmtRadio(r.value)}
        {meta?.unit ? ` ${meta.unit}` : ""}
      </span>
    );
  };
  const renderCell = (c: string, r: SignalingLine) => {
    if (isMetricCol(c)) return metricCell(metricSelector(c), r.t_rel_s);
    switch (c as ColKey) {
      case "seq":
        return r.seq;
      case "t_rel_s":
        return timeShown(r.t_rel_s);
      case "layer":
        return layerBadge(r.protocol);
      case "direction":
        return directionBadge(r.direction);
      case "message_name":
        return messageCell(r, listing.data?.procedures ?? []);
      case "info": {
        const tags = r.reconf_tags ?? [];
        const badge = <InfoBadge info={messageInfo(r, listing.data?.procedures ?? [])} />;
        if (!tags.length) return badge;
        return (
          <span className="sig-reconf-tags" data-testid="sig-reconf-tags">
            {tags.map((tag, i) => (
              <span key={`${tag.kind}-${i}`} className={`sig-reconf-tag is-${tag.kind.toLowerCase()}`}>
                {t(`sigTable.reconf.${tag.kind}`, {
                  defaultValue: tag.kind,
                  n: tag.n ?? "",
                  pci: tag.target_pci ?? "—",
                  arfcn: tag.target_arfcn ?? "—",
                })}
              </span>
            ))}
          </span>
        );
      }
      case "technology":
        return r.technology ? <span className="sig-chip">{r.technology}</span> : "—";
      case "rrc_state": {
        const s = rrcStateAt(r.t_rel_s, provenRrc);
        // 1.162.3 — outside a proven interval, a DCCH-only LTE message proves
        // RRC_CONNECTED at its own instant (TS 36.331), and only there.
        if (!s && messageProvesConnected(r)) {
          return (
            <span
              className="sig-state sig-state-connected is-by-message"
              title={t("sigTable.rrcByMessage")}
              data-testid="sig-rrc-by-message"
            >
              {t("sigTable.rrc.CONNECTED")}
            </span>
          );
        }
        return s ? (
          <span className={`sig-state sig-state-${s.state.toLowerCase()}`} title={s.sessionId}>
            {t(`sigTable.rrc.${s.state}`)}
          </span>
        ) : (
          <span className="text-muted-foreground" title={t("sigTable.rrcUnproven")}>
            —
          </span>
        );
      }
      case "rsrp":
      case "rsrq":
      case "sinr":
        return radioCell(c as "rsrp" | "rsrq" | "sinr", r.seq);
      case "size_bytes":
        return shown(r.size_bytes);
      case "ecgi":
        return shown(r.ecgi);
      case "pci":
        return shown(r.pci);
      case "source":
        return shown(r.source);
      default:
        return <span className="text-muted-foreground">—</span>;
    }
  };
  const resetPage = () => {
    setPage(1);
    setSeq(undefined);
  };
  const chooseCapture = (cap: string) => {
    setSharedCapture(cap);
    setPage(1);
    setRange(undefined);
    setProcedure("");
    setSeq(undefined);
    setHover([]);
  };
  const chooseSeq = (value: number) => {
    if (!capture) return;
    const row = listing.data?.rows.find((r) => r.seq === value);
    const point = points.data?.points.find((p) => p.seq === value);
    setSelectedRecord(
      row ?? {
        seq: value,
        capture_id: capture,
        t_rel_s: point?.t_rel_s ?? null,
        ...(point ? { protocol: point.protocol } : {}),
      },
    );
    setSeq(value);
    onSelectedSeqChange?.(value);
    setCursor({
      selectedTimeS: row?.t_rel_s ?? point?.t_rel_s ?? null,
      hoveredTimeS: null,
      selectedEventId: null,
      selectedMessageSeq: value,
    });
    setLinkedMessages([]);
    if (embedded && syncWorkspaceId && pointSync.enabled) {
      pointSync.select({
        projectId,
        workspaceId: syncWorkspaceId,
        captureId: capture,
        seq: value,
        tRelS: row?.t_rel_s ?? point?.t_rel_s ?? null,
        source: "signaling",
      });
    }
  };
  const error = [caps, listing, timeline, points].find((q) => q.isError)?.error;
  const exportCsv = async () => {
    try {
      setExportError("");
      const data =
        messageSelection === null
          ? await getSignaling(projectId, "export", filtered)
          : {
              csv: messageRowsCsv(selectedRows),
              filename: `signaling-${capture ?? "capture"}-filtered.csv`,
            };
      const url = URL.createObjectURL(new Blob([data.csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setExportError(String(e));
    }
  };
  // View activations (view switch, timeline, map) live in the filters sidebar,
  // never in a strip above the workspace.
  const viewControls = (
    <div className="signaling-view-controls">
      <Button asChild variant="outline" size="sm" className="signaling-view-switch">
        <Link
          to={stateTracksV2 ? "/signaling" : "/signaling-v2"}
          search={(previous) => ({ ...previous, capture_id: capture, seq })}
        >
          {t(stateTracksV2 ? "signalingV2.stable" : "signalingV2.open")}
        </Link>
      </Button>
      <button
        type="button"
        className="kpi-button signaling-view-toggle"
        onClick={toggleTimeline}
        aria-pressed={timelineVisible}
        data-testid="signaling-timeline-toggle"
        title={timelineVisible ? t("signalingV2.hideTimeline") : t("signalingV2.showTimeline")}
      >
        {timelineVisible ? <Activity size={14} /> : <ActivitySquare size={14} />}
        {t("signalingV2.timeline")} · {timelineVisible ? t("signalingV2.on") : t("signalingV2.off")}
      </button>
      <button
        type="button"
        className="kpi-button signaling-view-toggle"
        onClick={toggleMap}
        aria-pressed={mapVisible}
        data-testid="signaling-map-toggle"
        title={mapVisible ? t("signalingV2.hideMap") : t("signalingV2.showMap")}
      >
        {mapVisible ? <MapPin size={14} /> : <MapPinOff size={14} />}
        {t("signalingV2.map")} · {mapVisible ? t("signalingV2.on") : t("signalingV2.off")}
      </button>
      <button
        type="button"
        className="kpi-button signaling-view-toggle"
        onClick={() => togglePanel(inspectionPanelRef, inspectionVisible, setInspectionVisible)}
        aria-pressed={inspectionVisible}
        data-testid="signaling-inspection-toggle"
      >
        <ListTree size={14} />
        {t("signalingV2.inspection")} ·{" "}
        {inspectionVisible ? t("signalingV2.on") : t("signalingV2.off")}
      </button>
      <button
        type="button"
        className="kpi-button signaling-view-toggle"
        onClick={() => togglePanel(metricsPanelRef, metricsVisible, setMetricsVisible)}
        aria-pressed={metricsVisible}
        data-testid="signaling-metrics-toggle"
      >
        <LineChart size={14} />
        {t("signalingV2.metrics")} · {metricsVisible ? t("signalingV2.on") : t("signalingV2.off")}
      </button>
    </div>
  );

  // Everything that narrows the message list, counted for the Filters button.
  const activeFilterCount =
    (messageFilter.categories !== null || messageFilter.names !== null ? 1 : 0) +
    (protocols.length !== layers.length ? 1 : 0) +
    (direction ? 1 : 0) +
    (technology ? 1 : 0);

  return (
    <main
      ref={pageRootRef}
      className={embedded ? "h-full min-h-0 p-0" : "p-3"}
      data-testid={embedded ? "signaling-inspection-embedded" : "signaling-page"}
    >
      <h1 className="sr-only">{t(stateTracksV2 ? "signalingV2.title" : "signalingV2.stable")}</h1>

      {(error || exportError) && (
        <p role="alert" className="mb-3 rounded border border-destructive p-3 text-sm">
          {String(error?.message ?? exportError)}
        </p>
      )}
      <div className={`signaling-workspace${embedded ? " signaling-workspace-embedded" : ""}`}>
        <Group
          orientation={narrow ? "vertical" : "horizontal"}
          id={
            embedded ? `signaling-workspace-${persistenceId ?? "embedded"}` : "signaling-workspace"
          }
          defaultLayout={embedded ? { filters: 0, workspace: 100 } : undefined}
        >
          <Panel
            id="filters"
            className={embedded ? "hidden" : undefined}
            panelRef={filtersPanelRef}
            defaultSize={embedded ? 0 : narrow ? "34%" : 300}
            minSize={embedded ? 0 : sidebarCollapsed ? 0 : narrow ? 280 : 280}
            maxSize={embedded ? 0 : narrow ? "50%" : 360}
            collapsible
            collapsedSize={44}
            onResize={() =>
              syncFromPanel(filtersPanelRef, !sidebarCollapsed, (open) =>
                setSidebarCollapsed(!open),
              )
            }
          >
            {!embedded &&
              (sidebarCollapsed ? (
                <aside
                  className="signaling-pane flex h-full w-full flex-col items-center gap-2 rounded-lg border bg-card py-3"
                  data-testid="signaling-sidebar-rail"
                >
                  <button
                    type="button"
                    className="kpi-icon"
                    title="Afficher les filtres"
                    aria-label="Afficher les filtres"
                    aria-expanded="false"
                    onClick={toggleSidebar}
                  >
                    <ChevronRight size={16} />
                  </button>
                  <SlidersHorizontal
                    size={16}
                    className="text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="kpi-icon"
                    aria-label={t(stateTracksV2 ? "signalingV2.stable" : "signalingV2.open")}
                    title={t(stateTracksV2 ? "signalingV2.stable" : "signalingV2.open")}
                  >
                    <Link
                      to={stateTracksV2 ? "/signaling" : "/signaling-v2"}
                      search={(previous) => ({ ...previous, capture_id: capture, seq })}
                    >
                      <Eye size={16} />
                    </Link>
                  </Button>
                  <button
                    type="button"
                    className="kpi-icon"
                    onClick={toggleTimeline}
                    aria-pressed={timelineVisible}
                    aria-label={t("signalingV2.timeline")}
                    data-testid="signaling-timeline-toggle"
                    title={
                      timelineVisible
                        ? t("signalingV2.hideTimeline")
                        : t("signalingV2.showTimeline")
                    }
                  >
                    {timelineVisible ? <Activity size={16} /> : <ActivitySquare size={16} />}
                  </button>
                  <button
                    type="button"
                    className="kpi-icon"
                    onClick={toggleMap}
                    aria-pressed={mapVisible}
                    aria-label={t("signalingV2.map")}
                    data-testid="signaling-map-toggle"
                    title={mapVisible ? t("signalingV2.hideMap") : t("signalingV2.showMap")}
                  >
                    {mapVisible ? <MapPin size={16} /> : <MapPinOff size={16} />}
                  </button>
                </aside>
              ) : (
                <SignalingFilters
                  viewControls={viewControls}
                  layers={layers}
                  protocols={protocols}
                  technology={technology}
                  direction={direction}
                  search={search}
                  procedure={procedure}
                  capture={capture}
                  size={size}
                  captures={caps.data?.captures ?? []}
                  procedures={procedures.data?.procedures ?? []}
                  eventTypes={availableEventTypes}
                  excludedEventTypes={excludedEventTypes}
                  counts={catalog.data?.protocol_counts ?? remoteListing.data?.protocol_counts}
                  total={listing.data?.total}
                  onTechnology={(v) => {
                    setTechnology(v);
                    resetPage();
                  }}
                  onProtocols={(v) => {
                    setProtocols(v);
                    resetPage();
                  }}
                  onDirection={(v) => {
                    setDirection(v);
                    resetPage();
                  }}
                  onCapture={chooseCapture}
                  onProcedure={(v) => {
                    setProcedure(v);
                    resetPage();
                  }}
                  onEventType={(type, checked) => {
                    setExcludedEventTypes((current) =>
                      checked
                        ? current.filter((candidate) => candidate !== type)
                        : current.includes(type)
                          ? current
                          : [...current, type],
                    );
                  }}
                  onSearch={(v) => {
                    setSearch(v);
                    resetPage();
                  }}
                  onSize={(v) => {
                    setSize(v);
                    setPage(1);
                  }}
                  onCollapse={toggleSidebar}
                  onReset={() => {
                    setTechnology("");
                    setProtocols(layers);
                    setDirection("");
                    setSearch("");
                    setProcedure("");
                    setRange(undefined);
                    setMessageFilter(ALL_MESSAGE_FILTERS);
                    setExcludedEventTypes([]);
                    setPage(1);
                  }}
                />
              ))}
          </Panel>
          <Separator
            className={embedded ? "hidden" : "signaling-separator"}
            aria-label="Largeur des filtres"
          />
          <Panel id="workspace" minSize="55%">
            <Group
              orientation="vertical"
              id={embedded ? `signaling-rows-${persistenceId ?? "embedded"}` : "signaling-rows"}
              defaultLayout={embedded ? { overview: 0, inspection: 100, metrics: 0 } : undefined}
              className={inspectionExpanded ? "signaling-inspection-expanded" : undefined}
            >
              <Panel
                id="overview"
                className={embedded ? "hidden" : undefined}
                panelRef={overviewPanelRef}
                defaultSize={embedded ? 0 : "58%"}
                minSize={embedded ? 0 : timelineVisible || mapVisible ? 190 : 0}
                collapsible
                collapsedSize={0}
                data-testid="signaling-overview-panel"
              >
                {!embedded && (
                  <Group orientation="horizontal" id="signaling-overview">
                    <Panel
                      id="timeline"
                      panelRef={timelinePanelRef}
                      defaultSize={60}
                      minSize={timelineVisible ? 20 : 0}
                      collapsible
                      collapsedSize={0}
                      onResize={() =>
                        syncFromPanel(timelinePanelRef, timelineVisible, setTimelineVisible)
                      }
                      data-testid="signaling-timeline-panel"
                    >
                      <section className="signaling-pane flex flex-col rounded-lg border bg-card p-3">
                        {timelineView === "ribbon" && capture ? (
                          <EventRibbon
                            key={capture}
                            projectId={projectId}
                            captureId={capture}
                            selectedSeq={seq}
                            selectedTime={cursor.selectedTimeS ?? selected?.t_rel_s ?? null}
                            onTime={(time) =>
                              setCursor((current) => ({
                                ...current,
                                selectedTimeS: time,
                                selectedEventId: null,
                              }))
                            }
                            duration={captureDuration}
                            timeWindow={timeWindow}
                            onSelect={(e) => {
                              // Spec signaling_timeline §interactions : clic →
                              // sélectionne pivot_seq (ou le seq lui-même si pas
                              // de pivot), surlignes messages liés dans la
                              // liste, ouvre l'arbre ASN.1 sur le pivot. On
                              // réutilise chooseSeq qui déjà met à jour seq +
                              // selected pour le highlight et ouvre /details.
                              const target = e.pivot_seq ?? e.seq;
                              chooseSeq(target);
                              setCursor({
                                selectedTimeS: e.t_rel_s,
                                hoveredTimeS: null,
                                selectedEventId: e.id,
                                selectedMessageSeq: target,
                              });
                              setSelectedRecord({
                                capture_id: capture,
                                seq: target,
                                t_rel_s: e.t_rel_s,
                                message_name: e.label,
                                protocol: "",
                              });
                            }}
                          />
                        ) : timelineView === "rf" && capture ? (
                          <RfTimeline
                            key={capture}
                            projectId={projectId}
                            captureId={capture}
                            selectedTime={cursor.selectedTimeS ?? selected?.t_rel_s ?? null}
                            selectedEventId={cursor.selectedEventId}
                            timeWindow={timeWindow}
                            onWindow={setTimeWindow}
                            stateTracksV2={stateTracksV2}
                            excludedEventTypes={excludedEventTypes}
                            onTime={(time) => {
                              setCursor({
                                selectedTimeS: time,
                                hoveredTimeS: null,
                                selectedEventId: null,
                                selectedMessageSeq: time === null ? null : (seq ?? null),
                              });
                              setLinkedMessages([]);
                              if (time === null) {
                                setSeq(undefined);
                                setSelectedRecord(undefined);
                              }
                            }}
                            technology={technology}
                            direction={direction}
                            search={search}
                            allowedProtocols={protocols}
                            onRange={(r) => {
                              setRange(r);
                              resetPage();
                            }}
                            onSelect={(e, sourceSeq) => {
                              const target = sourceSeq ?? eventMessage(e);
                              setLinkedMessages(e.linked_seqs);
                              setCursor({
                                selectedTimeS: e.t_rel_s,
                                hoveredTimeS: null,
                                selectedEventId: e.id,
                                selectedMessageSeq: target,
                              });
                              if (target === null || !capture) return;
                              const row = listing.data?.rows.find((r) => r.seq === target);
                              setSeq(target);
                              setSelectedRecord(
                                row ?? {
                                  capture_id: capture,
                                  seq: target,
                                  t_rel_s: e.t_rel_s,
                                  message_name:
                                    typeof e.attrs["source_message"] === "string"
                                      ? e.attrs["source_message"]
                                      : e.label,
                                  protocol: e.attrs.protocol ?? "",
                                },
                              );
                              if (!row)
                                void getSignaling(projectId, "rows", {
                                  ...filtered,
                                  seq: target,
                                  page,
                                  size,
                                  sort,
                                  order,
                                })
                                  .then((data) => {
                                    const selectedRow = data.rows.find((r) => r.seq === target);
                                    if (selectedRow) setSelectedRecord(selectedRow);
                                    if (data.selected_page !== null && data.selected_page !== page)
                                      setPage(data.selected_page);
                                  })
                                  .catch(() => undefined);
                            }}
                          />
                        ) : timeline.data ? (
                          <Timeline
                            data={timeline.data}
                            timeWindow={timeWindow}
                            duration={captureDuration}
                            selectedTime={cursor.selectedTimeS ?? selected?.t_rel_s ?? null}
                            onRange={(r) => {
                              setRange(r);
                              resetPage();
                            }}
                          />
                        ) : (
                          <p role="status" className="p-10">
                            Chargement de la timeline…
                          </p>
                        )}
                        {capture && timelineView !== "rf" && (
                          <TimeNavigator
                            duration={captureDuration}
                            window={timeWindow}
                            onWindow={setTimeWindow}
                          />
                        )}
                      </section>
                    </Panel>
                    <Separator
                      className="signaling-separator"
                      aria-label="Largeur timeline et carte"
                    />
                    <Panel
                      id="map"
                      panelRef={mapPanelRef}
                      minSize={mapVisible ? 25 : 0}
                      collapsible
                      collapsedSize={0}
                      defaultSize={40}
                      onResize={() => syncFromPanel(mapPanelRef, mapVisible, setMapVisible)}
                      data-testid="signaling-map-panel"
                    >
                      <section
                        className="signaling-pane flex flex-col rounded-lg border bg-card p-3"
                        aria-label={t("signalingV2.map")}
                      >
                        {mapVisible && points.data ? (
                          <SignalMap
                            data={points.data}
                            events={visibleMapEvents}
                            onSelect={chooseSeq}
                            selectedSeq={seq}
                            projectId={projectId}
                            captureId={capture ?? ""}
                            projectCenter={projectCenter}
                          />
                        ) : (
                          <p role="status">Chargement des positions…</p>
                        )}
                      </section>
                    </Panel>
                  </Group>
                )}
              </Panel>
              <Separator
                className={embedded ? "hidden" : "signaling-separator"}
                aria-label="Hauteur de la vue d’ensemble"
              />
              <Panel
                id="inspection"
                panelRef={inspectionPanelRef}
                defaultSize={embedded ? "100%" : undefined}
                minSize={embedded ? 0 : inspectionVisible ? 300 : 0}
                collapsible
                collapsedSize={0}
                onResize={() =>
                  syncFromPanel(inspectionPanelRef, inspectionVisible, setInspectionVisible)
                }
                data-testid="signaling-inspection-panel"
              >
                <Group
                  orientation={embedded || narrow ? "vertical" : "horizontal"}
                  data-stacked={embedded || narrow ? "true" : undefined}
                  id={
                    embedded
                      ? `signaling-inspection-v2-${persistenceId ?? "embedded"}`
                      : "signaling-inspection"
                  }
                  defaultLayout={inspectionLayout}
                  onLayoutChanged={(layout, meta) => {
                    if (!embedded || !meta.isUserInteraction) return;
                    try {
                      window.localStorage.setItem(inspectionLayoutKey, JSON.stringify(layout));
                    } catch {
                      /* storage unavailable */
                    }
                  }}
                >
                  <Panel
                    id="messages"
                    defaultSize={embedded ? "58%" : "70%"}
                    minSize={embedded ? 140 : narrow ? 220 : "35%"}
                  >
                    <section
                      className="sig-messages signaling-pane flex flex-col overflow-hidden rounded-lg border bg-card"
                      aria-label={t("sigTable.title")}
                    >
                      <header className="sig-toolbar flex shrink-0 flex-wrap items-center gap-1.5 border-b px-2.5 py-1">
                        <label className="sig-search">
                          <Search size={14} aria-hidden="true" />
                          <input
                            aria-label={t("sigTable.search")}
                            placeholder={t("sigTable.searchPlaceholder")}
                            title={t("sigTable.searchScope")}
                            value={search}
                            onChange={(e) => {
                              setSearch(e.target.value);
                              resetPage();
                            }}
                          />
                        </label>
                        <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className="sig-tool sig-filters-trigger"
                              data-testid="signaling-filters-trigger"
                              title={t("sigTable.filters")}
                              data-active={activeFilterCount > 0 ? "true" : undefined}
                            >
                              <SlidersHorizontal size={14} aria-hidden="true" />
                              <span>{t("sigTable.filters")}</span>
                              {activeFilterCount > 0 && (
                                <span
                                  className="sig-filter-count"
                                  data-testid="signaling-filters-count"
                                >
                                  {activeFilterCount}
                                </span>
                              )}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent
                            side="bottom"
                            align="start"
                            sideOffset={6}
                            collisionPadding={12}
                            className="sig-filters-popover"
                            data-testid="signaling-filters-popover"
                          >
                            <div className="sig-filters-row">
                              <span>{t("sigTable.filterMessages")}</span>
                              <MessageFilterPopover
                                types={types}
                                filter={messageFilter}
                                onApply={(next) => {
                                  setMessageFilter(next);
                                  resetPage();
                                }}
                                onRequest={() => {
                                  setCatalogRequested(true);
                                  if (catalog.isError) void catalog.refetch();
                                }}
                                loading={!catalogRequested || catalog.isPending}
                                error={catalog.isError}
                                disabled={!capture}
                                open={messagePopover === "filter"}
                                onOpenChange={(open) => setMessagePopover(open ? "filter" : null)}
                              />
                            </div>
                            <div className="sig-filters-row is-top">
                              <span>{t("sigTable.filterLayer")}</span>
                              <div
                                className="sig-layer-checks"
                                role="group"
                                aria-label={t("sigTable.layer")}
                                data-testid="sig-filter-layer"
                              >
                                <label>
                                  <input
                                    type="checkbox"
                                    data-testid="sig-filter-layer-all"
                                    checked={protocols.length === layers.length}
                                    onChange={() => {
                                      setProtocols(layers);
                                      resetPage();
                                    }}
                                  />
                                  <span>{t("sigTable.allLayers")}</span>
                                </label>
                                {layers.map((l) => (
                                  <label key={l}>
                                    <input
                                      type="checkbox"
                                      data-testid={`sig-filter-layer-${l}`}
                                      checked={protocols.includes(l)}
                                      onChange={(e) => {
                                        // Several layers can be on together; the
                                        // last one cannot be switched off, which
                                        // would silently empty the list.
                                        const next = e.target.checked
                                          ? layers.filter(
                                              (item) => item === l || protocols.includes(item),
                                            )
                                          : protocols.filter((item) => item !== l);
                                        if (next.length === 0) return;
                                        setProtocols(next);
                                        resetPage();
                                      }}
                                    />
                                    <span>{LAYER_BADGE[l]?.label ?? l}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                            <label className="sig-filters-row">
                              <span>{t("sigTable.filterDirection")}</span>
                              <select
                                className="sig-select"
                                aria-label={t("sigTable.direction")}
                                value={direction}
                                onChange={(e) => {
                                  setDirection(e.target.value);
                                  resetPage();
                                }}
                              >
                                <option value="">{t("sigTable.allDirections")}</option>
                                <option value="UL">UL</option>
                                <option value="DL">DL</option>
                                <option value="unknown">{t("sigTable.undocumented")}</option>
                              </select>
                            </label>
                            <label className="sig-filters-row">
                              <span>{t("sigTable.filterTechnology")}</span>
                              <select
                                className="sig-select"
                                aria-label={t("sigTable.technology")}
                                value={technology}
                                onChange={(e) => {
                                  setTechnology(e.target.value);
                                  resetPage();
                                }}
                              >
                                <option value="">{t("sigTable.allTechnologies")}</option>
                                <option value="LTE">LTE</option>
                                <option value="NR">NR</option>
                              </select>
                            </label>
                          </PopoverContent>
                        </Popover>
                        <MessageColorPopover
                          value={messageColoring}
                          types={types}
                          onApply={setMessageColoring}
                          open={messagePopover === "color"}
                          onOpenChange={(open) => {
                            if (open) setCatalogRequested(true);
                            setMessagePopover(open ? "color" : null);
                          }}
                        />
                        <div className="ml-auto flex items-center gap-2">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="sig-tool sig-tool-icon"
                                aria-label={`${t("sigTable.columns")} (${shownCols.length}/${COLUMNS.length})`}
                                title={`${t("sigTable.columns")} (${shownCols.length}/${COLUMNS.length})`}
                                data-testid="signaling-columns-trigger"
                              >
                                <Columns3 size={14} aria-hidden="true" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-72">
                              <DropdownMenuLabel>{t("sigTable.columnsLabel")}</DropdownMenuLabel>
                              {knownOrder(colConfig).map((c, i) => {
                                const metricMeta = isMetricCol(c)
                                  ? colConfig.metrics.find((m) => metricColId(m.selector) === c)
                                  : undefined;
                                const mandatory =
                                  !metricMeta && MANDATORY_COLS.includes(c as ColKey);
                                const def = COLUMNS.find((d) => d.key === c);
                                return (
                                  <div
                                    key={c}
                                    className="flex items-center gap-2 px-2 py-1 text-xs hover:bg-accent"
                                  >
                                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                                      <input
                                        type="checkbox"
                                        checked={colConfig.visible.includes(c)}
                                        disabled={mandatory}
                                        onChange={() => setColConfig((old) => toggleColumn(old, c))}
                                        data-testid={`signaling-column-${c}`}
                                      />
                                      <span className="truncate">
                                        {metricMeta
                                          ? metricMeta.unit
                                            ? `${metricMeta.label} (${metricMeta.unit})`
                                            : metricMeta.label
                                          : t(`sigTable.col.${c}`)}
                                      </span>
                                      {def && !def.available && (
                                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                                          {t("sigTable.notSupplied")}
                                        </span>
                                      )}
                                      {mandatory && (
                                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                                          {t("sigTable.required")}
                                        </span>
                                      )}
                                    </label>
                                    {metricMeta && (
                                      <button
                                        type="button"
                                        className="sig-move"
                                        aria-label={t("sigTable.removeMetric", {
                                          col: metricMeta.label,
                                        })}
                                        data-testid={`signaling-remove-metric-${metricMeta.selector}`}
                                        onClick={() =>
                                          setColConfig((old) =>
                                            removeMetricColumn(old, metricMeta.selector),
                                          )
                                        }
                                      >
                                        <X size={12} />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="sig-move"
                                      disabled={i === 0}
                                      aria-label={t("sigTable.moveUp", {
                                        col: metricMeta ? metricMeta.label : t(`sigTable.col.${c}`),
                                      })}
                                      onClick={() => setColConfig((old) => moveColumn(old, c, -1))}
                                    >
                                      <ChevronUp size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      className="sig-move"
                                      disabled={i === colConfig.order.length - 1}
                                      aria-label={t("sigTable.moveDown", {
                                        col: metricMeta ? metricMeta.label : t(`sigTable.col.${c}`),
                                      })}
                                      onClick={() => setColConfig((old) => moveColumn(old, c, 1))}
                                    >
                                      <ChevronDown size={12} />
                                    </button>
                                  </div>
                                );
                              })}
                              <DropdownMenuSeparator />
                              <button
                                type="button"
                                onClick={() => setMetricPickerOpen(true)}
                                className="flex w-full items-center gap-2 px-2 py-1 text-left text-xs hover:bg-accent"
                                data-testid="signaling-add-metric"
                              >
                                <Plus size={12} aria-hidden="true" />
                                {t("sigTable.addMetric")}
                              </button>
                              <DropdownMenuSeparator />
                              <button
                                type="button"
                                onClick={() => setColConfig(defaultColumns())}
                                className="w-full px-2 py-1 text-left text-xs hover:bg-accent"
                              >
                                {t("sigTable.resetColumns")}
                              </button>
                            </DropdownMenuContent>
                          </DropdownMenu>
                          <Dialog open={metricPickerOpen} onOpenChange={setMetricPickerOpen}>
                            <DialogContent className="max-w-md">
                              <DialogHeader>
                                <DialogTitle>{t("sigTable.addMetricTitle")}</DialogTitle>
                              </DialogHeader>
                              <div className="max-h-[60vh] overflow-y-auto">
                                <MetricsCatalogSidebar
                                  projectId={projectId}
                                  selected={colConfig.metrics.map((m) => m.selector)}
                                  onToggle={toggleMetricColumn}
                                  searchRef={metricSearchRef}
                                />
                              </div>
                            </DialogContent>
                          </Dialog>
                          <button
                            type="button"
                            className="sig-tool sig-tool-icon"
                            aria-label={t("sigTable.export")}
                            title={t("sigTable.export")}
                            disabled={!listing.data}
                            onClick={() => void exportCsv()}
                          >
                            <Download size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="sig-tool sig-tool-icon"
                            aria-label={t("sigTable.clear")}
                            title={t("sigTable.clear")}
                            data-testid="sig-clear-filters"
                            disabled={!filtersActive}
                            onClick={() => {
                              setMessageFilter(ALL_MESSAGE_FILTERS);
                              setSearch("");
                              setProtocols(layers);
                              setDirection("");
                              setTechnology("");
                              setProcedure("");
                              setRange(undefined);
                              resetPage();
                            }}
                          >
                            <FilterX size={14} aria-hidden="true" />
                          </button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="sig-tool sig-tool-icon"
                            aria-label={t(
                              inspectionExpanded
                                ? "sigTable.restoreInspection"
                                : "sigTable.expandInspection",
                            )}
                            title={t(
                              inspectionExpanded
                                ? "sigTable.restoreInspection"
                                : "sigTable.expandInspection",
                            )}
                            aria-pressed={inspectionExpanded}
                            data-testid="sig-messages-fullscreen"
                            onClick={toggleInspectionExpanded}
                          >
                            {inspectionExpanded ? (
                              <Minimize size={14} aria-hidden="true" />
                            ) : (
                              <Maximize size={14} aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                      </header>
                      <div
                        className="min-h-0 flex-1 overflow-auto"
                        data-testid="sig-table-scroll"
                        ref={tableScroll}
                      >
                        <table className="sig-table" aria-label={t("sigTable.title")}>
                          <thead>
                            <tr>
                              {shownCols.map((c) => {
                                const metricMeta = isMetricCol(c)
                                  ? colConfig.metrics.find((m) => metricColId(m.selector) === c)
                                  : undefined;
                                const def = COLUMNS.find((d) => d.key === c) ?? {
                                  key: c as ColKey,
                                  available: true,
                                  numeric: true,
                                };
                                const label = metricMeta
                                  ? metricMeta.unit
                                    ? `${metricMeta.label} (${metricMeta.unit})`
                                    : metricMeta.label
                                  : t(`sigTable.col.${c}`);
                                const active = def.sortKey && sort === def.sortKey;
                                return (
                                  <th
                                    key={c}
                                    data-col={c}
                                    className={def.numeric ? "num" : undefined}
                                    title={
                                      def.available ? undefined : t("sigTable.notSuppliedHint")
                                    }
                                    aria-sort={
                                      active
                                        ? order === "asc"
                                          ? "ascending"
                                          : "descending"
                                        : undefined
                                    }
                                  >
                                    {def.sortKey ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSort(def.sortKey!);
                                          setOrder((old) =>
                                            sort === def.sortKey && old === "asc" ? "desc" : "asc",
                                          );
                                          resetPage();
                                        }}
                                      >
                                        {label}
                                        {active ? (
                                          order === "asc" ? (
                                            <ArrowUp size={11} aria-hidden="true" />
                                          ) : (
                                            <ArrowDown size={11} aria-hidden="true" />
                                          )
                                        ) : (
                                          <ArrowUpDown
                                            size={11}
                                            aria-hidden="true"
                                            className="opacity-40"
                                          />
                                        )}
                                      </button>
                                    ) : (
                                      label
                                    )}
                                    {headerFilter(c, label)}
                                  </th>
                                );
                              })}
                            </tr>
                          </thead>
                          <tbody>
                            {listing.data?.rows.map((r) => {
                              const linked = linkedMessages.includes(r.seq);
                              const procHover = r.procedure_ids.some((id) => hover.includes(id));
                              return (
                                <tr
                                  className="sig-virtual-row"
                                  key={r.seq}
                                  style={
                                    {
                                      "--sig-row-color": messageRowColor(r, messageColoring),
                                    } as CSSProperties
                                  }
                                  data-row-color={
                                    messageRowColor(r, messageColoring) ? "true" : undefined
                                  }
                                  data-seq={r.seq}
                                  aria-selected={r.seq === seq}
                                  data-event-linked={linked}
                                  data-procedure-highlight={procHover}
                                  data-related={r.seq !== seq && (linked || procHover)}
                                  onMouseEnter={() => setHover(r.procedure_ids)}
                                  onMouseLeave={() => setHover([])}
                                  onClick={() => chooseSeq(r.seq)}
                                >
                                  {shownCols.map((c) => (
                                    <td
                                      key={c}
                                      data-col={c}
                                      className={
                                        (
                                          COLUMNS.find((d) => d.key === c) ?? {
                                            key: c as ColKey,
                                            available: true,
                                            numeric: true,
                                          }
                                        ).numeric
                                          ? "num"
                                          : undefined
                                      }
                                    >
                                      {renderCell(c, r)}
                                    </td>
                                  ))}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        {listing.data && listing.data.rows.length === 0 && (
                          <p
                            role="status"
                            className="p-6 text-center text-xs text-muted-foreground"
                          >
                            {t("sigTable.empty")}
                          </p>
                        )}
                      </div>
                      <footer className="sig-footer flex shrink-0 flex-wrap items-center gap-2 border-t px-2.5 py-1">
                        <nav
                          className="flex items-center gap-1"
                          aria-label={t("sigTable.pagination")}
                        >
                          <button
                            type="button"
                            className="sig-page"
                            aria-label={t("sigTable.previous")}
                            disabled={!listing.data || listing.data.page <= 1}
                            onClick={() => setPage((listing.data?.page ?? 1) - 1)}
                          >
                            <ChevronLeft size={14} />
                          </button>
                          {listing.data &&
                            pageItems(listing.data.page, Math.max(1, listing.data.pages)).map(
                              (p, i) =>
                                p === "…" ? (
                                  <span key={`gap-${i}`} className="px-1 text-muted-foreground">
                                    …
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    key={p}
                                    className="sig-page"
                                    aria-current={p === listing.data!.page ? "page" : undefined}
                                    onClick={() => setPage(p)}
                                  >
                                    {p}
                                  </button>
                                ),
                            )}
                          <button
                            type="button"
                            className="sig-page"
                            aria-label={t("sigTable.next")}
                            disabled={!listing.data || listing.data.page >= listing.data.pages}
                            onClick={() => setPage((listing.data?.page ?? 1) + 1)}
                          >
                            <ChevronRight size={14} />
                          </button>
                        </nav>
                        <label className="flex items-center" title={t("sigTable.rowsPerPage")}>
                          <select
                            className="sig-select sig-page-size"
                            aria-label={t("sigTable.rowsPerPage")}
                            value={size}
                            onChange={(e) => {
                              setSize(Number(e.target.value));
                              resetPage();
                            }}
                          >
                            {[25, 50, 100, 250, 500].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                        <span className="sig-page-range ml-auto text-muted-foreground">
                          {listing.data && listing.data.total > 0
                            ? t("sigTable.range", {
                                from: fmtInt((listing.data.page - 1) * listing.data.size + 1),
                                to: fmtInt(
                                  Math.min(
                                    listing.data.total,
                                    listing.data.page * listing.data.size,
                                  ),
                                ),
                                total: fmtInt(listing.data.total),
                              })
                            : ""}
                        </span>
                        {listing.isFetching && (
                          <span role="status" className="text-muted-foreground">
                            {t("sigTable.loading")}
                          </span>
                        )}
                      </footer>
                    </section>
                  </Panel>
                  <Separator
                    className="signaling-separator"
                    aria-label="Taille de la liste et du décodeur"
                  />
                  <Panel
                    id="details"
                    defaultSize={embedded ? "42%" : "30%"}
                    minSize={embedded ? 120 : narrow ? 300 : 360}
                  >
                    <section
                      className="sig-inspector signaling-pane flex flex-col rounded-lg border bg-card text-xs"
                      aria-label="Inspecteur de message"
                      data-testid="signaling-inspector"
                    >
                      <header className="sig-inspector-head shrink-0 border-b px-3 py-2">
                        <h2 className="sig-inspector-title break-words">
                          {seq !== undefined ? (
                            <>
                              <span className="font-mono">#{seq}</span>
                              {" — "}
                              {selected?.message_name ?? "…"}
                            </>
                          ) : (
                            t("sigTable.selectMessage")
                          )}
                        </h2>
                        {seq !== undefined && (
                          <div
                            className="sig-inspector-meta mt-1.5 flex flex-wrap items-center gap-1"
                            data-testid="inspector-meta"
                          >
                            <span className="sig-chip">
                              <Clock size={12} aria-hidden="true" />
                              {timeShown(selected?.t_rel_s)} s
                            </span>
                            {layerBadge(selected?.protocol)}
                            {directionBadge(selected?.direction ?? null)}
                            {selected?.technology && (
                              <span className="sig-chip">{selected.technology}</span>
                            )}
                            {(() => {
                              const s = rrcStateAt(selected?.t_rel_s, provenRrc);
                              return s ? (
                                <span className={`sig-state sig-state-${s.state.toLowerCase()}`}>
                                  RRC : {t(`sigTable.rrc.${s.state}`)}
                                </span>
                              ) : null;
                            })()}
                            {selected?.pci != null && (
                              <span className="sig-chip">PCI {selected.pci}</span>
                            )}
                          </div>
                        )}
                      </header>
                      {messageSelection !== null &&
                        seq !== undefined &&
                        !selectedRows.some((row) => row.seq === seq) &&
                        !listing.isFetching && (
                          <p className="sig-selection-note" role="status">
                            {t("sigFilters.selectedOutside", { seq })}
                          </p>
                        )}
                      {seq === undefined ? (
                        <p role="status" className="p-4 text-muted-foreground">
                          {t("sigTable.selectHint")}
                        </p>
                      ) : (
                        <div className={embedded ? "sig-inspector-split" : "contents"}>
                          <div className={embedded ? "sig-inspector-main" : "contents"}>
                          <div
                            role="tablist"
                            className="sig-tabs flex shrink-0 gap-1 border-b px-3"
                            data-testid="inspector-tabs"
                          >
                            {shownInspectorTabs.map((name) => (
                              <button
                                role="tab"
                                type="button"
                                aria-selected={shownInspectorTab === name}
                                key={name}
                                onClick={() => setInspectorTab(name)}
                                data-testid={`inspector-tab-${name.toLowerCase().replace(/[^a-z]/g, "")}`}
                              >
                                {name}
                              </button>
                            ))}
                          </div>
                          {details.isError ? (
                            <p role="alert" className="m-3">
                              Erreur de récupération du décodage.{" "}
                              <button className="underline" onClick={() => void details.refetch()}>
                                Réessayer le décodage
                              </button>
                            </p>
                          ) : details.isPending ? (
                            <p role="status" className="m-3">
                              Chargement du décodage…
                            </p>
                          ) : (
                            details.data && (
                              <div
                                className="flex min-h-0 flex-1 flex-col break-words px-3 pt-2"
                                data-testid="inspector-content"
                              >
                                {shownInspectorTab === "Payload" ? (
                                  details.data.parameters.length ? (
                                    <div className="min-h-0 flex-1">
                                      <DecoderTree
                                        key={`${capture}:${seq}`}
                                        parameters={details.data.parameters}
                                      />
                                    </div>
                                  ) : (
                                    <p
                                      className="text-muted-foreground"
                                      data-testid="inspector-no-params"
                                    >
                                      —
                                    </p>
                                  )
                                ) : shownInspectorTab === "Hexadécimal" ? (
                                  <div className="min-h-0 flex-1 overflow-auto">
                                    <pre
                                      className="whitespace-pre-wrap break-all font-mono text-xs"
                                      data-testid="inspector-hex"
                                    >
                                      {details.data.hex}
                                    </pre>
                                  </div>
                                ) : shownInspectorTab === "Paramètres" ? (
                                  <div className="min-h-0 flex-1 overflow-auto">
                                    {details.data.parameters.length ? (
                                      <table
                                        className="w-full text-xs"
                                        aria-label="Paramètres décodés"
                                        data-testid="inspector-params"
                                      >
                                        <thead className="sticky top-0 bg-muted">
                                          <tr>
                                            <th className="p-1 text-left">Paramètre</th>
                                            <th className="p-1 text-left">Valeur</th>
                                            <th className="p-1 text-left">Chemin ASN.1</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {details.data.parameters.map((p, i) => (
                                            <tr
                                              key={`${p.path}:${i}`}
                                              className="border-b align-top"
                                            >
                                              <td className="p-1 font-medium">
                                                {p.param_key ?? p.path.split("/").slice(-1)[0]}
                                              </td>
                                              <td className="p-1 font-mono">{shown(p.value)}</td>
                                              <td className="p-1 font-mono text-[10px] text-muted-foreground">
                                                {p.path}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    ) : (
                                      <p role="status" className="rounded bg-muted p-3">
                                        {details.data.hex_reason ??
                                          "Aucun paramètre décodé fourni par la source."}
                                      </p>
                                    )}
                                  </div>
                                ) : shownInspectorTab === "Call Flow" ? (
                                  <div className="min-h-0 flex-1 overflow-auto">
                                    <CallFlowPanel
                                      projectId={projectId}
                                      captureId={capture}
                                      selected={selected}
                                      procedures={listing.data?.procedures ?? []}
                                      onSelect={chooseSeq}
                                      seq={seq}
                                      nearby={flowRows}
                                    />
                                  </div>
                                ) : (
                                  <div className="min-h-0 flex-1 overflow-auto">
                                    <DetailsPanel
                                      selected={selected}
                                      seq={seq}
                                      context={context}
                                      position={position}
                                      pointsData={points.data}
                                      detailsResultId={details.data?.result_id}
                                      treeSource={details.data?.tree_source}
                                      treeRouteGap={details.data?.tree_route_gap}
                                    />
                                  </div>
                                )}
                              </div>
                            )
                          )}
                          </div>
                          {embedded && (
                            <aside
                              className="sig-inspector-flow"
                              aria-label="Call Flow"
                              data-testid="inspector-callflow-side"
                            >
                              <h4>Call Flow</h4>
                              <div className="min-h-0 flex-1 overflow-auto">
                                <CallFlowPanel
                                  projectId={projectId}
                                  captureId={capture}
                                  selected={selected}
                                  procedures={listing.data?.procedures ?? []}
                                  onSelect={chooseSeq}
                                  seq={seq}
                                  nearby={flowRows}
                                />
                              </div>
                            </aside>
                          )}
                        </div>
                      )}
                    </section>
                  </Panel>
                </Group>
              </Panel>
              <Separator
                className={embedded ? "hidden" : "signaling-separator"}
                aria-label={t("signalingV2.metrics")}
              />
              <Panel
                id="metrics"
                className={embedded ? "hidden" : undefined}
                panelRef={metricsPanelRef}
                defaultSize={0}
                minSize={metricsVisible ? 220 : 0}
                collapsible
                collapsedSize={0}
                onResize={() => syncFromPanel(metricsPanelRef, metricsVisible, setMetricsVisible)}
                data-testid="signaling-metrics-panel"
              >
                {metricsVisible && (
                  <SignalingMetricsSection projectId={projectId} captureId={capture} />
                )}
              </Panel>
            </Group>
          </Panel>
        </Group>
      </div>
    </main>
  );
}
