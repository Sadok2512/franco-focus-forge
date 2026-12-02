import { z } from "zod";
export const MetricSchema = z.object({
  event: z.string().nullable(),
  category_label: z.string(),
  root_notices: z.array(z.object({ label: z.string(), reason: z.string() })),
  cell_scoped: z.boolean(),
  cells: z.array(z.number().int()),
  cell_options: z.array(
    z.object({
      cell: z.string(),
      label: z.string(),
      n_in_project: z.number(),
      available: z.boolean(),
      reason: z.string().nullable(),
    }),
  ),
  attributes: z.array(
    z.object({
      code: z.string(),
      label: z.string(),
      unit: z.string(),
      kind: z.enum(["numeric", "categorical"]),
      proof: z.string(),
      proof_ref: z.string(),
    }),
  ),
  // 1.107.0 — proof du catalogue 2.50.5 inclut "documented-2.50" en plus
  // des libellés historiques. Enum relâchée en string libre pour ne jamais
  // faire tomber un contract-check sur un libellé nouveau.
  proof: z.string(),
  available: z.boolean(),
  reason: z.string().nullable(),
  alias_of: z.string().nullable(),
  event_group: z.string().nullable(),
  unproven_cells: z.array(z.object({ cell: z.string(), label: z.string(), reason: z.string() })),
  code: z.string(),
  label: z.string(),
  unit: z.string(),
  event_code: z.string().nullable(),
  decoder_version: z.string(),
  proof_ref: z.string(),
  source_table: z.string(),
  source_column: z.string().nullable(),
  // 1.107.0 — tech vient de categories.yaml : "LTE", "NR", "Shared", "Other"
  // en 2.50.5. On accepte string libre, l'arbre est organisé par groupe tech.
  tech: z.string(),
  kind: z.enum(["numeric", "categorical", "event", "KPI", "KPI_CATEGORICAL", "DIMENSION"]),
  n_in_project: z.number().int(),
  // 0.64.0 (F1 back) — champ YAML `category` du décodeur (14 catégories).
  category: z.string().nullable().optional(),
});
const MetricCatalogNodePayloadSchema = z
  .object({
    node_id: z.string(),
    parent_id: z.string().nullable().optional(),
    order: z.number().int(),
    label: z.string(),
    display_code_lisible: z.string().nullable().optional(),
    nom_court: z.string().nullable().optional(),
    display_branch: z.enum(["CAPTURE", "LTE", "NR", "IP / Services"]).nullable().optional(),
    simple_name: z.string().nullable().optional(),
    simple_tech: z.enum(["LTE", "NR"]).nullable().optional(),
    simple_theme: z.string().nullable().optional(),
    simple_kpi: z.string().nullable().optional(),
    simple_label: z.string().nullable().optional(),
    simple_status: z.enum(["ok", "empty", "open"]).nullable().optional(),
    tree_visible: z.boolean().optional(),
    kind: z.enum(["KPI", "KPI_CATEGORICAL", "DIMENSION"]).nullable().optional(),
    note: z.string().nullable().optional(),
    source: z.string().nullable().optional(),
    // 1.107.0 — ajout "tech" (racine Technology) et "event" (NFF event,
    // parent des feuilles cellule). "group"/"metric" conservés pour le
    // fallback legacy catalogue_v6.
    node_type: z.enum(["tech", "category", "group", "metric", "event", "leaf"]),
    analytics_tab: z.enum(["metrics"]).nullable().optional(),
    metric_id: z.string().nullable().optional(),
    selection: z.string().nullable().optional(),
    event: z.string().nullable().optional(),
    field_idx: z.number().int().nullable().optional(),
    source_column: z.string().nullable().optional(),
    unit: z.string(),
    // 1.107.0 — cell en string libre nullable : 2.50.5 ne mappe pas encore
    // vers "pcell"/"scell*"/"pscell" ; le badge PER CELL est dérivé par le
    // sidebar depuis `metric_id` (suffixe `@<cell_type>`).
    cell: z.string().nullable().optional(),
    technology: z.string().nullable().optional(),
    metric_label: z.string().nullable().optional(),
    cell_label: z.string().nullable().optional(),
    cell_system: z.enum(["LTE", "NR"]).nullable().optional(),
    raw_cell_type: z.number().int().nullable().optional(),
    cell_relation: z.enum(["serving", "neighbour"]).nullable().optional(),
    technical_label: z.string().nullable().optional(),
    availability_status: z
      .enum(["available", "no_data", "not_projected", "not_applicable", "not_available"])
      .nullable()
      .optional(),
    n: z.number().int(),
    proof: z.string().nullable().optional(),
    selectable: z.boolean(),
    reason: z.string().nullable().optional(),
  })
  .superRefine((node, context) => {
    if (node.node_type === "leaf" && node.analytics_tab !== "metrics") {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["analytics_tab"],
        message: "metric catalog leaf missing analytics_tab=metrics",
      });
    }
  });
