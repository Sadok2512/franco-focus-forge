// Event Stream panel — presentation helpers only. Everything is derived from
// the events the signaling API already returns for one capture: nothing here
// invents a state, a cause or a cell, and no request is issued from this file.
import type { RfEvent } from "@/lib/api/signaling";

export type StreamCategory = "rrc" | "mobility" | "scg" | "failure";
export type StreamEvent = { event: RfEvent; category: StreamCategory; t: number };
export type StreamInterval = { start: number; end: number; label: string };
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

/** State bars published by the API on one lane (RRC state, EN-DC leg). */
export function streamIntervals(
  events: readonly RfEvent[],
  lane: RfEvent["lane"],
): StreamInterval[] {
  return events
    .filter((event) => event.lane === lane && isInterval(event))
    .map((event) => ({
      start: event.t_rel_s as number,
      end: event.t_rel_end_s as number,
      label: event.label,
    }))
    .sort((a, b) => a.start - b.start);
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

/** Time extent of everything the capture reports, or null when it is empty. */
export function streamExtent(events: readonly RfEvent[]): StreamWindow | null {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const event of events) {
    if (event.t_rel_s === null) continue;
    start = Math.min(start, event.t_rel_s);
    end = Math.max(end, event.t_rel_end_s ?? event.t_rel_s);
  }
  return Number.isFinite(start) && end > start ? [start, end] : null;
}

/** Last `minutes` of the extent; `null` minutes keeps the whole extent. */
export function streamWindow(extent: StreamWindow, minutes: number | null): StreamWindow {
  if (minutes === null) return extent;
  return [Math.max(extent[0], extent[1] - minutes * 60), extent[1]];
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
