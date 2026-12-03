// 1.164.7 — critique F9 + F13 re-scoped to the KPI Event Stream.
// F9: state lanes, state bands, the unknown stretch and task bands carry an
// accessible name (role + aria-label), not a hover title alone.
// F13: "no proven state is published" is said only once the state request has
// answered; while it loads or after it fails, the panel says that instead.
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import i18n from "@/lib/i18n";
import type { RfEvent } from "@/lib/api/signaling";
import { EventStreamSection } from "@/features/kpi/EventStreamSection";

const overviewImpl = vi.hoisted(() => ({ current: (): Promise<unknown> => new Promise(() => {}) }));
vi.mock("@/lib/api/signaling", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/signaling")>()),
  getSignaling: () => overviewImpl.current(),
}));

// TEST fixtures — not a real capture.
const point: RfEvent = {
  id: "TEST-ev-1",
  lane: "connexion",
  type: "RRCConnectionRequest",
  kind: "mark",
  seq: 3,
  seq_end: null,
  t_rel_s: 3,
  t_rel_end_s: null,
  duration_ms: null,
  outcome: "ok",
  cause: null,
  label: "TEST RRC Connection Request",
  attrs: {},
  pivot_seq: 3,
  linked_seqs: [],
  link_rule: "explicit",
  seq_gap: 0,
};
const rrcConnected: RfEvent = {
  ...point,
  id: "TEST-rrc",
  type: "rrc_state",
  kind: "band",
  seq: 12,
  seq_end: 19,
  t_rel_s: 5,
  t_rel_end_s: 20,
  duration_ms: 15000,
  label: "TEST raw RRC label",
  attrs: {
    track: "RRC_STATE",
    state: "CONNECTED",
    technology: "LTE",
    session_id: "TEST-session",
    evidence_status: "PROVEN",
    source_seqs: [12, 19],
    rule_id: "validated",
    rule_version: "1",
  },
  pivot_seq: 12,
  linked_seqs: [12, 19],
};
const overview = (stateEvents: RfEvent[]) => ({
  project_id: "p",
  capture_id: "c",
  result_id: "overview",
  buckets: [],
  state_events: stateEvents,
  task_events: [],
  bucket_s: 10,
  total: stateEvents.length,
  missing_time: 0,
  t_rel_end_s: 30,
});

function renderStream() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["kpi-event-stream", "p", "c"], {
    project_id: "p",
    capture_id: "c",
    result_id: "r",
    // Two timed points: the stream's extent needs a start and a later end.
    events: [point, { ...point, id: "TEST-ev-2", seq: 30, t_rel_s: 25 }],
    total: 2,
    lanes: [],
    counts_by_lane: {},
    link_rule_counts: {},
    rule_version: null,
  });
  return render(
    <QueryClientProvider client={client}>
      <EventStreamSection projectId="p" captureId="c" />
    </QueryClientProvider>,
  );
}

describe("KPI Event Stream — F13 state request status", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("while the states load it says so, never 'no proven state'", async () => {
    overviewImpl.current = () => new Promise(() => {});
    renderStream();
    expect((await screen.findByTestId("kpi-event-stream-state-loading")).textContent).toBe(
      "Loading RRC and NR states…",
    );
    expect(screen.queryByTestId("kpi-event-stream-no-state")).toBeNull();
  });

  it("when the state request fails it raises an alert, never 'no proven state'", async () => {
    overviewImpl.current = () => Promise.reject(new Error("TEST network down"));
    renderStream();
    const alert = await screen.findByTestId("kpi-event-stream-state-error");
    expect(alert).toHaveAttribute("role", "alert");
    expect(alert.textContent).not.toContain("TEST network down");
    expect(screen.queryByTestId("kpi-event-stream-no-state")).toBeNull();
  });

  it("an answered request with no proven state still says none is published", async () => {
    overviewImpl.current = () => Promise.resolve(overview([]));
    renderStream();
    expect(await screen.findByTestId("kpi-event-stream-no-state")).toBeTruthy();
  });
});

describe("KPI Event Stream — F9 accessible names", () => {
  it("names the state lane, its unknown stretch, each band and the task lane", async () => {
    await i18n.changeLanguage("en");
    overviewImpl.current = () => Promise.resolve(overview([rrcConnected]));
    renderStream();
    const lane = await screen.findByRole("group", { name: "RRC State" });
    const band = await screen.findByRole("img", { name: /^Connected · .+ → .+/ });
    expect(lane.contains(band)).toBe(true);
    expect(band.getAttribute("title")).toBe(band.getAttribute("aria-label"));
    expect(screen.getAllByRole("img", { name: "Unknown" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("group", { name: "Tasks" })).toBeTruthy();
  });
});
