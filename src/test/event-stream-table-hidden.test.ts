import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// 1.162.6 — hiding the Event Stream table must close the panel onto the chart.
const src = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

describe("event stream: hidden table closes the panel", () => {
  it("marks the section when the table is hidden", () => {
    expect(src("features/kpi/EventStreamSection.tsx")).toMatch(
      /data-table-hidden=\{tableVisible \? undefined : "true"\}/,
    );
  });
  it("lets the panel shell shrink to its content (stored height ignored)", () => {
    const css = src("features/kpi/workspace.css").replace(/\s+/g, " ");
    expect(css).toContain(
      '.kpi-panel-shell:has(.kpi-es[data-table-hidden="true"]):not(:has(.is-frame-max)) { height: auto !important; }',
    );
  });
});
