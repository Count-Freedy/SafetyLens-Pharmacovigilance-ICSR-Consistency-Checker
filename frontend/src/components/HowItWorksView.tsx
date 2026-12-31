import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, CheckCircle2, Code2, Search, ShieldAlert } from "lucide-react";
import { CHECK_META } from "../data/glossary";
import type { AppRoute } from "../lib/router";
import { InteractiveDotGrid } from "./InteractiveDotGrid";

interface Props {
  theme: "dark" | "light";
  onNavigate: (route: AppRoute) => void;
}

const FIVE_PARTS = [
  { n: 1, title: "What was found", plain: "The exact field mismatch between the form and the written note.", tech: "Normalized field delta extracted via Decimal unit/date/frequency parsers." },
  { n: 2, title: "Why it was flagged", plain: "Why normal software missed it and why it affects safety.", tech: "Regulatory/safety rationale (e.g., E.i.3.2c expedited reporting impact)." },
  { n: 3, title: "Where the evidence is", plain: "Exact document name, version, page, and quoted line.", tech: "Immutable EvidenceSpan records carrying doc_id, page, version, and verbatim quote." },
  { n: 4, title: "What remains uncertain", plain: "Other possibilities — maybe the letter itself had a typo!", tech: "Uncertainty tags: possible_ocr_zero_shift, possible_digit_transposition, ambiguous_dmy_mdy." },
  { n: 5, title: "Question for the reviewer", plain: "A calm yes/no question for a qualified person to verify.", tech: "Read-only prompt — zero database writes, zero autonomous field mutation." },
];

