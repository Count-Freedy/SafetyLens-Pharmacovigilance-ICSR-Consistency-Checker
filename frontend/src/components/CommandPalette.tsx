import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, ExternalLink, FileCode2, Search, ShieldCheck, SunMoon, X } from "lucide-react";
import { CHECK_META } from "../data/glossary";
import type { AppRoute } from "../lib/router";
import type { CaseListItem } from "../types";

interface Props {
  open: boolean;
  cases: CaseListItem[];
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
  onOpenCase: (caseId: string) => void;
  onToggleTheme: () => void;
}

interface PaletteEntry {
  id: string;
  group: "Routes" | "Quick Actions" | "Benchmark Cases" | "Consistency Rules";
  label: string;
  sub: string;
  action: () => void;
}

const REPO_URL = "https://github.com/Count-Freedy/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker";

export function CommandPalette({ open, cases, onClose, onNavigate, onOpenCase, onToggleTheme }: Props) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const routes: PaletteEntry[] = [
      { id: "r-overview", group: "Routes", label: "Overview", sub: "Editorial hero, quick-diff preview & benchmarks", action: () => onNavigate("overview") },
      { id: "r-workbench", group: "Routes", label: "3D Workbench", sub: "Risk Universe, Review Queue, Cases & Eval", action: () => onNavigate("workbench") },
      { id: "r-how", group: "Routes", label: "How It Works", sub: "Plain-English toggle, 5-part contract & rule explorer", action: () => onNavigate("how-it-works") },
      { id: "r-sandbox", group: "Routes", label: "Sandbox / Try Live", sub: "Interactive Guided Form & E2B(R3) XML inspector", action: () => onNavigate("sandbox") },
      { id: "r-about", group: "Routes", label: "About / Open Source", sub: "Maintainer hub, MIT license & contributor guide", action: () => onNavigate("about") },
    ];

    const actions: PaletteEntry[] = [
      { id: "a-theme", group: "Quick Actions", label: "Toggle Theme (Obsidian Pro ↔ Editorial Ivory)", sub: "Switch dark / light color mode immediately", action: onToggleTheme },
      { id: "a-xml", group: "Quick Actions", label: "Open Sample ICH E2B(R3) XML Sandbox", sub: "Jump to Sandbox to load & inspect sample XML", action: () => onNavigate("sandbox") },
      { id: "a-gh", group: "Quick Actions", label: "Open GitHub Repository", sub: "Count-Freedy/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker", action: () => window.open(REPO_URL, "_blank", "noopener,noreferrer") },
    ];

    const caseEntries: PaletteEntry[] = cases.map((c) => ({
      id: `case-${c.case_id}`,
      group: "Benchmark Cases",
      label: `${c.case_id} · ${c.product}`,
      sub: `${c.event} · ${c.readiness.status} · Consistency ${c.readiness.consistency_score}/100`,
      action: () => onOpenCase(c.case_id),
    }));

    const ruleEntries: PaletteEntry[] = Object.values(CHECK_META).map((r) => ({
      id: `rule-${r.id}`,
      group: "Consistency Rules",
      label: `${r.id} · ${r.title}`,
      sub: `${r.category} · ${r.e2b}`,
      action: () => onNavigate("how-it-works"),
    }));

    return [...routes, ...actions, ...caseEntries, ...ruleEntries];
  }, [cases, onNavigate, onOpenCase, onToggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.slice(0, 18);
    return entries
      .filter((e) => `${e.group} ${e.label} ${e.sub}`.toLowerCase().includes(q))
      .slice(0, 24);
  }, [entries, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx].action();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIdx, onClose]);

  if (!open) return null;

  const iconFor = (group: PaletteEntry["group"]) => {
    if (group === "Routes") return <ArrowRight className="w-3.5 h-3.5 text-accent-ember" />;
    if (group === "Benchmark Cases") return <FileCode2 className="w-3.5 h-3.5 text-accent-amber" />;
    if (group === "Consistency Rules") return <ShieldCheck className="w-3.5 h-3.5 text-accent-emerald" />;
    return <SunMoon className="w-3.5 h-3.5 text-accent-stone" />;
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4">
      <div
        className="absolute inset-0"
        style={{ background: "var(--surface-backdrop)" }}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative w-full max-w-xl rounded-3xl border border-[var(--border-strong)] shadow-2xl overflow-hidden"
        style={{ background: "var(--surface-card-elevated)" }}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-accent-ember shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to route, case (ICSR-103), rule (C5), or action…"
            className="flex-1 bg-transparent outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)] font-mono">
              No matching routes, cases, or rules.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition ${
                    selected ? "bg-ember-soft border border-[var(--border-strong)]" : "border border-transparent hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0">{iconFor(item.group)}</span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-[var(--text-primary)] truncate">
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-[var(--text-muted)] truncate">{item.sub}</span>
                    </span>
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] shrink-0">
                    {item.group === "Quick Actions" && item.label.includes("GitHub") ? (
                      <ExternalLink className="w-3 h-3" />
                    ) : item.group === "Consistency Rules" ? (
                      <BookOpen className="w-3 h-3" />
                    ) : (
                      item.group.split(" ")[0]
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
          <span>↑↓ Navigate · Enter Select · Esc Close</span>
          <span>No Login · Local Search</span>
        </div>
      </div>
    </div>
  );
}
