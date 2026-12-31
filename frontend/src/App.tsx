import { Suspense, lazy, useEffect, useState } from "react";
import { getApiMode } from "./api";
import { SiteFooter } from "./components/SiteFooter";
import { SiteNavbar } from "./components/SiteNavbar";
import { useHashRoute } from "./lib/router";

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
    <div className="min-h-[60vh] flex items-center justify-center p-8">
      <div className="glass-panel rounded-full px-6 py-3 text-xs font-mono font-semibold text-[var(--text-muted)] flex items-center gap-3">
        <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
        Loading view…
      </div>
    </div>
  );
}

export function App() {
  const [route, navigate] = useHashRoute();
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("safetylens_theme");
    return saved === "light" || saved === "dark" ? saved : "dark";
  });
  const [apiMode, setApiMode] = useState<"api" | "static" | "checking">("checking");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("safetylens_theme", theme);
  }, [theme]);

  useEffect(() => {
    void getApiMode().then(setApiMode);
  }, []);

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <SiteNavbar
        route={route}
        theme={theme}
        apiMode={apiMode}
        onNavigate={navigate}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
      />

      <div className="flex-1 min-w-0">
        <Suspense fallback={<RouteFallback />}>
          {route === "overview" && <OverviewView theme={theme} onNavigate={navigate} />}
          {route === "workbench" && <WorkbenchView theme={theme} />}
          {route === "how-it-works" && <HowItWorksView theme={theme} onNavigate={navigate} />}
          {route === "sandbox" && <SandboxView />}
          {route === "about" && <AboutView theme={theme} />}
        </Suspense>
      </div>

      <SiteFooter onNavigate={navigate} />
    </div>
  );
}

export default App;
