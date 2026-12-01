import { describe, expect, it } from "vitest";
import {
  flowEndpoint,
  flowLifelines,
  lifelinePosition,
} from "@/features/signaling/call-flow-lanes";

describe("Call Flow lifelines", () => {
  it("reads the peer node from protocol, technology and PCI only", () => {
    expect(flowEndpoint({ protocol: "RRC LTE", technology: "LTE", pci: 349 }).label).toBe(
      "eNB · PCI 349",
    );
    expect(flowEndpoint({ protocol: "RRC NR", technology: "NR", pci: null }).label).toBe("gNB");
    expect(flowEndpoint({ protocol: "NAS", technology: "LTE", pci: 349 }).label).toBe("MME");
    expect(flowEndpoint({ protocol: "NAS", technology: "NR" }).label).toBe("AMF");
    expect(flowEndpoint({ protocol: "NAS", technology: null }).label).toBe("MME / AMF");
    expect(flowEndpoint({ protocol: "Nemo", technology: null }).label).toBe("Network");
  });

  it("orders lifelines LTE cells, NR cells, core, and gives a new cell its own line", () => {
    const lifelines = flowLifelines([
      { protocol: "NAS", technology: "LTE", pci: 349 },
      { protocol: "RRC NR", technology: "NR", pci: 12 },
      { protocol: "RRC LTE", technology: "LTE", pci: 349 },
      { protocol: "RRC LTE", technology: "LTE", pci: 120 },
      { protocol: "RRC LTE", technology: "LTE", pci: 349 },
    ]);
    expect(lifelines.map((node) => node.label)).toEqual([
      "eNB · PCI 349",
      "eNB · PCI 120",
      "gNB · PCI 12",
      "MME",
    ]);
  });

  it("spreads lifelines evenly from the UE", () => {
    expect(lifelinePosition(0, 4)).toBe(0);
    expect(lifelinePosition(3, 4)).toBe(100);
    expect(lifelinePosition(1, 3)).toBe(50);
    expect(lifelinePosition(1, 1)).toBe(100);
  });
});
