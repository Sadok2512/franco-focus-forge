// Event Stream panel — presentation helpers only. Point events come from the
// signaling events API; state bars are the intervals validated by
// `signaling/state-evidence.ts` and are passed in by the panel. Nothing here
// invents a state, a cause or a cell, and no request is issued from this file.
import type { RfEvent } from "@/lib/api/signaling";

export type StreamCategory = "rrc" | "mobility" | "scg" | "failure";
export type StreamEvent = { event: RfEvent; category: StreamCategory; t: number };
export type StreamInterval = {
  start: number;
  end: number;
  label: string;
  /** 1.161.13 — state opened by an event but never closed in the capture. */
  open?: boolean;
  /** Proven RRC Connected: drawn with the shared `--signaling-rrc-connected` fill. */
  connected?: boolean;
};
export type StreamWindow = [number, number];
export type StreamRat = "all" | "LTE" | "NR";

const normalise = (event: Pick<RfEvent, "type" | "label">) =>
  `${event.type} ${event.label}`.toLowerCase().replace(/[^a-z0-9]/g, "");

const RRC_PROCEDURE =
  /rrc(?:connection)?(?:request|setup|setupcomplete|reestablishment|reestablishmentcomplete|reestablishmentreject|release)/;

/** Category of a point event, or null when the Event Stream does not show it.
 * State intervals are drawn as tracks, never as point events. */
export function streamCategory(
  event: Pick<RfEvent, "lane" | "type" | "label" | "outcome" | "kind">,
): StreamCategory | null {
  if (event.lane === "rrc_state" || event.lane === "ue_state") return null;
  const name = normalise(event);
  const base: StreamCategory | null =
    event.lane === "endc" || name.includes("scg")
      ? "scg"
      : RRC_PROCEDURE.test(name)
        ? "rrc"
        : event.lane === "mobilite" || /^(?:hoa|hos|hof|handover)/.test(name)
          ? "mobility"
          : null;
  if (!base) return null;
  return event.outcome === "fail" || event.kind === "fail" || event.kind === "x" ? "failure" : base;
}

const isInterval = (event: Pick<RfEvent, "t_rel_s" | "t_rel_end_s">) =>
  event.t_rel_s !== null && event.t_rel_end_s !== null && event.t_rel_end_s > event.t_rel_s;

/** Point events shown in the stream, in capture order. An interval of the
 * EN-DC lane is a state bar, so it is not repeated as a point. */
export function streamEvents(events: readonly RfEvent[]): StreamEvent[] {
  return events
    .flatMap((event) => {
      const category = streamCategory(event);
      if (!category || event.t_rel_s === null) return [];
      if (event.lane === "endc" && isInterval(event)) return [];
      return [{ event, category, t: event.t_rel_s }];
    })
    .sort((a, b) => a.event.seq - b.event.seq);
}

/** Label of the interval covering `t`; an interval starting exactly at `t`
 * wins over the one ending there, which is the state *after* the event. */
export function stateAt(intervals: readonly StreamInterval[], t: number): string | null {
  let found: string | null = null;
  for (const interval of intervals) {
    if (interval.start <= t && t < interval.end) found = interval.label;
  }
  return found;
}

/** Time extent of the point events and the proven state intervals together,
 * or null when the capture reports nothing timed. */
export function streamExtent(
  events: readonly RfEvent[],
  intervals: readonly StreamInterval[] = [],
): StreamWindow | null {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const event of events) {
    if (event.t_rel_s === null) continue;
    start = Math.min(start, event.t_rel_s);
    end = Math.max(end, event.t_rel_end_s ?? event.t_rel_s);
  }
  for (const interval of intervals) {
    start = Math.min(start, interval.start);
    end = Math.max(end, interval.end);
  }
  return Number.isFinite(start) && end > start ? [start, end] : null;
}

/**
 * Window of `minutes` inside the extent; `null` minutes keeps the whole extent.
 * `focus.centre` (a selected instant) is placed in the middle of the window;
 * otherwise the window ends at `focus.end` (the last event), so it never opens
 * on an empty tail of the capture. Without focus it ends at the extent's end.
 */
export function streamWindow(
  extent: StreamWindow,
  minutes: number | null,
  focus: { centre?: number | null; end?: number | null } = {},
): StreamWindow {
  if (minutes === null) return extent;
  const span = minutes * 60;
  if (span >= extent[1] - extent[0]) return extent;
  const latestStart = extent[1] - span;
  const wanted =
    focus.centre != null && Number.isFinite(focus.centre)
      ? focus.centre - span / 2
      : focus.end != null && Number.isFinite(focus.end)
        ? focus.end - span
        : latestStart;
  const start = Math.min(latestStart, Math.max(extent[0], wanted));
  return [start, start + span];
}

