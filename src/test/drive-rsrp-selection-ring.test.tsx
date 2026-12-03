import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Map as MlMap } from "maplibre-gl";
import "@/lib/i18n";

const api = vi.hoisted(() => ({ map: vi.fn() }));
vi.mock("@/lib/api/client", () => ({
  getMetricAnalysis: vi.fn(),
  getMetricMap: api.map,
  getMetricCaptures: vi.fn(),
  getSignaling: vi.fn(),
}));
vi.mock("@/features/kpi/RsrpDiagnosisDialog", () => ({
  RsrpDiagnosisDialog: () => null,
}));
import { DriveRsrpLayer } from "@/features/kpi/DriveRsrpLayer";
import { MapRfPanelProvider, useMapRfPanel } from "@/features/kpi/map-rf-panel";

/** Map double that remembers installed sources and layers like MapLibre does. */
function mapDouble() {
  const sources = new Map<string, { setData: ReturnType<typeof vi.fn> }>();
  const layers = new Set<string>();
  const double = {
    sources,
    layers,
    getSource: vi.fn((id: string) => sources.get(id)),
    addSource: vi.fn((id: string) => sources.set(id, { setData: vi.fn() })),
    addLayer: vi.fn((layer: { id: string }) => {
      layers.add(layer.id);
    }),
    getLayer: vi.fn((id: string) => (layers.has(id) ? {} : undefined)),
    getStyle: vi.fn(() => ({ layers: [] })),
    isStyleLoaded: vi.fn(() => true),
    setLayoutProperty: vi.fn(),
    setPaintProperty: vi.fn(),
    setFilter: vi.fn(),
    fitBounds: vi.fn(),
    easeTo: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    once: vi.fn(),
    moveLayer: vi.fn(),
  };
  return double;
}

const SELECTED = "bc4-drive-rsrp-selected";

function selectedPaint(map: ReturnType<typeof mapDouble>) {
  const call = map.addLayer.mock.calls
    .map(([layer]) => layer as { id?: string; paint?: Record<string, unknown> })
    .find((layer) => layer?.id === SELECTED);
  return call?.paint;
}

function mount(map: ReturnType<typeof mapDouble>, selectionLayerId?: string) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DriveRsrpLayer
        map={map as unknown as MlMap}
        projectId="Test_3"
        activeCaptureId="c1"
        selectionLayerId={selectionLayerId}
      />
    </QueryClientProvider>,
  );
}

