// Radio Snapshot — fixed LTE / NR blocks. Presentation helpers only: carriers
// are recognised from the metric names the API publishes, and the mode / CA
// summary is a reading of which carriers have a real sample close to the
// snapshot instant. No request is issued here and no value is interpolated.

export type CarrierTech = "LTE" | "NR";
export type CarrierMeasure = "rsrp" | "rsrq" | "sinr";
export const CARRIER_MEASURES: readonly CarrierMeasure[] = ["rsrp", "rsrq", "sinr"];

export type SnapshotCarrier = {
  tech: CarrierTech;
  /** PCELL, PSCELL or SCELL<n>, as written in the metric name. */
  id: string;
  codes: Partial<Record<CarrierMeasure, string>>;
};

/** A carrier counts as present when one of its samples is at most this many
 * seconds before the snapshot instant. */
export const CARRIER_FRESH_S = 2;

const NAME = /^(LTE|NR)_(RSRP|RSRQ|SINR)_SERVING_(PCELL|PSCELL|SCELL\d+)$/;
// The two serving cells whose selectors are a fixed contract of the app.
const KNOWN = /^cell_(rsrp|rsrq|sinr)@(lte-type-0|nr-type-199)$/;

const carrierRank = (id: string) =>
  id === "PCELL" ? 0 : id === "PSCELL" ? 1 : 2 + Number(id.replace("SCELL", ""));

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
    const named = NAME.exec(name);
    const known = named ? null : KNOWN.exec(metric.code);
    if (!named && !known) continue;
    const tech = (named ? named[1] : known![2]!.startsWith("lte") ? "LTE" : "NR") as CarrierTech;
    const measure = (named ? named[2]! : known![1]!).toLowerCase() as CarrierMeasure;
    const id = named ? named[3]! : tech === "LTE" ? "PCELL" : "PSCELL";
    const key = `${tech}:${id}`;
    const carrier = carriers.get(key) ?? { tech, id, codes: {} };
    carrier.codes[measure] ??= metric.code;
    carriers.set(key, carrier);
  }
  return [...carriers.values()].sort(
    (a, b) => a.tech.localeCompare(b.tech) || carrierRank(a.id) - carrierRank(b.id),
  );
}

export const carrierLabel = (id: string) =>
  id === "PCELL" ? "PCell" : id === "PSCELL" ? "PSCell" : id.replace("SCELL", "SCell ");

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
