import { describe, expect, it } from "vitest";
import { correlationPairs } from "@/features/kpi/graph-correlation";

const s = (t_rel_s: number, value: number, seq = Math.round(t_rel_s * 1000)) => ({
  seq,
  t_rel_s,
  value,
});

describe("X-Y pairing of two metrics", () => {
  it("pairs each Y sample with the nearest X sample in time", () => {
    const x = [s(0, 10), s(1, 11), s(2, 12)];
    const y = [s(0.1, 100), s(0.9, 101), s(2, 102)];
    expect(correlationPairs(x, y).map((p) => [p.x, p.y])).toEqual([
      [10, 100],
      [11, 101],
      [12, 102],
    ]);
  });

  it("leaves out a Y sample with no X sample within the tolerance", () => {
    const x = [s(0, 10), s(10, 20)];
    const y = [s(0.5, 1), s(5, 2), s(10.9, 3)];
    expect(correlationPairs(x, y).map((p) => p.y)).toEqual([1, 3]);
    expect(correlationPairs(x, y, 0.2)).toEqual([]);
  });

  it("keeps the Y sample's time and reports the lag of the X sample", () => {
    const [pair] = correlationPairs([s(4.25, 7, 40)], [s(4, 9, 41)]);
    expect(pair).toEqual({ x: 7, y: 9, t_rel_s: 4, seq: 41, lag_s: 0.25 });
  });

  it("accepts unsorted input and empty series", () => {
    expect(correlationPairs([s(2, 2), s(1, 1)], [s(2, 20), s(1, 10)]).map((p) => p.x)).toEqual([
      1, 2,
    ]);
    expect(correlationPairs([], [s(1, 1)])).toEqual([]);
    expect(correlationPairs([s(1, 1)], [])).toEqual([]);
  });
});
