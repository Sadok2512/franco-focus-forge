import { describe, expect, it } from "vitest";
import type { MetricCatalogNode } from "@/lib/api/metrics-schemas";
import type { RegistryRow } from "@/lib/api/metrics-registry";
import {
  buildRegistryTree,
  registryLevelVisible,
  registryMissingLabel,
} from "@/features/kpi/registry-tree";

const row = (over: Partial<RegistryRow>): RegistryRow => ({
  parameter_id: "VS-X",
  name: "X",
  parent: null,
  label: "X",
  root: "LTE",
  folder: ["Serving Cell"],
  level: "Basic",
  kind: "Metric",
  unit: "dBm",
  validation_status: "written_unvalidated",
  carrier: null,
  n: null,
  reason: null,
  ...over,
});

const catalog = [
  {
    node_id: "lf_cellmeas_rsrp_c0",
    parent_id: "ev",
    order: 0,
    label: "RSRP",
    node_type: "leaf",
    metric_id: "cellmeas_rsrp@0",
    selection: "cellmeas_rsrp@0",
    unit: "dBm",
    n: 1466,
    selectable: true,
    analytics_tab: "metrics",
  },
] as MetricCatalogNode[];

const rows: RegistryRow[] = [
  row({ parameter_id: "VS-G", name: "LTE_RSRP", group: true }),
  row({
    parameter_id: "VS-G:PCell",
    name: "LTE_RSRP_PCell",
    parent: "LTE_RSRP",
    carrier: "PCell",
    node_ids: ["lf_cellmeas_rsrp_c0"],
    n: 1466,
  }),
  row({
    parameter_id: "VS-G:SCell4",
    name: "LTE_RSRP_SCell4",
    parent: "LTE_RSRP",
    carrier: "SCell4",
    reason: "carrier role not established on content (lot 3)",
  }),
  row({ parameter_id: "VS-A", name: "LTE_RRC_X", level: "Advanced", folder: ["RRC"] }),
  row({ parameter_id: "VS-R", name: "LTE_ROUTE", level: "Routing", folder: ["Routing"] }),
  row({ parameter_id: "VS-O", name: "Data_Tech", root: "Overview", folder: ["Tech Usage"] }),
];

describe("registry RB tree", () => {
  it("filters Basic / Advanced / All; Routing only in All", () => {
    expect(registryLevelVisible("Basic", "basic")).toBe(true);
    expect(registryLevelVisible("Advanced", "basic")).toBe(false);
    expect(registryLevelVisible("Advanced", "advanced")).toBe(true);
    expect(registryLevelVisible("Routing", "advanced")).toBe(false);
    expect(registryLevelVisible("Routing", "all")).toBe(true);
    const names = (filter: "basic" | "advanced" | "all") =>
      buildRegistryTree(rows, ["Overview", "LTE"], ["drive.nmf"], catalog, filter).map((n) => n.label);
    expect(names("basic")).not.toContain("LTE_RRC_X");
    expect(names("advanced")).toContain("LTE_RRC_X");
    expect(names("advanced")).not.toContain("LTE_ROUTE");
    expect(names("all")).toContain("LTE_ROUTE");
  });

  it("builds root → folder → parameter → children and names Overview after the log", () => {
    const tree = buildRegistryTree(rows, ["Overview", "LTE"], ["drive.nmf"], catalog, "basic");
    const byId = new Map(tree.map((n) => [n.node_id, n]));
    const pcell = tree.find((n) => n.label === "LTE_RSRP_PCell")!;
    const group = byId.get(pcell.parent_id!)!;
    const folder = byId.get(group.parent_id!)!;
    const root = byId.get(folder.parent_id!)!;
    expect([root.label, folder.label, group.label]).toEqual(["LTE", "Serving Cell", "LTE_RSRP"]);
    expect(tree.find((n) => n.node_id === "rb:root:Overview")?.label).toBe("drive.nmf");
  });

  it("borrows the catalog selection for resolved leaves and keeps reasons for empty ones", () => {
    const tree = buildRegistryTree(rows, ["Overview", "LTE"], [], catalog, "basic");
    const pcell = tree.find((n) => n.label === "LTE_RSRP_PCell")!;
    expect(pcell.selection).toBe("cellmeas_rsrp@0");
    expect(pcell.selectable).toBe(true);
    expect(pcell.n).toBe(1466);
    const scell4 = tree.find((n) => n.label === "LTE_RSRP_SCell4")!;
    expect(scell4.selectable).toBe(false);
    expect(scell4.availability_status).toBe("no_data");
    expect(registryMissingLabel(scell4.reason, "no data")).toBe(
      "-- (carrier role not established on content (lot 3))",
    );
    expect(registryMissingLabel(null, "no data")).toBe("-- (no data)");
  });
});
