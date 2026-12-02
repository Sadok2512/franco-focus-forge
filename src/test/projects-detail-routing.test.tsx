import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  type RouteComponent,
} from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Project } from "@/lib/api/schemas";
import { setLanguage } from "@/lib/i18n";
import { Route as ProjectsListRoute } from "@/routes/_app.projects";
import { Route as ProjectDetailRoute } from "@/routes/_app.projects.$projectId";

// Every value below is visibly TEST-marked; none stands for real reference data.
const project: Project = {
  id: "TEST-p1",
  owner_id: "TEST-user",
  visibility: "private",
  parse_decode_level: "light",
  parse_binning_mode: "temporal",
  parse_temporal_resolution: "native",
  parse_spatial_bin_m: null,
  name: "TEST-project",
  geography: "TEST-commune",
  center: [0, 0],
  operators: [],
  technologies: [],
  services: [],
  bands: [],
  departements: [],
  periodStart: "2000-01-01",
  periodEnd: "2000-01-02",
  captures: 1,
  n_files: null,
  import_job: null,
  importedAt: "2000-01-02",
  status: "ready",
};

vi.mock("@/lib/api/client", () => ({
  getProjects: vi.fn(async () => [project]),
  getProject: vi.fn(async () => project),
  getDecodeStatus: vi.fn(async () => ({
    project_id: "TEST-p1",
    decoder_version: "TEST-decoder",
    light: 1,
    deep: 0,
    undecoded: 0,
    captures_remaining: 0,
    estimated_remaining_minutes: null,
    estimated_minutes_per_capture: null,
    estimate_basis: "TEST-basis",
    levels: [],
    captures: [],
    jobs: [],
  })),
  getImportReport: vi.fn(async () => null),
  getFileSummary: vi.fn(async () => ({ files: [] })),
  createProject: vi.fn(),
  deleteProject: vi.fn(),
  deleteCapture: vi.fn(),
  uploadNmfFiles: vi.fn(),
  startDeepDecode: vi.fn(),
}));
vi.mock("@/lib/api/superstreams", () => ({ listSuperstreams: vi.fn(async () => []) }));

type WithComponent = { options: { component: RouteComponent } };
const listComponent = (ProjectsListRoute as unknown as WithComponent).options.component;
const detailComponent = (ProjectDetailRoute as unknown as WithComponent).options.component;

// Same ids as the generated tree (/_app/projects, /_app/projects/$projectId), with the real
// route components; the auth guard and AppShell of /_app are left out on purpose.
function renderAt(path: string) {
  const root = createRootRoute({ component: Outlet });
  const app = createRoute({ getParentRoute: () => root, id: "_app", component: Outlet });
  const list = createRoute({ getParentRoute: () => app, path: "projects", component: listComponent });
  const detail = createRoute({
    getParentRoute: () => list,
    path: "$projectId",
    component: detailComponent,
  });
  const router = createRouter({
    routeTree: root.addChildren([app.addChildren([list.addChildren([detail])])]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

afterEach(async () => {
  cleanup();
  await setLanguage("en");
});

describe("Projects routing", () => {
  it("renders the project detail page at /projects/$projectId, not the list", async () => {
    await act(async () => setLanguage("en"));
    const router = renderAt("/projects/TEST-p1");

    expect(await screen.findByText("Back to projects")).toBeInTheDocument();
    expect(await screen.findByText("TEST-commune")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/projects/TEST-p1");
    expect(screen.queryByRole("heading", { name: "My projects" })).not.toBeInTheDocument();
  });

  it("still renders the list at /projects", async () => {
    await act(async () => setLanguage("en"));
    renderAt("/projects");

    expect(await screen.findByRole("heading", { name: "My projects" })).toBeInTheDocument();
    expect(await screen.findByText("TEST-project")).toBeInTheDocument();
    expect(screen.queryByText("Back to projects")).not.toBeInTheDocument();
  });
});
