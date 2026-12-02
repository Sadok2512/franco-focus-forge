import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getDecodeStatus, startDeepDecode } from "@/lib/api/client";
import { getSession, toUserMessage } from "@/lib/api/http";
import { useTranslation } from "react-i18next";
export function DecodePanel({
  projectId,
  captureId,
}: {
  projectId: string;
  captureId?: string | undefined;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const state = useQuery({
    queryKey: ["decode-status", projectId],
    queryFn: ({ signal }) => getDecodeStatus(projectId, signal),
    refetchInterval: (q) =>
      q.state.data?.jobs.some((j) => ["queued", "running"].includes(j.status)) ? 5000 : false,
    staleTime: 5000,
  });
  const mutation = useMutation({
    mutationFn: () => startDeepDecode(projectId, captureId),
    onSuccess: () => client.invalidateQueries({ queryKey: ["decode-status", projectId] }),
  });
  const active = state.data?.jobs.find((j) => ["queued", "running"].includes(j.status));
  const wasActive = useRef(false);
  useEffect(() => {
    if (wasActive.current && !active && state.data) {
      for (const key of [
        "metrics",
        "metric-series",
        "metric-captures",
        "unknown-metrics",
        // Un décodage approfondi terminé peut fournir des arbres ASN.1
        // qui manquaient : rafraîchir l'inspecteur Signaling.
        "signaling-details",
        "signaling-rows",
      ])
        void client.invalidateQueries({ queryKey: [key, projectId] });
    }
    wasActive.current = !!active;
  }, [active, state.data, projectId, client]);
  const cap = state.data?.captures.find((c) => c.capture_id === captureId);
  const remaining = captureId
    ? cap?.estimated_deep_minutes
    : state.data?.estimated_remaining_minutes;
  const latest = state.data?.jobs.find((j) => !captureId || j.capture_ids.includes(captureId));
  const job =
    active ??
    (mutation.data
      ? (state.data?.jobs.find((j) => j.id === mutation.data.id) ?? mutation.data)
      : undefined);
  return (
    <div
      className="rounded-md border border-border bg-background px-3 py-1.5 text-xs space-y-2"
      data-testid={captureId ? "capture-decode" : "project-decode"}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">
          {captureId ? t("projects.decode.capture") : t("projects.decode.project")}
        </span>
        {captureId ? (
          cap ? (
            <span className="rounded border border-primary/40 bg-primary/10 px-2 py-1 font-medium">
              {t(`projects.decodeLevel.${cap.decode_level === "deep" ? "deep" : "light"}`)}{" "}
              {cap.decoder_version}
            </span>
          ) : (
            <span>{t("projects.decode.unavailable")}</span>
          )
        ) : (
          state.data?.levels.map((l) => (
            <span
              key={`${l.level}-${l.decoder_version}`}
              className="rounded border border-primary/40 bg-primary/10 px-2 py-1 font-medium"
            >
              {t(`projects.decodeLevel.${l.level === "deep" ? "deep" : "light"}`)} {l.decoder_version} ·{" "}
              {t("projects.decode.levelCaptures", { count: l.captures })}
            </span>
          ))
        )}
        {!!state.data?.undecoded && !captureId && (
          <span>{t("projects.decode.undecoded", { count: state.data.undecoded })}</span>
        )}
        {getSession()?.user.role === "admin" && (
          <button
            className="kpi-button disabled:opacity-50"
            disabled={
              !state.data ||
              !!active ||
              mutation.isPending ||
              remaining === 0 ||
              (captureId !== undefined && !cap)
            }
            onClick={() => mutation.mutate()}
          >
            {t("projects.decode.deep")}
          </button>
        )}
        {remaining !== undefined && remaining > 0 && !active && (
          <span title={state.data?.estimate_basis}>
            {t("projects.decode.estimate", { minutes: remaining })}
          </span>
        )}
      </div>
      {job && (
        <div role="status" className="space-y-1">
          <p>
            {t(
              `projects.decode.status.${
                job.status === "queued" || job.status === "running" || job.status === "done"
                  ? job.status
                  : "error"
              }`,
            )}{" "}
            ·{" "}
            {t("projects.decode.progress", {
              done: job.done,
              total: job.total,
              percent: job.progress_percent,
            })}
          </p>
          <progress
            className="w-full h-2 accent-primary"
            value={job.progress_percent}
            max={100}
            aria-label={t("projects.decode.progressAria")}
          />
          {["queued", "running"].includes(job.status) && (
            <p title={state.data?.estimate_basis}>
              {t("projects.decode.remaining", {
                minutes: job.estimated_remaining_minutes,
                count: job.captures_remaining,
              })}
            </p>
          )}
        </div>
      )}
      {latest?.status === "error" && (
        <p role="alert">{t("projects.decode.lastError", { error: latest.error })}</p>
      )}
      {(state.error || mutation.error) && (
        <p role="alert">{toUserMessage(state.error ?? mutation.error)}</p>
      )}
    </div>
  );
}
