import { useTranslation } from "react-i18next";

/**
 * Loading screen of a project: shown from the first frame while the project's
 * catalogue and captures are being read, instead of an empty page. `overlay`
 * covers an already mounted workspace.
 */
export function ProjectLoading({ overlay = false }: { overlay?: boolean }) {
  const { t } = useTranslation();
  return (
    <div
      className={`kpi-project-loading${overlay ? " is-overlay" : ""}`}
      role="status"
      aria-live="polite"
      data-testid="kpi-project-loading"
    >
      <div className="kpi-project-loading-card">
        <span className="kpi-project-loading-ring" aria-hidden="true" />
        <p className="kpi-project-loading-title">{t("kpi.projectLoading")}</p>
        <p className="kpi-project-loading-hint">{t("kpi.projectLoadingHint")}</p>
        <span className="kpi-project-loading-bar" aria-hidden="true">
          <i />
        </span>
      </div>
    </div>
  );
}
