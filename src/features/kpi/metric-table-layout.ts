// KPI data table — column layout model. Presentation state only: which metric
// columns are shown, in which order, how wide, pinned or not, how the current
// page is sorted and how numbers are written. Nothing here issues a request,
// changes a value, or removes a metric from the workspace.

export type TableNaming = "display" | "technical";
export type TablePrecision = 0 | 1 | 2 | 3 | "original";
export type TablePin = "left" | "right";
export type TableSort = { code: string; direction: "asc" | "desc" };

export type MetricTableLayout = {
  /** Metric codes in display order. Codes not listed keep the API order, after. */
  order: string[];
  /** Hidden for now; listed in the column manager. */
  hidden: string[];
  /** Taken out of this table only; restored from the column manager. */
  removed: string[];
  pinned: Record<string, TablePin>;
  /** Explicit widths in px, by column id (metric code, or `@time` / `@cell`). */
  widths: Record<string, number>;
  /** Sort of the rows of the current page. */
  sort: TableSort | null;
  precision: TablePrecision;
  naming: TableNaming;
  /** Time column fixed on the left while scrolling sideways. */
  timePinned: boolean;
  /** Cell colouring rules by metric code; the first matching rule wins. */
  colors: Record<string, ColorRule[]>;
};

export type ColorOperator = "all" | "lt" | "lte" | "gt" | "gte" | "eq" | "between";
export type ColorRule = {
  op: ColorOperator;
  /** Threshold (lower bound for `between`); unused for `all`. */
  value: number | null;
  /** Upper bound for `between` only. */
  value2: number | null;
  color: string;
};

export const COLOR_OPERATORS: readonly ColorOperator[] = [
  "all",
  "lt",
  "lte",
  "gt",
  "gte",
  "eq",
  "between",
];
export const CELL_COLORS: readonly string[] = [
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#0891b2",
  "#2563eb",
  "#7c3aed",
  "#64748b",
];
export const MAX_COLOR_RULES = 8;

export const TIME_COLUMN = "@time";
export const CELL_COLUMN = "@cell";
export const MIN_COLUMN_WIDTH = 56;
export const MAX_COLUMN_WIDTH = 640;
export const DEFAULT_PINNED_WIDTH = 150;

export function defaultTableLayout(): MetricTableLayout {
  return {
    order: [],
    hidden: [],
    removed: [],
    pinned: {},
    widths: {},
    sort: null,
    precision: "original",
    naming: "display",
    timePinned: true,
    colors: {},
  };
}

export function tableLayoutKey(workspaceId: string | undefined): string {
  return `bc4.metrics.table-layout.v1.${workspaceId ?? "metrics"}`;
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

export function clampColumnWidth(width: number): number {
  return Math.round(Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, width)));
}

const numberOrNull = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