export function HowItWorksView({ theme, onNavigate }: Props) {
  const [audience, setAudience] = useState<"plain" | "tech">("plain");
  const [demoMismatch, setDemoMismatch] = useState(true);
  const [activePart, setActivePart] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const rules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(CHECK_META).filter((r) => {
      if (category !== "All" && r.category !== category) return false;
      if (!q) return true;
      return `${r.id} ${r.title} ${r.category} ${r.e2b} ${r.plainEnglish} ${r.example}`.toLowerCase().includes(q);
    });
  }, [query, category]);

  return (
    <div className="relative w-full overflow-x-clip">
      <InteractiveDotGrid theme={theme} />

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 pt-24 sm:pt-28 pb-10 space-y-8 animate-fade-in">
        {/* Header + Audience Toggle */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl min-w-0">
            <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-ember inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" /> Interactive Guide
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
              How SafetyLens Works
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {audience === "plain"
                ? "Think of it like a careful proofreader who reads both the checklist form and the doctor’s letter before anything gets locked."
                : "Deterministic rule engine mapping ICH E2B(R3) structured fields against free-text narratives, sources, follow-ups, labels, and peers."}
            </p>
          </div>

          <div className="flex items-center gap-1 bg-[var(--surface-inset)] p-1 rounded-full border border-[var(--border-subtle)] shrink-0">
            <button
              onClick={() => setAudience("plain")}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition flex items-center gap-1.5 ${
                audience === "plain" ? "btn-ember" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Plain English
            </button>
            <button
              onClick={() => setAudience("tech")}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition flex items-center gap-1.5 ${
                audience === "tech" ? "btn-contrast" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" /> Technical E2B(R3)
            </button>
          </div>
        </div>

        {/* Interactive Completeness vs Consistency Demo */}
        <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Interactive Demo: Completeness vs. Consistency
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Toggle the structured field below and watch how schema validation stays fooled while SafetyLens responds immediately.
              </p>
            </div>
            <button
              onClick={() => setDemoMismatch((v) => !v)}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer border transition ${
                demoMismatch
                  ? "bg-rose-500/12 border-rose-500/40 text-accent-rose hover:bg-rose-500/20"
                  : "bg-emerald-500/12 border-emerald-500/40 text-accent-emerald hover:bg-emerald-500/20"
              }`}
            >
              {demoMismatch ? "Fix Form Value (50 mg → 5 mg)" : "Plant 10× Typo (5 mg → 50 mg)"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-4 space-y-2 min-w-0">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent-ember">Checklist Form</div>
              <div className="text-sm font-mono text-[var(--text-primary)]">
                Strength:{" "}
                <strong className={demoMismatch ? "text-accent-rose" : "text-accent-emerald"}>
                  {demoMismatch ? "50 mg" : "5 mg"}
                </strong>
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                Doctor&apos;s Note: <em>&ldquo;one 5 mg Product A tablet each morning&rdquo;</em>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-4 space-y-1 min-w-0">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Standard Schema Check
              </div>
              <div className="text-xl font-extrabold text-accent-emerald flex items-center gap-1.5">
                <CheckCircle2 className="w-5 h-5 shrink-0" /> 100% Complete
              </div>
              <div className="text-xs text-[var(--text-muted)]">Both &ldquo;50 mg&rdquo; and &ldquo;5 mg&rdquo; are valid numbers.</div>
            </div>

            <div
              className={`rounded-2xl border p-4 space-y-1 min-w-0 ${
                demoMismatch ? "bg-rose-500/10 border-rose-500/40" : "bg-emerald-500/10 border-emerald-500/35"
              }`}
            >
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)]">
                SafetyLens Gate
              </div>
              {demoMismatch ? (
                <>
                  <div className="text-xl font-extrabold text-accent-rose flex items-center gap-1.5">
                    <ShieldAlert className="w-5 h-5 shrink-0" /> Hold Before Lock
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Flags <code>C1</code> (10× zero-drop hypothesis).
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xl font-extrabold text-accent-emerald flex items-center gap-1.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0" /> Ready to Lock
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">Form and source letter match cleanly.</div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Interactive 5-Part Contract Stepper */}
        <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
              The Five-Part Finding Contract
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Click any step to see how SafetyLens communicates without accusing or auto-editing.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {FIVE_PARTS.map((p, i) => (
              <button
                key={p.n}
                onClick={() => setActivePart(i)}
                className={`rounded-2xl p-3 border text-left transition cursor-pointer ${
                  activePart === i
                    ? "bg-ember-soft border text-[var(--text-primary)]"
                    : "bg-[var(--surface-inset)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="text-[10px] font-mono font-bold text-accent-ember">0{p.n}</div>
                <div className="text-xs font-bold mt-0.5 leading-snug">{p.title}</div>
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-5 space-y-1.5">
            <div className="text-xs font-mono font-bold text-accent-ember">
              Part {FIVE_PARTS[activePart].n} · {FIVE_PARTS[activePart].title}
            </div>
            <p className="text-sm text-[var(--text-primary)] font-medium leading-relaxed">
              {audience === "plain" ? FIVE_PARTS[activePart].plain : FIVE_PARTS[activePart].tech}
            </p>
          </div>
        </section>

        {/* Searchable C1–C15 Rule Explorer */}
        <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Rule Explorer (C1–C15)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Search every deterministic rule by keyword, symptom, or ICH E2B(R3) field.
              </p>
            </div>
            <button
              onClick={() => onNavigate("sandbox")}
              className="px-4 py-2 rounded-full btn-ember text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Try Rules Live <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search C1–C15 (e.g., dose, hospitalisation, E.i.4, duplicate)…"
                className="w-full pl-9 pr-3 py-2 rounded-full bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--border-strong)]"
              />
            </div>
            {["All", "Dosing", "Timeline", "Seriousness", "Coding", "Traceability", "Cross-Case"].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition ${
                  category === cat
                    ? "btn-contrast border-transparent"
                    : "bg-[var(--surface-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {rules.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition p-4 space-y-2 flex flex-col min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-extrabold text-sm text-accent-ember">{r.id}</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--surface-hover)] text-[var(--text-secondary)]">
                    {r.category}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-[var(--text-primary)]">{r.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed flex-1">
                  {audience === "plain" ? r.plainEnglish : r.whyItMatters}
                </p>
                <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] space-y-0.5">
                  {audience === "tech" && <div className="font-mono text-accent-ember">E2B(R3): {r.e2b}</div>}
                  <div className="text-[var(--text-muted)] italic break-words">{r.example}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
