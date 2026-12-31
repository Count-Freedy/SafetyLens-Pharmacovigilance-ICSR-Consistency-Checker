import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { api, getApiMode } from "./api";
import { CommandPalette } from "./components/CommandPalette";
import { InteractiveDotGrid } from "./components/InteractiveDotGrid";
import { SiteFooter } from "./components/SiteFooter";
import { SiteNavbar } from "./components/SiteNavbar";
import { useHashRoute } from "./lib/router";
import type { CaseListItem } from "./types";

const OverviewView = lazy(() =>
  import("./components/OverviewView").then((m) => ({ default: m.OverviewView }))
);
const WorkbenchView = lazy(() =>
  import("./components/WorkbenchView").then((m) => ({ default: m.WorkbenchView }))
);
const HowItWorksView = lazy(() =>
  import("./components/HowItWorksView").then((m) => ({ default: m.HowItWorksView }))
);
const SandboxView = lazy(() =>
  import("./components/SandboxView").then((m) => ({ default: m.SandboxView }))
);
const AboutView = lazy(() =>
  import("./components/AboutView").then((m) => ({ default: m.AboutView }))
);

function RouteFallback() {
  return (
    <div className="min-h-[72vh] flex items-center justify-center p-8">
      <div className="glass-panel rounded-full px-6 py-3 text-xs font-mono font-semibold text-[var(--text-muted)] flex items-center gap-3">
        <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
        Loading view…
      </div>
    </div>
  );
}

export function App() {
  const [route, navigate, deepLinkCaseId] = useHashRoute();
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("safetylens_theme");
    return saved === "light" || saved === "dark" ? saved : "dark";
  });
  const [apiMode, setApiMode] = useState<"api" | "static" | "checking">("checking");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [seedCaseId, setSeedCaseId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("safetylens_theme", theme);
  }, [theme]);

  useEffect(() => {
    void getApiMode().then(setApiMode);
    void api.cases().then((r) => setCases(r.cases)).catch(() => {});
  }, []);

  useEffect(() => {
    if (deepLinkCaseId && route === "workbench") {
      setSeedCaseId(deepLinkCaseId);
    }
  }, [deepLinkCaseId, route]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === "dark" ? "light" : "dark"));
  }, []);

  const openCaseFromPalette = useCallback(
    (caseId: string) => {
      setSeedCaseId(caseId);
      navigate("workbench");
    },
    [navigate]
  );

  // Single shared physics dot matrix across ALL 5 routes (softened on Workbench & Sandbox for clinical legibility)
  const dotIntensity = route === "workbench" || route === "sandbox" ? 0.5 : 1;

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-clip">
      <InteractiveDotGrid theme={theme} intensity={dotIntensity} />

      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <SiteNavbar
          route={route}
          theme={theme}
          apiMode={apiMode}
          onNavigate={navigate}
          onToggleTheme={toggleTheme}
          onOpenPalette={() => setPaletteOpen(true)}
        />

        <div className="flex-1 min-w-0">
          <Suspense fallback={<RouteFallback />}>
            {route === "overview" && <OverviewView theme={theme} onNavigate={navigate} />}
            {route === "workbench" && (
              <WorkbenchView
                theme={theme}
                initialCaseId={seedCaseId}
                onClearInitialCase={() => setSeedCaseId(null)}
              />
            )}
            {route === "how-it-works" && <HowItWorksView onNavigate={navigate} />}
            {route === "sandbox" && <SandboxView />}
            {route === "about" && <AboutView />}
          </Suspense>
        </div>

        {route !== "workbench" && <SiteFooter onNavigate={navigate} />}
      </div>

      <CommandPalette
        open={paletteOpen}
        cases={cases}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigate}
        onOpenCase={openCaseFromPalette}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}

export default App;
