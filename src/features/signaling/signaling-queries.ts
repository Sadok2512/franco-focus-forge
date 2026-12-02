import type { QueryClient } from "@tanstack/react-query";
import { getAllSignalingRows, getMetricRadioSeries, getSignaling } from "@/lib/api/client";

/**
 * 1.163.1 — capture-level signaling queries shared by SignalingPage and the
 * project-open preload, so the preload fills exactly the cache entries the
 * page reads (same key, same request). Never a second, different request.
 */
export const SIGNALING_LAYERS = ["RRC LTE", "RRC NR", "NAS", "Événements Nemo", "MAC-RACH"];

export const RADIO_COLUMN_CODES = [
  "cell_rsrp@lte-type-0",
  "cell_rsrq@lte-type-0",
  "cell_sinr@lte-type-0",
  "cell_rsrp@nr-type-199",
  "cell_rsrq@nr-type-199",
  "cell_sinr@nr-type-199",
];

export const signalingCapturesQuery = (projectId: string) => ({
  queryKey: ["signaling-captures", projectId] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    getSignaling(projectId, "captures", {}, signal),
});

export const messageTypesQuery = (projectId: string, capture: string) => ({
  queryKey: ["signaling-message-types", projectId, capture] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    getAllSignalingRows(
      projectId,
      { capture_id: capture, protocols: SIGNALING_LAYERS.join(",") },
      signal,
    ),
  staleTime: Infinity,
  retry: false as const,
});

export const radioSeriesQuery = (projectId: string, capture: string) => ({
  queryKey: ["signaling-rf-radio", projectId, capture] as const,
  // 1.161.18 — explicit serving cells (LTE PCell, NR PSCell) at full
  // resolution: a down-sampled series cannot be matched to one message.
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    getMetricRadioSeries(projectId, capture, RADIO_COLUMN_CODES, signal, 100000),
});

/**
 * Preload, when a project/capture is opened, the heavy capture-level data the
 * L3 table needs (complete message population for the filter counts, serving
 * radio series). Run after first paint, one at a time, never retried; a
 * failure only means the page loads it itself later.
 */
export async function preloadCaptureData(
  client: QueryClient,
  projectId: string,
  capture: string,
): Promise<void> {
  await client.prefetchQuery(messageTypesQuery(projectId, capture));
  await client.prefetchQuery(radioSeriesQuery(projectId, capture));
}
