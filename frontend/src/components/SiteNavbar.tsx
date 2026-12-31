import { useEffect, useState } from "react";
import { ArrowUpRight, Github, Menu, Moon, Search, Sun, X } from "lucide-react";
import type { AppRoute } from "../lib/router";
import { SafetyLensLogo } from "./SafetyLensLogo";

interface Props {
  route: AppRoute;
  theme: "dark" | "light";
  apiMode: "api" | "static" | "checking";
  onNavigate: (route: AppRoute) => void;
  onToggleTheme: () => void;
  onOpenPalette: () => void;
}

const REPO_URL = "https://github.com/Count-Freedy/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker";

const NAV_LINKS: { id: AppRoute; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "workbench", label: "Workbench" },
  { id: "how-it-works", label: "How It Works" },
  { id: "sandbox", label: "Sandbox" },
  { id: "about", label: "About" },
];

export function SiteNavbar({ route, theme, apiMode, onNavigate, onToggleTheme, onOpenPalette }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [elevated, setElevated] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setElevated(y > 20);
      if (route === "workbench") {
        setHidden(false);
      } else if (y > 160 && y > lastY + 8 && !drawerOpen) {
        setHidden(true);
      } else if (y < lastY - 8 || y < 80) {
        setHidden(false);
      }
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [route, drawerOpen]);

  useEffect(() => {
    setHidden(false);
    setDrawerOpen(false);
  }, [route]);

  const select = (next: AppRoute) => {
    setDrawerOpen(false);
    onNavigate(next);
  };

  const isWorkbench = route === "workbench";

  return (
    <div
      className={
        isWorkbench
          ? "sticky top-0 z-50 w-full border-b transition-colors"
          : `fixed top-0 inset-x-0 z-50 px-3 sm:px-6 pt-3 pb-1 transition-transform duration-300 pointer-events-none ${
              hidden ? "-translate-y-[120%]" : "translate-y-0"
            }`
      }
      style={
        isWorkbench
          ? {
              background: "var(--surface-header)",
              borderColor: "var(--border-sidebar)",
              backdropFilter: "blur(16px)",
            }
          : undefined
      }
    >
      <header
        className={
          isWorkbench
            ? "w-full px-4 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4"
            : `pointer-events-auto mx-auto max-w-5xl rounded-full border transition-all duration-300 px-3 sm:px-4 h-14 flex items-center justify-between gap-2 sm:gap-4 ${
                elevated ? "border-[var(--border-strong)] shadow-xl" : "border-[var(--border-subtle)] shadow-lg"
              }`
        }
        style={isWorkbench ? undefined : { background: "var(--surface-navbar)", backdropFilter: "blur(16px)" }}
      >
        {/* Brand lockup — Aperture Shield */}
        <button
          onClick={() => select("overview")}
          className="flex items-center pl-0.5 pr-2 py-1 rounded-full cursor-pointer shrink-0"
          aria-label="SafetyLens Home"
        >
          <SafetyLensLogo size={32} showWordmark />
        </button>

        {/* Center pill links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-0.5 min-w-0">
          {NAV_LINKS.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => select(item.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  active
                    ? "bg-[var(--surface-hover)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
                }`}
              >
                <span>{item.label}</span>
                {item.id === "sandbox" && apiMode !== "checking" && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${apiMode === "api" ? "bg-emerald-500" : "bg-amber-500"}`}
                    title={apiMode === "api" ? "Live FastAPI connected" : "Static Preview Mode"}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={onOpenPalette}
            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-full border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--surface-inset)] text-[11px] font-mono font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition"
            title="Open Command Palette (Ctrl+K / ⌘K)"
            aria-label="Open Command Palette"
          >
            <Search className="w-3.5 h-3.5 text-accent-ember" />
            <span>⌘K</span>
          </button>

          <button
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--surface-inset)] text-[var(--text-primary)] cursor-pointer transition"
            title={`Switch to ${theme === "dark" ? "Editorial Ivory" : "Obsidian Pro"} theme`}
            aria-label="Toggle color theme"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-accent-amber" />
            ) : (
              <Moon className="w-4 h-4 text-accent-ember" />
            )}
          </button>

          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex w-9 h-9 rounded-full items-center justify-center border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--surface-inset)] text-[var(--text-primary)] transition"
            aria-label="Open SafetyLens on GitHub"
            title="GitHub Repository"
          >
            <Github className="w-4 h-4" />
          </a>

          <button
            onClick={() => select(route === "workbench" ? "sandbox" : "workbench")}
            className="hidden sm:inline-flex items-center gap-1 px-4 h-9 rounded-full btn-ember text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            {route === "workbench" ? "Try Sandbox →" : "Launch Studio"}
            {route !== "workbench" && <ArrowUpRight className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={() => setDrawerOpen((v) => !v)}
            className="md:hidden w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-primary)] cursor-pointer"
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
            aria-expanded={drawerOpen}
          >
            {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Mobile floating dropdown */}
      {drawerOpen && (
        <div
          className={`pointer-events-auto md:hidden ${isWorkbench ? "mx-3 mb-2" : "mx-auto max-w-5xl mt-2"} rounded-3xl border border-[var(--border-subtle)] p-3 space-y-1 shadow-2xl animate-fade-in`}
          style={{ background: "var(--surface-card-elevated)" }}
        >
          {NAV_LINKS.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => select(item.id)}
                className={`w-full text-left px-4 py-2.5 rounded-2xl text-sm font-bold flex items-center justify-between cursor-pointer transition ${
                  active
                    ? "bg-ember-soft border text-accent-ember"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{item.label}</span>
                {item.id === "sandbox" && (
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">
                    {apiMode === "api" ? "LIVE API" : "PREVIEW"}
                  </span>
                )}
              </button>
            );
          })}
          <div className="pt-2 mt-1 border-t border-[var(--border-subtle)] flex items-center gap-2">
            <button
              onClick={() => select(route === "workbench" ? "sandbox" : "workbench")}
              className="flex-1 py-2.5 px-4 rounded-full btn-ember text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              {route === "workbench" ? "Try Sandbox →" : "Launch Studio"}
              {route !== "workbench" && <ArrowUpRight className="w-3.5 h-3.5" />}
            </button>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="py-2.5 px-4 rounded-full border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
            >
              <Github className="w-4 h-4" /> GitHub
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
