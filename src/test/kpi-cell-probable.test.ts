import { describe, expect, it } from "vitest";
import { isProbableCellRef } from "@/features/kpi/cell-ref-confidence";

describe("1.163.3 probable cell name label", () => {
  it("labels only non-proven matches", () => {
    expect(isProbableCellRef("chi_eci_exact")).toBe(false);
    expect(isProbableCellRef("radio_arfcn_pci_unique")).toBe(false);
    expect(isProbableCellRef("probable_band_pci_nearest")).toBe(true);
    expect(isProbableCellRef(null)).toBe(false);
  });
});
