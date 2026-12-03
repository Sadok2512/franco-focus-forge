// Lot M3 — one ⋮ order for every workspace panel: Views · Data · Style · Tools
// (enlarge, Export › CSV) · Share · Remove. Checked here for the metric map card,
// the measurements table, Radio Snapshot and Event Stream, with one behaviour
// test per moved or added item. Every value below is a visibly TEST value.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useRef, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MetricsWorkspace, metricMapCsv } from "@/features/kpi/MetricsWorkspace";
import { RadioSnapshotPanel, radioSnapshotStorageKey } from "@/features/kpi/RadioSnapshotPanel";
import { EventStreamSection, eventStreamCsv } from "@/features/kpi/EventStreamSection";
import { EventStreamPanelMenu } from "@/features/kpi/KpiWorkspace";
import { csvFromRows } from "@/features/kpi/panel-export";
import { downloadCsv } from "@/features/kpi/workspace-model";
import { writeMetricViews } from "@/features/kpi/metric-views";
import type { MetricInfo } from "@/lib/api/metrics-schemas";
import "@/lib/i18n";

vi.mock("@/features/kpi/workspace-model", async (importOriginal) => {
  const mod = await importOriginal<typeof import("@/features/kpi/workspace-model")>();
  return { ...mod, downloadCsv: vi.fn() };
});
vi.mock("@/features/kpi/KpiMapOSM", () => ({
  KpiMapOSM: (props: { children?: ReactNode; layersLegend?: ReactNode }) => (
    <div data-testid="metric-map-mock">
      {props.layersLegend}
      {props.children}
    </div>
  ),
}));
vi.mock("@/features/kpi/DriveRsrpLayer", () => ({ DriveRsrpLayer: () => null }));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?url", () => ({ default: "worker.js" }));
vi.mock("maplibre-gl", () => ({ Map: vi.fn(), Popup: vi.fn(), NavigationControl: vi.fn() }));
vi.mock("echarts", () => ({
  init: vi.fn(() => ({ setOption: vi.fn(), dispose: vi.fn(), resize: vi.fn() })),
}));

const TEST_MAP_POINTS = [
  { seq: 30, lat: 0.3, lng: 0.03, code: "cell_rsrp@0", value: -95, t_rel_s: 3 },
  { seq: 10, lat: 0.1, lng: 0.01, code: "cell_rsrp@0", value: -90.25, t_rel_s: 1 },
  { seq: 20, lat: 0.2, lng: 0.02, code: "cell_rsrp@0", value: "", t_rel_s: null },
].map((point) => ({ ...point, tooltip: "", neighbour_links: [] }));

vi.mock("@/lib/api/client", async () => {
  const fixture = (await import("./fixtures/metrics-analysis-44621571bccc.json")).default;
  return {
    getMetricAnalysis: vi.fn().mockResolvedValue(fixture),
    getMetricMap: vi.fn(async () => ({
      project_id: "TEST-project",
      capture_id: "TEST-capture",
      result_id: "TEST-result",
      decoder_version: "TEST",
      total_points: 3,
      map_points: TEST_MAP_POINTS,
    })),
    getMetricCaptures: vi.fn().mockResolvedValue([{ capture_id: "TEST-capture", label: "TEST" }]),
    getCaptureEvents: vi.fn().mockResolvedValue({ events: [] }),
    getMetricLatest: vi.fn(async (_p: string, _c: string, codes: string[]) => ({
      at_seq: null,
      items: codes.map((code) => ({
        code,
        column: { code, label: code, unit: "dB" },
        row:
          code === "TEST_metric_a"
            ? {
                second: 4,
                t_rel_s: 4.5,
                seq_first: 40,
                seq_last: 41,
                time_label: "TEST",
                values: { TEST_metric_a: 12.345 },
              }
            : null,
      })),
    })),
    getAllSignalingEvents: vi.fn(async () => ({
      events: [
        rfEvent({ id: "e2", seq: 20, t_rel_s: 2.5, label: "RRC Release", cause: null }),
        rfEvent({
          id: "e1",
          seq: 10,
          t_rel_s: 1.25,
          label: "RRC Setup",
          cause: "TEST-cause",
          attrs: { technology: "LTE" },
        }),
      ],
    })),
    getSignaling: vi.fn(async () => ({ state_events: [], task_events: [], markers: [] })),
  };
});

function rfEvent(over: Record<string, unknown>) {
  return {
    lane: "connexion",
    type: "RRC",
    kind: "mark",
    seq_end: null,
    t_rel_end_s: null,
    duration_ms: null,
    outcome: null,
    attrs: {},
    pivot_seq: null,
    ...over,
  };
}

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

