import { createFileRoute } from "@tanstack/react-router";
import { AppearancePanel } from "@/features/settings/appearance/AppearancePanel";

export const Route = createFileRoute("/_app/settings/appearance")({
  head: () => ({
    meta: [
      { title: "Apparence — Paramètres Vega Studio" },
      { name: "description", content: "Thème, densité et couleur principale de Vega Studio." },
      { property: "og:title", content: "Apparence — Paramètres Vega Studio" },
      { property: "og:description", content: "Thème, densité et couleur principale de Vega Studio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AppearancePanel,
});
