import { createFileRoute } from "@tanstack/react-router";
import { UsersPanel } from "@/features/settings/users/UsersPanel";

export const Route = createFileRoute("/_app/settings/users")({
  head: () => ({
    meta: [
      { title: "Utilisateurs — Paramètres Vega Studio" },
      { name: "description", content: "Gestion des comptes, rôles et statuts Vega Studio." },
      { property: "og:title", content: "Utilisateurs — Paramètres Vega Studio" },
      { property: "og:description", content: "Gestion des comptes, rôles et statuts Vega Studio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: UsersPanel,
});
