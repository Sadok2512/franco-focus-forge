import { QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiHttpError, ApiNetworkError, ApiTimeoutError } from "@/lib/api/http";

/** Automatic retry only for answers that say "try again": no response at all,
 *  or a gateway/unavailable status. A 500, a refusal or a timeout is final:
 *  re-sending a heavy analysis to a saturated server only adds load. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof ApiTimeoutError) return false;
  if (error instanceof ApiNetworkError) return true;
  return error instanceof ApiHttpError && [502, 503, 504].includes(error.status);
}

const analyticalKeys = ["overview", "dict-v2", "dict", "project-kpi", "project-metrics", "kpi"];

// Keep completed analytical results across page navigation. Explicit invalidation
// still reloads them; a different project/filter key always gets its own result.
export function createQueryClient() {
  let projectSnapshot: string | undefined;
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        retryDelay: 1500,
        // Imported captures do not change on their own; coming back to the
        // browser tab must not reload every graph. Explicit invalidation and
        // per-query polling keep working.
        refetchOnWindowFocus: false,
      },
    },
    queryCache: new QueryCache({
      onSuccess(data, query) {
        if (query.queryKey.length !== 1 || query.queryKey[0] !== "projects") return;
        const nextSnapshot = JSON.stringify(data);
        const changed = projectSnapshot !== undefined && projectSnapshot !== nextSnapshot;
        projectSnapshot = nextSnapshot;
        // Imports/deletions/status updates must invalidate cached populations.
        // The projects list retains its existing refresh and import polling.
        if (changed) {
          void client.invalidateQueries({
            predicate: (entry) => analyticalKeys.includes(String(entry.queryKey[0])),
          });
        }
      },
    }),
  });
  for (const key of analyticalKeys) {
    client.setQueryDefaults([key], {
      gcTime: 30 * 60_000,
      refetchOnMount: (query) => query.state.isInvalidated,
      refetchOnWindowFocus: false,
    });
  }
  return client;
}
