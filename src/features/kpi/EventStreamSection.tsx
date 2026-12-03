import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Table2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getAllSignalingEvents, getSignaling } from "@/lib/api/client";
import type { RfEvent } from "@/lib/api/signaling";
import { provenStates } from "@/features/signaling/state-evidence";
import { stateIntervalLabel } from "@/features/signaling/state-presentation";
import { usePointSync } from "./point-sync";
import { markersKey, sharedTimeMarkers, useMarkers } from "./markers";
import {
  clampStreamView,
  matchesRat,
  openRrcState,
  showsNrLeg,
  stateAt,
  streamEvents,
  streamExtent,
  streamPosition,
  streamTasks,
  streamTicks,
  streamTimeAt,
  streamWindow,
  taskAt,
  type StreamCategory,
  type StreamInterval,
  type StreamRat,
  type StreamWindow,
} from "./event-stream";
import { csvFromRows } from "./panel-export";

const RATS: StreamRat[] = ["all", "LTE", "NR"];
const WINDOWS: { key: string; minutes: number | null }[] = [
  { key: "1", minutes: 1 },
  { key: "5", minutes: 5 },
  { key: "15", minutes: 15 },
  { key: "all", minutes: null },
];
const CATEGORIES: StreamCategory[] = ["rrc", "mobility", "scg", "failure"];

const seconds = (value: number) => `${value.toFixed(3)} s`;

