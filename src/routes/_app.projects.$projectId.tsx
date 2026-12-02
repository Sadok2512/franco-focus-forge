import { createFileRoute } from "@tanstack/react-router";
import { ProjectPage } from "@/features/projects/ProjectPage";
import i18n from "@/lib/i18n";
import { APP_NAME } from "@/lib/version";

export const Route = createFileRoute("/_app/projects/$projectId")({
  head: () => ({
    meta: [
      { title: i18n.t("projects.detail.metaTitle", { app: APP_NAME }) },
      {
        name: "description",
        content: i18n.t("projects.detail.metaDescription", { app: APP_NAME }),
      },
      { property: "og:title", content: i18n.t("projects.detail.metaTitle", { app: APP_NAME }) },
      {
        property: "og:description",
        content: i18n.t("projects.detail.metaDescription", { app: APP_NAME }),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProjectPageWrapper,
});

function ProjectPageWrapper() {
  const { projectId } = Route.useParams();
  return <ProjectPage projectId={projectId} />;
}
