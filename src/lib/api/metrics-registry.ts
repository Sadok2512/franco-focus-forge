// 1.151.0 — Vega registry RB tree (back 0.136.0 `GET /projects/{p}/metrics/registry`).
// The back resolves every registry row onto existing catalog leaves and
// returns `n=null` + `reason` when a row has no data (never 0).
import { z } from "zod";
import { kpiFetch } from "./project-kpi";

export const RegistryLevelSchema = z.enum(["Basic", "Advanced", "Routing"]);

export const RegistryRowSchema = z.object({
  parameter_id: z.string(),
  name: z.string(),
  parent: z.string().nullable(),
  label: z.string(),
  root: z.string(),
  folder: z.array(z.string()),
  level: RegistryLevelSchema,
  kind: z.string().nullable(),
  unit: z.string().nullable(),
  validation_status: z.string().nullable(),
  carrier: z.string().nullable(),
  group: z.boolean().optional(),
  node_ids: z.array(z.string()).optional(),
  metric_ids: z.array(z.string()).optional(),
  families: z.array(z.string()).optional(),
  n: z.number().int().positive().nullable(),
  reason: z.string().nullable(),
});

export const RegistryTreeResponseSchema = z.object({
  registry_version: z.string(),
  catalog_version: z.string().nullable(),
  missing_value_rule: z.string().nullable(),
  log_names: z.array(z.string()),
  roots: z.array(z.string()),
  rows: z.array(RegistryRowSchema),
  unresolved_src: z.record(z.number()),
});

export type RegistryRow = z.infer<typeof RegistryRowSchema>;
export type RegistryLevel = z.infer<typeof RegistryLevelSchema>;
export type RegistryTreeResponse = z.infer<typeof RegistryTreeResponseSchema>;

export const getMetricsRegistry = (p: string, captureIds: string[] = [], signal?: AbortSignal) => {
  const query = new URLSearchParams();
  for (const captureId of captureIds) query.append("capture_id", captureId);
  const suffix = query.size ? `?${query}` : "";
  return kpiFetch(
    `/projects/${encodeURIComponent(p)}/metrics/registry${suffix}`,
    RegistryTreeResponseSchema,
    signal,
  );
};
