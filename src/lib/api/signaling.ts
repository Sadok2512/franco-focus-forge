import { z } from "zod";
import { apiFetch } from "./http";
const envelope = { project_id: z.string(), capture_id: z.string(), result_id: z.string() };
const layerSlug = z.enum(["rrc_lte", "rrc_nr", "nas", "event", "mac"]);
const line = z.object({
  capture_id: z.string(),
  seq: z.number(),
  t_rel_s: z.number().nullable(),
  protocol: z.string(),
  layer: layerSlug.optional(),
  technology: z.string().nullable(),
  direction: z.string().nullable(),
  message_name: z.string(),
  /** Decoded logical channel (e.g. "DL-DCCH"); only used when the VM supplies it. */
  channel: z.string().nullable().optional(),
  ecgi: z.string().nullable(),
  pci: z.number().nullable(),
  size_bytes: z.number().nullable(),
  procedure_id: z.string().nullable(),
  procedure_ids: z.array(z.string()),
  has_tree: z.boolean(),
  source: z.string(),
  /** 1.162.3 — RRCConnectionReconfiguration content from decoded ASN.1 paths. */
  reconf_tags: z
    .array(
      z.object({
        kind: z.string(),
        n: z.number().nullable().optional(),
        target_pci: z.number().nullable().optional(),
        target_arfcn: z.number().nullable().optional(),
      }),
    )
    .nullable()
    .optional(),
});
const procedure = z.object({
  id: z.string(),
  type: z.string(),
  technology: z.string().nullable(),
  seq_start: z.number(),
  seq_end: z.number().nullable(),
  duration_ms: z.number().nullable(),
  outcome: z.string(),
  cause: z.string().nullable(),
  boundary_seqs: z.array(z.number()),
});
const point = z.object({
  seq: z.number(),
  t_rel_s: z.number().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  protocol: z.string(),
  layer: layerSlug.optional(),
  gps_seq: z.number().nullable(),
  seq_gap: z.number().nullable(),
});
const pointsMetadata = {
  ...envelope,
  positioned_count: z.number(),
  indoor: z.boolean(),
  floorplan_id: z.string().nullable(),
  reason: z.string().nullable(),
  total: z.number().nullable().optional(),
  returned: z.number().nullable().optional(),
  truncated: z.boolean().optional(),
};
const legacyPoints = z.object({
  ...pointsMetadata,
  points: z.array(point),
  markers: z.array(point.extend({ counts: z.record(z.number()), seqs: z.array(z.number()) })),
});
const compactPoint = z.tuple([
  z.number(),
  z.number().nullable(),
  z.number().nullable(),
  z.number().nullable(),
  z.number().int().nonnegative(),
  z.number().nullable(),
  z.number().nullable(),
]);
const compactMarker = z.tuple([
  z.number(),
  z.number().nullable(),
  z.number(),
  z.number(),
  z.number().int().nonnegative(),
  z.array(z.number().int().nonnegative()),
]);
const compactPoints = z
  .object({
    ...pointsMetadata,
    format: z.literal("compact-v1"),
    point_fields: z.tuple([
      z.literal("seq"),
      z.literal("t_rel_s"),
      z.literal("lat"),
      z.literal("lng"),
      z.literal("protocol_index"),
      z.literal("gps_seq"),
      z.literal("seq_gap"),
    ]),
    marker_fields: z.tuple([
      z.literal("seq"),
      z.literal("t_rel_s"),
      z.literal("lat"),
      z.literal("lng"),
      z.literal("protocol_index"),
      z.literal("counts"),
    ]),
    protocols: z.array(z.string()),
    points: z.array(compactPoint),
    markers: z.array(compactMarker),
  })
  .transform(
    ({
      protocols,
      point_fields: _pointFields,
      marker_fields: _markerFields,
      format: _format,
      ...env
    }) => ({
      ...env,
      points: env.points.map((row) => ({
        seq: row[0],
        t_rel_s: row[1],
        lat: row[2],
        lng: row[3],
        protocol: protocols[row[4]]!,
        gps_seq: row[5],
        seq_gap: row[6],
      })),
      markers: env.markers.map((row) => ({
        seq: row[0],
        t_rel_s: row[1],
        lat: row[2],
        lng: row[3],
        protocol: protocols[row[4]]!,
        gps_seq: null,
        seq_gap: null,
        seqs: [],
        counts: Object.fromEntries(protocols.map((name, index) => [name, row[5][index] ?? 0])),
      })),
    }),
  );
