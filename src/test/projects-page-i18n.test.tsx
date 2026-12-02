import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Project } from "@/lib/api/schemas";
import { setLanguage } from "@/lib/i18n";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  useNavigate: () => vi.fn(),
  // Rendered outside a router: no child route (project detail) is active.
  useChildMatches: () => false,
}));

// Values are visibly TEST-marked; they never stand for real reference data.
const baseProject: Project = {
  id: "TEST-p1",
  owner_id: "TEST-user",
  visibility: "private",
  parse_decode_level: "light",
  parse_binning_mode: "temporal",
  parse_temporal_resolution: "native",
  parse_spatial_bin_m: null,
  name: "TEST-project-1",
  geography: "",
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

const projects: Project[] = [
  {
    ...baseProject,
    import_job: {
      id: "TEST-job",
      project_id: "TEST-p1",
      status: "done",
      files_total: 2,
      files_done: 2,
      files_error: 0,
      by_file: [],
      error_msg: null,
      report: null,
    },
  },
  { ...baseProject, id: "TEST-p2", name: "TEST-project-2", status: "processing" },
];

vi.mock("@/lib/api/client", () => ({
  getProjects: vi.fn(async () => projects),
  createProject: vi.fn(),
  deleteProject: vi.fn(),
  uploadNmfFiles: vi.fn(),
}));
vi.mock("@/lib/api/superstreams", () => ({ listSuperstreams: vi.fn(async () => []) }));

const FRENCH = [
  "Mes projets",
  "Gérez vos campagnes",
  "Nouveau projet",
  "Rechercher un projet",
  "Statut",
  "Opérateur",
  "Technologie",
  "Tous",
  "Prêt",
  "Traitement",
  "Échec",
  "Nom du projet",
  "Périmètre",
  "Période",
  "Logs importés",
  "Ouvrir",
  "Ajouter des logs",
  "Plus d'actions pour",
  "Terminé",
  "fichiers traités",
  "Affichage de",
  "Page précédente",
  "Page suivante",
  "N/D",
];

afterEach(async () => {
  cleanup();
  await setLanguage("en");
});

async function renderPage() {
  const { Route } = await import("@/routes/_app.projects");
  const Page = (Route as unknown as { options: { component: ComponentType } }).options.component;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
  await screen.findByText("TEST-project-1");
  return view;
}

describe("Projects page i18n", () => {
  it("renders the English page with no French string, text or attribute", async () => {
    await act(async () => setLanguage("en"));
    const { container } = await renderPage();

    expect(screen.getByRole("heading", { name: "My projects" })).toBeInTheDocument();
    expect(screen.getByText("Done · 2/2 files processed")).toBeInTheDocument();
    expect(screen.getByText("Showing 1 to 2 of 2 projects")).toBeInTheDocument();
    expect(screen.getByLabelText("More actions for TEST-project-1")).toBeInTheDocument();
    expect(screen.getAllByText("Add logs")).toHaveLength(2);

    const attrs = Array.from(container.querySelectorAll("*")).flatMap((el) =>
      ["aria-label", "placeholder", "title"].map((a) => el.getAttribute(a) ?? ""),
    );
    // One entry per text node: textContent would glue neighbouring elements and
    // defeat the whole-word match below.
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n.textContent ?? "");
    const haystack = [...texts, ...attrs].join("\n");
    // Whole-word match: "Technologie" must not flag the English "Technologies".
    const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const fr of FRENCH)
      expect(haystack, fr).not.toMatch(new RegExp(`(?<!\\p{L})${escape(fr)}(?!\\p{L})`, "u"));
  });

  it("keeps the French wording when the language is French", async () => {
    await act(async () => setLanguage("fr"));
    await renderPage();

    expect(screen.getByRole("heading", { name: "Mes projets" })).toBeInTheDocument();
    expect(screen.getByText("Terminé · 2/2 fichiers traités")).toBeInTheDocument();
    expect(screen.getByText("Affichage de 1 à 2 sur 2 projets")).toBeInTheDocument();
    expect(screen.getByLabelText("Plus d'actions pour TEST-project-1")).toBeInTheDocument();
  });
});