export const MetricCatalogNodeSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object" || "analytics_tab" in value) return value;
  return { ...(value as Record<string, unknown>), analytics_tab: "metrics" };
}, MetricCatalogNodePayloadSchema);
export const CatalogReleaseInfoSchema = z.object({
  version: z.string(),
  spec_version: z.string(),
  decoder_min_version: z.string(),
  sha256: z.string(),
  n_leaves: z.number().int(),
});
export const SimpleTreeEntrySchema = z.object({
  tech: z.enum(["LTE", "NR"]),
  theme: z.string(),
  kpi: z.string(),
  label: z.string(),
  families: z.array(z.string()),
  unit: z.string(),
  status: z.enum(["ok", "empty", "open"]),
});
export const MetricCatalogResponseSchema = z.object({
  // 1.107.0 — catalogue_version 2.50.5 (contrat enveloppe Phase 3a/3b) ou
  // "v6" en fallback legacy. String libre : jamais un refus silencieux
  // sur un bump catalogue.
  catalogue_version: z.string(),
  title: z.string(),
  header: z.string(),
  metrics: z.array(MetricSchema),
  nodes: z.array(MetricCatalogNodeSchema),
  // Optional for compatibility with a rolling backend deployment; callers
  // already fall back to the unchanged advanced tree when it is absent.
  simple_tree: z.array(SimpleTreeEntrySchema).optional(),
  // 1.107.0 — enveloppe Phase 3a : lue par le footer sidebar
  // ("Catalog X.Y.Z · Decoder A.B.C"). Nullable quand catalog_release est
  // vide (bootstrap frais) ; `reason` explicite la bascule legacy.
  catalog_release: CatalogReleaseInfoSchema.nullable().optional(),
  decoder_version: z.string().optional().default(""),
  reason: z.string().optional().default(""),
});

/** 0.64.0 (F1 back) — /projects/{p}/metrics/{code}/aggregate */
export const MetricAggregateRowSchema = z.object({
  operator: z.string().nullable(),
  band: z.string().nullable(),
  n: z.number().int(),
  p10: z.number().nullable(),
  p50: z.number().nullable(),
  p90: z.number().nullable(),
});

