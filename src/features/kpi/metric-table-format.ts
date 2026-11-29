// Measurements table — presentation helpers only. They decide how the values
// already returned for the current page are written; no value is changed,
// rounded beyond the table's existing 3-decimal cap, or invented.

export type ColumnShape = {
  /** Fraction digits shared by every number of the column on this page (0–3). */
  digits: number;
  /** True when no row of the page carries a value for the column. */
  empty: boolean;
};

type Row = { values: Record<string, unknown> };

const MAX_DIGITS = 3;
const cache = new WeakMap<object, Map<string, ColumnShape>>();

const fractionDigits = (value: number) => {
  const text = (Math.round(value * 10 ** MAX_DIGITS) / 10 ** MAX_DIGITS).toString();
  const dot = text.indexOf(".");
  return dot < 0 || text.includes("e") ? 0 : Math.min(MAX_DIGITS, text.length - dot - 1);
};

/** Shape of one column over the rows of the current page. The result is cached
 * per rows array, so calling it for every cell costs one pass per column. */
export function columnShape(rows: readonly Row[], code: string): ColumnShape {
  let byCode = cache.get(rows);
  if (!byCode) {
    byCode = new Map();
    cache.set(rows, byCode);
  }
  const known = byCode.get(code);
  if (known) return known;
  let digits = 0;
  let empty = true;
  for (const row of rows) {
    const value = row.values[code];
    if (value === null || value === undefined || value === "") continue;
    empty = false;
    if (typeof value === "number" && Number.isFinite(value)) {
      digits = Math.max(digits, fractionDigits(value));
    }
  }
  const shape = { digits, empty };
  byCode.set(code, shape);
  return shape;
}

/** A number written with exactly `digits` decimals so a column lines up. */
export function formatFixed(value: number, digits: number, locale: string): string {
  return value.toLocaleString(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Text of the cell a row was measured on, or null when nothing identifies it. */
export function cellSummary(parts: readonly (string | null | undefined)[]): string | null {
  const text = parts.filter(Boolean).join(" · ");
  return text || null;
}
