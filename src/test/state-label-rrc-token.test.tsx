// 1.164.4 — critique F7 + F6.
// F7: RRC Connected is drawn from one token, `--signaling-rrc-connected`, in the
// Signaling RRC State lane and in the KPI Event Stream; #0EA5E9's hue darkened
// until white 12 px text is AA. F6: one proven interval carries one label in the
// Signaling lanes, the cursor readout and the KPI Event Stream.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ECharts, EChartsOption } from "echarts";
import i18n from "@/lib/i18n";
import type { RfEvent } from "@/lib/api/signaling";
import { RfTimeline } from "@/features/signaling/RfTimeline";
import { EventStreamSection } from "@/features/kpi/EventStreamSection";
import { provenStates } from "@/features/signaling/state-evidence";
import { stateIntervalLabel } from "@/features/signaling/state-presentation";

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

// TEST fixtures — not a real capture. One session, proven 5 → 20 s:
// UE State NR with 2 activated component carriers, and RRC Connected.
const base: Omit<RfEvent, "id" | "type" | "label" | "attrs"> = {
  lane: "connexion",
  kind: "band",
  seq: 12,
  seq_end: 19,
  t_rel_s: 5,
  t_rel_end_s: 20,
  duration_ms: 15000,
  outcome: "ok",
  cause: null,
  pivot_seq: 12,
  linked_seqs: [12, 19],
  link_rule: "explicit",
  seq_gap: 0,
};
const proof = {
  session_id: "TEST-session",
  evidence_status: "PROVEN",
  source_seqs: [12, 19],
  rule_id: "validated",
  rule_version: "1",
};
const nrCa: RfEvent = {
  ...base,
  id: "TEST-ue-nr",
  type: "ue_state",
  label: "TEST raw server label",
  attrs: {
    ...proof,
    track: "ue_state",
    state: "NR",
    technology: "NR_NSA",
    component_carriers: 2,
    carrier_status: "ACTIVATED",
    carrier_definition: "COMPONENT_CARRIERS",
    ca_evidence_status: "PROVEN",
  },
};
const rrcConnected: RfEvent = {
  ...base,
  id: "TEST-rrc",
  type: "rrc_state",
  label: "TEST raw RRC label",
  attrs: { ...proof, track: "RRC_STATE", state: "CONNECTED", technology: "NR_NSA" },
};
const stateEvents = [nrCa, rrcConnected];

function client() {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const overview = {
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
  };
  const events = {
    project_id: "p",
    capture_id: "c",
    result_id: "r",
    events: [],
    total: 0,
    lanes: [],
    counts_by_lane: {},
    link_rule_counts: {},
    rule_version: null,
  };
  c.setQueryData(["signaling-rf-overview", "p", "c", "", "", ""], overview);
  c.setQueryData(["signaling-rf", "p", "c", "", "", "", [0, 30]], events);
  c.setQueryData(["kpi-event-stream-states", "p", "c"], overview);
  c.setQueryData(["kpi-event-stream", "p", "c"], events);
  return c;
}

function renderTimeline(selectedTime: number | null = null) {
  return render(
    <QueryClientProvider client={client()}>
      <RfTimeline
        projectId="p"
        captureId="c"
        selectedTime={selectedTime}
        selectedEventId={null}
        onTime={() => {}}
        onSelect={() => {}}
        onRange={() => {}}
        technology=""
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

type Series = {
  id?: string;
  data?: { event?: RfEvent; rrcSegment?: { state: string } }[];
  renderItem?: (params: unknown, api: unknown) => { children?: { style?: { text?: string } }[] };
};
const lastSeries = () => (options.at(-1)?.series ?? []) as Series[];

/** Text the RRC State lane draws for its CONNECTED segment (wide band). */
function timelineRrcText() {
  const rrc = lastSeries().find((s) => s.id === "rrc-state-segments")!;
  const index = rrc.data!.findIndex((d) => d.rrcSegment?.state === "CONNECTED");
  const group = rrc.renderItem!(
    { dataIndex: index, coordSys: { x: 0, width: 1000 } },
    { coord: ([x]: number[]) => [x! * 30, 0], style: () => ({}) },
  );
  return group.children?.find((child) => child.style?.text)?.style?.text;
}

const css = (path: string) => readFileSync(resolve(__dirname, path), "utf8");
const luminance = (hex: string) => {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const hue = (hex: string) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

describe("F7 — RRC Connected fill token", () => {
  it("keeps #0EA5E9's hue and gives white text ≥ 4.5:1", () => {
    const hex = css("../styles.css").match(/--signaling-rrc-connected:\s*#([0-9a-fA-F]{6})/)?.[1];
    expect(hex).toBeDefined();
    const ratio = 1.05 / (luminance(hex!) + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(Math.abs(hue(hex!) - hue("0EA5E9"))).toBeLessThan(2);
  });

  it("is the only RRC Connected fill in the Signaling lane and the KPI Event Stream", () => {
    const timeline = css("../features/signaling/RfTimeline.tsx");
    expect(timeline).not.toMatch(/#0EA5E9/i);
    expect(timeline).toContain('"--signaling-rrc-connected"');
    expect(css("../features/kpi/workspace.css")).toMatch(
      /\.kpi-es-segment\.is-rrc\.is-rrc-connected\s*\{[^}]*background:\s*var\(--signaling-rrc-connected\)/,
    );
  });
});

describe("F6 — one label for one proven interval", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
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

  it("the Signaling lanes, the cursor and the KPI Event Stream name each interval identically", async () => {
    const { unmount } = renderTimeline(10);
    await waitFor(() => expect(lastSeries().some((s) => s.id === "ue-state-bands")).toBe(true));
    const ueLabel = lastSeries().find((s) => s.id === "ue-state-bands")!.data![0]!.event!.label;
    const rrcLabel = timelineRrcText();
    expect(ueLabel).toBe("NR (2CC) · activated");
    expect(rrcLabel).toBe("Connected");
    expect(screen.getByTestId("rf-readout-ue-state").textContent).toBe(`UE State: ${ueLabel}`);
    unmount();

    const { container } = render(
      <QueryClientProvider client={client()}>
        <EventStreamSection projectId="p" captureId="c" />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(container.querySelector(".kpi-es-segment")).not.toBeNull());
    const segments = [...container.querySelectorAll(".kpi-es-segment")];
    const byText = (label: string) => segments.find((el) => el.textContent === label);
    expect(byText(ueLabel)).toBeDefined();
    expect(byText(rrcLabel!)).toBeDefined();
    expect(byText(rrcLabel!)!.classList.contains("is-rrc-connected")).toBe(true);
  });

  it("reads only published fields: a carrier mode that was not published is N/A", () => {
    const [state] = provenStates([nrCa], "c");
    expect(stateIntervalLabel({ ...state!, carrierStatus: null }, i18n.t)).toBe("NR (2CC) · N/A");
    expect(stateIntervalLabel({ ...state!, componentCarriers: null }, i18n.t)).toBe("NR");
  });
});
