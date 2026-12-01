import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/settings/")({
  head: () => ({
    meta: [
      { title: "Paramètres — Vega Studio" },
      { name: "description", content: "Administration et préférences Vega Studio." },
      { property: "og:title", content: "Paramètres — Vega Studio" },
      { property: "og:description", content: "Administration et préférences Vega Studio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/settings/users", search });
  },
});
