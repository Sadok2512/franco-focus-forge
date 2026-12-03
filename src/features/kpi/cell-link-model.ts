import type { CellLinkKind, LinkConfidence, RadioCellLink } from "./measurement-point-popup";

/**
 * 1.164.0 — UE → cell link presentation (Map, Signaling map, KPI map).
 *
 * Roles come only from what the API publishes: the `serving` link is the LTE
 * PCell unless the point says its serving system is NR (SA PCell); the
 * `nr_anchor` link is the NSA NR PSCell; `neighbour` links are neighbours.
 * Geometry never moves a real endpoint: separation is a curve + a screen-space
 * offset applied at paint time. Probable mappings stay visibly probable.
 */
export type LinkRole = "lte_pcell" | "nr_pscell" | "nr_pcell" | "neighbour";
export type LinkGroup = "lte" | "nr" | "neighbour";
export type LinkDisplayMode = "selected" | "visible" | "all";

export const LINK_COLORS: Record<LinkGroup, string> = {
  lte: "#2563EB",
  nr: "#9333EA",
  neighbour: "#87919E",
};
/** Dash patterns in line widths (MapLibre `line-dasharray`). */
export const LINK_DASH: Record<LinkGroup, [number, number] | undefined> = {
  lte: undefined,
  nr: [3, 2],
  neighbour: [0.6, 2.2],
};
export const LINK_BASE_WIDTH: Record<LinkGroup, number> = { lte: 2.2, nr: 2.2, neighbour: 1.1 };
/** Probable (band + PCI + nearest site) is painted faded, never like a proof. */
export const PROBABLE_ALPHA = 0.5;
/** Other points' links in "visible" / "all" modes stay in the background. */
export const BACKGROUND_ALPHA = 0.35;
/** Screen-space separation of an LTE/NR pair ending on the same site (px). */
export const SHARED_SITE_OFFSET_PX = 6;
/** Bow of the curve, as a fraction of the link length. */
export const SHARED_SITE_BOW = 0.06;
/** Two endpoints closer than this (or with the same site name) are one site. */
export const SAME_SITE_M = 60;
/** Upper bound of drawn links in "visible" / "all" modes (render budget). */
export const MAX_DRAWN_LINKS = 4000;

export const LINK_GROUPS: readonly LinkGroup[] = ["lte", "nr", "neighbour"];

export function linkRole(link: RadioCellLink): LinkRole {
  if (link.kind === "neighbour") return "neighbour";
  if (link.kind === "nr_anchor") return "nr_pscell";
  return link.system === "NR" ? "nr_pcell" : "lte_pcell";
}

export function roleGroup(role: LinkRole): LinkGroup {
  return role === "lte_pcell" ? "lte" : role === "neighbour" ? "neighbour" : "nr";
}

/** Group visibility from the stored per-kind switches (kept for persistence):
 * serving → LTE, nr_anchor → NR (also governs an SA NR PCell), neighbour. */
export function groupVisible(
  group: LinkGroup,
  visibility: Readonly<Record<CellLinkKind, boolean>>,
): boolean {
  return group === "lte"
    ? visibility.serving
    : group === "nr"
      ? visibility.nr_anchor
      : visibility.neighbour;
}

export function groupKind(group: LinkGroup): CellLinkKind {
  return group === "lte" ? "serving" : group === "nr" ? "nr_anchor" : "neighbour";
}

/** 3GPP TS 36.101 table 5.7.3-1 (DL EARFCN) — bands deployed in France. */
const LTE_BANDS: Array<[number, number, string]> = [
  [0, 599, "B1"],
  [1200, 1949, "B3"],
  [2750, 3449, "B7"],
  [3450, 3799, "B8"],
  [6150, 6449, "B20"],
  [9210, 9659, "B28"],
  [9920, 10359, "B32"],
  [37750, 38249, "B38"],
];
/** 3GPP TS 38.104 table 5.4.2.3-1 (NR-ARFCN, DL) — bands deployed in France. */
const NR_BANDS: Array<[number, number, string]> = [
  [151600, 160600, "n28"],
  [422000, 434000, "n1"],
  [361000, 376000, "n3"],
  [524000, 538000, "n7"],
  [620000, 653333, "n78"],
];

/** Band from a channel number by the 3GPP tables only; unknown → null. */
export function bandOfChannel(channel: number | null | undefined, nr: boolean): string | null {
  if (channel == null || !Number.isFinite(channel)) return null;
  const table = nr ? NR_BANDS : LTE_BANDS;
  return table.find(([lo, hi]) => channel >= lo && channel <= hi)?.[2] ?? null;
}

function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function sameSite(a: RadioCellLink, b: RadioCellLink): boolean {
  if (a.siteName && b.siteName && a.siteName === b.siteName) return true;
  return distanceM(a, b) <= SAME_SITE_M;
}

/**
 * Curved geometry between the real UE and the real site: a quadratic Bézier
 * bowed by `bow` × length to one side (sign = side). Both ends are exact.
 */
