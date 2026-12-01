import i18n from "@/lib/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { URL_KEYS } from "@/features/kpi/workspace-model";
import { KpiWorkspace } from "@/features/kpi/KpiWorkspace";
import { validateAnalysisScopeSearch } from "@/lib/analysis-scope";

export const Route = createFileRoute("/_app/kpi")({
  head: () => ({
    meta: [
      { title: "KPI Analytics — Vega Studio" },
      {
        name: "description",
        content: i18n.t("kpi.49c60a76f5cb"),
      },
      { property: "og:title", content: "KPI Analytics — Vega Studio" },
      { property: "og:description", content: i18n.t("kpi.49c60a76f5cb") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // Additional URL fields belong to KPI only; shared operator/technology/band
  // filters continue to use the root schema and useFilters().
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateAnalysisScopeSearch(search),
    ...Object.fromEntries(
      Object.values(URL_KEYS).map((key) => [
        key,
        Array.isArray(search[key])
          ? search[key].filter((v): v is string => typeof v === "string")
          : undefined,
      ]),
    ),
    metrics: Array.isArray(search["metrics"])
      ? search["metrics"].filter((v): v is string => typeof v === "string")
      : undefined,
    kpi: typeof search["kpi"] === "string" ? search["kpi"] : undefined,
    // Lien partagé : le projet n'est pas dans l'URL par défaut (il vit dans le
    // localStorage du poste), donc « Copier le lien » l'y ajoute.
    project: typeof search["project"] === "string" ? search["project"] : undefined,
    kpis: Array.isArray(search["kpis"])
      ? search["kpis"].filter((v): v is string => typeof v === "string")
      : undefined,
    commune: Array.isArray(search["commune"])
      ? search["commune"].filter((v): v is string => typeof v === "string")
      : undefined,
    insee: Array.isArray(search["insee"])
      ? search["insee"].filter((v): v is string => typeof v === "string")
      : undefined,
    phase: Array.isArray(search["phase"])
      ? search["phase"].filter((v): v is string => typeof v === "string")
      : undefined,
  }),
  component: KpiWorkspace,
});
