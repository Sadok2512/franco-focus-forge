import { describe, expect, it } from "vitest";
import { sameDrivePointIdentity } from "@/features/kpi/DriveRsrpLayer";

const point = { projectId: "p", captureId: "c", seq: 42, lng: 2, lat: 48 };

describe("sameDrivePointIdentity (1.161.8 map loop)", () => {
  it("treats the host echo as the same point", () => {
    expect(sameDrivePointIdentity(point, { ...point, lng: 2.0000001 })).toBe(true);
  });
  it("detects a real local change", () => {
    expect(sameDrivePointIdentity(point, { ...point, seq: 43 })).toBe(false);
    expect(sameDrivePointIdentity(point, { ...point, captureId: "d" })).toBe(false);
  });
  it("handles null", () => {
    expect(sameDrivePointIdentity(null, null)).toBe(true);
    expect(sameDrivePointIdentity(point, null)).toBe(false);
  });
});
