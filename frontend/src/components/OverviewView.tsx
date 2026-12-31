import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { ArrowRight, ArrowUpRight, CheckCircle2, FileWarning, ShieldAlert } from "lucide-react";
import type { AppRoute } from "../lib/router";
import { prefersReducedMotion } from "../lib/threeUtils";
import { MiniRiskBeacon3D } from "./MiniRiskBeacon3D";
import { OverviewStoryCanvas } from "./OverviewStoryCanvas";

gsap.registerPlugin(ScrollTrigger, useGSAP);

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

const HERO_SIGNALS = [
  {
    caseId: "ICSR-103",
    rule: "C5 · CRITICAL",
    structured: "hospitalised: false",
    source: "“hospitalised for 2 days”",
    completeness: "1.00",
    consistency: "3 / 100",
    status: "HOLD_BEFORE_LOCK" as const,
  },
  {
    caseId: "ICSR-101",
    rule: "C1 · 10× SHIFT",
    structured: "strength: 50 mg",
    source: "“one 5 mg tablet”",
    completeness: "0.70",
    consistency: "15 / 100",
    status: "HOLD_BEFORE_LOCK" as const,
  },
  {
    caseId: "ICSR-110",
    rule: "C12 · FOLLOW-UP",
    structured: "v2: 1 of 4 facts applied",
    source: "“stop date + dose + conmed”",
    completeness: "1.00",
    consistency: "20 / 100",
    status: "HOLD_BEFORE_LOCK" as const,
  },
  {
    caseId: "EDGE-UNITS",
    rule: "DECIMAL · CLEAN",
    structured: "daily_dose: 1 mg",
    source: "“500 µg twice daily”",
    completeness: "0.70",
    consistency: "100 / 100",
    status: "READY_TO_LOCK" as const,
  },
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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollProgressRef = useRef(0);
  const [selectedDiff, setSelectedDiff] = useState(0);
  const [signalIdx, setSignalIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const current = QUICK_DIFF_CASES[selectedDiff];
  const signal = HERO_SIGNALS[signalIdx];

  // Lenis smooth scrolling — created ONLY on #/ and fully destroyed on unmount
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.2,
    });
    const onLenisScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onLenisScroll);

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.off("scroll", onLenisScroll);
      lenis.destroy();
    };
  }, []);

  // Single GSAP ScrollTrigger timeline driving the fixed 3D sculpture + chapter reveals
  useGSAP(
    () => {
      if (prefersReducedMotion()) {
        scrollProgressRef.current = 0;
        return;
      }

      const driver = { p: 0 };
      gsap.to(driver, {
        p: 1,
        ease: "none",
        scrollTrigger: {
          trigger: rootRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.6,
          onUpdate: () => {
            scrollProgressRef.current = driver.p;
          },
        },
      });

      gsap.utils.toArray<HTMLElement>("[data-story-reveal]").forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.75,
          ease: "power2.out",
          scrollTrigger: {
            trigger: el,
            start: "top 84%",
            once: true,
          },
        });
      });
    },
    { scope: rootRef }
  );

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const id = window.setInterval(() => {
      setSignalIdx((i) => (i + 1) % HERO_SIGNALS.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, []);

  const handleCardMove = (e: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 7, ry: px * 9 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  return (
    <div ref={rootRef} className="relative w-full overflow-x-clip">
      <OverviewStoryCanvas theme={theme} scrollProgressRef={scrollProgressRef} />

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 pt-24 sm:pt-28 pb-12 space-y-24 sm:space-y-32">
        {/* Chapter 1 — Balanced 12-Col Editorial Hero */}
        <section className="relative py-8 sm:py-14 px-6 sm:px-10 lg:px-12 rounded-[2rem] border border-[var(--border-subtle)] backdrop-blur-md overflow-hidden" style={{ background: theme === "dark" ? "rgba(9,9,11,0.52)" : "rgba(248,246,241,0.68)" }}>
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-6 min-w-0">
              <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em]">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-ember-soft border text-accent-ember font-bold tracking-[0.1em]">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse-slow" />
                  Open Source · No Login Required
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[4rem] font-extrabold text-[var(--text-primary)] leading-[1.03] tracking-[-0.035em] break-words">
                100% complete
                <br />
                does <span className="text-accent-ember">not</span> mean
                <br />
                consistent.
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-xl leading-relaxed">
                SafetyLens inspects every structured field alongside clinical narratives, discharge summaries, follow-ups, and reference labels — catching hidden contradictions before a case is locked.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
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

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[11px] font-mono text-[var(--text-muted)]">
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

            {/* Right — Live 3D/HUD Signal Ticker */}
            <div className="lg:col-span-5 min-w-0">
              <div
                onMouseMove={handleCardMove}
                onMouseLeave={resetTilt}
                className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4 border border-[var(--border-strong)] transition-transform duration-200 ease-out"
                style={{
                  transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  boxShadow: "0 20px 50px -22px var(--accent-brand-glow)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-widest text-accent-ember">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                    Live Signal Ticker
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                    {signal.caseId}
                  </span>
                </div>

                <div className="flex items-center gap-4 rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-3.5">
                  <MiniRiskBeacon3D status={signal.status} theme={theme} />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                        signal.status === "HOLD_BEFORE_LOCK"
                          ? "bg-rose-500/12 border-rose-500/40 text-accent-rose"
                          : "bg-emerald-500/12 border-emerald-500/40 text-accent-emerald"
                      }`}
                    >
                      {signal.rule}
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">Complete</div>
                        <div className="text-lg font-extrabold font-mono text-[var(--text-primary)] leading-tight">
                          {signal.completeness}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">Consistent</div>
                        <div
                          className={`text-lg font-extrabold font-mono leading-tight ${
                            signal.status === "HOLD_BEFORE_LOCK" ? "text-accent-rose" : "text-accent-emerald"
                          }`}
                        >
                          {signal.consistency}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)] shrink-0">DB Field</span>
                    <span
                      className={`font-bold truncate ${
                        signal.status === "HOLD_BEFORE_LOCK" ? "text-accent-rose" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {signal.structured}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-ember-soft border">
                    <span className="text-accent-ember shrink-0">Source</span>
                    <span className="text-[var(--text-primary)] font-semibold truncate">{signal.source}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1.5">
                    {HERO_SIGNALS.map((s, i) => (
                      <button
                        key={s.caseId}
                        onClick={() => setSignalIdx(i)}
                        aria-label={`Preview ${s.caseId}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          signalIdx === i ? "w-6 bg-orange-500" : "w-1.5 bg-[var(--surface-track)] hover:bg-orange-500/50"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">Benchmark mean: 3.35 ms/case</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Continuous Non-Stopping Capability Marquee */}
        <section
          aria-label="Key capabilities"
          className="marquee-mask overflow-hidden border-y py-4 -mx-5 sm:-mx-8 px-5 sm:px-8 backdrop-blur-sm"
          style={{
            background: theme === "dark" ? "rgba(13,12,11,0.78)" : "rgba(242,239,232,0.86)",
            borderColor: theme === "light" ? "#dfd9cc" : "var(--border-subtle)",
          }}
        >
          <div className="marquee-track flex items-center gap-8 text-xs font-mono font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span key={`${item}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
                <span>{item}</span>
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: theme === "light" ? "#c2410c" : "#f97316" }}
                />
              </span>
            ))}
          </div>
        </section>

        {/* Chapter 2 — Live Case Diff Preview (3D Planes Separate Behind) */}
        <section data-story-reveal className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-ember">
                01 · The Hidden Defect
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
                      Consistency:{" "}
                      <strong className={current.status === "HOLD_BEFORE_LOCK" ? "text-accent-rose" : "text-accent-emerald"}>
                        {current.consistency}
                      </strong>
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{current.verdict}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Chapter 3 — Numbered Editorial Capability Cards (3D Nodes Align Into Pipeline) */}
        <section data-story-reveal className="space-y-6">
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-ember">
              02 · Deterministic Pipeline (C1–C15)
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

        {/* Chapter 4 — Verified Benchmarks Strip */}
        <section data-story-reveal className="glass-panel rounded-3xl p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-accent-emerald">
                03 · Benchmarks &amp; Stress Proof
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
                Honest metrics — including OCR blind spots.
              </h2>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)]">25 synthetic cases · 65 pytest checks</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: "Benchmark mean (50 runs)", val: "3.35 ms", sub: "~299 cases/sec", tone: "text-accent-ember" },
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

        {/* Chapter 5 — Bottom CTA Card */}
        <section data-story-reveal className="glass-panel rounded-3xl p-7 sm:p-12 text-center space-y-5 overflow-hidden relative">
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
