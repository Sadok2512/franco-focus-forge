# KPI workspace design simulation

Design reference for the KPI Analytics layout work. These files are **not part
of the application build**: they are artboards for the Claude design canvas and
only render there (they load the canvas runtime through `./support.js`, which is
not in this repository).

| File | Content |
| --- | --- |
| `App.dc.html` | Clickable prototype: login → projects → KPI Analytics, with the Event Stream, L3 Signaling and Serving / Radio Snapshot panels |
| `Login.dc.html` | Static port of `src/routes/login.tsx` |
| `canvas.json` | Canvas index (artboard positions) |

Everything shown in the prototype is sample data written for the design: the
projects come from `src/lib/api/fixtures.ts`, but KPI values, events, L3 messages
and radio samples are invented and are not measurements. The login photo is
referenced by a canvas asset URL and does not load outside the canvas; the
original is `src/assets/login-tower.jpg`.

What was carried into the application from this prototype is the Event Stream
panel (`src/features/kpi/EventStreamSection.tsx`). The L3 Signaling restyle and
the Radio Snapshot layout shown here are design proposals only.
