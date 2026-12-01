import { createFileRoute } from "@tanstack/react-router";
import { SettingsLayout } from "@/features/settings/SettingsLayout";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [
      { title: "Administration — Paramètres Vega Studio" },
      {
        name: "description",
        content:
          "Paramètres et administration de Vega Studio : utilisateurs, géographie, KPI, IA, apparence, organisation, version.",
      },
      { property: "og:title", content: "Administration — Paramètres Vega Studio" },
      {
        property: "og:description",
        content:
          "Paramètres et administration de Vega Studio : utilisateurs, géographie, KPI, IA, apparence, organisation, version.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsLayout,
});
