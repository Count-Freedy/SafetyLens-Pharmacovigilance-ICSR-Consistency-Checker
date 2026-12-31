import { useState } from "react";
import { ArrowRight, ArrowUpRight, CheckCircle2, FileWarning, ShieldAlert } from "lucide-react";
import type { AppRoute } from "../lib/router";
import { InteractiveDotGrid } from "./InteractiveDotGrid";

interface Props {
  theme: "dark" | "light";
  onNavigate: (route: AppRoute) => void;
}

const MARQUEE_ITEMS = [
  "ICH E2B(R3) XML",
  "15 DETERMINISTIC RULES",
  "~3.35 MS/CASE",
  "0.0% CLEAN FPR",
  "ZERO LLM HALLUCINATIONS",
  "NO LOGIN REQUIRED",
  "100% OFFLINE CORE",
  "MIT LICENSE",
];

interface QuickDiffCase {
  id: string;
  tabLabel: string;
  badge: string;
  status: "HOLD_BEFORE_LOCK" | "READY_TO_LOCK";
  completeness: string;
  consistency: string;
  ruleTag: string;
  structured: { label: string; value: string; conflict?: boolean }[];
  sourceTitle: string;
  sourceQuote: string;
  verdict: string;
}

const QUICK_DIFF_CASES: QuickDiffCase[] = [
  {
    id: "ICSR-101",
    tabLabel: "ICSR-101 · 10× Zero-Drop",
    badge: "HOLD BEFORE LOCK",
    status: "HOLD_BEFORE_LOCK",
    completeness: "0.70",
    consistency: "15 / 100",
    ruleTag: "C1 + C11 · possible_ocr_zero_shift",
    structured: [
      { label: "Product", value: "Product A" },
      { label: "Strength", value: "50 mg", conflict: true },
      { label: "Daily Dose", value: "50 mg (> 20 mg max)", conflict: true },
      { label: "Indication", value: "generalised anxiety disorder" },
    ],
    sourceTitle: "DOC-101 · reporter follow-up letter (p.2)",
    sourceQuote: "“She takes one 5 mg Product A tablet each morning, started 02 Mar 2026.”",
    verdict: "Exact 10× magnitude ratio (50 mg vs 5 mg) flagged for human verification — cascades into C11 label max breach.",
  },
  {
    id: "ICSR-103",
    tabLabel: "ICSR-103 · Seriousness",
    badge: "HOLD BEFORE LOCK",
    status: "HOLD_BEFORE_LOCK",
    completeness: "1.00 (Well Doc.)",
    consistency: "3 / 100",
    ruleTag: "C5 + C6 · CRITICAL",
    structured: [
      { label: "Product / Event", value: "Product C · Angioedema" },
      { label: "Hospitalised Flag", value: "false", conflict: true },
      { label: "Outcome", value: "recovered", conflict: true },
      { label: "Completeness", value: "100% filled" },
    ],
    sourceTitle: "DOC-103 · hospital discharge summary (p.1)",
    sourceQuote: "“Admitted via emergency department with lip swelling and tongue swelling... Discharge 05 Apr 2026: swelling reduced but not fully resolved.”",
    verdict: "Passes every schema completeness check yet hides understated hospitalisation seriousness and an ongoing event.",
  },
  {
    id: "EDGE-UNITS",
    tabLabel: "EDGE-UNITS · Clean Baseline",
    badge: "READY TO LOCK",
    status: "READY_TO_LOCK",
    completeness: "0.70",
    consistency: "100 / 100",
    ruleTag: "0 False Alarms · Decimal Math",
    structured: [
      { label: "Strength", value: "0.5 mg" },
      { label: "Daily Dose", value: "1 mg (twice daily)" },
      { label: "Unit Normalization", value: "500 µg == 0.5 mg" },
      { label: "Triggered Rules", value: "None" },
    ],
    sourceTitle: "Hard-negative guardrail verification",
    sourceQuote: "“Patient took 500 µg (500 mcg) twice daily, totalling 1000 mcg per day.”",
    verdict: "Exact Decimal conversion recognizes Unicode µg / mcg equivalence cleanly — zero noisy alerts raised.",
  },
];

