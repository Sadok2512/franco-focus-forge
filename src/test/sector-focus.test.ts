import { describe, expect, it } from "vitest";
import { reliableFocus, sectorMatchExpression } from "@/features/kpi/sector-focus";

describe("1.164.0 sector focus", () => {
  it("never focuses a sector by PCI alone (PCI is reused by other sites)", () => {
    expect(reliableFocus([{ pci: "458", site: "", group: "lte", probable: false }])).toEqual([]);
    expect(sectorMatchExpression([{ pci: "458", site: "", group: "lte", probable: false }])).toBe(
      false,
    );
  });
  it("matches PCI and site name or id", () => {
    expect(
      JSON.stringify(
        sectorMatchExpression([{ pci: "458", site: "S1", group: "lte", probable: false }]),
      ),
    ).toContain('"site_name"');
  });
});