export const signalingSchemas = {
  captures: z.object({
    project_id: z.string(),
    captures: z.array(
      z.object({
        capture_id: z.string(),
        label: z.string(),
        env: z.string().nullable(),
        // 1.92.0 — kind back 0.76.1 : 'ue'|'scanner'|null. Null = capture non décodée OU
        // kind pré-0.76.0 non backfillé.
        kind: z.enum(["ue", "scanner"]).nullable().optional(),
      }),
    ),
  }),
  rows: z.object({
    ...envelope,
    rows: z.array(line),
    total: z.number(),
    page: z.number(),
    size: z.number(),
    pages: z.number(),
    protocol_counts: z.record(z.number()),
    layer_counts: z.record(z.number()).optional(),
    procedures: z.array(procedure),
    selected_page: z.number().nullable(),
  }),
  procedures: z.object({
    ...envelope,
    procedures: z.array(procedure),
    total: z.number(),
    types: z.record(z.number()),
  }),
  // 1.72.0 (BC3) — Zod aligné sur back 0.71.0 /signaling/events (shape α).
  // Attributs par événement : lane canonique (connexion/mobilite/endc/ca/
  // services/acces/contexte/radio), link_rule explicite, pivot_seq +
  // linked_seqs + seq_gap pour l'appartenance prouvée (règles de
  // app/signaling/links.py). attrs est volontairement libre (passthrough)
  // car dépend du type d'événement (ex. {technology} pour procedures).
  events: z.object({
    ...envelope,
    events: z.array(
      z.object({
        id: z.string(),
        lane: z.enum([
          "radio",
          "connexion",
          "mobilite",
          "endc",
          "ca",
          "services",
          "acces",
          "contexte",
          // State intervals (UE_STATE / RRC_STATE) carry their own canonical
          // lanes; rejecting them here used to fail the whole events query.
          "ue_state",
          "rrc_state",
        ]),
        type: z.string(),
        kind: z.enum(["mark", "bar", "band", "fail", "tri", "x"]),
        seq: z.number(),
        seq_end: z.number().nullable(),
        t_rel_s: z.number().nullable(),
        t_rel_end_s: z.number().nullable(),
        duration_ms: z.number().nullable(),
        outcome: z.enum(["ok", "fail", "incomplete"]).nullable(),
        cause: z.string().nullable(),
        label: z.string(),
        // attrs : union des champs produits par les deux routes du back.
        // view=rf (BC2) → track/status/source_seqs/evidence_status/rule_id/
        //                 rule_version/protocol ;
        // view=legacy (BC3) → {} ou {technology}.
        // Tous optionnels + passthrough pour laisser passer les extras.
        attrs: z
          .object({
            track: z.string().optional(),
            technology: z.string().nullable().optional(),
            status: z.string().optional(),
            source: z.string().optional(),
            source_seqs: z.array(z.number()).optional(),
            evidence_status: z.string().optional(),
            rule_id: z.string().optional(),
            rule_version: z.string().optional(),
            protocol: z.string().nullable().optional(),
          })
          .passthrough(),
        pivot_seq: z.number().nullable(),
        linked_seqs: z.array(z.number()),
        link_rule: z.string(),
        seq_gap: z.number().nullable(),
        // bc4-back ≥ 0.74.8 : identité de contexte/session au niveau racine.
        context_id: z.union([z.string(), z.number()]).nullable().optional(),
        session_id: z.string().nullable().optional(),
      }),
    ),
    total: z.number(),
    lanes: z.array(z.string()),
    counts_by_lane: z.record(z.number()),
    link_rule_counts: z.record(z.number()),
    rule_version: z.string().nullable(),
    unavailable: z.record(z.string()),
    missing_time: z.number(),
    returned: z.number().nullable().optional(),
    truncated: z.boolean().optional(),
    next_seq: z.number().nullable().optional(),
  }),
  eventSummary: z.object({
    ...envelope,
    tracks: z.array(z.string()),
    counts: z.record(z.number()),
    event_types: z.record(z.number()).optional().default({}),
    total: z.number(),
    seq_start: z.number().nullable(),
    seq_end: z.number().nullable(),
    t_rel_start_s: z.number(),
    t_rel_end_s: z.number().nullable(),
  }),
  timeline: z.object({
    ...envelope,
    buckets: z.array(
      z.object({
        t_rel_s: z.number(),
        counts: z.record(z.number()),
        lane_counts: z.record(z.number()).optional(),
      }),
    ),
    state_events: z.array(z.record(z.unknown())).optional(),
    task_events: z.array(z.record(z.unknown())).optional(),
    bucket_s: z.number(),
    total: z.number(),
    missing_time: z.number(),
    t_rel_end_s: z.number().nullable().optional(),
  }),
  points: z.union([legacyPoints, compactPoints]),
  context: z.object({
    ...envelope,
    seq: z.number(),
    radio: z.record(
      z.object({
        value: z.number().nullable(),
        unit: z.string(),
        source: z.string(),
        seq: z.number().nullable(),
        seq_gap: z.number().nullable(),
        time_gap_s: z.number().nullable(),
        temporal_relation: z.enum(["unavailable", "same_timestamp", "previous_timestamp"]),
        reason: z.string().nullable().optional(),
      }),
    ),
    ecgi: z.string().nullable(),
    ecgi_seq_gap: z.number().nullable(),
    enb_gnb_id: z.string().nullable(),
    sector: z.string().nullable(),
    identity_reason: z.string(),
  }),
  details: z.object({
    ...envelope,
    seq: z.number(),
    tree: z.record(z.unknown()),
    parameters: z.array(
      z.object({
        path: z.string(),
        value: z.unknown(),
        param_key: z.string().nullable(),
        redacted_reason: z.string().nullable().optional(),
      }),
    ),
    text: z.string(),
    hex: z.string().nullable(),
    hex_reason: z.string().nullable(),
    tree_source: z.string(),
    tree_route_gap: z.string(),
  }),
  export: z.object({ csv: z.string(), filename: z.string(), result_id: z.string() }),
};
export type SignalingRows = z.infer<typeof signalingSchemas.rows>;
export type SignalingTimeline = z.infer<typeof signalingSchemas.timeline>;
export type SignalingPoints = z.infer<typeof signalingSchemas.points>;
export type SignalingLine = z.infer<typeof line>;
export function getSignaling<K extends keyof typeof signalingSchemas>(
  projectId: string,
  kind: K,
  params: Record<string, string | number | undefined>,
  signal?: AbortSignal,
): Promise<z.infer<(typeof signalingSchemas)[K]>> {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) query.set(k, String(v));
  if (kind === "points" && !query.has("compact")) query.set("compact", "true");
  const suffix = kind === "rows" ? "" : kind === "eventSummary" ? "/events/summary" : "/" + kind;
  const path = `/projects/${encodeURIComponent(projectId)}/signaling${suffix}?${query}`;
  return apiFetch(path, signalingSchemas[kind] as z.ZodTypeAny, { signal }) as Promise<
    z.infer<(typeof signalingSchemas)[K]>
  >;
}

