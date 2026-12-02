import { describe, expect, it } from "vitest";
import { radioOwners } from "@/features/signaling/message-columns";

const points = [
  { seq: 10, t_rel_s: 1.0, value: -90 },
  { seq: 20, t_rel_s: 2.0, value: -85 },
];

describe("radioOwners (1.161.18)", () => {
  it("shows each measurement on one row only", () => {
    const owners = radioOwners(
      [
        { seq: 11, t_rel_s: 1.1 },
        { seq: 12, t_rel_s: 1.5 },
        { seq: 13, t_rel_s: 1.9 },
        { seq: 21, t_rel_s: 2.0 },
        { seq: 22, t_rel_s: 2.4 },
      ],
      points,
    );
    expect([...owners.keys()].sort((a, b) => a - b)).toEqual([11, 21]);
    expect(owners.get(11)?.value).toBe(-90);
    expect(owners.get(21)?.dtS).toBe(0);
  });
  it("leaves rows before the first measurement empty", () => {
    expect(radioOwners([{ seq: 1, t_rel_s: 0.5 }], points).size).toBe(0);
  });
});
