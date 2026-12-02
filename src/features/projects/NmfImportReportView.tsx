import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { NmfImportReport } from "@/lib/api/nmf-schemas";
import { useTranslation } from "react-i18next";
import { Card, nd, ndPct } from "./shared";

function Breakdown({
  entries,
  emptyLabel,
}: {
  entries: Array<[string, number]>;
  emptyLabel: string;
}) {
  if (!entries.length) return <p className="text-xs text-muted-foreground">{emptyLabel}</p>;
  return (
    <ul className="divide-y rounded border bg-background text-xs">
      {entries.map(([k, n]) => (
        <li key={k} className="flex items-center justify-between px-3 py-1.5">
          <span className="truncate pr-2">{k}</span>
          <span className="font-mono">{nd(n)}</span>
        </li>
      ))}
    </ul>
  );
}

export function NmfImportReportView({ report }: { report: NmfImportReport }) {
  const { t } = useTranslation();
  const operators = Object.entries(report.operators_seen).sort((a, b) => b[1] - a[1]);
  const technos = Object.entries(report.technos_seen).sort((a, b) => b[1] - a[1]);
  const errored = report.by_file.filter((f) => f.status === "error");

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card title={t("projects.report.filesReceived")}>
          <p className="text-xl font-semibold">{nd(report.files_received)}</p>
          <p className="text-[11px] text-muted-foreground">
            {t("projects.report.okFailed", { ok: nd(report.files_done), failed: nd(report.files_error) })}
          </p>
        </Card>
        <Card title={t("projects.report.capturesDecoded")}>
          <p className="text-xl font-semibold text-sev-good">{nd(report.n_captures)}</p>
          <p className="text-[11px] text-muted-foreground">{t("projects.report.capturesHint")}</p>
        </Card>
        <Card title={t("projects.common.events")}>
          <p className="text-xl font-semibold">{nd(report.n_events)}</p>
          <p className="text-[11px] text-muted-foreground">{t("projects.report.eventsHint")}</p>
        </Card>
        <Card title={t("projects.common.gpsCoverage")}>
          <p className="text-xl font-semibold">{ndPct(report.gps_coverage_pct)}</p>
          <p className="text-[11px] text-muted-foreground">
            {t("projects.report.gpsHint")}{" "}
            <span className="italic">
              {report.gps_coverage_pct === null
                ? t("projects.report.gpsNull")
                : t("projects.report.gpsRatio")}
            </span>
          </p>
        </Card>
      </div>

      {errored.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 text-destructive" aria-hidden />
          <div className="space-y-1">
            <p className="font-semibold text-destructive">
              {t("projects.report.failedFiles", { count: nd(errored.length) })}
            </p>
            <ul className="space-y-1">
              {errored.map((f) => (
                <li key={f.filename} className="font-mono text-destructive/90">
                  <span className="font-semibold">{f.filename}</span>
                  {" — "}
                  <span>{f.error_msg ?? t("projects.report.noCause")}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <Card title={t("projects.report.operatorsSeen")}>
          <Breakdown entries={operators} emptyLabel={t("projects.report.noOperators")} />
        </Card>
        <Card title={t("projects.report.technosSeen")}>
          <Breakdown entries={technos} emptyLabel={t("projects.report.noTechnos")} />
        </Card>
      </div>

      <Card title={t("projects.report.perFile")}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-muted text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2">{t("projects.common.file")}</th>
                <th className="px-3 py-2">{t("projects.columns.status")}</th>
                <th className="px-3 py-2 text-right">{t("projects.columns.captures")}</th>
                <th className="px-3 py-2 text-right">{t("projects.common.events")}</th>
                <th className="px-3 py-2 text-right">{t("projects.common.gps")}</th>
                <th className="px-3 py-2">{t("projects.common.decoder")}</th>
                <th className="px-3 py-2">{t("projects.common.error")}</th>
              </tr>
            </thead>
            <tbody>
              {report.by_file.map((f) => {
                const ok = f.status === "done";
                const err = f.status === "error";
                return (
                  <tr key={f.filename} className="border-t">
                    <td className="px-3 py-2 font-medium">{f.filename}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          ok
                            ? "bg-sev-good/15 text-sev-good"
                            : err
                              ? "bg-destructive/10 text-destructive"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {ok ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : err ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : null}
                        {f.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{nd(f.n_captures)}</td>
                    <td className="px-3 py-2 text-right font-mono">{nd(f.n_events)}</td>
                    <td className="px-3 py-2 text-right font-mono">{nd(f.n_gps)}</td>
                    <td className="px-3 py-2 text-muted-foreground">{f.decoder_version}</td>
                    <td className="px-3 py-2 text-destructive">{f.error_msg ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
