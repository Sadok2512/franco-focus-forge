import { createFileRoute } from "@tanstack/react-router";
import { DictTemplatesPanel } from "@/features/settings/dict-templates/DictTemplatesPanel";
export const Route = createFileRoute("/_app/settings/dict-templates")({
  component: DictTemplatesPanel,
  head: () => ({
    meta: [
      { title: "Modèles du dictionnaire — Vega Studio" },
      { name: "description", content: "Gestion des modèles du dictionnaire RRC Vega Studio." },
      { property: "og:title", content: "Modèles du dictionnaire — Vega Studio" },
      { property: "og:description", content: "Gestion des modèles du dictionnaire RRC Vega Studio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