describe("Selection ring of a drive point", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.map.mockResolvedValue({
      capture_id: "c1",
      map_points: [
        { seq: 67, lat: 48.9, lng: 2.2, code: "cell_rsrp", value: -95 },
        { seq: 68, lat: 48.91, lng: 2.21, code: "cell_rsrp", value: -75 },
      ],
    });
  });

  it("draws a hollow ring that borrows the point's own colour, never the blue link colour", async () => {
    const map = mapDouble();
    mount(map);
    await waitFor(() => expect(map.layers.has(SELECTED)).toBe(true));

    const paint = selectedPaint(map);
    expect(paint).toBeDefined();
    // The point underneath is never repainted: the ring itself has no fill.
    expect(paint?.["circle-color"]).toBe("transparent");
    // Its outline is the point's own class colour, not the cyan serving link.
    const stroke = paint?.["circle-stroke-color"] as unknown[];
    expect(stroke[0]).toBe("match");
    expect(stroke[1]).toEqual(["get", "rsrp_class"]);
    expect(JSON.stringify(paint)).not.toContain("#00b8ff");
    // And it sits outside the point instead of enlarging it.
    const radius = paint?.["circle-radius"] as unknown[];
    expect(radius[0]).toBe("+");
    expect(radius[2]).toBe(4);
  });

  it("lets the host map supply the ring colour of the point it shows", async () => {
    const map = mapDouble();
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <DriveRsrpLayer
          map={map as unknown as MlMap}
          projectId="Test_3"
          activeCaptureId="c1"
          selectedRingColor="#dc2626"
        />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(map.layers.has(SELECTED)).toBe(true));
    expect(selectedPaint(map)?.["circle-stroke-color"]).toBe("#dc2626");
  });

  it("selects an exact KPI point and draws its API-published serving line", async () => {
    api.map.mockResolvedValue({
      capture_id: "c1",
      map_points: [
        {
          seq: 67,
          lat: 48.9,
          lng: 2.2,
          code: "cell_rsrp",
          value: -95,
          serving_cell_lat: 48.91,
          serving_cell_lng: 2.21,
          serving_cell_source: "chi_previous_seq_cell_ref_exact",
          nr_anchor_link: {
            lat: 48.92,
            lng: 2.22,
            confidence: "proven",
          },
        },
      ],
    });
    const map = mapDouble();
    mount(map, "kpi-measures");

    await screen.findByText("1 point shown");
    await waitFor(() =>
      expect(map.on).toHaveBeenCalledWith("click", "kpi-measures", expect.any(Function)),
    );
    const click = map.on.mock.calls
      .filter(([event, layer]) => event === "click" && layer === "kpi-measures")
      .at(-1)?.[2] as ((event: unknown) => void) | undefined;
    expect(click).toBeDefined();

    act(() => click?.({ features: [{ properties: { seq: 67 } }] }));

    const links = map.sources.get("bc4-drive-rsrp-serving-links");
    await screen.findByTestId("selected-point-card");
    await waitFor(() =>
      expect(
        links?.setData.mock.calls.some(([data]) =>
          JSON.stringify(data).includes('"role":"lte_pcell"'),
        ),
      ).toBe(true),
    );
    expect(
      links?.setData.mock.calls.some(([data]) =>
        JSON.stringify(data).includes('"coordinates":[[2.2,48.9],[2.21,48.91]]'),
      ),
    ).toBe(true);
    expect(
      links?.setData.mock.calls.some(([data]) =>
        JSON.stringify(data).includes('"coordinates":[[2.2,48.9],[2.22,48.92]]'),
      ),
    ).toBe(true);
    expect(
      links?.setData.mock.calls.some(([data]) =>
        JSON.stringify(data).includes('"role":"nr_pscell"'),
      ),
    ).toBe(true);
    expect(
      map.setFilter.mock.calls.some(
        ([layer, filter]) => layer === SELECTED && JSON.stringify(filter).includes("67"),
      ),
    ).toBe(true);
    const servingSite = map.sources.get("bc4-drive-rsrp-serving-site");
    expect(
      servingSite?.setData.mock.calls.some(([data]) =>
        JSON.stringify(data).includes('"coordinates":[2.21,48.91]'),
      ),
    ).toBe(true);
  });

  it("1.164.5: closing the RF card deselects the point and removes its links", async () => {
    api.map.mockResolvedValue({
      capture_id: "c1",
      map_points: [
        {
          seq: 67,
          lat: 48.9,
          lng: 2.2,
          code: "cell_rsrp",
          value: -95,
          serving_cell_lat: 48.91,
          serving_cell_lng: 2.21,
          serving_cell_source: "chi_previous_seq_cell_ref_exact",
        },
      ],
    });
    const map = mapDouble();
    const onSelectedChange = vi.fn();
    function Host() {
      const rf = useMapRfPanel();
      return <div data-testid="rf-host" ref={(node) => rf?.setHost(node)} />;
    }
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MapRfPanelProvider>
          <Host />
          <DriveRsrpLayer
            map={map as unknown as MlMap}
            projectId="Test_3"
            activeCaptureId="c1"
            selectionLayerId="kpi-measures"
            onSelectedChange={onSelectedChange}
          />
        </MapRfPanelProvider>
      </QueryClientProvider>,
    );
    await screen.findByText("1 point shown");
    await waitFor(() =>
      expect(map.on).toHaveBeenCalledWith("click", "kpi-measures", expect.any(Function)),
    );
    const click = map.on.mock.calls
      .filter(([event, layer]) => event === "click" && layer === "kpi-measures")
      .at(-1)?.[2] as ((event: unknown) => void) | undefined;
    act(() => click?.({ features: [{ properties: { seq: 67 } }] }));
    const panel = await screen.findByTestId("rf-parameters-panel");
    const links = map.sources.get("bc4-drive-rsrp-serving-links");
    await waitFor(() =>
      expect(JSON.stringify(links?.setData.mock.calls.at(-1)?.[0])).toContain("lte_pcell"),
    );
    onSelectedChange.mockClear();
    fireEvent.click(within(panel).getByRole("button", { name: /close/i }));
    await waitFor(() =>
      expect(JSON.stringify(links?.setData.mock.calls.at(-1)?.[0])).not.toContain("lte_pcell"),
    );
    expect(onSelectedChange).toHaveBeenCalledWith(null);
  });

  it("draws the selected Serving line from a non-RSRP host metric", async () => {
    const map = mapDouble();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const selection = {
      projectId: "Test_3",
      captureId: "c1",
      seq: 186998,
      lng: 3.037336,
      lat: 50.363434,
    };
    const hostMapData = {
      map_points: [
        {
          seq: 186998,
          lat: 50.363434,
          lng: 3.037336,
          code: "lte_earfcn_serving_pcell",
          value: 1675,
          t_rel_s: 2518.338,
          tooltip: "EARFCN 1675",
          serving_cell_lat: 50.37,
          serving_cell_lng: 3.04,
          serving_cell_pci: 195,
          serving_cell_arfcn: 1675,
          serving_cell_source: "chi_previous_seq_cell_ref_exact" as const,
          neighbour_links: [],
        },
      ],
    };
    const component = (externalSelection: typeof selection | null) => (
      <QueryClientProvider client={client}>
        <DriveRsrpLayer
          map={map as unknown as MlMap}
          projectId="Test_3"
          activeCaptureId="c1"
          hidePoints
          selectionLayerId="metrics-v3"
          selectionInteractive={false}
          externalSelection={externalSelection}
          hostMapData={hostMapData}
        />
      </QueryClientProvider>
    );
    const view = render(component(null));
    await waitFor(() => expect(map.layers.has(SELECTED)).toBe(true));
    view.rerender(component(selection));

    const links = map.sources.get("bc4-drive-rsrp-serving-links");
    await waitFor(() =>
      expect(
        links?.setData.mock.calls.some(([data]) =>
          JSON.stringify(data).includes('"coordinates":[[3.037336,50.363434],[3.04,50.37]]'),
        ),
      ).toBe(true),
    );
  });
});
