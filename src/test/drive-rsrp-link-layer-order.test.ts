import { describe, expect, it } from "vitest";
import { DRIVE_CELL_LINK_LAYER_SPECS } from "@/features/kpi/DriveRsrpLayer";
import {
  LINK_COLORS,
  LINK_DASH,
  SHARED_SITE_OFFSET_PX,
  PROBABLE_ALPHA,
  BACKGROUND_ALPHA,
  bandOfChannel,
  buildLinkFeatures,
  curvedLine,
  linkRole,
  pointLinkFeatures,
  sectorFocusOf,
} from "@/features/kpi/cell-link-model";
import type { RadioCellLink } from "@/features/kpi/measurement-point-popup";

const ALL = { serving: true, neighbour: true, nr_anchor: true };
const lte = (over: Partial<RadioCellLink> = {}): RadioCellLink => ({
  kind: "serving",
  lat: 48.79,
  lng: 2.3,
  siteName: "FONTENAY_LES_SORRIERES",
  pci: 458,
  arfcn: 1300,
  confidence: "proven",
  ...over,
});
const nr = (over: Partial<RadioCellLink> = {}): RadioCellLink => ({
  kind: "nr_anchor",
  lat: 48.79,
  lng: 2.3,
  siteName: "FONTENAY_LES_SORRIERES",
  pci: 178,
  arfcn: 650400,
  confidence: "proven",
  ...over,
});
const entry = (seq: number, links: RadioCellLink[], lng = 2.28, lat = 48.787) => ({
  point: { seq, lat, lng },
  links,
});

describe("1.164.0 UE → cell links", () => {
  it("paints neighbours, then NR, then LTE (LTE PCell on top)", () => {
    expect(DRIVE_CELL_LINK_LAYER_SPECS.map((l) => l.group)).toEqual(["neighbour", "nr", "lte"]);
  });

  it("uses the requested grammar: LTE solid blue, NR dashed purple, neighbour dotted grey", () => {
    expect(LINK_COLORS).toEqual({ lte: "#2563EB", nr: "#9333EA", neighbour: "#87919E" });
    expect(LINK_DASH.lte).toBeUndefined();
    expect(LINK_DASH.nr).toBeDefined();
    expect(LINK_DASH.neighbour![0]).toBeLessThan(1);
  });

  it("roles: LTE PCell, NSA NR PSCell, SA NR PCell (only when the API says NR), neighbour", () => {
    expect(linkRole(lte())).toBe("lte_pcell");
    expect(linkRole(nr())).toBe("nr_pscell");
    expect(linkRole(lte({ system: "NR" }))).toBe("nr_pcell");
    expect(linkRole({ ...lte(), kind: "neighbour" })).toBe("neighbour");
  });

  it("LTE + NR on the same site: two curved links with opposite screen offsets, exact ends", () => {
    const features = pointLinkFeatures(entry(1, [lte(), nr()]), () => true, true);
    const [a, b] = features;
    expect(a!.properties.offset).toBe(SHARED_SITE_OFFSET_PX);
    expect(b!.properties.offset).toBe(-SHARED_SITE_OFFSET_PX);
    for (const f of features) {
      const c = f.geometry.coordinates;
      expect(c.length).toBeGreaterThan(2);
      expect(c[0]).toEqual([2.28, 48.787]);
      expect(c[c.length - 1]).toEqual([2.3, 48.79]);
    }
    // Opposite bows: the middles sit on opposite sides of the chord.
    const mid = (f: (typeof features)[number]) => f.geometry.coordinates[8]!;
    const side = (p: [number, number]) =>
      (2.3 - 2.28) * (p[1] - 48.787) - (48.79 - 48.787) * (p[0] - 2.28);
    expect(Math.sign(side(mid(a!)))).toBe(-Math.sign(side(mid(b!))));
  });

  it("LTE + NR on different sites: two direct links, no offset", () => {
    const features = pointLinkFeatures(
      entry(1, [lte(), nr({ lat: 48.8, lng: 2.33, siteName: "OTHER" })]),
      () => true,
      true,
    );
    expect(features.map((f) => f.properties.offset)).toEqual([0, 0]);
    expect(features.map((f) => f.geometry.coordinates.length)).toEqual([2, 2]);
  });

  it("probable stays faded and is never painted like a proof", () => {
    const [f] = pointLinkFeatures(entry(1, [lte({ confidence: "probable" })]), () => true, true);
    expect(f!.properties.alpha).toBe(PROBABLE_ALPHA);
    expect(f!.properties.confidence).toBe("probable");
  });

  it("modes: selected only by default; visible = in bounds; all; selected always on top", () => {
    const entries = [entry(1, [lte()]), entry(2, [lte()], 2.29), entry(3, [lte()], 5.0, 45.0)];
    const sel = buildLinkFeatures(entries, { mode: "selected", selectedSeq: 2, visibility: ALL });
    expect(sel.map((f) => f.properties.seq)).toEqual([2]);
    const vis = buildLinkFeatures(entries, {
      mode: "visible",
      selectedSeq: 2,
      visibility: ALL,
      bounds: { west: 2.2, south: 48.7, east: 2.4, north: 48.9 },
    });
    expect(vis.map((f) => f.properties.seq)).toEqual([1, 2]);
    expect(vis[0]!.properties.alpha).toBe(BACKGROUND_ALPHA);
    const all = buildLinkFeatures(entries, { mode: "all", selectedSeq: 2, visibility: ALL });
    expect(all.map((f) => f.properties.seq)).toEqual([1, 3, 2]);
  });

  it("independent visibility: NR off hides NSA PSCell and SA PCell, LTE stays", () => {
    const f = buildLinkFeatures([entry(1, [lte(), nr(), lte({ system: "NR", pci: 9 })])], {
      mode: "selected",
      selectedSeq: 1,
      visibility: { serving: true, nr_anchor: false, neighbour: true },
    });
    expect(f.map((x) => x.properties.role)).toEqual(["lte_pcell"]);
  });

  it("tooltip band comes from the 3GPP channel tables only", () => {
    expect(bandOfChannel(1300, false)).toBe("B3");
    expect(bandOfChannel(3000, false)).toBe("B7");
    expect(bandOfChannel(650400, true)).toBe("n78");
    expect(bandOfChannel(99999, false)).toBeNull();
  });

  it("sector focus: serving sectors of the selected point only, never neighbours", () => {
    const features = pointLinkFeatures(
      entry(1, [lte(), { ...lte({ pci: 12 }), kind: "neighbour" }]),
      () => true,
      true,
    );
    expect(sectorFocusOf(features)).toEqual([
      { pci: "458", site: "FONTENAY_LES_SORRIERES", group: "lte", probable: false },
    ]);
  });

  it("a straight link stays straight (bow 0)", () => {
    expect(curvedLine([0, 0], [1, 1], 0)).toEqual([
      [0, 0],
      [1, 1],
    ]);
  });
});