const CAPABILITIES = [
  {
    num: "01",
    title: "Exact Decimal Unit & Math Parsing",
    desc: "Normalizes g, mg, mcg, µg, and μg with Python Decimal precision — catching 10× zero-drop errors without binary float drift.",
    meta: "C1 · C3 · C4",
  },
  {
    num: "02",
    title: "ConText Negation & History Scope",
    desc: "Lightweight clinical scoping skips negated or historical mentions like “no hospitalisation” or “prior admission in 2019”.",
    meta: "C5 · C6 · C8",
  },
  {
    num: "03",
    title: "Native ICH E2B(R3) XML & Follow-Ups",
    desc: "Ingests standard E2B(R3)-tagged XML directly, maps UCUM dosing intervals, and catches partial follow-up propagation.",
    meta: "C10 · C12 · C13",
  },
  {
    num: "04",
    title: "Five-Part Human-in-the-Loop Contract",
    desc: "Every alert separates finding, rationale, verbatim evidence quote, uncertainty, and reviewer question — never auto-editing data.",
    meta: "READ-ONLY · HITL",
  },
];

export function OverviewView({ theme, onNavigate }: Props) {
  const [selectedDiff, setSelectedDiff] = useState(0);
  const current = QUICK_DIFF_CASES[selectedDiff];

  return (
    <div className="relative w-full overflow-x-clip">
      <InteractiveDotGrid theme={theme} />

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-8 space-y-20 sm:space-y-24">
        {/* Chapter 1 — Editorial Hero */}
        <section className="relative py-8 sm:py-14 editorial-grid-lines rounded-[2rem] border border-[var(--border-subtle)] px-6 sm:px-12 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl opacity-80"
            style={{ background: "radial-gradient(circle, var(--accent-brand-glow) 0%, transparent 70%)" }}
          />

          <div className="relative max-w-3xl space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-ember-soft border text-accent-ember font-bold tracking-[0.1em]">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse-slow" />
                Open Source · v1.0 · No Login Required
              </span>
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-[4.25rem] font-extrabold text-[var(--text-primary)] leading-[1.03] tracking-[-0.035em] break-words">
              100% complete
              <br />
              does <span className="text-accent-ember">not</span> mean
              <br />
              consistent.
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-xl leading-relaxed">
              SafetyLens inspects every structured field alongside clinical narratives, discharge summaries, follow-ups, and reference labels — catching hidden contradictions before a case is locked.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => onNavigate("workbench")}
                className="px-6 py-3.5 rounded-full btn-contrast text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                Launch 3D Workbench <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate("sandbox")}
                className="px-6 py-3.5 rounded-full border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--text-primary)] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition"
              >
                Try Live Sandbox <ArrowRight className="w-4 h-4 text-accent-ember" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 text-[11px] font-mono text-[var(--text-muted)]">
              <span>No Login · Free &amp; Open Source · Offline Core</span>
              <span className="hidden sm:inline text-[var(--border-subtle)]">|</span>
              <button
                onClick={() => onNavigate("how-it-works")}
                className="text-accent-ember hover:underline font-semibold cursor-pointer"
              >
                60-Second Plain-English Tour →
              </button>
            </div>
          </div>
        </section>

        {/* Capability Marquee Strip */}
        <section
          aria-label="Key capabilities"
          className="marquee-wrap overflow-hidden border-y border-[var(--border-subtle)] py-4 -mx-5 sm:-mx-8 px-5 sm:px-8"
          style={{ background: "var(--bg-secondary)" }}
        >
          <div className="marquee-track flex items-center gap-8 text-xs font-mono uppercase tracking-[0.16em] text-[var(--text-secondary)]">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span key={`${item}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
                <span>{item}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500/80 shrink-0" />
              </span>
            ))}
          </div>
        </section>

        {/* Interactive Quick-Diff Preview Card */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-ember">
                Live Case Diff Preview
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
                See what schema validation misses.
              </h2>
            </div>
            <button
              onClick={() => onNavigate("workbench")}
              className="text-xs font-mono font-bold text-accent-ember hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Inspect all 25 benchmark cases <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="glass-panel rounded-3xl p-5 sm:p-7 space-y-6 overflow-hidden">
            {/* Case selector pills */}
            <div className="flex flex-wrap gap-2">
              {QUICK_DIFF_CASES.map((c, idx) => {
                const active = selectedDiff === idx;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedDiff(idx)}
                    className={`px-3.5 py-2 rounded-full text-xs font-mono font-bold border transition cursor-pointer ${
                      active
                        ? "btn-ember border-transparent"
                        : "bg-[var(--surface-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {c.tabLabel}
                  </button>
                );
              })}
            </div>

            {/* Side-by-side comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
              <div className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-5 space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Structured Database Record
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                    Completeness: <strong className="text-[var(--text-primary)]">{current.completeness}</strong>
                  </span>
                </div>
                <dl className="space-y-2.5">
                  {current.structured.map((row) => (
                    <div
                      key={row.label}
                      className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-xs ${
                        row.conflict
                          ? "bg-rose-500/10 border-rose-500/35"
                          : "border-[var(--border-subtle)] bg-[var(--surface-card)]"
                      }`}
                    >
                      <dt className="text-[var(--text-muted)] font-medium shrink-0">{row.label}</dt>
                      <dd
                        className={`font-mono font-bold text-right break-words min-w-0 ${
                          row.conflict ? "text-accent-rose" : "text-[var(--text-primary)]"
                        }`}
                      >
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4 min-w-0">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent-ember">
                      {current.sourceTitle}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                        current.status === "HOLD_BEFORE_LOCK"
                          ? "bg-rose-500/12 border-rose-500/40 text-accent-rose"
                          : "bg-emerald-500/12 border-emerald-500/40 text-accent-emerald"
                      }`}
                    >
                      {current.status === "HOLD_BEFORE_LOCK" ? (
                        <ShieldAlert className="w-3 h-3" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3" />
                      )}
                      {current.badge}
                    </span>
                  </div>

                  <blockquote className="rounded-xl border-l-2 border-l-orange-500 bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] italic break-words">
                    {current.sourceQuote}
                  </blockquote>
                </div>

                <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-[var(--text-muted)] inline-flex items-center gap-1.5">
                      <FileWarning className="w-3.5 h-3.5 text-accent-ember" /> {current.ruleTag}
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      Consistency: <strong className={current.status === "HOLD_BEFORE_LOCK" ? "text-accent-rose" : "text-accent-emerald"}>{current.consistency}</strong>
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{current.verdict}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Numbered Editorial Capability Cards (01–04) */}
        <section className="space-y-6">
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-ember">
              Engineering Architecture
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
              Built for auditability, not black-box guesses.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.num}
                className="glass-panel glass-panel-hover rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5 min-w-0"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-2xl font-extrabold text-accent-ember tracking-tight">
                    {cap.num}
                  </span>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                    {cap.meta}
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)] break-words">
                    {cap.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{cap.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Verified Benchmarks Strip */}
        <section className="glass-panel rounded-3xl p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-emerald">
                Measured Benchmarks
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
                Honest metrics — including OCR blind spots.
              </h2>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)]">25 synthetic cases · 65 pytest checks</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: "Mean Latency", val: "3.35 ms", sub: "~299 cases/sec", tone: "text-accent-ember" },
              { label: "Clean / Hard-Neg FPR", val: "0.0%", sub: "0 / 9 false alarms", tone: "text-accent-emerald" },
              { label: "Spelling & Paraphrase F1", val: "1.000", sub: "UK/US · q12h · ALL CAPS", tone: "text-[var(--text-primary)]" },
              { label: "OCR Noise F1", val: "0.971", sub: "Honest drop on 5 mq / 5O mg", tone: "text-accent-amber" },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-4 min-w-0">
                <div className="text-[11px] font-mono text-[var(--text-muted)]">{m.label}</div>
                <div className={`text-2xl sm:text-3xl font-extrabold font-mono mt-1 ${m.tone}`}>{m.val}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">{m.sub}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA Card — Overflow-Safe Layout */}
        <section className="glass-panel rounded-3xl p-7 sm:p-12 text-center space-y-5 overflow-hidden relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -bottom-24 mx-auto h-52 max-w-2xl rounded-full blur-3xl opacity-70"
            style={{ background: "radial-gradient(circle, var(--accent-brand-glow) 0%, transparent 70%)" }}
          />
          <div className="relative mx-auto max-w-2xl space-y-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-accent-ember font-bold">
              Free · Open Source · No Account Needed
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)] leading-tight break-words">
              Explore the 3D Studio or test a case live.
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed">
              Spin the interactive 3D Case Risk Universe, inspect side-by-side evidence dossiers, or tweak dose fields right in your browser.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                onClick={() => onNavigate("workbench")}
                className="px-6 py-3 rounded-full btn-ember text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
              >
                Enter 3D Workbench <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate("sandbox")}
                className="px-6 py-3 rounded-full border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--text-primary)] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition"
              >
                Open Sandbox <ArrowRight className="w-4 h-4 text-accent-ember" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
