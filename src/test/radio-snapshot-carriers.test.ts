import { describe, expect, it } from "vitest";
import {
  carrierFresh,
  carrierLabel,
  componentCarriers,
  radioMode,
  snapshotCarriers,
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
    expect(carrierFresh(97, 100)).toBe(false);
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
});
