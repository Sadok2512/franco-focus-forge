import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  activeMetricRadiusExpression,
  activeMetricMapCellLinks,
  activeMetricMapServingLink,
  installMetricMapSource,
  metricMapFeatures,
  metricMapLinkFeatures,
  metricMapPointForSelection,
  metricTablePageForSelection,
  metricMapNumericExtent,
  MetricsWorkspace,
  nearestMetricMapClickSequences,
  selectedMetricRadiusExpression,
  toggleMetricMapPoint,
} from "@/features/kpi/MetricsWorkspace";
import { getMetricAnalysis, getMetricMap } from "@/lib/api/client";
import { readMetricViews, writeMetricViews } from "@/features/kpi/metric-views";
import "@/lib/i18n";

const renderers = vi.hoisted(() => ({ graph: vi.fn(), map: vi.fn(), drive: vi.fn() }));
vi.mock("@/features/kpi/MetricGraphCard", async (original) => {
  const actual = await original<typeof import("@/features/kpi/MetricGraphCard")>();
  return {
    ...actual,
    MetricGraphCard: (props: { code: string; view: string }) => {
      renderers.graph(props);
      return null;
    },
  };
});
vi.mock("@/features/kpi/KpiMapOSM", () => ({
  KpiMapOSM: (props: unknown) => {
    renderers.map(props);
    const p = props as {
      children?: ReactNode;
      layersLegend?: ReactNode;
      onOpenNewTab?: () => void;
    };
    return (
      <div data-testid="metric-map-mock">
        {p.layersLegend}
        {p.onOpenNewTab && (
          <button
            type="button"
            data-testid="metric-map-open-tab-button"
            aria-label="Open Map in a new tab"
            onClick={p.onOpenNewTab}
          >
            ↗
          </button>
        )}
        {p.children}
      </div>
    );
  },
}));
vi.mock("@/features/kpi/DriveRsrpLayer", () => ({
  DriveRsrpLayer: (props: unknown) => {
    renderers.drive(props);
    return null;
  },
}));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?url", () => ({ default: "worker.js" }));
vi.mock("@/lib/api/client", async () => {
  const fixture = (await import("./fixtures/metrics-analysis-44621571bccc.json")).default;
  return {
    getMetricAnalysis: vi.fn().mockResolvedValue(fixture),
    getMetricMap: vi.fn().mockResolvedValue({
      project_id: "project-a",
      capture_id: "44621571bccc",
      result_id: "map-result",
      decoder_version: "test",
      total_points: fixture.map_points.length,
      map_points: fixture.map_points,
    }),
    getMetricCaptures: vi.fn().mockResolvedValue([{ capture_id: "44621571bccc", label: "Demo" }]),
    getCaptureEvents: vi.fn().mockResolvedValue({ events: [] }),
  };
});