/** Items of the open top-level ⋮ (submenus excluded), by test id or text. */
function topMenuItems(): string[] {
  const menu = screen.getByTestId("workspace-panel-menu-content");
  return Array.from(menu.querySelectorAll<HTMLElement>("[role^='menuitem'], input"))
    .filter((item) => item.closest("[data-testid='workspace-panel-menu-content']") === menu)
    .map((item) => item.dataset["testid"] ?? item.textContent?.trim() ?? "");
}
function openMenu(container: HTMLElement) {
  const trigger = within(container).getAllByTestId("workspace-panel-menu")[0]!;
  trigger.focus();
  fireEvent.keyDown(trigger, { key: "Enter" });
}
function lastCsv(): { text: string; name: string } {
  const call = vi.mocked(downloadCsv).mock.calls.at(-1);
  expect(call).toBeDefined();
  return { text: call![0], name: call![1] };
}

beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(downloadCsv).mockClear();
});
afterEach(() => cleanup());

describe("shared CSV writer", () => {
  it("leaves every missing value empty — never 0 — and quotes text that needs it", () => {
    expect(
      csvFromRows(["a", "b, c"], [
        [null, 0],
        [undefined, Number.NaN],
        ["x\"y", -1.5],
      ]),
    ).toBe('a,"b, c"\n,0\n,\n"x""y",-1.5\n');
  });
});

describe("metric map card ⋮", () => {
  async function mountMap() {
    writeMetricViews("m3-map", { "cell_rsrp@0": "map" });
    render(
      <QueryClientProvider client={client()}>
        <MetricsWorkspace
          workspaceId="m3-map"
          projectId="TEST-project"
          captureId="TEST-capture"
          selections={["cell_rsrp@0"]}
          views={{ "cell_rsrp@0": "map" }}
          catalog={[{ code: "cell_rsrp@0", label: "TEST-RSRP", unit: "dBm" } as never]}
          filters={{}}
          onClear={() => {}}
          onCaptureChange={() => {}}
          mapFillsAvailable
        />
      </QueryClientProvider>,
    );
    const card = await waitFor(() => {
      const element = document.querySelector<HTMLElement>('[data-view="map"]');
      expect(element?.dataset["pointCount"]).toBe("3");
      return element!;
    });
    openMenu(card);
    return card;
  }

  it("orders Views · Tools (Export ›) · Share · Remove, without the dead « Paramètres »", async () => {
    await mountMap();
    expect(topMenuItems()).toEqual([
      "metric-map-open-tab",
      "metric-map-export-sub",
      "metric-map-share",
      "metric-map-remove",
    ]);
    expect(screen.queryByText("Paramètres")).toBeNull();
    expect(screen.getByTestId("metric-map-remove").textContent).toContain("Close panel");
  });

  it("Export › CSV writes the plotted points by seq, missing value and time left empty", async () => {
    await mountMap();
    fireEvent.click(screen.getByTestId("metric-map-export-sub"));
    fireEvent.click(await screen.findByTestId("metric-map-export-csv"));
    const { text, name } = lastCsv();
    expect(name).toBe("map_cell_rsrp_0_TEST-capture");
    expect(text).toBe(
      [
        "capture_id,seq,t_rel_s,lat,lng,value (dBm)",
        "TEST-capture,10,1,0.1,0.01,-90.25",
        "TEST-capture,20,,0.2,0.02,",
        "TEST-capture,30,3,0.3,0.03,-95",
        "",
      ].join("\n"),
    );
    expect(metricMapCsv("c", [], "")).toBe("capture_id,seq,t_rel_s,lat,lng,value\n");
  });
});

describe("measurements table ⋮", () => {
  async function mountTable() {
    window.localStorage.removeItem("bc3.metrics.pane");
    render(
      <QueryClientProvider client={client()}>
        <MetricsWorkspace
          projectId="TEST-project"
          captureId="TEST-capture"
          onCaptureChange={() => {}}
          selections={["cell_rsrp@0"]}
          catalog={[]}
          filters={{}}
          onClear={() => {}}
          paneRequest={1}
        />
      </QueryClientProvider>,
    );
    const panel = await screen.findByTestId("metrics-table-panel");
    openMenu(panel);
    return panel;
  }

  it("orders Data (columns, cell filters) · Tools (enlarge, Export ›) · Remove", async () => {
    await mountTable();
    const items = topMenuItems();
    const at = (id: string) => items.indexOf(id);
    expect(at("metrics-cell-pci-filter")).toBeGreaterThan(0);
    expect(at("metrics-cell-arfcn-filter")).toBe(at("metrics-cell-pci-filter") + 1);
    expect(items.slice(at("metrics-cell-arfcn-filter") + 1)).toEqual([
      "metrics-table-enlarge",
      "metrics-table-export-sub",
      "metrics-table-remove",
    ]);
    expect(screen.queryByTestId("metrics-table-export")).toBeNull();
  });

  it("Export › CSV (moved into the submenu) still downloads the API CSV", async () => {
    const fixture = (await import("./fixtures/metrics-analysis-44621571bccc.json")).default;
    await mountTable();
    fireEvent.click(screen.getByTestId("metrics-table-export-sub"));
    fireEvent.click(await screen.findByTestId("metrics-table-export-csv"));
    expect(lastCsv().name).toBe(`metrics_${fixture.capture_id}`);
  });
});