export function curvedLine(
  from: [number, number],
  to: [number, number],
  bow: number,
  segments = 16,
): [number, number][] {
  if (bow === 0) return [from, to];
  const k = Math.cos(((from[1] + to[1]) / 2) * (Math.PI / 180)) || 1;
  // Work in a locally isotropic plane (x scaled by cos(lat)).
  const ax = from[0] * k;
  const ay = from[1];
  const bx = to[0] * k;
  const by = to[1];
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const dx = bx - ax;
  const dy = by - ay;
  // Perpendicular, scaled by the length: the control point lies at 2×bow so
  // the curve's apex sits at `bow` × length from the chord.
  const cx = mx - dy * 2 * bow;
  const cy = my + dx * 2 * bow;
  const out: [number, number][] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const u = 1 - t;
    const x = u * u * ax + 2 * u * t * cx + t * t * bx;
    const y = u * u * ay + 2 * u * t * cy + t * t * by;
    out.push([x / k, y]);
  }
  out[0] = from;
  out[out.length - 1] = to;
  return out;
}

export type LinkEntry = {
  point: { seq: number; lat: number; lng: number };
  links: readonly RadioCellLink[];
};

export type LinkFeatureProps = {
  seq: number;
  role: LinkRole;
  group: LinkGroup;
  confidence: LinkConfidence;
  selected: boolean;
  /** Paint alpha factor: probable × background. */
  alpha: number;
  /** Screen-space line offset in px. */
  offset: number;
  pci: number | null;
  channel: number | null;
  band: string | null;
  site: string;
  distance_m: number | null;
};

export type LinkFeature = {
  type: "Feature";
  geometry: { type: "LineString"; coordinates: [number, number][] };
  properties: LinkFeatureProps;
};

/** Features of one point's links: LTE/NR to the same site are separated. */
export function pointLinkFeatures(
  entry: LinkEntry,
  visible: (group: LinkGroup) => boolean,
  selected: boolean,
): LinkFeature[] {
  const links = entry.links.filter((link) => visible(roleGroup(linkRole(link))));
  const lte = links.find((link) => linkRole(link) === "lte_pcell");
  const nr = links.find((link) => {
    const role = linkRole(link);
    return role === "nr_pscell" || role === "nr_pcell";
  });
  const paired = lte && nr && sameSite(lte, nr) ? new Set([lte, nr]) : null;
  const from: [number, number] = [entry.point.lng, entry.point.lat];
  return links.map((link) => {
    const role = linkRole(link);
    const group = roleGroup(role);
    const side = paired?.has(link) ? (group === "lte" ? 1 : -1) : 0;
    const nrRole = role === "nr_pscell" || role === "nr_pcell";
    return {
      type: "Feature" as const,
      geometry: {
        type: "LineString" as const,
        coordinates: curvedLine(from, [link.lng, link.lat], side * SHARED_SITE_BOW),
      },
      properties: {
        seq: entry.point.seq,
        role,
        group,
        confidence: link.confidence,
        selected,
        alpha:
          (link.confidence === "probable" ? PROBABLE_ALPHA : 1) * (selected ? 1 : BACKGROUND_ALPHA),
        offset: side * SHARED_SITE_OFFSET_PX,
        pci: link.pci ?? null,
        channel: link.arfcn ?? null,
        band:
          bandOfChannel(link.arfcn ?? null, nrRole) ??
          (link.bandMhz != null ? `${link.bandMhz} MHz` : null),
        site: link.siteName ? String(link.siteName) : "",
        distance_m: link.distanceM ?? null,
      },
    };
  });
}

/**
 * All link features for a display mode. "selected" draws only the selected
 * point; "visible" every point inside `bounds`; "all" every point. The
 * selected point is always drawn and painted last (on top), and the total is
 * capped at MAX_DRAWN_LINKS (the selected point's links are never dropped).
 */
export function buildLinkFeatures(
  entries: readonly LinkEntry[],
  opts: {
    mode: LinkDisplayMode;
    selectedSeq: number | null;
    visibility: Readonly<Record<CellLinkKind, boolean>>;
    bounds?: { west: number; south: number; east: number; north: number } | null;
  },
): LinkFeature[] {
  const visible = (group: LinkGroup) => groupVisible(group, opts.visibility);
  const selectedEntry =
    opts.selectedSeq == null ? undefined : entries.find((e) => e.point.seq === opts.selectedSeq);
  const head = selectedEntry ? pointLinkFeatures(selectedEntry, visible, true) : [];
  if (opts.mode === "selected") return head;
  const inBounds = (e: LinkEntry) => {
    const b = opts.bounds;
    if (opts.mode === "all" || !b) return opts.mode === "all";
    return (
      e.point.lng >= b.west &&
      e.point.lng <= b.east &&
      e.point.lat >= b.south &&
      e.point.lat <= b.north
    );
  };
  const rest: LinkFeature[] = [];
  for (const entry of entries) {
    if (entry === selectedEntry || !inBounds(entry)) continue;
    for (const feature of pointLinkFeatures(entry, visible, false)) {
      if (rest.length + head.length >= MAX_DRAWN_LINKS) return [...rest, ...head];
      rest.push(feature);
    }
  }
  return [...rest, ...head];
}

/** Sectors the selected point's serving links end on (neighbours excluded). */
export function sectorFocusOf(
  features: readonly LinkFeature[],
): { pci: string; site: string; group: LinkGroup; probable: boolean }[] {
  return features
    .filter(
      (f) =>
        f.properties.selected && f.properties.group !== "neighbour" && f.properties.pci != null,
    )
    .map((f) => ({
      pci: String(f.properties.pci),
      site: f.properties.site,
      group: f.properties.group,
      probable: f.properties.confidence === "probable",
    }));
}
