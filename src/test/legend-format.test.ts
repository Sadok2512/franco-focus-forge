import { describe, expect, it } from "vitest";
import { legendInterval, legendPercent } from "@/features/kpi/legend-format";
import {
  availableNetworkBands,
  availableTechnologies,
  clampSidebarWidth,
} from "@/features/kpi/network-map-model";
import { georefBandKey } from "@/features/kpi/georef-cell-geometry";
import { readableMetricName } from "@/features/kpi/metric-table-layout";

describe("1.164.0 legend and layers helpers", () => {
  it("boundaries are explicit half-open intervals that never overlap", () => {
    expect(legendInterval(-110, -100)).toBe("[−110, −100)");
    expect(legendInterval(-Infinity, -110)).toBe("< −110");
    expect(legendInterval(-80, Infinity)).toBe("≥ −80");
  });
  it("percent is N/D without population, never 0", () => {
    expect(legendPercent(3, 0)).toBe("N/D");
    expect(legendPercent(1, 4)).toBe("25.0 %");
  });
  it("readable KPI title", () => {
    expect(readableMetricName("LTE_RSRP_SERVING_PCELL")).toBe("LTE Serving RSRP");
  });
  it("bands and technologies listed from the loaded features only", () => {
    const f = (props: Record<string, unknown>) => ({
      geometry: { coordinates: [0, 0] as [number, number] },
      properties: props,
    });
    const features = [f({ band: "L1800", techno: "4G" }), f({ bands: ["NR3500"], techno: "5G" })];
    expect([...availableNetworkBands(features, georefBandKey)].sort()).toEqual(["L1800", "NR3500"]);
    expect([...availableTechnologies(features)].sort()).toEqual(["4G", "5G"]);
  });
  it("sidebar width stays within 300–420 px", () => {
    expect(clampSidebarWidth(100)).toBe(300);
    expect(clampSidebarWidth(999)).toBe(420);
    expect(clampSidebarWidth(Number.NaN)).toBe(320);
  });
});