function StateTrack({
  title,
  subtitle,
  intervals,
  window,
  tone,
  unknownLabel,
}: {
  title: string;
  subtitle: string;
  unknownLabel: string;
  intervals: StreamInterval[];
  window: StreamWindow;
  tone: "rrc" | "scg";
}) {
  const first = intervals[0];
  // Before the first published state the capture says nothing: draw it as
  // unknown rather than as an inactive state.
  const unknownEnd = first ? streamPosition(first.start, window) : 100;
  return (
    <div className="kpi-es-row">
      <div className="kpi-es-row-label">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
      {/* F9 — the lane and each band carry an accessible name, not a title alone. */}
      <div className="kpi-es-track" role="group" aria-label={title}>
        {unknownEnd > 0 && (
          <div
            className="kpi-es-unknown"
            role="img"
            aria-label={unknownLabel}
            style={{ width: `${unknownEnd}%` }}
          >
            <span>{unknownLabel}</span>
          </div>
        )}
        {intervals.map((interval) => {
          const left = streamPosition(interval.start, window);
          const right = streamPosition(interval.end, window);
          if (right <= left) return null;
          const name = `${interval.label} · ${seconds(interval.start)} → ${seconds(interval.end)}`;
          return (
            <div
              key={`${interval.start}:${interval.end}:${interval.label}`}
              role="img"
              aria-label={name}
              className={`kpi-es-segment is-${tone}${interval.connected ? " is-rrc-connected" : ""}${interval.open ? " is-open-state" : ""}${
                right - left < 1.5 ? " is-tiny" : ""
              }`}
              data-open={interval.open || undefined}
              style={{ left: `${left}%`, width: `${right - left}%` }}
              title={name}
            >
              <span>{interval.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function eventStreamCsv(
  captureId: string,
  rows: ReadonlyArray<{
    seq: number;
    t: number;
    technology: string | null;
    event: string;
    detail: string | null;
    stateAfter: string | null;
  }>,
): string {
  return csvFromRows(
    ["capture_id", "seq", "t_rel_s", "technology", "event", "detail", "state_after"],
    [...rows]
      .sort((a, b) => a.seq - b.seq)
      .map((row) => [
        captureId,
        row.seq,
        row.t,
        row.technology,
        row.event,
        row.detail,
        row.stateAfter,
      ]),
  );
}

/** Event Stream: RRC / EN-DC state bars and the capture's procedure events on
 * one time axis, with the same events as a table. Read-only presentation of
 * the signaling events API for the active capture. */
export function EventStreamSection({
  projectId,
  captureId,
  workspaceId,
  exportRef,
}: {
  projectId: string;
  captureId: string;
  workspaceId?: string | undefined;
  /** Filled with the CSV of the events shown, for the panel's ⋮ → Export › CSV. */
  exportRef?: MutableRefObject<(() => string) | null> | undefined;
}) {
  const { t } = useTranslation();
  // Markers shared by the workspace (placed on a graph with Sync ON).
  const [markerState] = useMarkers(markersKey(projectId, captureId, workspaceId ?? "metrics"));
  const sharedMarkers = useMemo(() => sharedTimeMarkers(markerState), [markerState]);
  const [rat, setRat] = useState<StreamRat>("all");
  const [failuresOnly, setFailuresOnly] = useState(false);
  const [windowKey, setWindowKey] = useState("all");
  // 1.161.11 — window chosen with the bottom navigator; null = preset window.
  const [view, setView] = useState<StreamWindow | null>(null);
  const [tableVisible, setTableVisible] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Time cursor: a local reading aid. It issues no request and selects no point.
  const [cursor, setCursor] = useState<number | null>(null);
  const cursorLayer = useRef<HTMLDivElement>(null);
  const pointSync = usePointSync();
  const syncedTime =
    pointSync.enabled &&
    pointSync.selection?.projectId === projectId &&
    pointSync.selection.captureId === captureId &&
    typeof pointSync.selection.tRelS === "number"
      ? pointSync.selection.tRelS
      : null;
  // With point sync on, the cursor follows the point selected in another panel.
  useEffect(() => {
    if (syncedTime !== null) setCursor(syncedTime);
  }, [syncedTime]);

  const query = useQuery({
    queryKey: ["kpi-event-stream", projectId, captureId],
    queryFn: ({ signal }) =>
      // 5000 is the backend maximum page size (/signaling/events `le=5000`):
      // fewer sequential pages before the panel can render.
      getAllSignalingEvents(projectId, { capture_id: captureId, view: "rf", limit: 5000 }, signal),
    staleTime: 60_000,
  });
  const events = query.data?.events;
  // Same overview request as the Signaling timeline: it carries the state
  // intervals that `state-evidence.ts` validates. States are never rebuilt here.
  const overview = useQuery({
    queryKey: ["kpi-event-stream-states", projectId, captureId],
    queryFn: ({ signal }) =>
      getSignaling(projectId, "timeline", { capture_id: captureId, bucket_s: 10 }, signal),
    staleTime: 60_000,
  });
  const stateEvents = overview.data?.state_events;
  // Tasks come from the same overview response (`task_events`): no extra request.
  const tasks = useMemo(
    () => streamTasks((overview.data?.task_events ?? []) as unknown as RfEvent[]),
    [overview.data?.task_events],
  );

  const model = useMemo(() => {
    const all = events ?? [];
    const proven = provenStates((stateEvents ?? []) as unknown as RfEvent[], captureId);
    const bars = (keep: (state: (typeof proven)[number]) => boolean): StreamInterval[] =>
      proven
        .filter(keep)
        .map((state) => ({
          start: state.startS,
          end: state.endS,
          label: stateIntervalLabel(state, t),
          // RRC Connected shares its fill token with the Signaling RRC lane.
          ...(state.track === "RRC_STATE" && state.state === "CONNECTED"
            ? { connected: true }
            : {}),
        }))
        .sort((a, b) => a.start - b.start);
    const rrc = bars((state) => state.track === "RRC_STATE");
    const nr = bars((state) => state.track === "UE_STATE" && state.technology !== "LTE");
    const extent = streamExtent(all, [...rrc, ...nr]);
    // 1.161.13 — a state opened but never closed in the capture is drawn as an
    // open band to the end of the axis, labelled as open (not as proven).
    const open = openRrcState((stateEvents ?? []) as unknown as RfEvent[], rrc);
    if (open && extent && extent[1] > open.start) {
      const stateKey =
        open.state.toUpperCase() === "CONNECTED"
          ? "signalingV2.connected"
          : open.state.toUpperCase() === "IDLE"
            ? "signalingV2.idle"
            : null;
      rrc.push({
        start: open.start,
        end: extent[1],
        label: t("eventStream.openState", { state: stateKey ? t(stateKey) : open.state }),
        open: true,
      });
    }
    const minutes = WINDOWS.find((option) => option.key === windowKey)?.minutes ?? null;
    // The window follows the instant selected in another panel; with no
    // selection it ends at the last event, not at the end of the capture.
    let lastEvent: number | null = null;
    for (const event of all) {
      if (event.t_rel_s !== null && (lastEvent === null || event.t_rel_s > lastEvent))
        lastEvent = event.t_rel_s;
    }
    const window = extent
      ? view
        ? clampStreamView(view, extent)
        : streamWindow(extent, minutes, { centre: syncedTime, end: lastEvent })
      : null;
    const visible = window
      ? streamEvents(all).filter(
          (item) =>
            item.t >= window[0] &&
            item.t <= window[1] &&
            matchesRat(item.event, rat) &&
            (!failuresOnly || item.category === "failure"),
        )
      : [];
    return { extent, window, rrc, nr, visible };
  }, [captureId, events, failuresOnly, rat, stateEvents, syncedTime, t, view, windowKey]);

  // ⋮ → Export › CSV: the events shown (window, technology and failure
  // filters applied), in source order (seq). Missing → empty cell, never 0.
  useEffect(() => {
    if (!exportRef) return;
    exportRef.current = model.window
      ? () =>
          eventStreamCsv(
            captureId,
            model.visible.map((item) => ({
              seq: item.event.seq,
              t: item.t,
              technology: item.event.attrs.technology ?? null,
              event: item.event.label,
              detail: item.event.cause ?? null,
              stateAfter: stateAt(model.rrc, item.t),
            })),
          )
      : null;
    return () => {
      exportRef.current = null;
    };
  }, [captureId, exportRef, model]);

  if (query.isPending) {
    return (
      <p role="status" className="p-4 text-xs text-muted-foreground">
        {t("eventStream.loading")}
      </p>
    );
  }
  if (query.isError) {
    return (
      <p role="alert" className="p-4 text-xs text-destructive">
        {t("eventStream.loadError")}
      </p>
    );
  }
  const { extent, window, rrc, nr, visible } = model;
  if (!extent || !window) {
    return (
      <p role="status" className="p-4 text-xs text-muted-foreground">
        {t("eventStream.empty")}
      </p>
    );
  }
  const nrLegShown = showsNrLeg(rat);
  const rrcNow = stateAt(rrc, extent[1] - 1e-6);
  const nrNow = stateAt(nr, extent[1] - 1e-6);
  const ticks = streamTicks(window);
  const tasksInView = tasks.filter(
    (task) => (task.end ?? task.start) >= window[0] && task.start <= window[1],
  );
  // The cursor as drawn: null when unset or outside the visible window.
  const at = cursor !== null && cursor >= window[0] && cursor <= window[1] ? cursor : null;
  const cursorStep = Math.max(0.001, (window[1] - window[0]) / 200);
  const moveCursor = (clientX: number) => {
    const box = cursorLayer.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    setCursor(streamTimeAt((clientX - box.left) / box.width, window));
  };
  // Scrubbing: the cursor follows the pointer, at most once per frame.
  const startScrub = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    moveCursor(event.clientX);
    let frame = 0;
    let latest = event.clientX;
    const move = (moveEvent: PointerEvent) => {
      latest = moveEvent.clientX;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        moveCursor(latest);
      });
    };
    const end = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
      if (frame) cancelAnimationFrame(frame);
      moveCursor(latest);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
  };
  // Last event at or before the cursor: marked in the table, never selected.
  const cursorEventId =
    at !== null ? (visible.filter((item) => item.t <= at).at(-1)?.event.id ?? null) : null;

  return (
    <section
      className="kpi-es"
      data-testid="kpi-event-stream-section"
      data-table-hidden={tableVisible ? undefined : "true"}
    >
      <div className="kpi-es-bar">
        <div className="kpi-es-status">
          <span>{t("eventStream.summary", { count: visible.length })}</span>
          <strong className="kpi-es-chip">{rrcNow ?? t("eventStream.unknownState")}</strong>
          {nrLegShown && (
            <strong className="kpi-es-chip">
              {t("eventStream.scgTrack")}: {nrNow ?? t("eventStream.unknown")}
            </strong>
          )}
        </div>

        <div className="kpi-es-filters">
          <div role="group" aria-label={t("eventStream.technology")} className="kpi-es-pills">
            {RATS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={rat === option}
                onClick={() => setRat(option)}
              >
                {option === "all" ? t("eventStream.all") : option}
              </button>
            ))}
          </div>
          <label className="kpi-es-check">
            <input
              type="checkbox"
              checked={failuresOnly}
              onChange={(event) => setFailuresOnly(event.target.checked)}
            />
            {t("eventStream.failures")}
          </label>
          <span className="kpi-es-separator" aria-hidden="true" />
          <div role="group" aria-label={t("eventStream.window")} className="kpi-es-pills">
            {WINDOWS.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={view === null && windowKey === option.key}
                onClick={() => {
                  setView(null);
                  setWindowKey(option.key);
                }}
              >
                {option.minutes === null
                  ? t("eventStream.all")
                  : t("eventStream.minutes", { count: option.minutes })}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="kpi-es-toggle"
            aria-pressed={tableVisible}
            onClick={() => setTableVisible((value) => !value)}
            data-testid="kpi-event-stream-table-toggle"
          >
            <Table2 size={14} aria-hidden="true" />
            {t(tableVisible ? "eventStream.hideTable" : "eventStream.showTable")}
          </button>
        </div>
      </div>

      <div className="kpi-es-chart">
        <div className="kpi-es-plot">
          {/* F13 — "no proven state" only once the state request has answered;
              while it loads, or if it fails, say so instead. */}
          {overview.isPending ? (
            <p
              role="status"
              className="kpi-es-nostate"
              data-testid="kpi-event-stream-state-loading"
            >
              {t("eventStream.stateLoading")}
            </p>
          ) : overview.isError ? (
            <p role="alert" className="kpi-es-nostate" data-testid="kpi-event-stream-state-error">
              {t("eventStream.stateLoadError")}
            </p>
          ) : rrc.length === 0 && nr.length === 0 ? (
            <p role="status" className="kpi-es-nostate" data-testid="kpi-event-stream-no-state">
              {t("eventStream.noState")}
            </p>
          ) : (
            <>
              <StateTrack
                title={t("eventStream.rrcTrack")}
                subtitle={t("eventStream.rrcTrackHint")}
                intervals={rrc}
                window={window}
                tone="rrc"
                unknownLabel={t("eventStream.unknown")}
              />
              {nrLegShown && (
                <StateTrack
                  title={t("eventStream.scgTrack")}
                  subtitle={t("eventStream.scgTrackHint")}
                  intervals={nr}
                  window={window}
                  tone="scg"
                  unknownLabel={t("eventStream.unknown")}
                />
              )}
            </>
          )}
          <div className="kpi-es-row is-events">
            <div className="kpi-es-row-label">
              <strong>{t("eventStream.events")}</strong>
              <span>{t("eventStream.inView", { count: visible.length })}</span>
            </div>
            <div className="kpi-es-lane">
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="kpi-es-grid"
                  style={{ left: `${streamPosition(tick, window)}%` }}
                />
              ))}
              {visible.map((item) => (
                <button
                  key={item.event.id}
                  type="button"
                  className={`kpi-es-marker is-${item.category}${selectedId === item.event.id ? " is-selected" : ""}`}
                  style={{ left: `${streamPosition(item.t, window)}%` }}
                  title={`${item.event.label} · ${seconds(item.t)}`}
                  aria-label={`${item.event.label} · ${seconds(item.t)}`}
                  aria-pressed={selectedId === item.event.id}
                  onClick={() => setSelectedId(item.event.id)}
                />
              ))}
            </div>
          </div>
          <div className="kpi-es-row" data-testid="kpi-event-stream-tasks">
            <div className="kpi-es-row-label">
              <strong>{t("eventStream.tasks")}</strong>
              <span>{t("eventStream.inView", { count: tasksInView.length })}</span>
            </div>
            <div className="kpi-es-track is-tasks" role="group" aria-label={t("eventStream.tasks")}>
              {tasksInView.map((task) => {
                const left = streamPosition(task.start, window);
                const right = task.end === null ? left : streamPosition(task.end, window);
                const name =
                  task.end === null
                    ? `${task.label} · ${seconds(task.start)} · ${t("eventStream.taskNoEnd")}`
                    : `${task.label} · ${seconds(task.start)} → ${seconds(task.end)}`;
                return (
                  <div
                    key={task.id}
                    role="img"
                    aria-label={name}
                    className={`kpi-es-segment is-task${task.end === null ? " is-open" : ""}`}
                    style={
                      task.end === null
                        ? { left: `${left}%` }
                        : { left: `${left}%`, width: `${Math.max(0, right - left)}%` }
                    }
                    title={name}
                  >
                    {task.end !== null && <span>{task.label}</span>}
                  </div>
                );
              })}
              {tasksInView.length === 0 && (
                <span className="kpi-es-track-empty">{t("eventStream.noTask")}</span>
              )}
            </div>
          </div>
          <div className="kpi-es-row">
            <div className="kpi-es-row-label">
              <span>{t("eventStream.cursorHint")}</span>
            </div>
            <div
              className="kpi-es-axis is-scrub"
              data-testid="kpi-event-stream-scrub"
              onPointerDown={startScrub}
            >
              {ticks.map((tick) => (
                <span key={tick} style={{ left: `${streamPosition(tick, window)}%` }}>
                  {`${tick} s`}
                </span>
              ))}
            </div>
          </div>
          <div className="kpi-es-cursor-layer" ref={cursorLayer}>
            {sharedMarkers
              .filter((marker) => marker.t >= window[0] && marker.t <= window[1])
              .map((marker) => (
                <button
                  key={marker.id}
                  type="button"
                  className="kpi-es-marker-line"
                  style={{ left: `${streamPosition(marker.t, window)}%`, color: marker.color }}
                  title={`${marker.id} · ${seconds(marker.t)}`}
                  data-testid={`kpi-event-stream-marker-${marker.id}`}
                  onClick={() => setCursor(marker.t)}
                >
                  <span>{marker.id}</span>
                </button>
              ))}
            {at !== null && (
              <div
                className="kpi-es-cursor"
                style={{ left: `${streamPosition(at, window)}%` }}
                role="slider"
                tabIndex={0}
                aria-label={t("eventStream.cursor")}
                aria-valuemin={window[0]}
                aria-valuemax={window[1]}
                aria-valuenow={at}
                aria-valuetext={seconds(at)}
                data-testid="kpi-event-stream-cursor"
                data-cursor-s={at}
                onPointerDown={startScrub}
                onKeyDown={(event) => {
                  const direction =
                    event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
                  if (!direction) return;
                  event.preventDefault();
                  const step = cursorStep * (event.shiftKey ? 10 : 1);
                  setCursor(Math.max(window[0], Math.min(window[1], at + direction * step)));
                }}
              >
                <span>{seconds(at)}</span>
              </div>
            )}
          </div>
        </div>
        <StreamNavigator
          extent={extent}
          window={window}
          label={t("eventStream.navigator")}
          startLabel={t("eventStream.navigatorStart")}
          endLabel={t("eventStream.navigatorEnd")}
          onChange={setView}
        />
        {at !== null && (
          <p className="kpi-es-readout" data-testid="kpi-event-stream-readout">
            <strong>{seconds(at)}</strong>
            <span>
              {t("eventStream.rrcTrack")}: {stateAt(rrc, at) ?? t("eventStream.unknown")}
            </span>
            {nrLegShown && (
              <span>
                {t("eventStream.scgTrack")}: {stateAt(nr, at) ?? t("eventStream.unknown")}
              </span>
            )}
            <span>
              {t("eventStream.tasks")}: {taskAt(tasks, at) ?? "—"}
            </span>
            <button type="button" onClick={() => setCursor(null)}>
              {t("eventStream.cursorClear")}
            </button>
          </p>
        )}
        <div className="kpi-es-legend">
          {CATEGORIES.map((category) => (
            <span key={category}>
              <i className={`is-${category}`} aria-hidden="true" />
              {t(`eventStream.category.${category}`)}
            </span>
          ))}
          <span>
            <i className="is-unknown" aria-hidden="true" />
            {t("eventStream.unknownLegend")}
          </span>
        </div>
        <p className="kpi-es-note">{t("eventStream.note")}</p>
      </div>

      {tableVisible && (
        <div className="kpi-es-table-scroll">
          <table className="kpi-es-table" aria-label={t("eventStream.title")}>
            <thead>
              <tr>
                <th>{t("eventStream.col.time")}</th>
                <th>{t("eventStream.col.rat")}</th>
                <th>{t("eventStream.col.event")}</th>
                <th>{t("eventStream.col.detail")}</th>
                <th>{t("eventStream.col.stateAfter")}</th>
                <th>{t("eventStream.col.seq")}</th>
              </tr>
            </thead>
            <tbody>
              {[...visible].reverse().map((item) => {
                const technology = item.event.attrs.technology;
                return (
                  <tr
                    key={item.event.id}
                    aria-selected={selectedId === item.event.id}
                    data-at-cursor={cursorEventId === item.event.id ? "true" : undefined}
                    onClick={() => setSelectedId(item.event.id)}
                  >
                    <td className="num">{seconds(item.t)}</td>
                    <td>
                      {technology ? (
                        <span className={`kpi-es-rat is-${technology.toLowerCase()}`}>
                          {technology}
                        </span>
                      ) : (
                        t("eventStream.na")
                      )}
                    </td>
                    <td>
                      <span className="kpi-es-event">
                        <i className={`is-${item.category}`} aria-hidden="true" />
                        {item.event.label}
                      </span>
                    </td>
                    <td>{item.event.cause ?? "—"}</td>
                    <td>{stateAt(rrc, item.t) ?? t("eventStream.na")}</td>
                    <td className="num">{item.event.seq}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visible.length === 0 && (
            <p role="status" className="p-6 text-center text-xs text-muted-foreground">
              {t("eventStream.noEventInView")}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * 1.161.11 — Bottom time navigator: the whole capture as a bar with the
 * visible window as a draggable range. Drag the body to pan, a handle to
 * zoom in or out. Display only: no request, no selection.
 */
function StreamNavigator({
  extent,
  window,
  label,
  startLabel,
  endLabel,
  onChange,
}: {
  extent: StreamWindow;
  window: StreamWindow;
  label: string;
  startLabel: string;
  endLabel: string;
  onChange: (view: StreamWindow) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const total = Math.max(1e-9, extent[1] - extent[0]);
  const left = ((window[0] - extent[0]) / total) * 100;
  const width = ((window[1] - window[0]) / total) * 100;
  const drag = (mode: "start" | "end" | "move") => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const box = bar.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const originX = event.clientX;
    const origin = window;
    const move = (moveEvent: PointerEvent) => {
      const dt = ((moveEvent.clientX - originX) / box.width) * total;
      const next: StreamWindow =
        mode === "move"
          ? [origin[0] + dt, origin[1] + dt]
          : mode === "start"
            ? [Math.min(origin[0] + dt, origin[1]), origin[1]]
            : [origin[0], Math.max(origin[1] + dt, origin[0])];
      if (mode === "start") onChange(clampStreamView([next[0], next[1]], [extent[0], origin[1]]));
      else if (mode === "end") onChange(clampStreamView(next, [origin[0], extent[1]]));
      else onChange(clampStreamView(next, extent));
    };
    const end = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
  };
  const step = total / 50;
  const keys = (mode: "start" | "end") => (event: ReactKeyboardEvent<HTMLElement>) => {
    const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!direction) return;
    event.preventDefault();
    const dt = direction * step;
    onChange(
      mode === "start"
        ? clampStreamView([Math.min(window[0] + dt, window[1]), window[1]], [extent[0], window[1]])
        : clampStreamView([window[0], Math.max(window[1] + dt, window[0])], [window[0], extent[1]]),
    );
  };
  return (
    <div className="kpi-es-nav" data-testid="kpi-event-stream-navigator">
      <span className="kpi-es-nav-label">{label}</span>
      <div className="kpi-es-nav-bar" ref={bar}>
        <div
          className="kpi-es-nav-range"
          style={{ left: `${left}%`, width: `${Math.max(0.5, width)}%` }}
          onPointerDown={drag("move")}
          data-testid="kpi-event-stream-navigator-range"
        >
          <span
            className="kpi-es-nav-handle is-start"
            role="slider"
            tabIndex={0}
            aria-label={startLabel}
            aria-valuemin={extent[0]}
            aria-valuemax={window[1]}
            aria-valuenow={window[0]}
            onPointerDown={drag("start")}
            onKeyDown={keys("start")}
          />
          <span
            className="kpi-es-nav-handle is-end"
            role="slider"
            tabIndex={0}
            aria-label={endLabel}
            aria-valuemin={window[0]}
            aria-valuemax={extent[1]}
            aria-valuenow={window[1]}
            onPointerDown={drag("end")}
            onKeyDown={keys("end")}
          />
        </div>
      </div>
    </div>
  );
}
