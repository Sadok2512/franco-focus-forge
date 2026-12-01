import { describe, expect, it } from "vitest";
import {
  matchesRat,
  stateAt,
  streamCategory,
  streamEvents,
  streamExtent,
  streamPosition,
  streamTicks,
  streamWindow,
  streamTasks,
  streamTimeAt,
  taskAt,
} from "@/features/kpi/event-stream";
import type { RfEvent } from "@/lib/api/signaling";

const event = (over: Partial<RfEvent>): RfEvent =>
  ({
    id: `e-${over.seq ?? 0}`,
    lane: "connexion",
    type: "RRC_SETUP",
    kind: "mark",
    seq: 0,
    seq_end: null,
    t_rel_s: 0,
    t_rel_end_s: null,
    duration_ms: null,
    outcome: null,
    cause: null,
    label: "RRC Setup",
    attrs: {},
    pivot_seq: null,
    ...over,
  }) as RfEvent;

describe("Event Stream helpers", () => {
  it("classifies observed procedures and leaves other events out", () => {
    expect(streamCategory(event({ label: "RRC Connection Release", type: "RRC" }))).toBe("rrc");
    expect(streamCategory(event({ lane: "endc", type: "SCG_ADD", label: "SCG Addition" }))).toBe(
      "scg",
    );
    expect(streamCategory(event({ lane: "mobilite", type: "HOS", label: "Handover" }))).toBe(
      "mobility",
    );
    expect(
      streamCategory(event({ lane: "endc", type: "SCG_FAIL", label: "SCG", outcome: "fail" })),
    ).toBe("failure");
    expect(streamCategory(event({ lane: "radio", type: "CELLMEAS", label: "Measurement" }))).toBe(
      null,
    );
    expect(
      streamCategory(event({ lane: "rrc_state", type: "RRC_STATE", label: "CONNECTED" })),
    ).toBe(null);
  });

  it("keeps state bars out of the point events and orders points by sequence", () => {
    const events = [
      event({ seq: 9, t_rel_s: 40, label: "RRC Connection Release", type: "RRC" }),
      event({
        seq: 2,
        t_rel_s: 3,
        t_rel_end_s: 20,
        lane: "endc",
        type: "SCG",
        label: "SCG ACTIVE",
      }),
      event({ seq: 1, t_rel_s: 2, label: "RRC Connection Setup", type: "RRC" }),
      event({ seq: 5, t_rel_s: null, label: "RRC Connection Setup", type: "RRC" }),
    ];
    expect(streamEvents(events).map((item) => item.event.seq)).toEqual([1, 9]);
  });

  it("reads the state after an event from the published intervals only", () => {
    const intervals = [
      { start: 2, end: 40, label: "CONNECTED" },
      { start: 40, end: 60, label: "IDLE" },
    ];
    expect(stateAt(intervals, 1)).toBe(null);
    expect(stateAt(intervals, 10)).toBe("CONNECTED");
    expect(stateAt(intervals, 40)).toBe("IDLE");
    expect(stateAt(intervals, 60)).toBe(null);
  });

  it("derives the window from the capture extent and clamps positions", () => {
    const events = [event({ t_rel_s: 10 }), event({ t_rel_s: 100, t_rel_end_s: 610 })];
    const extent = streamExtent(events);
    expect(extent).toEqual([10, 610]);
    expect(streamWindow([10, 610], 5)).toEqual([310, 610]);
    expect(streamWindow([10, 610], 15)).toEqual([10, 610]);
    expect(streamWindow([10, 610], null)).toEqual([10, 610]);
    // With a focus the window ends at the last event or centres a selection.
    expect(streamWindow([0, 7800], 15, { end: 6200 })).toEqual([5300, 6200]);
    expect(streamWindow([0, 7800], 15, { centre: 3000, end: 6200 })).toEqual([2550, 3450]);
    expect(streamWindow([0, 7800], 15, { centre: 100 })).toEqual([0, 900]);
    expect(streamWindow([0, 7800], 15, { centre: 7790 })).toEqual([6900, 7800]);
    expect(streamPosition(460, [310, 610])).toBe(50);
    expect(streamPosition(0, [310, 610])).toBe(0);
    expect(streamPosition(999, [310, 610])).toBe(100);
    expect(streamExtent([event({ t_rel_s: null })])).toBe(null);
    expect(
      streamExtent([event({ t_rel_s: 50 })], [{ start: 5, end: 90, label: "Connected" }]),
    ).toEqual([5, 90]);
  });

  it("filters by the technology the API reports", () => {
    expect(matchesRat(event({ attrs: { technology: "NR" } }), "NR")).toBe(true);
    expect(matchesRat(event({ attrs: { technology: "NR" } }), "LTE")).toBe(false);
    expect(matchesRat(event({ attrs: {} }), "LTE")).toBe(false);
    expect(matchesRat(event({ attrs: {} }), "all")).toBe(true);
  });

  it("draws tasks from published times only and reads the cursor position", () => {
    const tasks = streamTasks([
      event({ id: "b", label: "HTTP_UL", t_rel_s: 40, t_rel_end_s: null }),
      event({ id: "a", label: "HTTP_DL", t_rel_s: 10, t_rel_end_s: 30 }),
      event({ id: "c", label: "HTTP_DL", t_rel_s: null, t_rel_end_s: 5 }),
    ]);
    expect(tasks.map((task) => [task.id, task.start, task.end])).toEqual([
      ["a", 10, 30],
      ["b", 40, null],
    ]);
    expect(taskAt(tasks, 20)).toBe("HTTP_DL");
    expect(taskAt(tasks, 40)).toBe(null);
    expect(streamTimeAt(0.5, [100, 300])).toBe(200);
    expect(streamTimeAt(-1, [100, 300])).toBe(100);
    expect(streamTimeAt(9, [100, 300])).toBe(300);
  });

  it("places round axis graduations inside the window", () => {
    expect(streamTicks([0, 533.376])).toEqual([100, 200, 300, 400, 500]);
    expect(streamTicks([473.376, 533.376])).toEqual([480, 490, 500, 510, 520, 530]);
    expect(streamTicks([10, 12.4])).toEqual([10.5, 11, 11.5, 12]);
    expect(streamTicks([5, 5])).toEqual([]);
  });
});
