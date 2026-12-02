// ⋮ menu of a metric graph card: Style › Y axis / Grid / Legend / Area / Step,
// Analysis › Smoothing and Export (PNG / CSV). Recharts is replaced by stubs
// that expose the props each chart element receives, so every option is checked
// on what is handed to the chart, not on a CSS class.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MetricsWorkspace } from "@/features/kpi/MetricsWorkspace";
import { movingAveragePoints, plottedPointsCsv } from "@/features/kpi/MetricGraphCard";
import "@/lib/i18n";

// Visibly TEST values for a mocked API response; they stand for no real capture.
const data = vi.hoisted(() => ({
  values: [-100, -101, null, -103, -104, -105, -106] as Array<number | null>,
}));
const seriesResponse = () => ({
  series: [
    {
      code: "cell_rsrp@0",
      label: "TEST-RSRP",
      unit: "dBm",
      kind: "numeric",
      points: data.values.map((value, index) => ({ seq: index + 1, t_rel_s: index, value })),
    },
  ],
  origin_ts: "00:00:00.000",
  nmf_start_at: null,
  utc_offset_min: null,
  capture_date: null,
});

vi.mock("@/lib/api/client", async () => {
  const fixture = (await import("./fixtures/metrics-analysis-44621571bccc.json")).default;
  return {
    getMetricAnalysis: vi.fn().mockResolvedValue(fixture),
    getMetricCaptures: vi.fn().mockResolvedValue([{ capture_id: "TEST-capture", label: "M1" }]),
    getMetricMap: vi.fn().mockResolvedValue({ points: [] }),
    getMetricSeries: vi.fn(async () => seriesResponse()),
    getSignaling: vi.fn().mockResolvedValue({ points: [] }),
    getCaptureEvents: vi.fn().mockResolvedValue({ events: [] }),
  };
});
vi.mock("@/lib/api/metrics", async () => {
  const fixture = (await import("./fixtures/metrics-analysis-44621571bccc.json")).default;
  return {
    getMetrics: vi.fn().mockResolvedValue([]),
    metricRequestQuery: () => "",
    getMetricCaptures: vi.fn().mockResolvedValue([{ capture_id: "TEST-capture", label: "M1" }]),
    getCaptureEvents: vi.fn().mockResolvedValue({ events: [] }),
    getMetricAnalysis: vi.fn().mockResolvedValue(fixture),
    getMetricMap: vi.fn().mockResolvedValue({ points: [] }),
    getMetricSeries: vi.fn(async () => seriesResponse()),
    getMetricAggregate: vi.fn().mockResolvedValue({ groups: [] }),
  };
});
vi.mock("maplibre-gl", () => ({ Map: vi.fn(), Popup: vi.fn(), NavigationControl: vi.fn() }));
vi.mock("echarts", () => ({
  init: vi.fn(() => ({ setOption: vi.fn(), dispose: vi.fn(), resize: vi.fn() })),
}));
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  type Props = Record<string, unknown> & { children?: ReactNode };
  const stub = (name: string) =>
    function RechartsStub(props: Props) {
      return (
        <div
          data-rc={name}
          data-type={typeof props["type"] === "string" ? props["type"] : undefined}
          data-scale={typeof props["scale"] === "string" ? props["scale"] : undefined}
          data-domain={props["domain"] ? JSON.stringify(props["domain"]) : undefined}
          data-dash={
            typeof props["strokeDasharray"] === "string" ? props["strokeDasharray"] : undefined
          }
          data-name={typeof props["name"] === "string" ? props["name"] : undefined}
          data-yaxis={typeof props["yAxisId"] === "string" ? props["yAxisId"] : undefined}
          data-hide={props["hide"] ? "true" : "false"}
        >
          {typeof props.children === "function" ? null : props.children}
        </div>
      );
    };
  return {
    ...actual,
    ResponsiveContainer: ({ children }: Props) => <div data-rc="ResponsiveContainer">{children}</div>,
    ComposedChart: stub("ComposedChart"),
    ScatterChart: stub("ScatterChart"),
    CartesianGrid: stub("CartesianGrid"),
    XAxis: stub("XAxis"),
    YAxis: stub("YAxis"),
    Tooltip: stub("Tooltip"),
    Line: stub("Line"),
    Area: stub("Area"),
    Bar: stub("Bar"),
    Scatter: stub("Scatter"),
    Brush: stub("Brush"),
    ReferenceLine: stub("ReferenceLine"),
    LabelList: stub("LabelList"),
  };
});

