import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Les tests portent sur les fixtures : le `.env` local peut pointer
// VITE_BC4_DATA=api vers une VM réelle, ce qui rendrait les adaptateurs
// mock inaccessibles. Fixé ici avant que Vite ne charge les fichiers .env.
process.env["VITE_BC4_DATA"] = "mock";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // 1.161.25 — the heavy KPI render tests (MetricsWorkspace, map, table
    // menu) pass alone in ~1-3 s but exceeded the 5 s default under a full
    // parallel run (BC1/BC3 runs, 2026-12-02). Budget raised, not skipped.
    testTimeout: 20_000,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
