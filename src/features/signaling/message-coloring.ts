import type { SignalingLine } from "@/lib/api/signaling";

export type MessageColorCategory =
  | "rrc_lte"
  | "rrc_nr"
  | "nas"
  | "paging"
  | "ccch"
  | "dcch"
  | "core"
  | "handover"
  | "ims"
  | "security"
  | "mobility"
  | "other";
export type MessageColorField =
  "message" | "layer" | "technology" | "direction" | "channel" | "procedure" | "status";
export type MessageColorOperator = "equals" | "contains" | "starts" | "in";
export type MessageColorRule = {
  id: string;
  enabled: boolean;
  field: MessageColorField;
  operator: MessageColorOperator;
  value: string;
  color: string;
};
export type MessageColoring = {
  enabled: boolean;
  /** 1.162.9 — color intensity in % (25 = faint, 100 = pastel default, 300 = strong). */
  intensity: number;
  categories: Record<MessageColorCategory, { enabled: boolean; color: string }>;
  rules: MessageColorRule[];
};

export const MESSAGE_COLOR_INTENSITY = { min: 25, max: 300, step: 25, default: 100 } as const;

export const DEFAULT_MESSAGE_COLORING: MessageColoring = {
  enabled: true,
  intensity: MESSAGE_COLOR_INTENSITY.default,
  categories: {
    rrc_lte: { enabled: true, color: "#dbeafe" },
    rrc_nr: { enabled: true, color: "#ede9fe" },
    nas: { enabled: true, color: "#ffedd5" },
    paging: { enabled: true, color: "#fef3c7" },
    ccch: { enabled: true, color: "#cffafe" },
    dcch: { enabled: true, color: "#e0f2fe" },
    core: { enabled: true, color: "#e2e8f0" },
    handover: { enabled: true, color: "#fce7f3" },
    ims: { enabled: true, color: "#fae8ff" },
    security: { enabled: true, color: "#dcfce7" },
    mobility: { enabled: true, color: "#fef9c3" },
    other: { enabled: false, color: "#f1f5f9" },
  },
  rules: [],
};

export const MESSAGE_COLOR_CATEGORIES = Object.keys(
  DEFAULT_MESSAGE_COLORING.categories,
) as MessageColorCategory[];

export function parseMessageColoring(raw: string | null): MessageColoring {
  if (!raw) return DEFAULT_MESSAGE_COLORING;
  try {
    const value = JSON.parse(raw) as Partial<MessageColoring>;
    return {
      enabled: value.enabled !== false,
      intensity: clampIntensity(value.intensity),
      categories: Object.fromEntries(
        MESSAGE_COLOR_CATEGORIES.map((id) => [
          id,
          { ...DEFAULT_MESSAGE_COLORING.categories[id], ...(value.categories?.[id] ?? {}) },
        ]),
      ) as MessageColoring["categories"],
      rules: Array.isArray(value.rules)
        ? value.rules.filter(
            (rule): rule is MessageColorRule =>
              !!rule &&
              typeof rule.id === "string" &&
              typeof rule.value === "string" &&
              typeof rule.color === "string",
          )
        : [],
    };
  } catch {
    return DEFAULT_MESSAGE_COLORING;
  }
}

export function messageColorCategory(row: SignalingLine): MessageColorCategory {
  const name = row.message_name.toLocaleLowerCase();
  const protocol = row.protocol.toLocaleLowerCase();
  if (/securitymode|authentication|cipher/.test(name)) return "security";
  if (/handover|mobility|reestablishment|cellchange/.test(name)) return "mobility";
  if (/\b(?:ims|sip)\b/.test(`${protocol} ${name}`)) return "ims";
  if (/\b(?:x2ap|xnap)\b/.test(`${protocol} ${name}`)) return "handover";
  if (row.channel === "PCCH" || name === "paging") return "paging";
  if (row.channel?.includes("CCCH")) return "ccch";
  if (row.channel?.includes("DCCH")) return "dcch";
  if (row.layer === "rrc_lte" || protocol === "rrc lte") return "rrc_lte";
  if (row.layer === "rrc_nr" || protocol === "rrc nr") return "rrc_nr";
  if (row.layer === "nas" || protocol === "nas") return "nas";
  if (/\b(?:s1ap|ngap)\b/.test(`${protocol} ${name}`)) return "core";
  return "other";
}

function ruleField(row: SignalingLine, field: MessageColorField) {
  if (field === "message") return row.message_name;
  if (field === "layer") return row.protocol;
  if (field === "technology") return row.technology ?? "";
  if (field === "direction") return row.direction ?? "";
  if (field === "channel") return row.channel ?? "";
  // The current row contract does not certify procedure/status text.
  return "";
}
function ruleMatches(row: SignalingLine, rule: MessageColorRule) {
  const actual = ruleField(row, rule.field).toLocaleLowerCase();
  const expected = rule.value.trim().toLocaleLowerCase();
  if (!actual || !expected) return false;
  if (rule.operator === "equals") return actual === expected;
  if (rule.operator === "starts") return actual.startsWith(expected);
  if (rule.operator === "in")
    return expected
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .includes(actual);
  return actual.includes(expected);
}

export function clampIntensity(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? value : MESSAGE_COLOR_INTENSITY.default;
  return Math.min(MESSAGE_COLOR_INTENSITY.max, Math.max(MESSAGE_COLOR_INTENSITY.min, Math.round(n)));
}

/**
 * Applies the intensity to a #rrggbb color. Below 100 % the color fades
 * (alpha); above, it is saturated and darkened in HSL toward a readable
 * strong tone (lightness never below 55 %, so dark text stays legible).
 * 100 % returns the color unchanged. Non-hex colors are returned as is.
 */
export function colorWithIntensity(color: string, intensity: number): string {
  const k = clampIntensity(intensity) / 100;
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!m || k === 1) return color;
  const n = parseInt(m[1]!, 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  if (k < 1) return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${k.toFixed(2)})`;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const t = (k - 1) / 2; // 0 at 100 %, 1 at 300 %
  const s2 = Math.min(1, sat + (1 - sat) * t * 0.8);
  const l2 = Math.max(0.55, l - (l - 0.55) * t);
  return `hsl(${h.toFixed(0)} ${(s2 * 100).toFixed(0)}% ${(l2 * 100).toFixed(0)}%)`;
}

/** Custom rules win; otherwise use the certified row/category presentation. */
export function messageRowColor(row: SignalingLine, coloring: MessageColoring) {
  if (!coloring.enabled) return undefined;
  const custom = coloring.rules.find((rule) => rule.enabled && ruleMatches(row, rule));
  if (custom) return colorWithIntensity(custom.color, coloring.intensity);
  const category = coloring.categories[messageColorCategory(row)];
  return category.enabled ? colorWithIntensity(category.color, coloring.intensity) : undefined;
}