function parseColors(raw: unknown): Record<string, ColorRule[]> {
  const colors: Record<string, ColorRule[]> = {};
  if (!raw || typeof raw !== "object") return colors;
  for (const [code, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    const rules: ColorRule[] = [];
    for (const item of list.slice(0, MAX_COLOR_RULES)) {
      if (!item || typeof item !== "object") continue;
      const rule = item as Record<string, unknown>;
      const op = rule["op"];
      const color = rule["color"];
      if (
        typeof op !== "string" ||
        !(COLOR_OPERATORS as readonly string[]).includes(op) ||
        typeof color !== "string" ||
        !/^#[0-9a-f]{6}$/i.test(color)
      ) {
        continue;
      }
      rules.push({
        op: op as ColorOperator,
        value: numberOrNull(rule["value"]),
        value2: numberOrNull(rule["value2"]),
        color,
      });
    }
    if (rules.length > 0) colors[code] = rules;
  }
  return colors;
}

/** Whether a rule applies to a cell value. Only real finite numbers are ever
 * coloured: a missing value matches nothing, not even "all values". */
export function colorRuleMatches(rule: ColorRule, value: unknown): boolean {
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (rule.op === "all") return true;
  if (rule.value === null) return false;
  switch (rule.op) {
    case "lt":
      return value < rule.value;
    case "lte":
      return value <= rule.value;
    case "gt":
      return value > rule.value;
    case "gte":
      return value >= rule.value;
    case "eq":
      return value === rule.value;
    case "between": {
      if (rule.value2 === null) return false;
      const low = Math.min(rule.value, rule.value2);
      const high = Math.max(rule.value, rule.value2);
      return value >= low && value <= high;
    }
  }
}

/** Colour of a cell: the first matching rule of its column, or null. */
export function cellColor(rules: readonly ColorRule[] | undefined, value: unknown): string | null {
  if (!rules) return null;
  for (const rule of rules) if (colorRuleMatches(rule, value)) return rule.color;
  return null;
}

export function setColumnColors(
  layout: MetricTableLayout,
  code: string,
  rules: readonly ColorRule[],
): MetricTableLayout {
  const colors = { ...layout.colors };
  if (rules.length === 0) delete colors[code];
  else colors[code] = rules.slice(0, MAX_COLOR_RULES);
  return { ...layout, colors };
}

/** Reads a stored layout defensively: anything malformed falls back to default. */
export function parseTableLayout(raw: string | null): MetricTableLayout {
  const fallback = defaultTableLayout();
  if (!raw) return fallback;
  try {
    const root = JSON.parse(raw) as Record<string, unknown> | null;
    if (!root || typeof root !== "object") return fallback;
    const pinned: Record<string, TablePin> = {};
    if (root["pinned"] && typeof root["pinned"] === "object") {
      for (const [code, side] of Object.entries(root["pinned"] as Record<string, unknown>)) {
        if (side === "left" || side === "right") pinned[code] = side;
      }
    }
    const widths: Record<string, number> = {};
    if (root["widths"] && typeof root["widths"] === "object") {
      for (const [code, width] of Object.entries(root["widths"] as Record<string, unknown>)) {
        if (typeof width === "number" && Number.isFinite(width)) {
          widths[code] = clampColumnWidth(width);
        }
      }
    }
    const sortRoot = root["sort"] as Record<string, unknown> | null | undefined;
    const sort: TableSort | null =
      sortRoot &&
      typeof sortRoot["code"] === "string" &&
      (sortRoot["direction"] === "asc" || sortRoot["direction"] === "desc")
        ? { code: sortRoot["code"], direction: sortRoot["direction"] }
        : null;
    const precision = root["precision"];
    return {
      order: strings(root["order"]),
      hidden: strings(root["hidden"]),
      removed: strings(root["removed"]),
      pinned,
      widths,
      sort,
      precision:
        precision === 0 || precision === 1 || precision === 2 || precision === 3
          ? precision
          : "original",
      naming: root["naming"] === "technical" ? "technical" : "display",
      timePinned: root["timePinned"] !== false,
      colors: parseColors(root["colors"]),
    };
  } catch {
    return fallback;
  }
}

/** Every available code once, in layout order, unknown codes after in API order. */
export function orderedCodes(codes: readonly string[], layout: MetricTableLayout): string[] {
  const available = new Set(codes);
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const code of [...layout.order, ...codes]) {
    if (!available.has(code) || seen.has(code)) continue;
    seen.add(code);
    ordered.push(code);
  }
  return ordered;
}

export type ArrangedColumns = {
  left: string[];
  center: string[];
  right: string[];
  /** left + center + right: what the table renders, in visual order. */
  visible: string[];
  hidden: string[];
  removed: string[];
};

export function arrangeColumns(
  codes: readonly string[],
  layout: MetricTableLayout,
): ArrangedColumns {
  const ordered = orderedCodes(codes, layout);
  const removed = ordered.filter((code) => layout.removed.includes(code));
  const hidden = ordered.filter(
    (code) => layout.hidden.includes(code) && !layout.removed.includes(code),
  );
  const shown = ordered.filter(
    (code) => !layout.hidden.includes(code) && !layout.removed.includes(code),
  );
  const left = shown.filter((code) => layout.pinned[code] === "left");
  const right = shown.filter((code) => layout.pinned[code] === "right");
  const center = shown.filter((code) => !layout.pinned[code]);
  return { left, center, right, visible: [...left, ...center, ...right], hidden, removed };
}

export type ColumnMove = "left" | "right" | "first" | "last";

/** Whether `code` can move that way among the columns pinned like it. */
export function canMoveColumn(
  codes: readonly string[],
  layout: MetricTableLayout,
  code: string,
  move: ColumnMove,
): boolean {
  const arranged = arrangeColumns(codes, layout);
  const group = [arranged.left, arranged.center, arranged.right].find((list) =>
    list.includes(code),
  );
  if (!group) return false;
  const index = group.indexOf(code);
  return move === "left" || move === "first" ? index > 0 : index < group.length - 1;
}

export function moveColumn(
  codes: readonly string[],
  layout: MetricTableLayout,
  code: string,
  move: ColumnMove,
): MetricTableLayout {
  if (!canMoveColumn(codes, layout, code, move)) return layout;
  const arranged = arrangeColumns(codes, layout);
  const group = [arranged.left, arranged.center, arranged.right].find((list) =>
    list.includes(code),
  )!;
  const index = group.indexOf(code);
  const target =
    move === "left"
      ? group[index - 1]!
      : move === "right"
        ? group[index + 1]!
        : move === "first"
          ? group[0]!
          : group[group.length - 1]!;
  return placeColumn(codes, layout, code, target, move === "left" || move === "first");
}

