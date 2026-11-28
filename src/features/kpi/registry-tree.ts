// 1.151.0 — Vega registry RB → Metrics tree nodes.
// Pure transform: registry rows (already resolved by the back) become the
// MetricCatalogNode shape the sidebar renders, so the page design, drag to
// map and visualisation actions are unchanged. Nothing is coded parameter by
// parameter: roots, folders (split on « › »), parameters and children all
// come from the rows. A leaf without data keeps n=0 internally but carries
// `availability_status="no_data"` + the back's reason; the sidebar renders it
// "-- (reason)", never 0.
import type { MetricCatalogNode } from "@/lib/api/metrics-schemas";
import type { RegistryLevel, RegistryRow } from "@/lib/api/metrics-registry";

export type RegistryFilter = "basic" | "advanced" | "all";

export function registryLevelVisible(level: RegistryLevel, filter: RegistryFilter): boolean {
  if (filter === "all") return true;
  if (filter === "advanced") return level !== "Routing";
  return level === "Basic";
}

export function registryMissingLabel(reason: string | null | undefined, fallback: string): string {
  return `-- (${reason || fallback})`;
}

const OVERVIEW_ROOT = "Overview";

export function buildRegistryTree(
  rows: RegistryRow[],
  roots: string[],
  logNames: string[],
  catalogNodes: MetricCatalogNode[],
  filter: RegistryFilter,
): MetricCatalogNode[] {
  const catalogById = new Map(catalogNodes.map((node) => [node.node_id, node]));
  const out: MetricCatalogNode[] = [];
  const created = new Set<string>();
  const order = new Map<string, number>();
  const nextOrder = (parent: string) => {
    const value = order.get(parent) ?? 0;
    order.set(parent, value + 1);
    return value;
  };
  const rootLabel = (root: string) =>
    root === OVERVIEW_ROOT ? logNames.join(" · ") || OVERVIEW_ROOT : root;
  const base = (
    node_id: string,
    parent_id: string | null,
    label: string,
    node_type: MetricCatalogNode["node_type"],
  ): MetricCatalogNode =>
    ({
      node_id,
      parent_id,
      order: nextOrder(parent_id ?? "__root__"),
      label,
      node_type,
      unit: "",
      n: 0,
      selectable: false,
      analytics_tab: "metrics",
      source: "registry-rb",
    }) as MetricCatalogNode;

  const ensureFolder = (root: string, folder: string[]): string => {
    let parent = `rb:root:${root}`;
    if (!created.has(parent)) {
      created.add(parent);
      out.push({ ...base(parent, null, rootLabel(root), "tech"), technology: root });
    }
    folder.forEach((name, index) => {
      const id = `rb:f:${root}/${folder.slice(0, index + 1).join("/")}`;
      if (!created.has(id)) {
        created.add(id);
        out.push(base(id, parent, name, "category"));
      }
      parent = id;
    });
    return parent;
  };

  const leaf = (row: RegistryRow, parent: string): MetricCatalogNode => {
    const resolved = (row.node_ids ?? [])
      .map((id) => catalogById.get(id))
      .filter((node): node is MetricCatalogNode => Boolean(node))
      .sort((a, b) => b.n - a.n);
    const best = resolved[0];
    const hasData = (row.n ?? 0) > 0;
    return {
      ...base(`rb:p:${row.parameter_id}`, parent, row.name, "leaf"),
      display_code_lisible: row.name,
      metric_label: row.label,
      technical_label: row.metric_ids?.join(" ") || null,
      metric_id: best?.metric_id ?? null,
      selection: best?.selection ?? null,
      event: best?.event ?? null,
      source_column: best?.source_column ?? null,
      cell_label: row.carrier ?? best?.cell_label ?? null,
      cell_system: best?.cell_system ?? null,
      unit: row.unit ?? best?.unit ?? "",
      n: row.n ?? 0,
      selectable: hasData && Boolean(best?.selectable ?? best?.selection),
      availability_status: hasData ? "available" : "no_data",
      reason: hasData ? null : row.reason,
      note: row.validation_status,
      proof: row.parameter_id,
    } as MetricCatalogNode;
  };

  const ordered = [...rows].sort(
    (a, b) => roots.indexOf(a.root) - roots.indexOf(b.root),
  );
  const groupIds = new Map<string, string>();
  for (const row of ordered) {
    if (!registryLevelVisible(row.level, filter)) continue;
    if (row.parent) {
      const groupId = groupIds.get(row.parent);
      if (groupId) out.push(leaf(row, groupId));
      continue;
    }
    const folderId = ensureFolder(row.root, row.folder);
    if (row.group) {
      const id = `rb:g:${row.parameter_id}`;
      groupIds.set(row.name, id);
      out.push({
        ...base(id, folderId, row.name, "metric"),
        display_code_lisible: row.name,
        metric_label: row.label,
        unit: row.unit ?? "",
      } as MetricCatalogNode);
    } else {
      out.push(leaf(row, folderId));
    }
  }
  // Group counts = sum of their children; empty groups keep n=0 (shown as -- ).
  const byId = new Map(out.map((node) => [node.node_id, node]));
  for (const node of out) {
    if (node.node_type !== "leaf" || !node.parent_id) continue;
    const parent = byId.get(node.parent_id);
    if (parent?.node_type === "metric") parent.n += node.n;
  }
  return out;
}