describe("Map selection keeps its own panel", () => {
  const mapPoint = (seq: number, tRelS: number, lat = 48, lng = 2) => ({
    seq,
    t_rel_s: tRelS,
    lat,
    lng,
    code: "cell_rsrp@0",
    value: -91,
    tooltip: "",
    neighbour_links: [],
  });

  it("prefers a map point inside the selected table sequence interval", () => {
    const selected = metricMapPointForSelection(
      [mapPoint(90, 10), mapPoint(103, 11.1), mapPoint(110, 11.2)],
      {
        projectId: "project-a",
        workspaceId: "workspace-a",
        captureId: "capture-a",
        seq: 100,
        seqLast: 105,
        tRelS: 11,
        source: "table",
      },
    );
    expect(selected?.seq).toBe(103);
  });

  it("uses the same source-time bucket when table and map metrics use different records", () => {
    const selected = metricMapPointForSelection(
      [mapPoint(300, 19.8), mapPoint(400, 20.6), mapPoint(410, 21.1)],
      {
        projectId: "project-a",
        workspaceId: "workspace-a",
        captureId: "capture-a",
        seq: 200,
        seqLast: 210,
        tRelS: 20.4,
        source: "table",
      },
    );
    expect(selected?.seq).toBe(400);
  });

  it("does not select an unrelated point outside the interval, time bucket, or GPS", () => {
    const selected = metricMapPointForSelection([mapPoint(300, 22, 49, 3)], {
      projectId: "project-a",
      workspaceId: "workspace-a",
      captureId: "capture-a",
      seq: 200,
      seqLast: 210,
      tRelS: 20.4,
      lat: 48,
      lng: 2,
      source: "table",
    });
    expect(selected).toBeUndefined();
  });

  it("moves the paginated table toward a synchronized graph point", () => {
    const selection = {
      projectId: "project-a",
      workspaceId: "workspace-a",
      captureId: "capture-a",
      seq: 52_051,
      tRelS: 928.767,
      source: "graph" as const,
    };
    expect(
      metricTablePageForSelection(selection, {
        page: 1,
        total_pages: 169,
        rows: Array.from({ length: 25 }, (_, second) => ({
          seq_first: second,
          seq_last: second,
          t_rel_s: second,
        })),
      }),
    ).toBe(38);
    expect(
      metricTablePageForSelection(selection, {
        page: 38,
        total_pages: 169,
        rows: [{ seq_first: 51_900, seq_last: 52_000, t_rel_s: 928 }],
      }),
    ).toBe(38);
  });

  it("lets an adjacent rendered point replace the enlarged active point", () => {
    expect(
      nearestMetricMapClickSequences([
        { seq: 41, distancePx: 8.5 },
        { seq: 42, distancePx: 0.2 },
      ]),
    ).toEqual([42]);
  });

  it("keeps coincident rendered sequences together for certified-link resolution", () => {
    expect(
      nearestMetricMapClickSequences([
        { seq: 41, distancePx: 0.1 },
        { seq: 42, distancePx: 0.1 },
        { seq: 42, distancePx: 0.1 },
        { seq: 43, distancePx: 3 },
      ]),
    ).toEqual([41, 42]);
  });

  it("enlarges only the exact selected sequence", () => {
    const expression = selectedMetricRadiusExpression(3, 42);
    expect(expression).toEqual([
      "case",
      ["==", ["get", "seq"], 42],
      ["interpolate", ["linear"], ["zoom"], 9, 8, 14, 11, 18, 15],
      ["interpolate", ["linear"], ["zoom"], 9, 4, 14, 6, 18, 9],
    ]);
    expect(activeMetricRadiusExpression(3)).toEqual([
      "interpolate",
      ["linear"],
      ["zoom"],
      9,
      8,
      14,
      11,
      18,
      15,
    ]);
  });

  // Graph/Map cards and the measurements table are independent panels. A
  // targeted map switch must not close a table explicitly restored for this
  // workspace tab.
  it("requests GPS only for the map metric and preserves the independent table", async () => {
    localStorage.setItem("bc3.metrics.pane.map-test", "table");
    writeMetricViews("map-test", { "cell_rsrp@0": "map", "cell_rsrq@0": "table" });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MetricsWorkspace
          workspaceId="map-test"
          projectId="project-a"
          captureId="44621571bccc"
          selections={["cell_rsrp@0", "cell_rsrq@0", "ci_rs_snr@1"]}
          views={readMetricViews("map-test")}
          catalog={[]}
          filters={{}}
          onClear={() => {}}
          onCaptureChange={() => {}}
        />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(renderers.map).toHaveBeenCalled());
    expect(getMetricMap).toHaveBeenCalledTimes(1);
    expect(getMetricMap).toHaveBeenCalledWith(
      "project-a",
      "44621571bccc",
      ["cell_rsrp@0"],
      {},
      expect.any(AbortSignal),
    );
    expect(vi.mocked(getMetricAnalysis).mock.calls.every((call) => !call[4].include_map)).toBe(
      true,
    );
    expect(renderers.graph.mock.calls.map(([props]) => props.code)).not.toContain("cell_rsrp@0");
    expect(renderers.graph.mock.calls.map(([props]) => props.code)).not.toContain("cell_rsrq@0");
    expect(renderers.graph.mock.calls.map(([props]) => props.code)).toContain("ci_rs_snr@1");
    await waitFor(() => expect(screen.getByTestId("metrics-table-panel")).toBeVisible());
    expect(localStorage.getItem("bc3.metrics.pane.map-test")).toBe("table");
    expect(screen.queryByTestId("metrics-capture-sheet-open")).toBeNull();
    // Closing the table removes only that panel; graph and map stay mounted.
    fireEvent.keyDown(
      within(screen.getByTestId("metrics-table-panel")).getByTestId("workspace-panel-menu"),
      { key: "Enter" },
    );
    fireEvent.click(await screen.findByTestId("metrics-table-remove"));
    await waitFor(() =>
      expect(renderers.graph.mock.calls.map(([props]) => props.code)).toContain("ci_rs_snr@1"),
    );
  });

  it("renders 4,935 coloured raw points, the metric legend and the overlay menu", async () => {
    renderers.map.mockClear();
    const fixture = (await import("./fixtures/metrics-analysis-44621571bccc.json")).default;
    const points = Array.from({ length: 4_935 }, (_, index) => ({
      seq: index + 1,
      lat: 48.8 + index * 0.000001,
      lng: 2.3 + index * 0.000001,
      code: "cell_rsrp@0",
      value: -115 + (index % 55),
      t_rel_s: index / 10,
      tooltip: `RSRP ${-115 + (index % 55)} dBm`,
    }));
    vi.mocked(getMetricMap).mockResolvedValue({
      project_id: "project-a",
      capture_id: "44621571bccc",
      result_id: "map-result",
      decoder_version: "test",
      total_points: points.length,
      map_points: points,
    } as never);
    writeMetricViews("map-raw-points", { "cell_rsrp@0": "map" });
    const close = vi.fn();
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MetricsWorkspace
          workspaceId="map-raw-points"
          projectId="project-a"
          captureId="44621571bccc"
          selections={["cell_rsrp@0"]}
          views={readMetricViews("map-raw-points")}
          catalog={[{ code: "cell_rsrp@0", label: "RSRP (LTE) @ Serving", unit: "dBm" } as never]}
          filters={{}}
          onClear={close}
          onCaptureChange={() => {}}
          mapFillsAvailable
        />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(renderers.map).toHaveBeenCalled());
    const map = {
      getSource: vi.fn(),
      addSource: vi.fn(),
      addLayer: vi.fn(),
      fitBounds: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      getCanvas: vi.fn(() => ({ style: {} })),
    };
    const analysis = { ...fixture, map_points: points } as never;
    const features = metricMapFeatures(analysis);
    const [min, max] = metricMapNumericExtent(analysis);
    installMetricMapSource(map as never, features, min, max);

    const source = map.addSource.mock.calls[0]?.[1] as {
      cluster?: boolean;
      data: { features: unknown[] };
    };
    expect(source.cluster).toBeUndefined();
    expect(source.data.features).toHaveLength(4_935);
    expect(map.addLayer.mock.calls.map(([layer]) => layer.id)).toEqual(["metrics-v3"]);
    expect(map.addLayer.mock.calls[0]?.[0].paint["circle-color"][0]).toBe("interpolate");
    expect(map.addLayer.mock.calls[0]?.[0].paint["circle-stroke-width"]).toBe(0);
    expect(map.addLayer.mock.calls[0]?.[0].paint["circle-stroke-color"]).toBeUndefined();

    const dimension = {
      ...fixture,
      map_points: [
        {
          ...points[0]!,
          code: "cell_ch@lte-type-0",
          value: "3650.0",
        },
      ],
    } as never;
    expect(metricMapFeatures(dimension)[0]?.properties.value).toBe(3650);
    expect(metricMapNumericExtent(dimension)).toEqual([3649, 3651]);

    // 1.164.0 — readable title, then unit and sample count on the line below.
    expect(screen.getByTestId("metric-map-legend")).toHaveTextContent("RSRP (LTE) @ Serving");
    expect(screen.getByTestId("metric-map-legend")).toHaveTextContent(/dBm · [\d,]+ samples/);
    await waitFor(() =>
      expect(screen.getByTestId("metric-map-legend").closest('[data-view="map"]')).toHaveAttribute(
        "data-point-count",
        "4935",
      ),
    );
    expect(
      renderers.map.mock.calls.some(([props]) => (props as { workspace?: boolean }).workspace),
    ).toBe(true);
    expect(screen.queryByRole("heading", { name: /1\. RSRP/ })).toBeNull();
    expect(screen.queryByText(/3k|887/)).toBeNull();
    const openTab = screen.getByTestId("metric-map-open-tab-button");
    expect(openTab).toBeVisible();
    expect(openTab).toHaveAccessibleName("Open Map in a new tab");
    const menu = screen.getByRole("button", { name: "RSRP (LTE) @ Serving · actions" });
    fireEvent.keyDown(menu, { key: "Enter" });
    const content = await screen.findByTestId("workspace-panel-menu-content");
    // 1.164.2 (M3) — the dead, untranslated "Paramètres" item is gone; Remove is translated.
    expect(within(content).queryByText("Paramètres")).toBeNull();
    fireEvent.click(within(content).getByTestId("metric-map-remove"));
    expect(close).toHaveBeenCalledOnce();
  });

  it("keeps only API-proven cell links and exposes three independent link controls", async () => {
    renderers.map.mockClear();
    renderers.drive.mockClear();
    const fixture = (await import("./fixtures/metrics-analysis-44621571bccc.json")).default;
    const mapPoints = [
      {
        seq: 7,
        lat: 48.8,
        lng: 2.3,
        code: "cell_rsrp@0",
        value: -91,
        t_rel_s: 1,
        tooltip: "RSRP -91 dBm",
        serving_cell_lat: 48.81,
        serving_cell_lng: 2.31,
        serving_cell_source: "chi_previous_seq_cell_ref_exact",
        neighbour_links: [
          {
            system: "LTE",
            arfcn: 1300,
            reference_channel: 1800,
            pci: 215,
            cell_type: 2,
            cell_ref_id: "neighbour",
            lat: 48.82,
            lng: 2.32,
            distance_m: 12,
            max_distance_m: 25_000,
            candidate_count: 1,
            confidence: "radio_band_pci_unique",
          },
        ],
        nr_anchor_link: {
          system: "NR",
          arfcn: 640000,
          reference_channel: 3500,
          pci: 7,
          cell_type: 199,
          cell_ref_id: "anchor",
          lat: 48.83,
          lng: 2.33,
          distance_m: 18,
          max_distance_m: 25_000,
          candidate_count: 1,
          confidence: "radio_band_pci_unique",
        },
      },
    ];
    const data = { ...fixture, map_points: mapPoints } as never;
    expect(metricMapLinkFeatures(data).map((feature) => feature.properties.link_type)).toEqual([
      "serving",
      "neighbour",
      "nr_anchor",
    ]);
    const allLinks = metricMapLinkFeatures(data);
    expect(activeMetricMapServingLink(allLinks, null, "project-a", "44621571bccc")).toEqual([]);
    expect(
      activeMetricMapServingLink(
        allLinks,
        { projectId: "project-a", captureId: "44621571bccc", seq: 7 },
        "project-a",
        "44621571bccc",
      ).map((feature) => feature.properties.link_type),
    ).toEqual(["serving"]);
    expect(
      activeMetricMapServingLink(
        allLinks,
        { projectId: "project-a", captureId: "other-capture", seq: 7 },
        "project-a",
        "44621571bccc",
      ),
    ).toEqual([]);
    expect(
      activeMetricMapCellLinks(
        allLinks,
        { projectId: "project-a", captureId: "44621571bccc", seq: 7 },
        "project-a",
        "44621571bccc",
        { serving: true, neighbour: true, nr_anchor: true },
      ).map((feature) => feature.properties.link_type),
    ).toEqual(["serving", "neighbour", "nr_anchor"]);
    expect(
      activeMetricMapCellLinks(
        allLinks,
        { projectId: "project-a", captureId: "44621571bccc", seq: 7 },
        "project-a",
        "44621571bccc",
        { serving: true, neighbour: false, nr_anchor: true },
      ).map((feature) => feature.properties.link_type),
    ).toEqual(["serving", "nr_anchor"]);
    const first = toggleMetricMapPoint(null, "project-a", "44621571bccc", 7);
    expect(first).toEqual({ projectId: "project-a", captureId: "44621571bccc", seq: 7 });
    const replacement = toggleMetricMapPoint(first, "project-a", "44621571bccc", 8);
    expect(replacement).toEqual({ projectId: "project-a", captureId: "44621571bccc", seq: 8 });
    expect(toggleMetricMapPoint(replacement, "project-a", "44621571bccc", 8)).toBeNull();
    vi.mocked(getMetricMap).mockResolvedValue({
      project_id: "project-a",
      capture_id: "44621571bccc",
      result_id: "map-result",
      decoder_version: "test",
      total_points: mapPoints.length,
      map_points: mapPoints,
    } as never);
    writeMetricViews("map-links", { "cell_rsrp@0": "map" });
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MetricsWorkspace
          workspaceId="map-links"
          projectId="project-a"
          captureId="44621571bccc"
          selections={["cell_rsrp@0"]}
          views={readMetricViews("map-links")}
          catalog={[{ code: "cell_rsrp@0", label: "RSRP", unit: "dBm" } as never]}
          filters={{}}
          onClear={() => {}}
          onCaptureChange={() => {}}
          mapFillsAvailable
        />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(renderers.drive).toHaveBeenCalled());
    // Sync is OFF by default. Local Map selection still controls its own
    // Serving / neighbour / NR-anchor evidence and must never be undefined.
    expect(renderers.drive.mock.lastCall?.[0]).toMatchObject({
      selectionLayerId: "metrics-v3",
      externalSelection: null,
      hostMapData: { map_points: mapPoints },
      linkVisibility: { serving: true, neighbour: false, nr_anchor: true },
    });
    const driveProps = renderers.drive.mock.lastCall?.[0] as {
      onSelectedChange: (selection: {
        projectId: string;
        captureId: string;
        seq: number;
        lng: number;
        lat: number;
      }) => void;
    };
    act(() =>
      driveProps.onSelectedChange({
        projectId: "project-a",
        captureId: "44621571bccc",
        seq: 7,
        lng: 2.3,
        lat: 48.8,
      }),
    );
    await waitFor(() =>
      expect(renderers.drive.mock.lastCall?.[0]).toMatchObject({
        externalSelection: {
          projectId: "project-a",
          captureId: "44621571bccc",
          seq: 7,
          lng: 2.3,
          lat: 48.8,
        },
      }),
    );
  });

  // 1.106.2 — ouvrir le tableau explicitement (⋮ → Tableau, paneRequest)
  // alors qu'une autre métrique est en vue « map » doit le laisser ouvert :
  // la demande explicite de l'utilisateur prime sur l'auto-fermeture 1.105.8.
  it("keeps the table open when explicitly requested while a metric is a map", async () => {
    localStorage.setItem("bc3.metrics.pane.map-test", "charts");
    writeMetricViews("map-test", { "cell_rsrp@0": "map", "ci_rs_snr@1": "graph" });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <MetricsWorkspace
          workspaceId="map-test"
          projectId="project-a"
          captureId="44621571bccc"
          selections={["cell_rsrp@0", "ci_rs_snr@1"]}
          views={readMetricViews("map-test")}
          catalog={[]}
          filters={{}}
          onClear={() => {}}
          onCaptureChange={() => {}}
        />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(renderers.map).toHaveBeenCalled());
    rerender(
      <QueryClientProvider client={client}>
        <MetricsWorkspace
          workspaceId="map-test"
          projectId="project-a"
          captureId="44621571bccc"
          selections={["cell_rsrp@0", "ci_rs_snr@1"]}
          views={readMetricViews("map-test")}
          catalog={[]}
          filters={{}}
          onClear={() => {}}
          onCaptureChange={() => {}}
          paneRequest={1}
        />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("metrics-table-panel")).toBeTruthy());
    await waitFor(() => expect(localStorage.getItem("bc3.metrics.pane.map-test")).toBe("table"));
  });
});
