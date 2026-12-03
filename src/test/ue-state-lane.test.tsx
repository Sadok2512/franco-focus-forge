// 1.164.3 — UE State lane (critique F1–F5): the lane explains itself.
// F1 hover tooltip with evidence, F2 an empty lane says why, F3 AA contrast of
// band fills, F4 legend + labels that shrink before disappearing, F5 the
// cursor readout names the UE state. Proven Idle stays empty (owner, 1.87.1).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ECharts, EChartsOption } from "echarts";
import type { RfEvent } from "@/lib/api/signaling";
import { RfTimeline } from "@/features/signaling/RfTimeline";
import { provenStates } from "@/features/signaling/state-evidence";
import { fitStateLabel, ueStateLaneNotice } from "@/features/signaling/state-presentation";
import "@/lib/i18n";

const options: EChartsOption[] = [];
const fakeChart = {
  isDisposed: () => false,
  on: () => {},
  off: () => {},
  getOption: () => ({ xAxis: [{}, {}, {}, {}], yAxis: [{}, {}, {}, {}] }),
  setOption: (option: EChartsOption) => {
    options.push(option);
  },
  dispatchAction: () => {},
  resize: () => {},
  dispose: () => {},
  convertFromPixel: () => 0,
  convertToPixel: () => 0,
  getZr: () => ({ on: () => {}, handler: { findHover: () => ({}) } }),
} as unknown as ECharts;

vi.mock("echarts", () => ({
  init: () => (globalThis as { __chart?: ECharts }).__chart as ECharts,
}));

// TEST fixture — not a real capture. Proven LTE interval 5 → 20 s.
const lteState: RfEvent = {
  id: "TEST-ue-1",
  lane: "connexion",
  type: "ue_state",
  kind: "band",
  seq: 12,
  seq_end: 19,
  t_rel_s: 5,
  t_rel_end_s: 20,
  duration_ms: 15000,
  outcome: "ok",
  cause: null,
  label: "LTE",
  attrs: {
    track: "ue_state",
    state: "LTE",
    technology: "LTE",
    session_id: "TEST-session",
    evidence_status: "PROVEN",
    source_seqs: [12, 19],
    rule_id: "validated",
    rule_version: "1",
  },
  pivot_seq: 12,
  linked_seqs: [12, 19],
  link_rule: "explicit",
  seq_gap: 0,
};

function renderTimeline({
  stateEvents = [lteState],
  technology = "",
  selectedTime = null as number | null,
} = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["signaling-rf-overview", "p", "c", technology, "", ""], {
    project_id: "p",
    capture_id: "c",
    result_id: "overview",
    buckets: [],
    state_events: stateEvents,
    bucket_s: 10,
    total: stateEvents.length,
    missing_time: 0,
    t_rel_end_s: 30,
  });
  client.setQueryData(["signaling-rf", "p", "c", technology, "", "", [0, 30]], {
    project_id: "p",
    capture_id: "c",
    result_id: "r",
    events: [],
    total: 0,
    lanes: [],
    counts_by_lane: {},
    link_rule_counts: {},
    rule_version: null,
  });
  return render(
    <QueryClientProvider client={client}>
      <RfTimeline
        projectId="p"
        captureId="c"
        selectedTime={selectedTime}
        selectedEventId={null}
        onTime={() => {}}
        onSelect={() => {}}
        onRange={() => {}}
        technology={technology}
        direction=""
        search=""
        allowedProtocols={[]}
        timeWindow={[0, 30]}
        onWindow={() => {}}
        stateTracksV2
      />
    </QueryClientProvider>,
  );
}

type SeriesOption = {
  id?: string;
  tooltip?: { show?: boolean; formatter?: (p: unknown) => string };
  data?: { event?: RfEvent }[];
};
const lastSeries = () => ((options.at(-1)?.series ?? []) as SeriesOption[]);