describe("1.164.5 probable LTE link tooltip", () => {
  it("shows the measured channel and the published band instead of N/D", async () => {
    const { pointCellLinks } = await import("@/features/kpi/measurement-point-popup");
    const [link] = pointCellLinks({
      seq: 465,
      lat: 48.78,
      lng: 2.29,
      value: -95,
      serving_cell_arfcn: 3000,
      probable_serving_cell_ref_id: "r1",
      probable_serving_cell_lat: 48.781,
      probable_serving_cell_lng: 2.295,
      probable_serving_site_name: "PARC_DE_SCEAUX",
      probable_serving_pci: 243,
      probable_serving_band_mhz: 2600,
    } as never);
    expect(link!.confidence).toBe("probable");
    const [f] = pointLinkFeatures(entry(465, [link!]), () => true, true);
    expect(f!.properties.channel).toBe(3000);
    expect(f!.properties.band).toBe("B7");
    const [g] = pointLinkFeatures(
      entry(465, [{ ...link!, arfcn: null }]),
      () => true,
      true,
    );
    expect(g!.properties.band).toBe("2600 MHz");
  });
});

describe("1.164.6 probable EARFCN survives the map point mapper", () => {
  it("metricMapEvidencePoints keeps serving_cell_arfcn on a probable point", async () => {
    const { metricMapEvidencePoints } = await import("@/features/kpi/drive-rsrp");
    const { pointCellLinks } = await import("@/features/kpi/measurement-point-popup");
    const [point] = metricMapEvidencePoints({
      map_points: [
        {
          seq: 465,
          lat: 48.78,
          lng: 2.29,
          code: "cell_rsrp@lte-type-0",
          value: -95,
          serving_cell_arfcn: 3000,
          probable_serving_cell_ref_id: "466491104",
          probable_serving_cell_lat: 48.781,
          probable_serving_cell_lng: 2.295,
          probable_serving_site_name: "PARC_DE_SCEAUX",
          probable_serving_pci: 243,
          probable_serving_band_mhz: 2600,
        },
      ],
    } as never);
    const [link] = pointCellLinks(point as never);
    const [f] = pointLinkFeatures(entry(465, [link!]), () => true, true);
    expect(f!.properties.confidence).toBe("probable");
    expect(f!.properties.channel).toBe(3000);
    expect(f!.properties.band).toBe("B7");
  });
});
