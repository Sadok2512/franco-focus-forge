import { describe, expect, it } from "vitest";
import { openRrcState } from "@/features/kpi/event-stream";

const open = {
  t_rel_s: 6194.902,
  t_rel_end_s: null,
  cause: "missing_terminal_event",
  attrs: { track: "RRC_STATE", state: "CONNECTED", evidence_status: "PARTIAL" },
};

describe("openRrcState (1.161.13)", () => {
  it("returns the server's open RRC state after the last proven interval", () => {
    expect(openRrcState([open] as never, [{ start: 6100, end: 6180, label: "x" }])).toEqual({
      start: 6194.902,
      state: "CONNECTED",
    });
  });
  it("ignores a closed state, another track or another cause", () => {
    expect(openRrcState([{ ...open, t_rel_end_s: 6200 }] as never, [])).toBeNull();
    expect(openRrcState([{ ...open, attrs: { ...open.attrs, track: "UE_STATE" } }] as never, [])).toBeNull();
    expect(openRrcState([{ ...open, cause: null }] as never, [])).toBeNull();
  });
  it("never overlaps a proven interval", () => {
    expect(openRrcState([open] as never, [{ start: 6000, end: 6300, label: "x" }])).toBeNull();
  });
});
