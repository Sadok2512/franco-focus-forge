import type { Map as MlMap } from "maplibre-gl";
import type { LinkGroup } from "./cell-link-model";

/**
 * 1.164.0 — sectors to highlight for the selected point, shared between the
 * layer that owns the links (DriveRsrpLayer) and the layer that owns the
 * sectors (SitesLayer) on the same map. Presentation only: no request, no
 * change to sites, coordinates or filters.
 */
export type FocusedSector = {
  pci: string;
  /** Site name or id as published on the link; empty = not identified. */
  site: string;
  group: LinkGroup;
  probable: boolean;
};

type Entry = { focus: FocusedSector[]; listeners: Set<() => void> };
const stores = new WeakMap<object, Entry>();

function entry(map: MlMap): Entry {
  let e = stores.get(map);
  if (!e) {
    e = { focus: [], listeners: new Set() };
    stores.set(map, e);
  }
  return e;
}

export function setSectorFocus(map: MlMap, focus: FocusedSector[]): void {
  const e = entry(map);
  const same = JSON.stringify(e.focus) === JSON.stringify(focus);
  if (same) return;
  e.focus = focus;
  for (const listener of e.listeners) listener();
}

export function getSectorFocus(map: MlMap): FocusedSector[] {
  return entry(map).focus;
}

export function subscribeSectorFocus(map: MlMap, listener: () => void): () => void {
  const e = entry(map);
  e.listeners.add(listener);
  return () => e.listeners.delete(listener);
}

/** Only a sector identified by PCI AND its site is focused (never PCI alone:
 * the same PCI is reused by other sites). */
export function reliableFocus(focus: readonly FocusedSector[]): FocusedSector[] {
  return focus.filter((f) => f.pci !== "" && f.site !== "");
}

/** MapLibre boolean expression: is this sector feature one of the focused ones. */
export function sectorMatchExpression(
  focus: readonly FocusedSector[],
  probable?: boolean,
): unknown {
  const items = reliableFocus(focus).filter(
    (f) => probable === undefined || f.probable === probable,
  );
  if (!items.length) return false;
  return [
    "any",
    ...items.map((f) => [
      "all",
      ["==", ["to-string", ["get", "pci"]], f.pci],
      [
        "any",
        ["==", ["to-string", ["get", "site_name"]], f.site],
        ["==", ["to-string", ["get", "site_id"]], f.site],
      ],
    ]),
  ];
}