function mount({ clear = true } = {}) {
  if (clear) window.localStorage.clear();
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MetricsWorkspace
        projectId="TEST-project"
        captureId="TEST-capture"
        onCaptureChange={() => {}}
        selections={["cell_rsrp@0"]}
        catalog={[]}
        filters={{}}
        onClear={() => {}}
        workspaceId="t1"
        views={{ "cell_rsrp@0": "graph" }}
      />
    </QueryClientProvider>,
  );
}

async function mountedPlot(options?: { clear?: boolean }) {
  mount(options);
  const card = await waitFor(() => {
    const element = document.querySelector<HTMLElement>('[data-metric-code="cell_rsrp@0"]');
    expect(element).not.toBeNull();
    return element as HTMLElement;
  });
  const plot = await within(card).findByTestId("metric-time-plot");
  await waitFor(() => expect(plot.querySelector('[data-rc="Line"]')).not.toBeNull());
  return { card, plot };
}

function openMenu(card: HTMLElement) {
  const trigger = within(card).getByTestId("workspace-panel-menu");
  trigger.focus();
  fireEvent.keyDown(trigger, { key: "Enter" });
}
function openSub(card: HTMLElement, sub: string) {
  openMenu(card);
  fireEvent.click(screen.getByTestId(sub));
}

const leftAxis = (plot: HTMLElement) =>
  plot.querySelector<HTMLElement>('[data-rc="YAxis"][data-yaxis="left"]')!;
const lines = (plot: HTMLElement) =>
  Array.from(plot.querySelectorAll<HTMLElement>('[data-rc="Line"]'));
const storedSettings = () => {
  const key = Object.keys(window.localStorage).find((item) =>
    item.startsWith("bc4.graph.series-management.v1.t1."),
  );
  return key ? JSON.parse(window.localStorage.getItem(key) ?? "null") : null;
};

