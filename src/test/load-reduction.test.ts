import { describe, expect, it } from "vitest";

import { snapshotReadRanges, SNAPSHOT_SEQ_WINDOW } from "@/features/kpi/RadioSnapshotPanel";
import { ApiHttpError, ApiNetworkError, ApiTimeoutError } from "@/lib/api/http";
import { MetricLatestSchema } from "@/lib/api/metrics-schemas";
import { shouldRetryQuery } from "@/lib/query-cache";

describe("shouldRetryQuery", () => {
  it("retries once when no answer or a gateway status came back", () => {
    expect(shouldRetryQuery(0, new ApiNetworkError("down"))).toBe(true);
    expect(shouldRetryQuery(0, new ApiHttpError("X", "bad gateway", 502))).toBe(true);
    expect(shouldRetryQuery(0, new ApiHttpError("X", "unavailable", 503))).toBe(true);
    expect(shouldRetryQuery(1, new ApiNetworkError("down"))).toBe(false);
  });

  it("never re-sends a request the server answered or that timed out", () => {
    expect(shouldRetryQuery(0, new ApiHttpError("X", "boom", 500))).toBe(false);
    expect(shouldRetryQuery(0, new ApiHttpError("X", "refused", 422))).toBe(false);
    expect(shouldRetryQuery(0, new ApiTimeoutError("slow"))).toBe(false);
    expect(shouldRetryQuery(0, new Error("other"))).toBe(false);
  });
});

describe("snapshotReadRanges", () => {
  it("reads the whole capture when no point is selected", () => {
    expect(snapshotReadRanges(null)).toEqual([{}]);
  });

  it("reads from the capture start when the point is inside the first window", () => {
    expect(snapshotReadRanges(SNAPSHOT_SEQ_WINDOW)).toEqual([
      { from_seq: 0, to_seq: SNAPSHOT_SEQ_WINDOW },
    ]);
  });

  it("tries a window before the point, then the whole start of the capture", () => {
    expect(snapshotReadRanges(150_000)).toEqual([
      { from_seq: 150_000 - SNAPSHOT_SEQ_WINDOW, to_seq: 150_000 },
      { from_seq: 0, to_seq: 150_000 },
    ]);
  });
});

describe("MetricLatestSchema", () => {
  it("keeps a missing sample as null instead of inventing a value", () => {
    const parsed = MetricLatestSchema.parse({
      at_seq: 286726,
      items: [
        { code: "cell_rsrp@lte-type-12", column: null, row: null },
        {
          code: "cell_rsrp@lte-type-0",
          column: {
            code: "cell_rsrp@lte-type-0",
            label: "RSRP",
            unit: "dBm",
            kind: "numeric",
            cell: "PCell",
          },
          row: {
            second: 1,
            t_rel_s: 1,
            seq_first: 286700,
            seq_last: 286700,
            time_label: "00:00:01",
            values: { "cell_rsrp@lte-type-0": -90.1 },
            counts: {},
          },
        },
      ],
    });
    expect(parsed.items[0]?.row).toBeNull();
    expect(parsed.items[1]?.row?.values["cell_rsrp@lte-type-0"]).toBe(-90.1);
  });
});
