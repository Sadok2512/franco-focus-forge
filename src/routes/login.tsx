import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { APP_NAME, APP_VERSION } from "@/lib/version";
import {
  BarChart3,
  Bot,
  ChevronDown,
  Layers,
  Loader2,
  Map,
  Radio,
  Scale,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import i18n, { setLanguage } from "@/lib/i18n";
import tower from "@/assets/login-tower.jpg";
import { getSession, guestLogin } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (session?.mustChangePassword) throw redirect({ to: "/change-password" });
    if (session) throw redirect({ to: "/projects" });
  },
  head: () => ({
    meta: [
      { title: i18n.t("login.metaTitle", { app: APP_NAME }) },
      { name: "description", content: i18n.t("login.metaDescription", { app: APP_NAME }) },
      { property: "og:title", content: i18n.t("login.metaTitle", { app: APP_NAME }) },
      {
        property: "og:description",
        content: i18n.t("login.metaDescription", { app: APP_NAME }),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

const FEATURES = [
  { i: Scale, l: "login.features.compare" },
  { i: BarChart3, l: "login.features.analyse" },
  { i: Layers, l: "login.features.rrc" },
  { i: Map, l: "login.features.coverage" },
  { i: Bot, l: "login.features.ai" },
];

function LoginPage() {
  const navigate = useNavigate();
  const { t, i18n: active } = useTranslation();
  const language = active.resolvedLanguage === "fr" ? "fr" : "en";
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const session = await guestLogin(true);
      navigate({ to: session.mustChangePassword ? "/change-password" : "/projects" });
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-card lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-nav lg:block">
        <img
          src={tower}
          alt={t("login.imageAlt")}
          width={1024}
          height={1280}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-nav/90 via-nav/50 to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-12 text-nav-foreground">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Radio className="h-8 w-8" />
              </span>
              <span className="text-6xl font-extrabold tracking-tight">{APP_NAME}</span>
            </div>
            <h1 className="mt-6 text-3xl font-bold leading-tight">
              {t("login.headlineTop")}
              <br />
              {t("login.headlineBottom")}
            </h1>
            <p className="mt-4 text-lg leading-snug text-nav-foreground/90">
              {t("login.taglineTop")}
              <br />
              {t("login.taglineBottom")}
            </p>
            <ul className="mt-10 space-y-4">
              {FEATURES.map(({ i: I, l }) => (
                <li key={l} className="flex items-center gap-3 text-[15px]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-nav-foreground/40">
                    <I className="h-4 w-4" />
                  </span>
                  {t(l)}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[15px] leading-snug">
            {t("login.footerTop")}
            <br />
            {t("login.footerBottom")}
          </p>
        </div>
      </div>

      <div className="relative flex flex-col justify-center px-8 py-10 lg:px-20">
        <button
          type="button"
          onClick={() => void setLanguage(language === "fr" ? "en" : "fr")}
          aria-label={t("login.switchLanguage")}
          title={t("login.switchLanguage")}
          data-testid="login-language"
          className="absolute right-8 top-8 flex items-center gap-1 text-sm font-semibold"
        >
          {language.toUpperCase()} <ChevronDown className="h-4 w-4" />
        </button>
        <form onSubmit={submit} className="mx-auto w-full max-w-lg" noValidate>
          <h2 className="text-3xl font-bold tracking-tight">{t("login.welcome", { app: APP_NAME })}</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">{t("login.directDescription")}</p>
          {err && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {err}
            </p>
          )}
          <button
            disabled={busy}
            className="mt-8 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {t("login.enter")}
          </button>
        </form>
        <p className="absolute bottom-6 right-8 text-[11px] text-muted-foreground">
          {APP_NAME} v{APP_VERSION} | {t("login.internalUse")}
        </p>
      </div>
    </div>
  );
}
