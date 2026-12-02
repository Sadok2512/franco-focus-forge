/** 1.163.3 — a cell name matched by band + PCI + nearest site (same rule as
 * the map's "Probable" serving link) is labelled; ECI-exact and unique
 * ARFCN/PCI matches are proven and carry no label. */
export function isProbableCellRef(confidence: string | null | undefined): boolean {
  return !!confidence && confidence !== "chi_eci_exact" && confidence !== "radio_arfcn_pci_unique";
}