export const MetricAggregateSchema = z.object({
  project_id: z.string(),
  metric_code: z.string(),
  group_by: z.string(),
  unit: z.string().nullable(),
  tech: z.enum(["LTE", "NR", "BOTH"]),
  kind: z.enum(["numeric", "categorical", "event"]),
  n: z.number().int(),
  p10: z.number().nullable(),
  p50: z.number().nullable(),
  p90: z.number().nullable(),
  groups: z.array(MetricAggregateRowSchema),
});
export type MetricAggregate = z.infer<typeof MetricAggregateSchema>;
export const MetricSeriesSchema = z.object({
  decoder_version: z.string(),
  schema_version: z.string(),
  decode_level: z.enum(["light", "deep"]),
  aggregation: z.string(),
  project_id: z.string(),
  capture_id: z.string(),
  result_id: z.string(),
  origin_seq: z.number(),
  origin_ts: z.string(),
  duration_s: z.number(),
  // 1.99.1 (lot C axe X temps) — back 0.76.3 : meta temporelle du fichier.
  // Null si capture non enrichie (#START ou #UT absent) → front repli sur
  // Capture time (s).
  nmf_start_at: z.string().nullable().optional(),
  capture_date: z.string().nullable().optional(),
  utc_offset_min: z.number().int().nullable().optional(),
  time_policy: z.string(),
  csv: z.string(),
  series: z.array(
    z.object({
      cell: z.string(),
      code: z.string(),
      label: z.string(),
      unit: z.string(),
      kind: z.enum(["numeric", "categorical", "event"]),
      n_total: z.number(),
      n_returned: z.number(),
      sampling: z.object({
        method: z.string(),
        factor: z.number(),
        seq_bucket_width: z.number().nullable(),
      }),
      states: z.array(z.string()),
      segments: z.array(z.object({ start_s: z.number(), end_s: z.number(), value: z.string() })),
      points: z.array(
        z.object({
          seq: z.number(),
          t_rel_s: z.number(),
          value: z.union([z.number(), z.string()]),
          label: z.string().optional(),
          cell: z.string().nullable().optional(),
          tooltip: z.string(),
        }),
      ),
    }),
  ),
});
export const EventsSchema = z.object({
  project_id: z.string(),
  capture_id: z.string(),
  result_id: z.string(),
  markers: z.array(
    z.object({
      seq: z.number(),
      t_rel_s: z.number(),
      type: z.enum(["task", "ho", "rlf", "rrc"]),
      label: z.string(),
    }),
  ),
});
export type ChronogramData = z.infer<typeof MetricSeriesSchema>;
export type ChronogramEvents = z.infer<typeof EventsSchema>;

export type MetricInfo = z.infer<typeof MetricSchema>;
export type MetricCatalogNode = z.infer<typeof MetricCatalogNodeSchema>;
export type SimpleTreeEntry = z.infer<typeof SimpleTreeEntrySchema>;
export type MetricCatalogResponse = z.infer<typeof MetricCatalogResponseSchema>;
const scalar = z.union([z.number(), z.string()]);
const MetricAnalysisRowSchema = z.object({
  second: z.number(),
  t_rel_s: z.number(),
  seq_first: z.number(),
  seq_last: z.number(),
  time_label: z.string(),
  // 1.88.0 — temps absolu + GPS par ligne (back 0.75.0 ; null = reason).
  time_local: z.string().nullable().optional(),
  time_utc: z.string().nullable().optional(),
  lat: z.number().nullable().optional(),
  lon: z.number().nullable().optional(),
  gps_source: z.enum(["exact", "previous_fix"]).nullable().optional(),
  gps_age_s: z.number().nullable().optional(),
  cell_label: z.string().nullable().optional(),
  cell_system: z.enum(["LTE", "NR"]).nullable().optional(),
  cell_pci: z.number().nullable().optional(),
  cell_arfcn: z.number().nullable().optional(),
  cell_internal_index: z.number().int().nullable().optional(),
  // Cell reference identity of the row's cell (site name and sector of the
  // operator's cell_ref). Published by the API only; null when the cell is
  // not identified in the reference. The UI never matches a site itself.
  // Real per-cell name of the reference (`source_cellule`), when imported.
  cell_name: z.string().nullable().optional(),
  cell_site_name: z.string().nullable().optional(),
  cell_sector: z.string().nullable().optional(),
  cell_ref_confidence: z.string().nullable().optional(),
  reason: z.string().nullable().optional(),
  values: z.record(scalar.nullable()),
  counts: z.record(z.number()),
  // 1.109.0 — Task col (back 0.82.3). task_name = action CMDREQ courante
  // sur (capture_id, seq ≤), task_index = cmd_index si présent. null hors
  // tâche, jamais calculé côté client.
  task_name: z.string().nullable().optional(),
  task_index: z.number().nullable().optional(),
});

const MetricAnalysisColumnSchema = z.object({
  code: z.string(),
  label: z.string(),
  unit: z.string(),
  kind: z.enum(["numeric", "categorical", "event"]),
  cell: z.string(),
  cell_label: z.string().nullable().optional(),
  cell_system: z.enum(["LTE", "NR"]).nullable().optional(),
  cell_internal_index: z.number().int().nullable().optional(),
});

