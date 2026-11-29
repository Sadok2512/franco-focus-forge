import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Table2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getAllSignalingEvents, getSignaling } from "@/lib/api/client";
import type { RfEvent } from "@/lib/api/signaling";
import { provenStates, stateLabelKey } from "@/features/signaling/state-evidence";
import {
  matchesRat,
  stateAt,
  streamEvents,
  streamExtent,
  streamPosition,
  streamTicks,
  streamWindow,
  type StreamCategory,
  type StreamInterval,
  type StreamRat,
  type StreamWindow,
} from "./event-stream";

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
      <div className="kpi-es-track">
        {unknownEnd > 0 && (
          <div className="kpi-es-unknown" style={{ width: `${unknownEnd}%` }}>
            <span>{unknownLabel}</span>
          </div>
        )}
        {intervals.map((interval) => {
          const left = streamPosition(interval.start, window);
          const right = streamPosition(interval.end, window);
          if (right <= left) return null;
          return (
            <div
              key={`${interval.start}:${interval.end}:${interval.label}`}
              className={`kpi-es-segment is-${tone}`}
              style={{ left: `${left}%`, width: `${right - left}%` }}
              title={`${interval.label} · ${seconds(interval.start)} → ${seconds(interval.end)}`}
            >
              <span>{interval.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Event Stream: RRC / EN-DC state bars and the capture's procedure events on
 * one time axis, with the same events as a table. Read-only presentation of
 * the signaling events API for the active capture. */
export function EventStreamSection({
  projectId,
  captureId,
}: {
  projectId: string;
  captureId: string;
}) {
  const { t } = useTranslation();
  const [rat, setRat] = useState<StreamRat>("all");
  const [failuresOnly, setFailuresOnly] = useState(false);
  const [windowKey, setWindowKey] = useState("all");
  const [tableVisible, setTableVisible] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["kpi-event-stream", projectId, captureId],
    queryFn: ({ signal }) =>
      getAllSignalingEvents(projectId, { capture_id: captureId, view: "rf", limit: 2000 }, signal),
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

  const model = useMemo(() => {
    const all = events ?? [];
    const proven = provenStates((stateEvents ?? []) as unknown as RfEvent[], captureId);
    const bars = (keep: (state: (typeof proven)[number]) => boolean): StreamInterval[] =>
      proven
        .filter(keep)
        .map((state) => ({
          start: state.startS,
          end: state.endS,
          label: t(stateLabelKey(state)),
        }))
        .sort((a, b) => a.start - b.start);
    const rrc = bars((state) => state.track === "RRC_STATE");
    const nr = bars((state) => state.track === "UE_STATE" && state.technology !== "LTE");
    const extent = streamExtent(all, [...rrc, ...nr]);
    const minutes = WINDOWS.find((option) => option.key === windowKey)?.minutes ?? null;
    const window = extent ? streamWindow(extent, minutes) : null;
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
  }, [captureId, events, failuresOnly, rat, stateEvents, t, windowKey]);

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
  const rrcNow = stateAt(rrc, extent[1] - 1e-6);
  const nrNow = stateAt(nr, extent[1] - 1e-6);
  const ticks = streamTicks(window);

  return (
    <section className="kpi-es" data-testid="kpi-event-stream-section">
      <div className="kpi-es-bar">
        <div className="kpi-es-status">
          <span>{t("eventStream.summary", { count: visible.length })}</span>
          <strong className="kpi-es-chip">{rrcNow ?? t("eventStream.unknownState")}</strong>
          <strong className="kpi-es-chip">
            {t("eventStream.scgTrack")}: {nrNow ?? t("eventStream.unknown")}
          </strong>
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
                aria-pressed={windowKey === option.key}
                onClick={() => setWindowKey(option.key)}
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
        {rrc.length === 0 && nr.length === 0 ? (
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
            <StateTrack
              title={t("eventStream.scgTrack")}
              subtitle={t("eventStream.scgTrackHint")}
              intervals={nr}
              window={window}
              tone="scg"
              unknownLabel={t("eventStream.unknown")}
            />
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
        <div className="kpi-es-row">
          <div className="kpi-es-row-label" />
          <div className="kpi-es-axis">
            {ticks.map((tick) => (
              <span key={tick} style={{ left: `${streamPosition(tick, window)}%` }}>
                {`${tick} s`}
              </span>
            ))}
          </div>
        </div>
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