describe("Radio Snapshot ⋮", () => {
  const catalog = ["TEST_metric_a", "TEST_metric_b"].map(
    (code) =>
      ({
        code,
        label: code,
        unit: "dB",
        kind: "numeric",
        tech: "LTE",
        available: true,
        n_in_project: 1,
      }) as unknown as MetricInfo,
  );
  async function mountSnapshot() {
    window.localStorage.setItem(
      radioSnapshotStorageKey("m3", "snap"),
      JSON.stringify({ metrics: ["TEST_metric_a", "TEST_metric_b"], showBadges: true, thresholds: {} }),
    );
    render(
      <QueryClientProvider client={client()}>
        <RadioSnapshotPanel
          projectId="TEST-project"
          captureId="TEST-capture"
          workspaceId="m3"
          panelId="snap"
          title="TEST snapshot"
          initialMetric="TEST_metric_a"
          catalog={catalog}
          filters={{}}
          onRemove={() => {}}
        />
      </QueryClientProvider>,
    );
    const panel = await screen.findByTestId("radio-snapshot-panel");
    await within(panel).findByTestId("radio-snapshot-metric-TEST_metric_a");
    await waitFor(() =>
      expect(
        within(panel).getByTestId("radio-snapshot-metric-TEST_metric_a").textContent,
      ).toContain("12.35"),
    );
    openMenu(panel.querySelector("header")!);
    return panel;
  }

  it("orders Data (add, configure, reset) · Tools (Export ›) · Remove", async () => {
    await mountSnapshot();
    expect(topMenuItems()).toEqual([
      "radio-snapshot-add",
      "radio-snapshot-configure",
      "radio-snapshot-reset",
      "radio-snapshot-export-sub",
      "radio-snapshot-remove",
    ]);
  });

  it("Export › CSV writes the values shown; a metric shown « — » is an empty cell", async () => {
    await mountSnapshot();
    fireEvent.click(screen.getByTestId("radio-snapshot-export-sub"));
    fireEvent.click(await screen.findByTestId("radio-snapshot-export-csv"));
    const { text, name } = lastCsv();
    expect(name).toBe("radio_snapshot_TEST-capture");
    expect(text).toBe(
      [
        "capture_id,section,carrier,metric,value,unit,seq,t_rel_s",
        "TEST-capture,metric,,TEST_metric_a,12.345,dB,41,4.5",
        "TEST-capture,metric,,TEST_metric_b,,dB,,",
        "",
      ].join("\n"),
    );
  });
});

describe("Event Stream ⋮", () => {
  function EventStreamPanel({ onRemove }: { onRemove: () => void }) {
    const exportRef = useRef<(() => string) | null>(null);
    return (
      <section data-testid="es-panel">
        <header>
          <EventStreamPanelMenu
            kind="eventStream"
            enlarged={false}
            onToggleEnlarged={() => {}}
            exportCsv={exportRef}
            captureId="TEST-capture"
            onRemove={onRemove}
          />
        </header>
        <EventStreamSection projectId="TEST-project" captureId="TEST-capture" exportRef={exportRef} />
      </section>
    );
  }

  it("orders Tools (enlarge, Export ›) · Remove; no fullscreen, Remove closes the panel", async () => {
    const onRemove = vi.fn();
    render(
      <QueryClientProvider client={client()}>
        <EventStreamPanel onRemove={onRemove} />
      </QueryClientProvider>,
    );
    await screen.findByTestId("kpi-event-stream-section");
    openMenu(screen.getByTestId("es-panel"));
    expect(topMenuItems()).toEqual([
      "kpi-eventStream-frame-max",
      "kpi-event-stream-export-sub",
      "kpi-event-stream-remove",
    ]);
    expect(screen.queryByText(/full ?screen|plein écran/i)).toBeNull();
    fireEvent.click(screen.getByTestId("kpi-event-stream-remove"));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("Export › CSV writes the events shown by seq, missing detail/state left empty", async () => {
    render(
      <QueryClientProvider client={client()}>
        <EventStreamPanel onRemove={() => {}} />
      </QueryClientProvider>,
    );
    await screen.findByTestId("kpi-event-stream-section");
    openMenu(screen.getByTestId("es-panel"));
    fireEvent.click(screen.getByTestId("kpi-event-stream-export-sub"));
    fireEvent.click(await screen.findByTestId("kpi-event-stream-export-csv"));
    const { text, name } = lastCsv();
    expect(name).toBe("event_stream_TEST-capture");
    expect(text).toBe(
      [
        "capture_id,seq,t_rel_s,technology,event,detail,state_after",
        "TEST-capture,10,1.25,LTE,RRC Setup,TEST-cause,",
        "TEST-capture,20,2.5,,RRC Release,,",
        "",
      ].join("\n"),
    );
    expect(eventStreamCsv("c", [])).toBe(
      "capture_id,seq,t_rel_s,technology,event,detail,state_after\n",
    );
  });
});
