import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NmfImportReport } from "@/lib/api/nmf-schemas";
import type { Project } from "@/lib/api/schemas";
import { setLanguage } from "@/lib/i18n";
import { CreateProjectDialog } from "@/features/projects/CreateProjectDialog";
import { DeleteProjectDialog } from "@/features/projects/DeleteProjectDialog";
import { ProjectShareDialog } from "@/features/projects/ProjectShareDialog";
import { ProjectPage } from "@/features/projects/ProjectPage";
import { NmfImportReportView } from "@/features/projects/NmfImportReportView";
import { ProjectRowDetails } from "@/features/projects/ProjectRowDetails";
import { fmtBytes } from "@/features/projects/shared";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="#test">{children}</a>,
}));

// Every value below is visibly TEST-marked; none stands for real reference data.
const project: Project = {
  id: "TEST-p1",
  owner_id: "TEST-user",
  visibility: "private",
  parse_decode_level: "deep",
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
  captures: 3,
  n_files: 2,
  import_job: null,
  importedAt: "2000-01-02",
  status: "ready",
  operators_plmn: null,
  technos_seen: null,
  n_captures_ingest: null,
  n_events_ingest: null,
  gps_coverage_pct: null,
};

const report: NmfImportReport = {
  files_received: 2,
  files_done: 1,
  files_error: 1,
  by_file: [
    {
      filename: "TEST-ok.nmf",
      status: "done",
      n_captures: 1,
      n_events: 2,
      n_gps: 1,
      decoder_version: "TEST-decoder",
      error_msg: null,
    },
    {
      filename: "TEST-ko.nmf",
      status: "error",
      n_captures: 0,
      n_events: 0,
      n_gps: 0,
      decoder_version: null,
      error_msg: null,
    },
  ],
  n_captures: 1,
  n_events: 2,
  gps_coverage_pct: null,
  operators_seen: {},
  technos_seen: {},
};

vi.mock("@/lib/api/client", () => ({
  getProject: vi.fn(async () => project),
  getImportReport: vi.fn(async () => report),
  getFileSummary: vi.fn(async () => ({ files: [] })),
  deleteCapture: vi.fn(),
  uploadNmfFiles: vi.fn(),
  getDecodeStatus: vi.fn(async () => ({
    project_id: "TEST-p1",
    decoder_version: "TEST-decoder",
    light: 1,
    deep: 1,
    undecoded: 2,
    captures_remaining: 1,
    estimated_remaining_minutes: 4,
    estimated_minutes_per_capture: 2,
    estimate_basis: "TEST-basis",
    levels: [{ level: "deep", decoder_version: "TEST-decoder", captures: 1 }],
    captures: [],
    jobs: [
      {
        id: "TEST-job",
        project_id: "TEST-p1",
        level: "deep",
        capture_ids: [],
        decoder_version: "TEST-decoder",
        status: "running",
        done: 1,
        total: 2,
        captures_remaining: 1,
        estimated_remaining_minutes: 4,
        progress_percent: 50,
        elapsed_s: null,
        error: null,
      },
    ],
  })),
  startDeepDecode: vi.fn(),
}));
vi.mock("@/lib/api/project-shares", () => ({
  getProjectShares: vi.fn(async () => []),
  addProjectShare: vi.fn(),
  removeProjectShare: vi.fn(),
}));
vi.mock("@/lib/api/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/http")>()),
  getSession: () => ({ user: { id: "TEST-user", role: "admin" } }),
}));

const FRENCH = [
  "Créer un projet",
  "Donnez un nom au projet",
  "Nom du projet",
  "Niveau",
  "Résolution temporelle",
  "granularité du log",
  "Annuler",
  "Créer le projet",
  "Supprimer ce projet",
  "supprimés définitivement",
  "Cette action est irréversible",
  "Supprimer le projet",
  "Partager",
  "Adresse e-mail exacte",
  "Ajouter",
  "Aucun partage nominatif",
  "Retour aux projets",
  "Identifiant",
  "Ouvrir KPI Analytics",
  "Périmètre",
  "Statut",
  "Importé le",
  "Décodage",
  "Résolution",
  "Importer des logs NMF",
  "Projet",
  "non décodées",
  "Analyse approfondie",
  "Analyse en cours",
  "Progression du décodage",
  "Temps restant estimé",
  "captures restantes",
  "Fichiers NMF",
  "Choisir un dossier",
  "Multi-sélection acceptée",
  "Vider la liste",
  "Importer",
  "Aucun fichier sélectionné",
  "Fichiers reçus",
  "en échec",
  "Captures décodées",
  "messages radio exploitables",
  "Événements",
  "Couverture GPS",
  "Captures avec fix GPS valide",
  "indoor pur",
  "Fichiers en échec",
  "cause non précisée",
  "Opérateurs vus",
  "Aucun opérateur détecté",
  "Technologies vues",
  "Aucune techno détectée",
  "Détail par fichier",
  "Fichier",
  "Décodeur",
  "Erreur",
  "Captures ingérées",
  "aucun PLMN exposé",
  "Fichiers importés",
  "Aucun fichier d'ingestion",
  "Kio",
];