describe("UE State lane — critique F1–F5", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    (globalThis as { __chart?: ECharts }).__chart = fakeChart;
    options.length = 0;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (globalThis as { __chart?: ECharts }).__chart;
  });

  it("F1 — a UE band has its own series with a tooltip giving bounds, session and evidence seqs", async () => {
    renderTimeline();
    await waitFor(() => expect(lastSeries().some((s) => s.id === "ue-state-bands")).toBe(true));
    const ue = lastSeries().find((s) => s.id === "ue-state-bands")!;
    const events = lastSeries().find((s) => s.id === "events")!;
    expect(ue.tooltip?.show).toBe(true);
    expect(ue.data?.map((d) => d.event?.id)).toEqual(["TEST-ue-1"]);
    expect(events.data?.some((d) => d.event?.id === "TEST-ue-1")).toBe(false);
    const html = ue.tooltip!.formatter!({ data: ue.data![0] });
    expect(html).toContain("UE State");
    expect(html).toContain("5.000 → 20.000 s");
    expect(html).toContain("TEST-session");
    expect(html).toContain("12, 19");
  });

  it("F2 — with no proven UE interval the lane says the source supplied none", async () => {
    renderTimeline({ stateEvents: [] });
    const notice = await screen.findByTestId("ue-state-notice");
    expect(notice).toHaveAttribute("data-notice", "empty");
    expect(notice.textContent).toMatch(/not inferred/);
  });

  it("F2 — under a technology filter the lane names the filter", async () => {
    renderTimeline({ stateEvents: [], technology: "NR" });
    const notice = await screen.findByTestId("ue-state-notice");
    expect(notice).toHaveAttribute("data-notice", "filtered");
    expect(notice.textContent).toContain("(NR)");
  });

  it("F2 — a lane with a proven interval shows no notice; proven Idle alone is not a notice", async () => {
    renderTimeline();
    await waitFor(() => expect(lastSeries().length).toBeGreaterThan(0));
    expect(screen.queryByTestId("ue-state-notice")).toBeNull();
    const idle = { ...lteState, attrs: { ...lteState.attrs, state: "IDLE" } };
    expect(ueStateLaneNotice(provenStates([idle], "c"), "")).toBeNull();
    expect(ueStateLaneNotice([], "")).toBe("empty");
    expect(ueStateLaneNotice([], "LTE")).toBe("filtered");
  });

  it("F3 — every UE band fill keeps white 12 px text at ≥ 4.5:1 (WCAG AA)", () => {
    const css = readFileSync(resolve(__dirname, "../styles.css"), "utf8");
    const luminance = (hex: string) => {
      const [r, g, b] = [0, 2, 4].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    for (const role of ["lte", "lte-ca", "nr", "nr-ca"]) {
      const hex = css.match(new RegExp(`--signaling-state-${role}:\\s*#([0-9a-fA-F]{6})`))?.[1];
      expect(hex, role).toBeDefined();
      expect(1.05 / (luminance(hex!) + 0.05), role).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("F4 — the lane has a state legend, and labels shrink to the technology before vanishing", async () => {
    renderTimeline();
    const legend = await screen.findByTestId("ue-state-legend");
    expect(
      [...legend.querySelectorAll("[data-state-role]")].map((el) =>
        el.getAttribute("data-state-role"),
      ),
    ).toEqual(["lte", "lte-ca", "nr", "nr-ca"]);
    const candidates = ["LTE_A (3CC) · activated", "LTE_A (3CC)", "LTE"];
    expect(fitStateLabel(candidates, 400)).toBe("LTE_A (3CC) · activated");
    expect(fitStateLabel(candidates, 100)).toBe("LTE_A (3CC)");
    expect(fitStateLabel(candidates, 40)).toBe("LTE");
    expect(fitStateLabel(candidates, 30)).toBeNull();
  });

  it("F5 — the cursor readout names the UE state at the cursor, N/D outside any interval", async () => {
    const { unmount } = renderTimeline({ selectedTime: 10 });
    expect((await screen.findByTestId("rf-readout-ue-state")).textContent).toBe("UE State: LTE");
    unmount();
    renderTimeline({ selectedTime: 25 });
    expect((await screen.findByTestId("rf-readout-ue-state")).textContent).toBe("UE State: N/A");
  });
});
