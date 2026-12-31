import { ArrowUpRight, Code2, ExternalLink, Github, GitPullRequest, Scale, ShieldCheck, Wrench } from "lucide-react";
import { InteractiveDotGrid } from "./InteractiveDotGrid";

interface Props {
  theme: "dark" | "light";
}

const PROFILE_URL = "https://github.com/Count-Freedy";
const REPO_URL = "https://github.com/Count-Freedy/SafetyLens-Pharmacovigilance-ICSR-Consistency-Checker";

const CONTRIB_AREAS = [
  {
    num: "01",
    title: "New Synthetic Edge Cases",
    desc: "Author realistic synthetic JSON/XML test pairs covering rare temporal clauses, multi-drug confusion, or tricky clean hard negatives.",
    href: `${REPO_URL}/blob/main/CONTRIBUTING.md`,
    cta: "Read guidelines",
  },
  {
    num: "02",
    title: "OCR & Unit Heuristics",
    desc: "Improve safe detection of noisy scanned text (like 5 mq / 5O mg) while preserving our 0.0% false-positive rate on clean baselines.",
    href: `${REPO_URL}/issues`,
    cta: "Browse issues",
  },
  {
    num: "03",
    title: "ICH E2B(R3) Mappings",
    desc: "Expand UCUM interval rules, additional E2B(R3) tags, or jurisdiction-aware reference label schemas inside safetylens/e2b_loader.py.",
    href: `${REPO_URL}/pulls`,
    cta: "Open a PR",
  },
  {
    num: "04",
    title: "3D Studio & Accessibility",
    desc: "Refine WebGL visualizations, keyboard navigation, screen-reader labels, and light/dark contrast across desktop and mobile viewports.",
    href: `${REPO_URL}/issues`,
    cta: "Suggest UI polish",
  },
];

export function AboutView({ theme }: Props) {
  return (
    <div className="relative w-full overflow-x-clip">
      <InteractiveDotGrid theme={theme} />

      <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 pt-24 sm:pt-28 pb-12 space-y-10 animate-fade-in">
        {/* Maintainer Card — Minimal Geometric CF Emblem (No real name, no headshot) */}
        <section className="glass-panel rounded-3xl p-7 sm:p-9 flex flex-col sm:flex-row items-center sm:items-start gap-7 overflow-hidden relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full blur-3xl opacity-65"
            style={{ background: "radial-gradient(circle, var(--accent-brand-glow) 0%, transparent 70%)" }}
          />

          <div
            className="relative w-24 h-24 shrink-0 rounded-3xl bg-[#131211] border border-orange-500/40 flex items-center justify-center shadow-xl"
            aria-hidden="true"
          >
            <svg viewBox="0 0 80 80" className="w-16 h-16">
              <polygon points="40,8 68,24 68,56 40,72 12,56 12,24" fill="none" stroke="#f97316" strokeWidth="2.5" strokeOpacity="0.85" />
              <text
                x="40"
                y="47"
                textAnchor="middle"
                fill="#fafafa"
                fontSize="24"
                fontWeight="800"
                fontFamily="Inter, system-ui, sans-serif"
                letterSpacing="-0.5"
              >
                CF
              </text>
            </svg>
          </div>

          <div className="relative space-y-3 text-center sm:text-left min-w-0">
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-ember">
                Open-Source Project &amp; Maintainer Hub
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-[-0.03em] mt-1">
                Count Freedy
              </h1>
              <a
                href={PROFILE_URL}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-mono font-semibold text-accent-ember hover:underline inline-flex items-center gap-1 mt-0.5"
              >
                @Count-Freedy <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              SafetyLens explores how far a transparent, offline, zero-hallucination Python rule engine paired with a fast, interactive 3D React/WebGL workbench can go for pre-lock pharmacovigilance quality review. Free to use, fork, and self-host — no accounts or API keys required.
            </p>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2.5 pt-1">
              <a
                href={PROFILE_URL}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-full btn-ember text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Github className="w-4 h-4" /> GitHub Profile
              </a>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-full bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 transition"
              >
                <Code2 className="w-4 h-4 text-accent-ember" /> Source Repository
              </a>
            </div>
          </div>
        </section>

        {/* Open Source — Contributors Welcome */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-ember inline-flex items-center gap-1.5">
                <GitPullRequest className="w-3.5 h-3.5" /> Open Source · Contributors Welcome
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
                Four ways to help improve SafetyLens
              </h2>
            </div>
            <a
              href={`${REPO_URL}/pulls`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono font-bold text-accent-ember hover:underline inline-flex items-center gap-1"
            >
              View Pull Requests <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CONTRIB_AREAS.map((area) => (
              <a
                key={area.num}
                href={area.href}
                target="_blank"
                rel="noreferrer"
                className="glass-panel glass-panel-hover rounded-3xl p-6 flex flex-col justify-between gap-4 group min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xl font-extrabold text-accent-ember">{area.num}</span>
                  <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-accent-ember transition" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-extrabold text-base text-[var(--text-primary)]">{area.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{area.desc}</p>
                </div>
                <span className="text-xs font-mono font-bold text-accent-ember">{area.cta} →</span>
              </a>
            ))}
          </div>
        </section>

        {/* Principles & License */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-panel rounded-2xl p-6 space-y-2.5">
            <ShieldCheck className="w-6 h-6 text-accent-ember" />
            <h3 className="font-extrabold text-[var(--text-primary)]">Deterministic &amp; Offline</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              No hidden cloud dependencies, no LLM hallucinations in arithmetic or negation checks, and zero autonomous edits to case data.
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-6 space-y-2.5">
            <Scale className="w-6 h-6 text-accent-emerald" />
            <h3 className="font-extrabold text-[var(--text-primary)]">MIT License</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Permissively licensed under MIT — study the parsers, self-host the stack, or adapt the ruleset freely for research and prototyping.
            </p>
            <a
              href={`${REPO_URL}/blob/main/LICENSE`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-accent-ember hover:underline inline-flex items-center gap-1"
            >
              Read LICENSE <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="glass-panel rounded-2xl p-6 space-y-2.5">
            <Wrench className="w-6 h-6 text-accent-amber" />
            <h3 className="font-extrabold text-[var(--text-primary)]">Clean-Baseline Standard</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Every new rule ships with zero-finding clean baseline tests and transparent documentation in the test catalog.
            </p>
            <a
              href={`${REPO_URL}/blob/main/CONTRIBUTING.md`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-accent-ember hover:underline inline-flex items-center gap-1"
            >
              Read CONTRIBUTING.md <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
