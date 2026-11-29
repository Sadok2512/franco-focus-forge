import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MetricsEventsRibbon } from "@/features/kpi/MetricsEventsRibbon";

vi.mock("@/lib/api/client", () => ({
  getCaptureEvents: vi.fn().mockResolvedValue({ markers: [] }),
}));

describe("MetricsEventsRibbon", () => {
  it("hides the ribbon when the capture has no events", async () => {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MetricsEventsRibbon projectId="project" captureId="capture" filters={{}} />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.queryByTestId("metrics-events-ribbon")).toBeNull());
    expect(screen.queryByText("No capture events")).toBeNull();
  });
});
