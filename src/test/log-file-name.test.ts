import { describe, expect, it } from "vitest";
import { isLogFileName } from "@/features/projects/log-file-name";

describe("isLogFileName", () => {
  it("accepts Nemo and Vega Mobile logs, whatever the case", () => {
    expect(isLogFileName("drive.nmf")).toBe(true);
    expect(isLogFileName("veg-drive-083308-e811c0c303df8563.veg")).toBe(true);
    expect(isLogFileName("DRIVE.VEG")).toBe(true);
  });
  it("rejects other files", () => {
    expect(isLogFileName("notes.txt")).toBe(false);
    expect(isLogFileName("veg-drive-083308")).toBe(false);
  });
});
