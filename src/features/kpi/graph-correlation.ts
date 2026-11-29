// X-Y view of a metric graph: one metric on the horizontal axis, the others on
// the vertical axis. A point is a pair of two real samples taken at (almost)
// the same time — nothing is interpolated, averaged or carried forward.

export type CorrelationSample = { seq: number; t_rel_s: number; value: number };
export type CorrelationPoint = {
  x: number;
  y: number;
  /** Time and sequence of the Y sample. */
  t_rel_s: number;
  seq: number;
  /** Time of the X sample minus time of the Y sample, in seconds. */
  lag_s: number;
};

/** Two metrics are rarely sampled on the same record. Samples further apart
 * than this are not paired, so a point never joins unrelated moments. */
export const CORRELATION_TOLERANCE_S = 1;

const byTime = (a: CorrelationSample, b: CorrelationSample) =>
  a.t_rel_s - b.t_rel_s || a.seq - b.seq;

/** Pairs every Y sample with the X sample nearest in time, when that sample is
 * within `toleranceS`. Y samples with no X sample close enough are left out. */
export function correlationPairs(
  xSamples: readonly CorrelationSample[],
  ySamples: readonly CorrelationSample[],
  toleranceS: number = CORRELATION_TOLERANCE_S,
): CorrelationPoint[] {
  const xs = [...xSamples].sort(byTime);
  const ys = [...ySamples].sort(byTime);
  const pairs: CorrelationPoint[] = [];
  let index = 0;
  for (const y of ys) {
    while (
      index + 1 < xs.length &&
      Math.abs(xs[index + 1]!.t_rel_s - y.t_rel_s) <= Math.abs(xs[index]!.t_rel_s - y.t_rel_s)
    ) {
      index += 1;
    }
    const x = xs[index];
    if (!x) break;
    const lag = x.t_rel_s - y.t_rel_s;
    if (Math.abs(lag) > toleranceS) continue;
    pairs.push({ x: x.value, y: y.value, t_rel_s: y.t_rel_s, seq: y.seq, lag_s: lag });
  }
  return pairs;
}
