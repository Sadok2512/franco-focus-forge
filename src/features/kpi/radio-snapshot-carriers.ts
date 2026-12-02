// Radio Snapshot — fixed LTE / NR blocks. Presentation helpers only: carriers
// are recognised from the metric names the API publishes, and the mode / CA
// summary is a reading of which carriers have a real sample close to the
// snapshot instant. No request is issued here and no value is interpolated.

export type CarrierTech = "LTE" | "NR";
export type CarrierMeasure = "rsrp" | "rsrq" | "sinr";
export const CARRIER_MEASURES: readonly CarrierMeasure[] = ["rsrp", "rsrq", "sinr"];
/** Secondary per-carrier fields. `band` and `bw` are configuration states
 * (last value at or before the instant); `rssi` and `ssb` are measurements
 * (shown only when fresh, like RSRP). NR has no RSSI field: the API's
 * NR_E_UTRAN_CARRIER_RSSI_* is the E-UTRA carrier RSSI, not an NR RSSI. */
export type CarrierField = "band" | "bw" | "rssi" | "ssb";
export const CARRIER_FIELDS: readonly CarrierField[] = ["band", "bw", "rssi", "ssb"];
export const CARRIER_STATE_FIELDS: ReadonlySet<CarrierField> = new Set(["band", "bw"]);

export type SnapshotCarrier = {
  tech: CarrierTech;
  /** PCELL, PSCELL, SCELL<n> or SCGSCELL<n>, as written in the metric name. */
  id: string;
  codes: Partial<Record<CarrierMeasure, string>>;
  fields: Partial<Record<CarrierField, string>>;
};

/** A carrier counts as present when one of its samples is at most this many
 * seconds before the snapshot instant (3 s covers idle-mode measurement
 * periods of 1.28 / 2.56 s). */
export const CARRIER_FRESH_S = 3;

const NAME =
  /^(LTE|NR)_(RSRP|RSRQ|SINR|RSSI|BAND|BEAM_INDEX)_SERVING_(PCELL|PSCELL|SCGSCELL\d+|SCELL\d+)(?:_RAW\d+)?$/;
// LTE configured bandwidth per carrier (from CHI): LTE_BW_CFG_PCELL, _SCELL1…
const BW_NAME = /^LTE_BW_CFG_(PCELL|SCELL\d+)$/;
// The two serving cells whose selectors are a fixed contract of the app.
const KNOWN = /^cell_(rsrp|rsrq|sinr|rssi|band|bi)@(lte-type-0|nr-type-199)$/;

const FIELD_OF: Record<string, CarrierMeasure | CarrierField> = {
  RSRP: "rsrp",
  RSRQ: "rsrq",
  SINR: "sinr",
  RSSI: "rssi",
  BAND: "band",
  BEAM_INDEX: "ssb",
  BI: "ssb",
};

const carrierRank = (id: string) =>
  id === "PCELL"
    ? 0
    : id === "PSCELL"
      ? 1
      : 2 + Number(id.replace("SCGSCELL", "").replace("SCELL", ""));

/** Serving carriers the project really carries, from the API's metric names
 * (LTE_RSRP_SERVING_PCELL, NR_SINR_SERVING_PSCELL, LTE_RSRQ_SERVING_SCELL1…). */
export function snapshotCarriers(
  metrics: readonly { code: string; label: string }[],
  nameOf: (code: string, fallback: string) => string = (_code, fallback) => fallback,
): SnapshotCarrier[] {
  const carriers = new Map<string, SnapshotCarrier>();
  for (const metric of metrics) {
    const name = nameOf(metric.code, metric.label)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_");
    let tech: CarrierTech;
    let field: CarrierMeasure | CarrierField | undefined;
    let id: string;
    const named = NAME.exec(name);
    const bw = named ? null : BW_NAME.exec(name);
    const known = named || bw ? null : KNOWN.exec(metric.code);
    if (named) {
      tech = named[1] as CarrierTech;
      field = FIELD_OF[named[2]!];
      id = named[3]!;
    } else if (bw) {
      tech = "LTE";
      field = "bw";
      id = bw[1]!;
    } else if (known) {
      tech = known[2]!.startsWith("lte") ? "LTE" : "NR";
      field = FIELD_OF[known[1]!.toUpperCase()];
      id = tech === "LTE" ? "PCELL" : "PSCELL";
    } else continue;
    if (!field) continue;
    // NR "RSSI" serving metrics are the E-UTRA carrier RSSI; LTE has no SSB.
    if ((tech === "NR" && field === "rssi") || (tech === "LTE" && field === "ssb")) continue;
    const key = `${tech}:${id}`;
    const carrier = carriers.get(key) ?? { tech, id, codes: {}, fields: {} };
    if ((CARRIER_MEASURES as readonly string[]).includes(field)) {
      carrier.codes[field as CarrierMeasure] ??= metric.code;
    } else {
      carrier.fields[field as CarrierField] ??= metric.code;
    }
    carriers.set(key, carrier);
  }
  // A carrier exists only through its RSRP / RSRQ / SINR: a band or a
  // bandwidth alone never makes a carrier appear.
  return [...carriers.values()]
    .filter((carrier) => Object.keys(carrier.codes).length > 0)
    .sort((a, b) => a.tech.localeCompare(b.tech) || carrierRank(a.id) - carrierRank(b.id));
}

