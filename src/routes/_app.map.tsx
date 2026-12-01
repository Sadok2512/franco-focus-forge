import { createFileRoute } from "@tanstack/react-router";
import i18n from "@/lib/i18n";
import { MapWorkspacePage } from "@/features/map/MapWorkspacePage";
import { validateAnalysisScopeSearch } from "@/lib/analysis-scope";

export const Route = createFileRoute("/_app/map")({
  validateSearch: validateAnalysisScopeSearch,
  head: () => ({
    meta: [
      { title: `${i18n.t("mapWorkspace.title")} — Vega Studio` },
      { name: "description", content: i18n.t("mapWorkspace.description") },
      { property: "og:title", content: `${i18n.t("mapWorkspace.title")} — Vega Studio` },
      { property: "og:description", content: i18n.t("mapWorkspace.description") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MapWorkspacePage,
});