afterEach(async () => {
  cleanup();
  await setLanguage("en");
});

function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function renderAll() {
  render(
    <Providers>
      <CreateProjectDialog open onClose={vi.fn()} onCreate={vi.fn()} busy={false} error={null} />
      <DeleteProjectDialog open projectName="TEST-project" onClose={vi.fn()} onConfirm={vi.fn()} />
      <ProjectShareDialog projectId="TEST-p1" projectName="TEST-project" open onClose={vi.fn()} />
      <ProjectPage projectId="TEST-p1" />
      <NmfImportReportView report={report} />
      <ProjectRowDetails project={project} open />
    </Providers>,
  );
  await screen.findAllByText("TEST-commune");
  await screen.findAllByText("TEST-ko.nmf");
  // The open AlertDialog marks its siblings aria-hidden, so wait on text, not roles.
  await screen.findAllByText(/1 \/ 2 captures · 50 %/);
}

function pageText(): string {
  const attrs = Array.from(document.body.querySelectorAll("*")).flatMap((el) =>
    ["aria-label", "placeholder", "title"].map((a) => el.getAttribute(a) ?? ""),
  );
  // One entry per text node: textContent would glue neighbours ("…précisée" + "Operators")
  // and defeat the whole-word match below.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n.textContent ?? "");
  return [...texts, ...attrs].join("\n");
}

// Renders six screens at once; the default 5 s budget is too tight under a full parallel run.
const RENDER_TIMEOUT_MS = 20_000;

describe("Projects detail screens i18n", () => {
  it("renders every Projects dialog and detail panel in English with no French string", async () => {
    await act(async () => setLanguage("en"));
    await renderAll();

    expect(screen.getByRole("button", { name: "Create project", hidden: true })).toBeInTheDocument();
    expect(screen.getByText("Delete this project?")).toBeInTheDocument();
    expect(screen.getByText("Share “TEST-project”")).toBeInTheDocument();
    expect(screen.getByText("Back to projects")).toBeInTheDocument();
    expect(screen.getAllByText(/^Analysis in progress · 1 \/ 2 captures · 50 %$/).length).toBeGreaterThan(0);
    expect(screen.getByText("Failed files (1) — raw decoder message")).toBeInTheDocument();
    expect(fmtBytes(2048)).toBe("2.0 KiB");

    const haystack = pageText();
    // Whole-word match so that e.g. "Projet" does not flag the English "Project".
    const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const fr of FRENCH)
      expect(haystack, fr).not.toMatch(new RegExp(`(?<!\\p{L})${escape(fr)}(?!\\p{L})`, "u"));
    // Missing values stay "N/D", never 0 (GPS coverage and ingest counts are null).
    expect(haystack).toContain("N/D");
  }, RENDER_TIMEOUT_MS);

  it("keeps the French wording when the language is French", async () => {
    await act(async () => setLanguage("fr"));
    await renderAll();

    expect(screen.getByRole("button", { name: "Créer le projet", hidden: true })).toBeInTheDocument();
    expect(screen.getByText("Supprimer ce projet ?")).toBeInTheDocument();
    expect(screen.getByText("Partager « TEST-project »")).toBeInTheDocument();
    expect(screen.getByText("Retour aux projets")).toBeInTheDocument();
    expect(screen.getByText("Fichiers en échec (1) — message brut du décodeur")).toBeInTheDocument();
    expect(fmtBytes(2048)).toBe("2.0 Kio");
  }, RENDER_TIMEOUT_MS);
});