/** Puts `code` just before (or after) `target`, taking `target`'s pin side. */
export function placeColumn(
  codes: readonly string[],
  layout: MetricTableLayout,
  code: string,
  target: string,
  before: boolean,
): MetricTableLayout {
  if (code === target) return layout;
  const order = orderedCodes(codes, layout).filter((item) => item !== code);
  const at = order.indexOf(target);
  if (at < 0) return layout;
  order.splice(before ? at : at + 1, 0, code);
  const pinned = { ...layout.pinned };
  const side = layout.pinned[target];
  if (side) pinned[code] = side;
  else delete pinned[code];
  return { ...layout, order, pinned };
}

export function pinColumn(
  layout: MetricTableLayout,
  code: string,
  side: TablePin | null,
): MetricTableLayout {
  const pinned = { ...layout.pinned };
  if (side) pinned[code] = side;
  else delete pinned[code];
  return { ...layout, pinned };
}

const without = (list: readonly string[], code: string) => list.filter((item) => item !== code);
const withCode = (list: readonly string[], code: string) =>
  list.includes(code) ? [...list] : [...list, code];

export function setColumnHidden(
  layout: MetricTableLayout,
  code: string,
  hidden: boolean,
): MetricTableLayout {
  return {
    ...layout,
    hidden: hidden ? withCode(layout.hidden, code) : without(layout.hidden, code),
    sort: hidden && layout.sort?.code === code ? null : layout.sort,
  };
}

/** Takes a column out of this table (or puts it back). The metric itself, its
 * data and the other panels are untouched. */
export function setColumnRemoved(
  layout: MetricTableLayout,
  code: string,
  removed: boolean,
): MetricTableLayout {
  return {
    ...layout,
    removed: removed ? withCode(layout.removed, code) : without(layout.removed, code),
    hidden: without(layout.hidden, code),
    sort: removed && layout.sort?.code === code ? null : layout.sort,
  };
}

export function setColumnWidth(
  layout: MetricTableLayout,
  column: string,
  width: number | null,
): MetricTableLayout {
  const widths = { ...layout.widths };
  if (width === null) delete widths[column];
  else widths[column] = clampColumnWidth(width);
  return { ...layout, widths };
}

type SortableRow = { values: Record<string, unknown> };

/** Sorts the rows of the current page by one column. Missing values go last in
 * both directions; equal values keep their original (time) order. */
export function sortPageRows<Row extends SortableRow>(
  rows: readonly Row[],
  sort: TableSort | null,
): Row[] {
  if (!sort) return [...rows];
  const sign = sort.direction === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const x = a.row.values[sort.code];
      const y = b.row.values[sort.code];
      const xMissing = x === null || x === undefined;
      const yMissing = y === null || y === undefined;
      if (xMissing || yMissing) {
        return xMissing && yMissing ? a.index - b.index : xMissing ? 1 : -1;
      }
      if (typeof x === "number" && typeof y === "number") {
        return x === y ? a.index - b.index : (x - y) * sign;
      }
      const compared = String(x).localeCompare(String(y));
      return compared === 0 ? a.index - b.index : compared * sign;
    })
    .map((item) => item.row);
}

const EXACT_NAMES: Record<string, string> = {
  LTE_PDSCH_THP_0_PHY_DL_PCELL: "LTE DL PHY Throughput",
  LTE_SINR_SERVING_PCELL: "LTE Serving SINR",
  LTE_RSRP_SERVING_PCELL: "LTE Serving RSRP",
  LTE_RSRQ_SERVING_PCELL: "LTE Serving RSRQ",
  NR_PDSCH_SCH_THP_PHY_DL_PSCELL: "NR PSCell DL Throughput",
  NR_SINR_SERVING_PSCELL: "NR Serving SINR",
  NR_RSRP_SERVING_PSCELL: "NR Serving RSRP",
  NR_RSRQ_SERVING_PSCELL: "NR Serving RSRQ",
};

const WORDS: Record<string, string> = {
  THP: "Throughput",
  PCELL: "PCell",
  PSCELL: "PSCell",
  SCELL: "SCell",
  SERVING: "Serving",
  NEIGHBOUR: "Neighbour",
  NEIGHBOR: "Neighbour",
  UTILIZATION: "Utilization",
  COUNT: "Count",
  RATE: "Rate",
  CELL: "Cell",
  BLER: "BLER",
};

/** Readable column title for a technical label written in UPPER_SNAKE_CASE.
 * A label that is not in that form (already a sentence) is returned unchanged. */
export function readableMetricName(label: string): string {
  const exact = EXACT_NAMES[label];
  if (exact) return exact;
  if (!/^[A-Z0-9]+(?:_[A-Z0-9]+)+$/.test(label)) return label;
  return label
    .split("_")
    .map((token) => WORDS[token] ?? token)
    .join(" ");
}