/** Horizontal position of `t` in the window, as a percentage clamped to 0–100. */
export function streamPosition(t: number, window: StreamWindow): number {
  const span = window[1] - window[0];
  if (span <= 0) return 0;
  return Math.min(100, Math.max(0, ((t - window[0]) / span) * 100));
}

export function matchesRat(event: Pick<RfEvent, "attrs">, rat: StreamRat): boolean {
  return rat === "all" || event.attrs.technology === rat;
}

/** Round axis graduations inside the window: multiples of 1, 2 or 5 × 10ⁿ
 * seconds, about `target` of them. Display only — event times are untouched. */
export function streamTicks(window: StreamWindow, target = 5): number[] {
  const span = window[1] - window[0];
  if (!(span > 0) || target < 1) return [];
  const rough = span / target;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const ratio = rough / magnitude;
  const step = (ratio < 1.5 ? 1 : ratio < 3.5 ? 2 : ratio < 7.5 ? 5 : 10) * magnitude;
  const ticks: number[] = [];
  for (let value = Math.ceil(window[0] / step) * step; value < window[1]; value += step) {
    if (value > window[0]) ticks.push(Number(value.toFixed(6)));
  }
  return ticks;
}

export type StreamTask = { id: string; start: number; end: number | null; label: string };

/** Task bars from the API's task events: real start and end times only. A task
 * the API gives no end for keeps `end: null` and is drawn as a start mark. */
export function streamTasks(
  events: readonly Pick<RfEvent, "id" | "type" | "label" | "t_rel_s" | "t_rel_end_s">[],
): StreamTask[] {
  return events
    .flatMap((event) => {
      if (event.t_rel_s === null) return [];
      const end =
        event.t_rel_end_s != null && event.t_rel_end_s > event.t_rel_s ? event.t_rel_end_s : null;
      return [{ id: event.id, start: event.t_rel_s, end, label: event.label || event.type }];
    })
    .sort((a, b) => a.start - b.start);
}

/** Label of the task running at `t`, or null. */
export function taskAt(tasks: readonly StreamTask[], t: number): string | null {
  return tasks.find((task) => task.end !== null && task.start <= t && t <= task.end)?.label ?? null;
}

/** Time under a horizontal position (0..1) of the window, clamped to it. */
export function streamTimeAt(ratio: number, window: StreamWindow): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  return window[0] + clamped * (window[1] - window[0]);
}

/**
 * 1.161.11 — Time navigator. Clamp a user view [start, end] inside the
 * stream extent with a minimum span. A view is purely a display window: it
 * issues no request and selects nothing.
 */
export function clampStreamView(
  view: StreamWindow,
  extent: StreamWindow,
  minSpan = Math.max(1, (extent[1] - extent[0]) / 1000),
): StreamWindow {
  const total = Math.max(0, extent[1] - extent[0]);
  const span = Math.min(total, Math.max(minSpan, view[1] - view[0]));
  const start = Math.min(Math.max(extent[0], view[0]), extent[1] - span);
  return [start, start + span];
}

/** Whether the NR Leg lane is shown for a technology filter. */
export function showsNrLeg(rat: StreamRat): boolean {
  return rat !== "LTE";
}

/**
 * 1.161.13 — Last RRC state the server publishes as opened but never closed
 * (`t_rel_end_s` null, cause `missing_terminal_event`). Returned only when it
 * starts after every proven RRC interval; the caller draws it as an open band
 * up to the end of the axis, labelled as open. Its state is the server's, never
 * deduced here.
 */
export function openRrcState(
  stateEvents: readonly Pick<RfEvent, "t_rel_s" | "t_rel_end_s" | "cause" | "attrs">[],
  proven: readonly StreamInterval[],
): { start: number; state: string } | null {
  const lastProvenEnd = proven.reduce((end, interval) => Math.max(end, interval.end), -Infinity);
  let open: { start: number; state: string } | null = null;
  for (const event of stateEvents) {
    const attrs = (event.attrs ?? {}) as Record<string, unknown>;
    const track = String(attrs["track"] ?? "").toUpperCase();
    const state = attrs["state"];
    if (
      track !== "RRC_STATE" ||
      event.t_rel_s === null ||
      event.t_rel_end_s !== null ||
      event.cause !== "missing_terminal_event" ||
      typeof state !== "string" ||
      !state.trim() ||
      event.t_rel_s < lastProvenEnd
    )
      continue;
    if (!open || event.t_rel_s > open.start) open = { start: event.t_rel_s, state };
  }
  return open;
}
