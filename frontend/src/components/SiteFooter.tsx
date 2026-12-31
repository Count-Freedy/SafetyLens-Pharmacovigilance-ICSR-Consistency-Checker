import { useState } from "react";
import { BookOpen, Check, Copy, ExternalLink, Github, ShieldAlert, Terminal } from "lucide-react";
import type { AppRoute } from "../lib/router";

interface Props {
  onNavigate: (route: AppRoute) => void;
}

const REPO_URL = "https://github.com/Count-Freedy/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker";

export function SiteFooter({ onNavigate }: Props) {
  const [copied, setCopied] = useState(false);

  const copyInstall = () => {
    navigator.clipboard?.writeText("pip install .").then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <footer
      className="no-print relative z-10 border-t border-[var(--border-subtle)] mt-14 overflow-x-clip"
      style={{ background: "var(--bg-secondary)" }}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 space-y-9">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          {/* Column 1: Brand & Non-GxP Notice */}
          <div className="lg:col-span-4 space-y-3 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0" />
              <span className="font-extrabold text-[var(--text-primary)] tracking-tight text-base">
                SafetyLens
              </span>
              <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full border border-[var(--border-subtle)] text-[var(--text-muted)]">
                MIT · Offline Core
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Deterministic, zero-login pre-lock consistency engine for Individual Case Safety Reports (ICSRs). Read-only, explainable, and built to keep qualified human reviewers in control.
            </p>
            <div className="inline-flex items-start gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-accent-amber-soft">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-accent-amber" />
              <span>
                <strong>Non-GxP Notice:</strong> Open-source prototype using 100% synthetic data. Not validated for real patient data or regulatory submissions.
              </span>
            </div>
          </div>

          {/* Column 2: Explore */}
          <div className="lg:col-span-2 space-y-2.5">
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-accent-ember">Explore</div>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li><button onClick={() => onNavigate("overview")} className="hover:text-accent-ember cursor-pointer transition">Overview</button></li>
              <li><button onClick={() => onNavigate("workbench")} className="hover:text-accent-ember cursor-pointer transition">3D Workbench</button></li>
              <li><button onClick={() => onNavigate("how-it-works")} className="hover:text-accent-ember cursor-pointer transition">How It Works</button></li>
              <li><button onClick={() => onNavigate("sandbox")} className="hover:text-accent-ember cursor-pointer transition">Sandbox / Try Live</button></li>
              <li><button onClick={() => onNavigate("about")} className="hover:text-accent-ember cursor-pointer transition">About / Open Source</button></li>
            </ul>
          </div>

          {/* Column 3: Documentation */}
          <div className="lg:col-span-3 space-y-2.5">
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-accent-ember" /> Documentation
            </div>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li>
                <a href={`${REPO_URL}/blob/main/docs/PLAIN_ENGLISH_GUIDE.md`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent-ember transition">
                  Plain-English Guide <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </li>
              <li>
                <a href={`${REPO_URL}/blob/main/docs/PROBLEM_AND_SOLUTION.md`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent-ember transition">
                  Problem &amp; Solution <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </li>
              <li>
                <a href={`${REPO_URL}/blob/main/docs/TEST_CASES_CATALOG.md`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent-ember transition">
                  Test Cases Catalog <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </li>
              <li>
                <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent-ember transition">
                  GitHub Issues <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </li>
              <li>
                <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent-ember transition">
                  MIT License <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Open Source & Quickstart */}
          <div className="lg:col-span-3 space-y-3 min-w-0">
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)] flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-accent-ember" /> Open Source &amp; Quickstart
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              v1.0.0 · Zero Login · Offline Core
            </div>
            <button
              onClick={copyInstall}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] font-mono text-xs text-[var(--text-primary)] cursor-pointer transition"
              title="Copy CLI install command"
            >
              <span>$ pip install .</span>
              {copied ? <Check className="w-3.5 h-3.5 text-accent-emerald shrink-0" /> : <Copy className="w-3.5 h-3.5 text-accent-ember shrink-0" />}
            </button>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li>
                <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent-ember transition">
                  Contributing <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </li>
              <li>
                <a href={`${REPO_URL}/blob/main/CHANGELOG.md`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent-ember transition">
                  Changelog <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </li>
              <li>
                <a href={`${REPO_URL}/blob/main/docs/ARCHITECTURE.md`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent-ember transition">
                  Architecture <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[var(--text-muted)]">
          <span>© 2026 Count Freedy (@Count-Freedy) · MIT License</span>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-accent-ember font-semibold transition"
          >
            <Github className="w-3.5 h-3.5" /> Count-Freedy/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker
          </a>
        </div>
      </div>
    </footer>
  );
}