const MetricAnalysisPayloadSchema = z.object({
  project_id: z.string(),
  capture_id: z.string(),
  result_id: z.string(),
  decoder_version: z.string(),
  schema_version: z.string(),
  decode_level: z.enum(["deep", "light"]),
  origin_seq: z.number(),
  origin_ts: z.string(),
  // 1.88.0 (lot Time/GPS) — fichier source NFF 2.19 : #START + #UT.
  nmf_start_at: z.string().nullable().optional(),
  capture_date: z.string().nullable().optional(),
  utc_offset_min: z.number().int().nullable().optional(),
  duration_s: z.number(),
  aggregation: z.string(),
  time_policy: z.string(),
  pairing: z.string(),
  columns: z.array(MetricAnalysisColumnSchema),
  rows: z.array(MetricAnalysisRowSchema),
  page: z.number().int(),
  page_size: z.number().int().positive(),
  total_rows: z.number().int().nonnegative(),
  total_pages: z.number().int().nonnegative(),
  series: MetricSeriesSchema.shape.series,
  histogram: z.array(
    z.object({
      code: z.string(),
      label: z.string(),
      operator: z.string().nullable(),
      band: z.string().nullable(),
      cell: z.string(),
      n: z.number(),
      p10: z.number().nullable(),
      p50: z.number().nullable(),
      p90: z.number().nullable(),
      distribution: z.array(z.object({ value: scalar, n: z.number() })),
      per_connected_hour: z.number().nullable(),
    }),
  ),
  scatter: z.array(
    z.object({
      code: z.string(),
      seq: z.number(),
      x_seq: z.number(),
      seq_gap: z.number(),
      cell: z.string(),
      x: scalar,
      value: scalar,
    }),
  ),
  map_points: z.array(
    z.object({
      seq: z.number(),
      lat: z.number(),
      lng: z.number(),
      code: z.string(),
      value: scalar,
      t_rel_s: z.number().nullable(),
      tooltip: z.string().optional().default(""),
      serving_cell_id: z.string().nullable().optional(),
      serving_cell_seq: z.number().nullable().optional(),
      serving_cell_ref_id: z.string().nullable().optional(),
      serving_site_id: z.string().nullable().optional(),
      serving_site_name: z.string().nullable().optional(),
      serving_cell_lat: z.number().nullable().optional(),
      serving_cell_lng: z.number().nullable().optional(),
      serving_cell_pci: z.number().int().nullable().optional(),
      serving_cell_arfcn: z.number().int().nullable().optional(),
      serving_cell_system: z.string().nullable().optional(),
      serving_link_distance_m: z.number().nullable().optional(),
      serving_link_confidence: z
        .enum([
          "proven",
          "probable",
          "proven_operator_eci",
          "radio_arfcn_pci_unique",
          "radio_arfcn_pci_nearest_within_25000m",
        ])
        .nullable()
        .optional(),
      serving_cell_source: z
        .enum([
          "chi_previous_seq_cell_ref_exact",
          "chi_previous_seq_operator_eci",
          "chi_previous_seq_earfcn_pci",
        ])
        .nullable()
        .optional(),
      // 0.118.1 publishes a conservative serving candidate separately when
      // no exact CHI/ECI identity is available. Keep these API-owned fields:
      // the UI must not turn the candidate into a proven association.
      probable_serving_cell_ref_id: z.string().nullable().optional(),
      probable_serving_site_id: z.string().nullable().optional(),
      probable_serving_site_name: z.string().nullable().optional(),
      probable_serving_cell_lat: z.number().nullable().optional(),
      probable_serving_cell_lng: z.number().nullable().optional(),
      probable_serving_pci: z.number().int().nullable().optional(),
      probable_serving_band_mhz: z.number().nullable().optional(),
      probable_serving_distance_m: z.number().nullable().optional(),
      // Exact optional contract prepared by bc1/map-cell-links. Geometry is
      // accepted only with the API's radio-identity confidence.
      neighbour_links: z
        .array(
          z.object({
            system: z.enum(["LTE", "NR"]),
            arfcn: z.number().int(),
            reference_channel: z.number().int(),
            pci: z.number().int(),
            cell_type: z.number().int(),
            cell_ref_id: z.string(),
            site_id: z.string().nullable().optional(),
            site_name: z.string().nullable().optional(),
            lat: z.number(),
            lng: z.number(),
            distance_m: z.number(),
            max_distance_m: z.number(),
            candidate_count: z.number().int(),
            value: scalar.nullable().optional(),
            unit: z.string().nullable().optional(),
            confidence: z.enum([
              "proven",
              "probable",
              "radio_band_pci_unique",
              "radio_band_pci_nearest_within_25000m",
              "radio_arfcn_pci_unique",
              "radio_arfcn_pci_nearest_within_25000m",
              "probable_band_pci_nearest_within_10000m",
            ]),
          }),
        )
        .optional()
        .default([]),
      nr_anchor_link: z
        .object({
          system: z.enum(["LTE", "NR"]),
          arfcn: z.number().int(),
          reference_channel: z.number().int(),
          pci: z.number().int(),
          cell_type: z.number().int(),
          cell_ref_id: z.string(),
          site_id: z.string().nullable().optional(),
          site_name: z.string().nullable().optional(),
          lat: z.number(),
          lng: z.number(),
          distance_m: z.number(),
          max_distance_m: z.number(),
          candidate_count: z.number().int(),
          value: scalar.nullable().optional(),
          unit: z.string().nullable().optional(),
          confidence: z.enum([
            "proven",
            "probable",
            "radio_band_pci_unique",
            "radio_band_pci_nearest_within_25000m",
            "radio_arfcn_pci_unique",
            "radio_arfcn_pci_nearest_within_25000m",
            "probable_band_pci_nearest_within_10000m",
          ]),
        })
        .nullable()
        .optional(),
    }),
  ),
  connected_seconds: z.number().nullable(),
  connected_reason: z.string().nullable(),
  pair_rates: z.array(
    z.object({
      type: z.string(),
      attempts: z.number(),
      completed: z.number(),
      success: z.number(),
      known_outcomes: z.number(),
      success_pct: z.number().nullable(),
    }),
  ),
  gaps: z.array(z.string()),
  csv: z.string(),
});
export const MetricAnalysisSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object") return value;
  const payload = value as Record<string, unknown>;
  const rows = Array.isArray(payload["rows"]) ? payload["rows"] : [];
  const pageSize =
    typeof payload["page_size"] === "number" ? payload["page_size"] : Math.max(rows.length, 1);
  const totalRows = typeof payload["total_rows"] === "number" ? payload["total_rows"] : rows.length;
  return {
    ...payload,
    page: typeof payload["page"] === "number" ? payload["page"] : 1,
    page_size: pageSize,
    total_rows: totalRows,
    total_pages:
      typeof payload["total_pages"] === "number"
        ? payload["total_pages"]
        : Math.max(Math.ceil(totalRows / pageSize), 1),
  };
}, MetricAnalysisPayloadSchema);
export type MetricAnalysis = z.infer<typeof MetricAnalysisSchema>;