export const carrierLabel = (id: string) =>
  id === "PCELL"
    ? "PCell"
    : id === "PSCELL"
      ? "PSCell"
      : `SCell ${id.replace("SCGSCELL", "").replace("SCELL", "")}`;

/** Whether a sample is recent enough to say its carrier is present. */
export function carrierFresh(sampleT: number | null | undefined, targetT: number | null): boolean {
  if (sampleT == null || targetT == null) return false;
  const age = targetT - sampleT;
  return age >= -0.001 && age <= CARRIER_FRESH_S;
}

export type RadioMode = "LTE" | "NSA" | "SA";

/** Technology mode read from the carriers present at the snapshot instant;
 * null when no serving carrier is present (shown as N/D, never guessed). */
export function radioMode(
  present: readonly Pick<SnapshotCarrier, "tech" | "id">[],
): RadioMode | null {
  const lte = present.some((carrier) => carrier.tech === "LTE");
  const nr = present.some((carrier) => carrier.tech === "NR");
  if (lte && nr) return "NSA";
  if (lte) return "LTE";
  if (nr) return "SA";
  return null;
}

/** Component carriers present for one technology: 0 when none. */
export function componentCarriers(
  present: readonly Pick<SnapshotCarrier, "tech" | "id">[],
  tech: CarrierTech,
): number {
  return present.filter((carrier) => carrier.tech === tech).length;
}

export type RadioConfig = "noCa" | "ca" | "endc" | "nrCa";

/** Header summary: technology, radio configuration tokens and carrier count,
 * all read from the carriers present at the instant (none guessed). */
export function radioSummary(present: readonly Pick<SnapshotCarrier, "tech" | "id">[]): {
  mode: RadioMode | null;
  configs: RadioConfig[];
  lte: number;
  nr: number;
} {
  const mode = radioMode(present);
  const lte = componentCarriers(present, "LTE");
  const nr = componentCarriers(present, "NR");
  const configs: RadioConfig[] =
    mode === "NSA"
      ? ["endc", ...(lte > 1 ? (["ca"] as const) : []), ...(nr > 1 ? (["nrCa"] as const) : [])]
      : mode === "LTE"
        ? [lte > 1 ? "ca" : "noCa"]
        : mode === "SA"
          ? [nr > 1 ? "nrCa" : "noCa"]
          : [];
  return { mode, configs, lte, nr };
}

/** Thresholds of the fixed LTE / NR tables, per measure and technology. */
export function carrierThreshold(
  measure: CarrierMeasure | "rssi",
  tech: CarrierTech,
): { min: number; max: number; warning: number; good: number } {
  if (measure === "rsrp")
    return tech === "LTE"
      ? { min: -140, max: -44, warning: -105, good: -90 }
      : { min: -140, max: -44, warning: -110, good: -90 };
  if (measure === "rsrq")
    return tech === "LTE"
      ? { min: -20, max: -3, warning: -15, good: -10 }
      : { min: -20, max: -3, warning: -15, good: -11 };
  if (measure === "sinr")
    return tech === "LTE"
      ? { min: -10, max: 30, warning: 0, good: 13 }
      : { min: -10, max: 35, warning: 3, good: 15 };
  return { min: -110, max: -25, warning: -90, good: -70 };
}

/** Width class of the widget itself (never the screen). */
export type SnapshotLayout = "large" | "medium" | "small";
export const SNAPSHOT_LARGE_MIN_PX = 760;
export const SNAPSHOT_MEDIUM_MIN_PX = 460;
export function snapshotLayout(width: number): SnapshotLayout {
  if (width >= SNAPSHOT_LARGE_MIN_PX) return "large";
  if (width >= SNAPSHOT_MEDIUM_MIN_PX) return "medium";
  return "small";
}
