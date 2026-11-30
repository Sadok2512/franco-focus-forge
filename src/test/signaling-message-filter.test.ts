import { describe, expect, it } from "vitest";
import {
  filterMessageRows,
  messageTypes,
  searchMessageTypes,
  setVisibleTypes,
  reconcileMessageSelection,
  messagePage,
  messageRowsCsv,
  familyCheckState,
  familyNameChecked,
  familyNames,
  selectionForMessageFilter,
  toggleFamily,
  toggleFamilyName,
  type MessageFilterState,
} from "@/features/signaling/message-filter";
import { getAllSignalingRows } from "@/lib/api/signaling-message-types";
import type { SignalingLine, SignalingRows } from "@/lib/api/signaling";

const row = (seq: number, name = "Paging", protocol = "RRC LTE"): SignalingLine => ({
  capture_id: "capture",
  seq,
  message_name: name,
  protocol,
  t_rel_s: seq,
  technology: "LTE",
  direction: "DL",
  ecgi: null,
  pci: null,
  size_bytes: null,
  procedure_id: null,
  procedure_ids: [],
  has_tree: true,
  source: "nmf",
});
const rows = [row(1), row(2), row(3, "Paging", "RRC NR"), row(4, "RRCConnectionRequest")];
const types = messageTypes(rows);
const paging = types.find((type) => type.name === "Paging" && type.protocol === "RRC LTE");
if (!paging) throw new Error("Missing fixture type");

describe("capture message filter", () => {
  it("counts all occurrences and distinguishes the same name in two layers", () => {
    expect(types).toHaveLength(3);
    expect(paging.count).toBe(2);
    expect(types.find((type) => type.protocol === "RRC NR")?.count).toBe(1);
  });
  it("search is local, case insensitive and does not change selected hidden types", () => {
    const visible = searchMessageTypes(types, "rrcCONNECTION");
    expect(visible.map((type) => type.name)).toEqual(["RRCConnectionRequest"]);
    expect(setVisibleTypes([paging.key], visible, true)).toHaveLength(2);
    expect(setVisibleTypes([paging.key, visible[0]?.key ?? "missing"], visible, false)).toEqual([
      paging.key,
    ]);
  });
  it("zero selected types is not unrestricted", () => {
    expect(filterMessageRows(rows, [])).toEqual([]);
    expect(filterMessageRows(rows, null)).toHaveLength(4);
  });
  it("matches exact type+layer and not a substring or current page", () => {
    expect(filterMessageRows(rows, [paging.key]).map((r) => r.seq)).toEqual([1, 2]);
  });
  it("removes incompatible capture types while preserving explicit empty and unrestricted", () => {
    expect(reconcileMessageSelection([paging.key, "absent"], types)).toEqual([paging.key]);
    expect(reconcileMessageSelection([paging.key], messageTypes([row(6, "Other")]))).toEqual([]);
    expect(reconcileMessageSelection(null, [])).toBeNull();
  });
  it("clamps pagination when filtered results shrink", () => {
    expect(messagePage(rows, 9, 2)).toEqual({
      rows: rows.slice(0, 2),
      total: 4,
      page: 1,
      size: 2,
      pages: 2,
    });
    expect(messagePage([], 9, 100).page).toBe(1);
  });
  it("CSV exports the same complete selected rows", () => {
    const csv = messageRowsCsv(filterMessageRows(rows, [paging.key]));
    expect(csv.split("\r\n")).toHaveLength(3);
    expect(csv).not.toContain("RRCConnectionRequest");
  });
});

const batch = (page: number, pageRows: SignalingLine[], total = 4): SignalingRows => ({
  project_id: "p",
  capture_id: "capture",
  result_id: "r",
  rows: pageRows,
  total,
  page,
  size: 2,
  pages: 2,
  protocol_counts: {},
  procedures: [],
  selected_page: null,
});
it("loads every actual VM page before publishing counts", async () => {
  const calls: number[] = [];
  const data = await getAllSignalingRows(
    "p",
    { capture_id: "capture" },
    undefined,
    async (_p, _k, params) => {
      calls.push(Number(params["page"]));
      return Number(params["page"]) === 1 ? batch(1, rows.slice(0, 2)) : batch(2, rows.slice(2));
    },
  );
  expect(calls).toEqual([1, 2]);
  expect(data.rows).toHaveLength(4);
});
it("rejects partial or duplicate rows rather than publishing false counts", async () => {
  await expect(
    getAllSignalingRows("p", {}, undefined, async () => batch(1, rows.slice(0, 2))),
  ).rejects.toThrow("Incomplete");
});
it("rejects changing capture totals", async () => {
  await expect(
    getAllSignalingRows("p", {}, undefined, async (_p, _k, params) =>
      Number(params["page"]) === 1 ? batch(1, rows.slice(0, 2)) : batch(2, rows.slice(2), 5),
    ),
  ).rejects.toThrow("changing");
});

