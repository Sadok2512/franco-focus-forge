import { getActiveProject } from "@/lib/activeProject";
import { encodeTabs, newTabsState } from "./workspace-tabs";

const RECOVERY_ATTEMPT = "bc4.kpi.errorRecovery.v1.155.3";

/** Recover only from a route-level KPI crash. The previous workspace tabs are
 * retained as a backup; projects, captures and business data are untouched. */
export function recoverKpiWorkspaceFromRouteError(): boolean {
  if (typeof window === "undefined" || window.location.pathname !== "/kpi") return false;

  const project = getActiveProject();
  if (!project) return false;

  try {
    if (window.sessionStorage.getItem(RECOVERY_ATTEMPT) === "1") return false;
    window.sessionStorage.setItem(RECOVERY_ATTEMPT, "1");

    const tabsKey = `bc4.kpi.tabs.${project.id}`;
    const previous = window.localStorage.getItem(tabsKey);
    if (previous) {
      window.localStorage.setItem(`bc4.kpi.recoveryBackup.${project.id}`, previous);
    }

    const cleanTabs = encodeTabs(newTabsState());
    window.localStorage.setItem(tabsKey, cleanTabs);

    const url = new URL(window.location.href);
    url.searchParams.set("project", project.id);
    url.searchParams.set("tabs", cleanTabs);
    url.searchParams.delete("kpi");
    url.searchParams.delete("kpis");
    url.searchParams.delete("metrics");
    window.location.replace(url.toString());
    return true;
  } catch {
    return false;
  }
}
