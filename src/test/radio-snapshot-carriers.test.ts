import { describe, expect, it } from "vitest";
import {
  carrierFresh,
  carrierLabel,
  componentCarriers,
  radioMode,
  radioSummary,
  snapshotCarriers,
  snapshotLayout,
} from "@/features/kpi/radio-snapshot-carriers";

describe("Radio Snapshot carriers", () => {
  it("recognises serving carriers from the API metric names, in carrier order", () => {
    const carriers = snapshotCarriers([
      { code: "a", label: "LTE_RSRP_SERVING_SCELL2" },
      { code: "b", label: "LTE_RSRP_SERVING_PCELL" },
      { code: "c", label: "LTE_SINR_SERVING_PCELL" },
      { code: "d", label: "NR_RSRQ_SERVING_PSCELL" },
      { code: "e", label: "LTE RSRP Serving SCell1" },
      { code: "f", label: "MAC DL throughput @ PCell" },
      { code: "cell_rsrq@lte-type-0", label: "RSRQ" },
    ]);
    expect(carriers.map((carrier) => `${carrier.tech}:${carrier.id}`)).toEqual([
      "LTE:PCELL",
      "LTE:SCELL1",
      "LTE:SCELL2",
      "NR:PSCELL",
    ]);
    expect(carriers[0]!.codes).toEqual({ rsrp: "b", sinr: "c", rsrq: "cell_rsrq@lte-type-0" });
    expect(carrierLabel("SCELL2")).toBe("SCell 2");
    expect(carrierLabel("PSCELL")).toBe("PSCell");
  });

  it("reads the mode only from carriers with a recent real sample", () => {
    expect(carrierFresh(98.5, 100)).toBe(true);
    expect(carrierFresh(97, 100)).toBe(true);
    expect(carrierFresh(96.5, 100)).toBe(false);
    expect(carrierFresh(101, 100)).toBe(false);
    expect(carrierFresh(null, 100)).toBe(false);
    const lte = { tech: "LTE" as const, id: "PCELL" };
    const scell = { tech: "LTE" as const, id: "SCELL1" };
    const nr = { tech: "NR" as const, id: "PSCELL" };
    expect(radioMode([lte, scell])).toBe("LTE");
    expect(radioMode([lte, nr])).toBe("NSA");
    expect(radioMode([nr])).toBe("SA");
    expect(radioMode([])).toBe(null);
    expect(componentCarriers([lte, scell, nr], "LTE")).toBe(2);
    expect(componentCarriers([lte], "NR")).toBe(0);
  });

  it("reads band, LTE bandwidth, LTE RSSI and NR SSB per carrier, never an NR RSSI", () => {
    const carriers = snapshotCarriers([
      { code: "cell_rsrp@lte-type-0", label: "RSRP" },
      { code: "cell_band@lte-type-0", label: "band" },
      { code: "scell_bw@0", label: "LTE_BW_CFG_PCELL" },
      { code: "scell_bw@5", label: "LTE_BW_CFG_SCELL5" },
      { code: "cell_rssi@lte-type-10", label: "LTE_RSSI_SERVING_SCELL1" },
      { code: "cell_rsrp@lte-type-10", label: "LTE_RSRP_SERVING_SCELL1" },
      { code: "cell_rsrp@nr-type-199", label: "NR_RSRP_SERVING_PSCELL" },
      { code: "cell_band@nr-type-199", label: "NR_BAND_SERVING_PSCELL_RAW199" },
      { code: "cell_bi@nr-type-199", label: "NR_BEAM_INDEX_SERVING_PSCELL" },
      { code: "cell_rssi@nr-type-199", label: "NR_E_UTRAN_CARRIER_RSSI_SERVING_PSCELL" },
      { code: "cell_rsrp@nr-type-117", label: "NR_RSRP_SERVING_SCGSCELL17" },
    ]);
    expect(carriers.map((carrier) => `${carrier.tech}:${carrier.id}`)).toEqual([
      "LTE:PCELL",
      "LTE:SCELL1",
      "NR:PSCELL",
      "NR:SCGSCELL17",
    ]);
    expect(carriers[0]!.fields).toEqual({ band: "cell_band@lte-type-0", bw: "scell_bw@0" });
    expect(carriers[1]!.fields).toEqual({ rssi: "cell_rssi@lte-type-10" });
    expect(carriers[2]!.fields).toEqual({
      band: "cell_band@nr-type-199",
      ssb: "cell_bi@nr-type-199",
    });
    expect(carrierLabel("SCGSCELL17")).toBe("SCell 17");
  });

  it("summarises technology, configuration and carrier count from present carriers", () => {
    const lte = (id: string) => ({ tech: "LTE" as const, id });
    const nr = (id: string) => ({ tech: "NR" as const, id });
    expect(radioSummary([lte("PCELL")]).configs).toEqual(["noCa"]);
    expect(radioSummary([lte("PCELL"), lte("SCELL1"), lte("SCELL2")])).toMatchObject({
      mode: "LTE",
      configs: ["ca"],
      lte: 3,
    });
    expect(radioSummary([lte("PCELL"), nr("PSCELL")])).toMatchObject({
      mode: "NSA",
      configs: ["endc"],
      lte: 1,
      nr: 1,
    });
    expect(radioSummary([nr("PCELL"), nr("SCELL1")])).toMatchObject({
      mode: "SA",
      configs: ["nrCa"],
      nr: 2,
    });
    expect(radioSummary([])).toEqual({ mode: null, configs: [], lte: 0, nr: 0 });
  });

  it("chooses the layout from the widget width", () => {
    expect(snapshotLayout(900)).toBe("large");
    expect(snapshotLayout(600)).toBe("medium");
    expect(snapshotLayout(320)).toBe("small");
  });
});
