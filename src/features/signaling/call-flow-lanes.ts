// Call Flow lifelines. Each message is drawn between the UE and the node it is
// exchanged with, read from what the API publishes on the row: its protocol
// (RRC LTE / RRC NR / NAS), its technology and its PCI. Nothing is inferred
// from the message name.

export type FlowRow = {
  protocol?: string | undefined;
  technology?: string | null | undefined;
  pci?: number | null | undefined;
};
export type FlowNode = {
  key: string;
  label: string;
  /** Sort group: LTE cells, then NR cells, then core, then unknown. */
  group: 0 | 1 | 2 | 3;
};

const cell = (name: "eNB" | "gNB", pci: number | null | undefined): string =>
  pci == null ? name : `${name} · PCI ${pci}`;

/** The network node a message is exchanged with. A different PCI is a
 * different cell, so a handover target or a neighbour gets its own lifeline. */
export function flowEndpoint(row: FlowRow): FlowNode {
  const protocol = (row.protocol ?? "").toUpperCase();
  const technology = (row.technology ?? "").toUpperCase();
  if (protocol.includes("NAS")) {
    if (technology === "NR") return { key: "core:amf", label: "AMF", group: 2 };
    if (technology === "LTE") return { key: "core:mme", label: "MME", group: 2 };
    return { key: "core", label: "MME / AMF", group: 2 };
  }
  const nr = protocol.includes("NR") || (!protocol.includes("LTE") && technology === "NR");
  const lte = protocol.includes("LTE") || (!protocol.includes("NR") && technology === "LTE");
  if (nr) return { key: `nr:${row.pci ?? ""}`, label: cell("gNB", row.pci), group: 1 };
  if (lte) return { key: `lte:${row.pci ?? ""}`, label: cell("eNB", row.pci), group: 0 };
  return { key: "net", label: "Network", group: 3 };
}

/** Lifelines after the UE, in a stable order: LTE cells, NR cells, core —
 * each group in order of first appearance. */
export function flowLifelines(rows: readonly FlowRow[]): FlowNode[] {
  const seen = new Map<string, FlowNode>();
  for (const row of rows) {
    const node = flowEndpoint(row);
    if (!seen.has(node.key)) seen.set(node.key, node);
  }
  return [...seen.values()]
    .map((node, order) => ({ node, order }))
    .sort((a, b) => a.node.group - b.node.group || a.order - b.order)
    .map((entry) => entry.node);
}

/** Horizontal position (0–100 %) of lifeline `index` among `count` lifelines,
 * the UE being index 0. */
export function lifelinePosition(index: number, count: number): number {
  return count <= 1 ? 100 : (Math.max(0, Math.min(index, count - 1)) / (count - 1)) * 100;
}
