// CSV built from the values a panel shows (⋮ → Export › CSV). A missing value
// (null, undefined, NaN, empty text) is an empty cell — never 0. Numbers are
// written raw (no locale, no rounding) so the file carries the exact value.
export type CsvCell = string | number | null | undefined;

function csvField(cell: CsvCell): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "number") return Number.isFinite(cell) ? String(cell) : "";
  return /[",\n\r]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}

export function csvFromRows(header: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  return [header, ...rows].map((row) => row.map(csvField).join(",")).join("\n") + "\n";
}

/** File name part safe on every OS (selectors carry `@`, `!`, spaces…). */
export function csvFileBase(...parts: string[]): string {
  return parts.join("_").replace(/[^\w.-]+/g, "_");
}