beforeEach(() => {
  data.values = [-100, -101, null, -103, -104, -105, -106];
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("graph ⋮ menu tree", () => {
  it("keeps views · table · Style › · Manage series · Analysis › · Markers › · Reset zoom · Export › · Share · Remove", async () => {
    const { card } = await mountedPlot();
    openMenu(card);
    const menu = screen.getByRole("menu");
    const top = Array.from(menu.querySelectorAll<HTMLElement>("[role^='menuitem']"))
      .filter((item) => item.closest("[role='menu']") === menu)
      .map((item) => item.dataset["testid"] ?? item.textContent?.trim());
    const order = [
      "metric-view-histogram",
      "metric-view-graph",
      "metric-view-table",
      "metric-style-sub",
      "metric-manage-series-trigger",
      "metric-analysis-sub",
      "graph-markers-trigger",
      "metric-reset-zoom",
      "metric-export-sub",
      "metric-share-graph",
      "metric-remove",
    ];
    expect(top.filter((id) => order.includes(id ?? ""))).toEqual(order);
    expect(top.indexOf("metric-open-table")).toBeLessThan(top.indexOf("metric-style-sub"));

    fireEvent.click(screen.getByTestId("metric-style-sub"));
    const style = screen.getByTestId("metric-style-menu");
    const styleItems = Array.from(style.querySelectorAll<HTMLElement>("[data-testid]")).map(
      (item) => item.dataset["testid"],
    );
    expect(styleItems.slice(0, 5)).toEqual([
      "metric-plot-line",
      "metric-plot-bar",
      "metric-plot-point",
      "metric-plot-area",
      "metric-plot-step",
    ]);
    const after = (id: string) => styleItems.indexOf(id);
    expect(after("metric-y-auto")).toBeGreaterThan(after("metric-plot-step"));
    expect(after("metric-y-range")).toBe(after("metric-y-auto") + 1);
    expect(after("metric-y-log")).toBe(after("metric-y-range") + 1);
    expect(after("metric-grid-toggle")).toBeGreaterThan(after("metric-y-log"));
    expect(after("metric-legend-toggle")).toBe(after("metric-grid-toggle") + 1);
    expect(after("metric-color-#1d4ed8")).toBeGreaterThan(after("metric-legend-toggle"));
  });
});

describe("graph options change what the chart receives", () => {
  it("Y axis: Auto, Min–Max (two inputs) and Log on positive data", async () => {
    data.values = [5, 8, null, 12, 20, 15, 9];
    const { card, plot } = await mountedPlot();
    expect(leftAxis(plot).dataset["scale"]).toBe("auto");
    expect(leftAxis(plot).dataset["domain"]).toBe('["auto","auto"]');

    openSub(card, "metric-style-sub");
    fireEvent.click(screen.getByTestId("metric-y-range"));
    fireEvent.change(await screen.findByTestId("metric-y-min"), { target: { value: "2" } });
    fireEvent.change(screen.getByTestId("metric-y-max"), { target: { value: "30" } });
    await waitFor(() => expect(leftAxis(plot).dataset["domain"]).toBe("[2,30]"));
    expect(leftAxis(plot).dataset["scale"]).toBe("auto");

    fireEvent.click(screen.getByTestId("metric-y-log"));
    await waitFor(() => expect(leftAxis(plot).dataset["scale"]).toBe("log"));
    expect(plot.dataset["yScale"]).toBe("log");
    expect(screen.queryByTestId("metric-log-refused")).toBeNull();

    fireEvent.click(screen.getByTestId("metric-y-auto"));
    await waitFor(() => expect(leftAxis(plot).dataset["scale"]).toBe("auto"));
    expect(leftAxis(plot).dataset["domain"]).toBe('["auto","auto"]');
  });

  it("Y axis: Log is refused with an N/D note when visible data is ≤ 0, never clamped", async () => {
    const { card, plot } = await mountedPlot();
    openSub(card, "metric-style-sub");
    fireEvent.click(screen.getByTestId("metric-y-log"));
    await waitFor(() => expect(plot.dataset["logRefused"]).toBe("true"));
    expect(leftAxis(plot).dataset["scale"]).toBe("auto");
    expect(within(plot).getByTestId("metric-log-refused").textContent).toContain("N/D");
    // The stored choice is kept; only the rendering refuses it.
    expect(storedSettings().chart.yLog).toBe(true);
  });

  it("Grid and Legend toggles add or remove CartesianGrid and the legend row", async () => {
    const { card, plot } = await mountedPlot();
    expect(plot.querySelector('[data-rc="CartesianGrid"]')).not.toBeNull();
    expect(within(plot).queryByTestId("metric-series-legend")).not.toBeNull();

    openSub(card, "metric-style-sub");
    fireEvent.click(screen.getByTestId("metric-grid-toggle"));
    await waitFor(() => expect(plot.querySelector('[data-rc="CartesianGrid"]')).toBeNull());
    fireEvent.click(screen.getByTestId("metric-legend-toggle"));
    await waitFor(() => expect(within(plot).queryByTestId("metric-series-legend")).toBeNull());

    fireEvent.click(screen.getByTestId("metric-grid-toggle"));
    await waitFor(() => expect(plot.querySelector('[data-rc="CartesianGrid"]')).not.toBeNull());
  });

  it("Chart type Area draws an Area and Step draws a stepAfter Line", async () => {
    const { card, plot } = await mountedPlot();
    expect(lines(plot).map((line) => line.dataset["type"])).toEqual(["linear"]);

    openSub(card, "metric-style-sub");
    fireEvent.click(screen.getByTestId("metric-plot-area"));
    await waitFor(() => expect(plot.querySelector('[data-rc="Area"]')).not.toBeNull());
    expect(plot.querySelector<HTMLElement>('[data-rc="Area"]')!.dataset["type"]).toBe("linear");
    expect(lines(plot)).toHaveLength(0);

    fireEvent.click(screen.getByTestId("metric-plot-step"));
    await waitFor(() => expect(lines(plot).map((line) => line.dataset["type"])).toEqual(["stepAfter"]));
    expect(plot.querySelector('[data-rc="Area"]')).toBeNull();
  });

  it("Smoothing adds one dashed moving-average line per visible series, raw line kept", async () => {
    const { card, plot } = await mountedPlot();
    expect(lines(plot)).toHaveLength(1);

    openSub(card, "metric-analysis-sub");
    fireEvent.click(screen.getByTestId("metric-smoothing-5"));
    await waitFor(() => expect(lines(plot)).toHaveLength(2));
    const [raw, smooth] = lines(plot);
    expect(raw!.dataset["dash"]).toBeUndefined();
    expect(smooth!.dataset["dash"]).toBe("5 4");
    expect(plot.dataset["smoothing"]).toBe("5:1");

    fireEvent.click(screen.getByTestId("metric-smoothing-off"));
    await waitFor(() => expect(lines(plot)).toHaveLength(1));
  });
});

describe("moving average", () => {
  it("restarts at a missing value and never bridges it", () => {
    const points = [1, 2, 3, null, 4, 5, 6].map((value, index) => ({
      seq: index + 1,
      t_rel_s: index,
      value,
    }));
    expect(movingAveragePoints(points, 3).map((point) => point.value)).toEqual([
      null,
      null,
      2,
      null,
      null,
      null,
      5,
    ]);
  });
});

describe("CSV export of the plotted points", () => {
  it("writes one row per sequence, an empty cell for a missing value, never 0", () => {
    const csv = plottedPointsCsv("TEST-capture", [
      {
        header: "TEST-A (dBm)",
        points: [
          { seq: 1, t_rel_s: 0, value: -100 },
          { seq: 2, t_rel_s: 0.5, value: null },
          { seq: 3, t_rel_s: 1, value: -102.5 },
        ],
      },
      {
        header: "TEST-B, ratio",
        points: [
          { seq: 2, t_rel_s: 0.5, value: 0 },
          { seq: 3, t_rel_s: 1, value: 7 },
        ],
      },
    ]);
    expect(csv).toBe(
      [
        'capture_id,seq,t_rel_s,TEST-A (dBm),"TEST-B, ratio"',
        "TEST-capture,1,0,-100,",
        "TEST-capture,2,0.5,,0",
        "TEST-capture,3,1,-102.5,7",
        "",
      ].join("\n"),
    );
  });

  it("⋮ Export › CSV downloads the plotted series with the missing value left empty", async () => {
    const blobs: Blob[] = [];
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: (blob: Blob) => {
        blobs.push(blob);
        return "blob:TEST";
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => {} });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    const { card } = await mountedPlot();
    openSub(card, "metric-export-sub");
    fireEvent.click(screen.getByTestId("metric-export-csv"));

    await waitFor(() => expect(blobs).toHaveLength(1));
    expect(click).toHaveBeenCalledTimes(1);
    const rows = (await blobText(blobs[0]!)).trim().split("\n");
    expect(rows[0]).toMatch(/^capture_id,seq,t_rel_s,.+ \(dBm\)$/);
    expect(rows.slice(1)).toEqual([
      "TEST-capture,1,0,-100",
      "TEST-capture,2,1,-101",
      "TEST-capture,3,2,",
      "TEST-capture,4,3,-103",
      "TEST-capture,5,4,-104",
      "TEST-capture,6,5,-105",
      "TEST-capture,7,6,-106",
    ]);
  });
});

describe("persistence", () => {
  it("restores every option of the graph after a reload", async () => {
    data.values = [5, 8, null, 12, 20, 15, 9];
    const first = await mountedPlot();
    openSub(first.card, "metric-style-sub");
    fireEvent.click(screen.getByTestId("metric-plot-step"));
    fireEvent.click(screen.getByTestId("metric-y-log"));
    fireEvent.click(screen.getByTestId("metric-grid-toggle"));
    fireEvent.click(screen.getByTestId("metric-legend-toggle"));
    await waitFor(() => expect(first.plot.dataset["legend"]).toBe("off"));
    cleanup();
    resetRadixBody();
    // Smoothing in a second session, then reload without clearing storage.
    const second = await mountedPlot({ clear: false });
    openSub(second.card, "metric-analysis-sub");
    fireEvent.click(screen.getByTestId("metric-smoothing-10"));
    await waitFor(() => expect(second.plot.dataset["smoothing"]).toBe("10:1"));
    cleanup();

    expect(storedSettings().chart).toEqual({
      yLog: true,
      grid: false,
      legend: false,
      smoothing: 10,
    });
    const { plot } = await mountedPlot({ clear: false });
    expect(leftAxis(plot).dataset["scale"]).toBe("log");
    expect(plot.querySelector('[data-rc="CartesianGrid"]')).toBeNull();
    expect(within(plot).queryByTestId("metric-series-legend")).toBeNull();
    expect(lines(plot).map((line) => line.dataset["type"])).toEqual(["stepAfter", "linear"]);
    expect(lines(plot)[1]!.dataset["dash"]).toBe("5 4");
  });
});

describe("1.164.1 view switching from the ⋮ menu", () => {
  it("Graph turns the Histogram/CDF overlays off and ticks what is really shown", async () => {
    const { card } = await mountedPlot();
    openSub(card, "metric-analysis-sub");
    fireEvent.click(screen.getByTestId("metric-analysis-histogram"));
    resetRadixBody();
    if (!screen.queryByTestId("metric-analysis-cdf")) openSub(card, "metric-analysis-sub");
    fireEvent.click(screen.getByTestId("metric-analysis-cdf"));
    resetRadixBody();
    await waitFor(() => expect(storedSettings()?.distribution?.modes?.cdf).toBe(true));
    openMenu(card);
    expect(screen.getByTestId("metric-view-histogram").textContent).toContain("✓");
    expect(screen.getByTestId("metric-view-graph").textContent).not.toContain("✓");
    fireEvent.click(screen.getByTestId("metric-view-graph"));
    resetRadixBody();
    await waitFor(() => {
      const modes = storedSettings()?.distribution?.modes;
      expect(modes?.histogram).toBe(false);
      expect(modes?.cdf).toBe(false);
      expect(modes?.percentile).toBe(false);
    });
    openMenu(card);
    expect(screen.getByTestId("metric-view-graph").textContent).toContain("✓");
  });

  it("Table shows the card's own table, and Graph brings the plot back", async () => {
    const { card } = await mountedPlot();
    openMenu(card);
    fireEvent.click(screen.getByTestId("metric-view-table"));
    resetRadixBody();
    await waitFor(() => expect(within(card).queryByTestId("metric-time-plot")).toBeNull());
    openMenu(card);
    expect(screen.getByTestId("metric-view-table").textContent).toContain("✓");
    fireEvent.click(screen.getByTestId("metric-view-graph"));
    resetRadixBody();
    await within(card).findByTestId("metric-time-plot");
  });
});

// jsdom's Blob has no text(): read it as the browser's FileReader would.
function blobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

// Radix leaves its portal and body pointer lock behind when a test unmounts
// with the menu open; clear them before the next mount.
function resetRadixBody() {
  document.body.removeAttribute("style");
  document.body.removeAttribute("data-scroll-locked");
}