describe("message filter families", () => {
  const type = (name: string, channel: string | null, technology: "LTE" | "NAS" = "LTE") => ({
    key: JSON.stringify([technology, name]),
    name,
    protocol: technology === "LTE" ? "RRC LTE" : "NAS",
    count: 2,
    technology,
    channel,
    radioTechnology: "LTE",
  });
  const types = [
    type("RRCConnectionRequest", "UL-CCCH"),
    type("RRCConnectionReestablishmentRequest", "UL-CCCH"),
    type("RRCConnectionSetup", "DL-CCCH"),
    type("Attach request", null, "NAS"),
  ];
  const keys = (filter: MessageFilterState) =>
    (selectionForMessageFilter(types, filter) ?? types.map((item) => item.key)).sort();

  it("lists the message names of a family", () => {
    expect(familyNames(types).get("UL_CCCH")).toEqual([
      { name: "RRCConnectionReestablishmentRequest", count: 2 },
      { name: "RRCConnectionRequest", count: 2 },
    ]);
  });

  it("turns one message on inside an inactive family without its siblings", () => {
    const onlyNas: MessageFilterState = { categories: ["NAS_LTE"], names: null, preset: null };
    const next = toggleFamilyName(types, onlyNas, "UL_CCCH", "RRCConnectionRequest", true);
    expect(keys(next)).toEqual([types[0]!.key, types[3]!.key].sort());
    expect(familyCheckState(types, next, "UL_CCCH")).toBe("indeterminate");
    expect(familyNameChecked(types, next, "UL_CCCH", "RRCConnectionRequest")).toBe(true);
    expect(familyNameChecked(types, next, "UL_CCCH", "RRCConnectionReestablishmentRequest")).toBe(
      false,
    );
  });

  it("turns a whole family on with all its messages, and off again", () => {
    const partial = toggleFamilyName(
      types,
      { categories: ["NAS_LTE"], names: null, preset: null },
      "UL_CCCH",
      "RRCConnectionRequest",
      true,
    );
    const whole = toggleFamily(types, partial, "UL_CCCH", true);
    expect(familyCheckState(types, whole, "UL_CCCH")).toBe(true);
    expect(keys(whole)).toEqual([types[0]!.key, types[1]!.key, types[3]!.key].sort());
    const off = toggleFamily(types, whole, "UL_CCCH", false);
    expect(familyCheckState(types, off, "UL_CCCH")).toBe(false);
    expect(keys(off)).toEqual([types[3]!.key]);
  });

  it("restores one child as a partial family after switching the family off from all", () => {
    const all: MessageFilterState = { categories: null, names: null, preset: "all" };
    const off = toggleFamily(types, all, "UL_CCCH", false);
    expect(familyCheckState(types, off, "UL_CCCH")).toBe(false);
    expect(keys(off)).not.toContain(types[0]!.key);
    expect(keys(off)).not.toContain(types[1]!.key);
    const one = toggleFamilyName(types, off, "UL_CCCH", "RRCConnectionRequest", true);
    expect(familyCheckState(types, one, "UL_CCCH")).toBe("indeterminate");
    expect(familyNameChecked(types, one, "UL_CCCH", "RRCConnectionRequest")).toBe(true);
    expect(familyNameChecked(types, one, "UL_CCCH", "RRCConnectionReestablishmentRequest")).toBe(
      false,
    );
    expect(keys(one)).toContain(types[0]!.key);
    expect(keys(one)).not.toContain(types[1]!.key);
  });

  it("switches a single message off inside an active family", () => {
    const all: MessageFilterState = { categories: null, names: null, preset: "all" };
    const next = toggleFamilyName(types, all, "UL_CCCH", "RRCConnectionRequest", false);
    expect(keys(next)).not.toContain(types[0]!.key);
    expect(keys(next)).toContain(types[1]!.key);
    expect(familyCheckState(types, next, "UL_CCCH")).toBe("indeterminate");
  });
});