/** GET /projects/{pid}/metrics/latest — the last row at or before `at_seq`
 *  for each requested code (same row and column shapes as /metrics/table).
 *  `row: null` means no sample: shown as N/D, never zero. */
export const MetricLatestSchema = z.object({
  at_seq: z.number().nullable().optional(),
  items: z.array(
    z.object({
      code: z.string(),
      column: MetricAnalysisColumnSchema.nullable().optional(),
      row: MetricAnalysisRowSchema.nullable(),
    }),
  ),
});
export type MetricLatest = z.infer<typeof MetricLatestSchema>;

/** Lean geographic response returned by GET /projects/{pid}/metrics/map. */
export const MetricMapResponseSchema = z.object({
  project_id: z.string(),
  capture_id: z.string(),
  result_id: z.string(),
  decoder_version: z.string(),
  // Same certified source-clock contract as metric series/table. Optional
  // during rolling deployment so an older API remains readable.
  origin_seq: z.number().optional(),
  origin_ts: z.string().optional(),
  nmf_start_at: z.string().nullable().optional(),
  capture_date: z.string().nullable().optional(),
  utc_offset_min: z.number().int().nullable().optional(),
  total_points: z.number().int(),
  map_points: MetricAnalysisPayloadSchema.shape.map_points,
});
export type MetricMapResponse = z.infer<typeof MetricMapResponseSchema>;
