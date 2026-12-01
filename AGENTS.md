<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Shared maps use `useMapFullscreen` for local frame expansion then native element fullscreen; horizontal widening uses the enclosing panel layout when present, preserving the mounted map, camera and data queries.
- Existing KPI/metric maps accept catalogue drops through a dedicated metric MIME payload and per-map/per-workspace presentation membership; each added layer queries only its metric on the current capture, preserving existing panels, tables, filters and camera.
- Map metric size uses a shared external presentation store so layer controls and drive overlays stay synchronized without refetching; selection is a separate sequence-filtered circle layer with reduced-motion-aware pulsing.
- Project listing and detail pages use fluid full-width containers; the shared header keeps navigation in a shrinkable grid track and controls fixed-size, so screen resizing expands the workspace without causing page-level horizontal overflow.
- App-wide fullscreen targets document.documentElement through the shared header control and follows fullscreenchange, so navigation and Escape preserve accurate state. Whether the header floats over the content or reserves its own space is a user preference kept in `src/lib/header-floating.ts` (class `app-header-floating` on `<html>`, floating by default), so page heights must derive from `var(--app-header-offset)` rather than a hardcoded header height.
- Signaling inspection expansion is local layout state: messages and payload fill the workspace row while overview and its separator are hidden without unmounting or changing panel sizes, preserving map camera, timeline, filters and selection; it never calls browser fullscreen. Other native panel fullscreen controls may use `useElementFullscreen`.
- Signaling reuses DriveRsrpLayer with a controlled active capture and separate visibility preferences; it auto-frames only when the capture has no GPS markers (fallback view), so coverage never switches captures or moves an investigation camera that is already on the trajectory. Drive RSRP requests the semantic LTE Serving selector `cell_rsrp@lte-type-0`; physical neighbour selectors may append `!ARFCN:PCI`, and storage indexes never become UI identity.
- Remember-me selects localStorage versus sessionStorage through the HTTP auth adapter and remembers only the username; never persist passwords or extend the VM-issued token expiry. Login redirects valid existing sessions to projects.
- UI reads data only through `src/lib/api/client.ts` (typed mock adapter, Zod schemas in `schemas.ts`); fixtures stay isolated in `fixtures.ts` so a real backend can replace them without touching components.
- Shared filters live in URL search params on the `_app` layout (`src/lib/filters.ts`) so every module and future assistant use identical effective filters and links are shareable.
- `_app` routes are client-only (`ssr: false`) because mock auth lives in localStorage.
- maplibre-gl is excluded from Vite optimizeDeps; prebundling breaks its module worker.
- Every maplibre-gl v6 map must set an explicit bundled worker before creating the Map: `import("maplibre-gl/dist/maplibre-gl-worker.mjs?url")` then `setWorkerUrl(worker.default)` (see KpiMapOSM, SignalingMap, AssistantMap). The old `workerCount = 0` fallback is removed in v6 and leaves a blank canvas.
- Missing measurements are `null` and rendered "N/D", never coerced to zero.
- Metric map panels request proven GPS through the typed analysis adapter for the active capture and individual selection; their per-tab visualization is independent of the measurements table so changing a card never replaces that table.
- Tests always run against fixtures: `vitest.config.ts` sets `VITE_BC4_DATA=mock` before Vite loads `.env`, so the suite never depends on whichever backend the local `.env` points at.

- Superstreams only reference existing project logs by id through `src/lib/api/superstreams.ts`; managing them never copies, decodes or deletes logs.

## UI translations
No hardcoded UI strings: use `t('key')`. Add each new key to both `src/locales/en.json` and `src/locales/fr.json` in the same commit. English is the default. Backend-provided wording is translated by the API, not by client-side substitutions.
The login page follows the same rule (no hardcoded French or English, including head meta via `i18n.t`); its language button calls `setLanguage` and shows the active language.

## Subdirectory rules
Subdirectories have their own `AGENTS.md` to read before changing files there: `src/features/signaling/`, `src/features/kpi/`, `src/features/dictionary/`, `src/features/assistant/`.
- AI features call Lovable AI Gateway only from server code (`src/lib/ai/*.server.ts` behind `createServerFn` in `*.functions.ts`); the RSRP diagnosis sends only app-observed status plus technician-entered metadata and the prompt forbids inventing values.

## Version
The header shows `package.json` `version` (`src/lib/version.ts`). Raise it in every pushed change set — patch for a fix or visual tweak, minor for a feature — and add the matching entry at the top of `CHANGELOG.md`, so the user can tell from the header which build is deployed.