export type RfEvents = z.infer<typeof signalingSchemas.events>;
export type RfEvent = RfEvents["events"][number];

type EventParams = Record<string, string | number | undefined>;
type EventPageFetcher = (
  projectId: string,
  kind: "events",
  params: EventParams,
  signal?: AbortSignal,
) => Promise<RfEvents>;

/** Read every page in one capture-local RF window using the server seq cursor. */
export async function getAllSignalingEvents(
  projectId: string,
  params: EventParams,
  signal?: AbortSignal,
  fetchPage: EventPageFetcher = (p, _kind, q, s) => getSignaling(p, "events", q, s),
): Promise<RfEvents> {
  const limit = Number(params["limit"] ?? 2000);
  let afterSeq = params["after_seq"] === undefined ? undefined : Number(params["after_seq"]);
  let first: RfEvents | undefined;
  const events: RfEvent[] = [];
  for (;;) {
    const page = await fetchPage(
      projectId,
      "events",
      { ...params, limit, after_seq: afterSeq },
      signal,
    );
    first ??= page;
    events.push(...page.events);
    if (!page.truncated) break;
    const next = page.next_seq;
    if (next == null || (afterSeq != null && next <= afterSeq)) {
      throw new Error("signaling_events_cursor_did_not_advance");
    }
    afterSeq = next;
  }
  if (!first) throw new Error("signaling_events_empty_pagination");
  const countsByLane = events.reduce<Record<string, number>>((counts, event) => {
    counts[event.lane] = (counts[event.lane] ?? 0) + 1;
    return counts;
  }, {});
  const linkRuleCounts = events.reduce<Record<string, number>>((counts, event) => {
    counts[event.link_rule] = (counts[event.link_rule] ?? 0) + 1;
    return counts;
  }, {});
  return {
    ...first,
    events,
    lanes: Object.keys(countsByLane).sort(),
    counts_by_lane: countsByLane,
    link_rule_counts: linkRuleCounts,
    returned: events.length,
    truncated: false,
    next_seq: null,
    missing_time: events.reduce((count, event) => count + (event.t_rel_s === null ? 1 : 0), 0),
  };
}

export type SignalingContext = z.infer<typeof signalingSchemas.context>;
