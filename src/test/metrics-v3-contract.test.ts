import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { MetricCatalogResponseSchema, MetricAnalysisSchema } from "@/lib/api/metrics-schemas";
// Mandatory manual guard against captured live responses; no synthetic RF values.
// BC2_METRICS_AUDIT = directory with catalog-live.json, table-live.json and
// witness.json, all captured from the live API in the same session.
const audit = process.env["BC2_METRICS_AUDIT"];
if (!audit) {
  throw new Error("BC2_METRICS_AUDIT is required; run this guard against captured live responses");
}

describe("Metrics v3 live contract", () => {
  it("validates the current catalog envelope and release leaf parity", () => {
    const response = MetricCatalogResponseSchema.parse(
      JSON.parse(readFileSync(`${audit}/catalog-live.json`, "utf8")),
    );
    const release = response.catalog_release;
    expect(release).toBeDefined();
    expect(release).not.toBeNull();
    if (!release) throw new Error("catalog_release is required in the current catalog contract");
    expect(response.catalogue_version).toBe(release.version);
    // 1.161.23 — `n_leaves` counts the whole catalog release (8735 in 2.68.6);
    // the API serves the displayed tree only: build_catalog_v4 drops
    // non-displayed leaves, hidden series, ghost NR placeholders,
    // MIMOMEAS/CSI/PMI on neighbours and STRUCT kinds (metrics_catalog_v4.py
    // displayed_leaves). Served leaves are therefore a non-empty subset.
    const servedLeaves = response.nodes.filter((node) => node.node_type === "leaf").length;
    expect(servedLeaves).toBeGreaterThan(0);
    expect(servedLeaves).toBeLessThanOrEqual(release.n_leaves);
    expect(new Set(response.nodes.map((node) => node.node_id)).size).toBe(response.nodes.length);
    expect(new Set(response.metrics.map((metric) => metric.code)).size).toBe(
      response.metrics.length,
    );
    expect(
      response.nodes
        .filter((node) => node.node_type === "leaf" && !node.selectable)
        .every((node) => node.reason !== null),
    ).toBe(true);
  });
  it("validates table and preserves the witnessed event presence", () => {
    // 1.161.20 — the witness is no longer hard-coded: capture 99e59c9fbf4f
    // was wiped with the 27 Oct DB reset, so the guard could only pass on
    // dead data. `witness.json` is written at capture time, from the same
    // live table response: { capture_id, time_label_prefix, event_codes[] }.
    const witness = JSON.parse(readFileSync(`${audit}/witness.json`, "utf8")) as {
      capture_id: string;
      time_label_prefix: string;
      event_codes: string[];
    };
    expect(witness.capture_id).toMatch(/^[0-9a-f]{12}$/);
    expect(witness.event_codes.length).toBeGreaterThan(0);
    const data = MetricAnalysisSchema.parse(
      JSON.parse(readFileSync(`${audit}/table-live.json`, "utf8")),
    );
    expect(data.capture_id).toBe(witness.capture_id);
    const row = data.rows.find((r) => r.time_label.startsWith(witness.time_label_prefix));
    expect(row).toBeDefined();
    for (const code of witness.event_codes) expect(row?.values[`evt_${code}`]).toBe(1);
    expect(data.csv).toContain(data.result_id);
  });
});
