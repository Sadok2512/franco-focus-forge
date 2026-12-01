import { createFileRoute, redirect } from "@tanstack/react-router";
import { getSession } from "@/lib/auth";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: () => {
    throw redirect({ to: getSession() ? "/projects" : "/login" });
  },
  head: () => ({
    meta: [
      { title: "Vega Studio — Benchmark radio LTE/NR" },
      {
        name: "description",
        content: "Plateforme de benchmark radio LTE, NR et EN-DC multi-opérateurs.",
      },
      { property: "og:title", content: "Vega Studio — Benchmark radio LTE/NR" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content: "Plateforme de benchmark radio LTE, NR et EN-DC multi-opérateurs.",
      },
    ],
  }),
});
