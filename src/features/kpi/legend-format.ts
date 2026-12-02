/**
 * 1.164.0 — explicit, non-overlapping legend boundaries: every class is the
 * half-open interval [min, max) — the lower bound belongs to the class, the
 * upper bound to the next one. Open ends read "< max" and "≥ min".
 */
export function legendInterval(min: number, max: number): string {
  const n = (v: number) => String(Number(v.toPrecision(4))).replace("-", "−");
  if (min === -Infinity && max === Infinity) return "all";
  if (min === -Infinity) return `< ${n(max)}`;
  if (max === Infinity) return `≥ ${n(min)}`;
  return `[${n(min)}, ${n(max)})`;
}

/** Share of a class in the population, one decimal; no population → N/D. */
export function legendPercent(count: number, total: number): string {
  if (!total) return "N/D";
  return `${((count / total) * 100).toFixed(1)} %`;
}
