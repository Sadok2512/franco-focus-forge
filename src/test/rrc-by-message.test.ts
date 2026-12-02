import { describe, expect, it } from "vitest";
import { messageProvesConnected } from "@/features/signaling/message-columns";

describe("messageProvesConnected (1.162.3)", () => {
  it("accepts LTE DCCH-only messages", () => {
    expect(messageProvesConnected({ technology: "LTE", message_name: "RRCConnectionReconfiguration" })).toBe(true);
    expect(messageProvesConnected({ technology: "LTE", message_name: "UECapabilityInformation" })).toBe(true);
    expect(messageProvesConnected({ technology: "LTE", message_name: "RRCConnectionRelease" })).toBe(true);
  });
  it("rejects CCCH/BCCH/PCCH messages, Nemo events and other technologies", () => {
    expect(messageProvesConnected({ technology: "LTE", message_name: "Paging" })).toBe(false);
    expect(messageProvesConnected({ technology: "LTE", message_name: "SystemInformationBlockType1" })).toBe(false);
    expect(messageProvesConnected({ technology: "LTE", message_name: "RRCConnectionRequest" })).toBe(false);
    expect(messageProvesConnected({ technology: null, message_name: "HOS" })).toBe(false);
    expect(messageProvesConnected({ technology: "NR", message_name: "RRCConnectionReconfiguration" })).toBe(false);
  });
});
