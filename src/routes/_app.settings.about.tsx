import { createFileRoute } from "@tanstack/react-router";
import { AboutPanel } from "@/features/settings/about/AboutPanel";

export const Route = createFileRoute("/_app/settings/about")({
  head: () => ({
    meta: [
      { title: "À propos & Version — Paramètres Vega Studio" },
      { name: "description", content: "Version, environnement et nouveautés de Vega Studio." },
      { property: "og:title", content: "À propos & Version — Paramètres Vega Studio" },
      { property: "og:description", content: "Version, environnement et nouveautés de Vega Studio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AboutPanel,
});
