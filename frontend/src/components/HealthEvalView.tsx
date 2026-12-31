import { useState } from "react";
import { Activity, AlertTriangle, FlaskConical, Play, ShieldCheck } from "lucide-react";
import { api } from "../api";
import { CHECK_META, METRIC_META } from "../data/glossary";
import type { CheckEvalRow, RuleHealthRow, StressTestData } from "../types";
import { EvalMetrics3D } from "./EvalMetrics3D";
import { InfoTip } from "./InfoTip";

interface Props {
  ruleHealth: RuleHealthRow[];
  evalChecks: CheckEvalRow[];
  metrics: {
    precision: number;
    recall: number;
    f2: number;
    cleanFpr: number;
  };
  theme: "dark" | "light";
}

export function HealthEvalView({ ruleHealth, evalChecks, metrics, theme }: Props) {
  const [stress, setStress] = useState<StressTestData | null>(null);
  const [busy, setBusy] = useState(false);

  const runStress = async () => {
    setBusy(true);
    try {
      setStress(await api.stress());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Beginner-friendly Smoke Detector Explainer */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-accent-ember">
              Plain-English Guide
            </div>
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
              How to Read SafetyLens Accuracy &amp; Health Scores
            </h2>
          </div>
          <span className="text-[11px] px-3 py-1 rounded-full bg-ember-soft border text-accent-ember font-semibold">
            Smoke-Detector Analogy
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {[
            { key: "precision", num: metrics.precision.toFixed(3), val: "Low False Alarms", color: "border-l-orange-500", numColor: "text-accent-ember", desc: METRIC_META.precision.analogy, tip: METRIC_META.precision.tip },
            { key: "recall", num: metrics.recall.toFixed(3), val: "No Missed Fires", color: "border-l-emerald-500", numColor: "text-accent-emerald", desc: METRIC_META.recall.analogy, tip: METRIC_META.recall.tip },
            { key: "f2", num: metrics.f2.toFixed(3), val: "2× Safety Focus", color: "border-l-rose-500", numColor: "text-accent-rose", desc: METRIC_META.f2.analogy, tip: METRIC_META.f2.tip },
            { key: "clean_fpr", num: `${(metrics.cleanFpr * 100).toFixed(1)}%`, val: "False Alarm Rate", color: "border-l-amber-500", numColor: "text-accent-amber", desc: "Percentage of healthy clean cases flagged by mistake.", tip: METRIC_META.clean_fpr.tip },
          ].map((c) => (
            <div key={c.key} className={`rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] border-l-4 ${c.color} p-4`}>
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-[var(--text-primary)]">
                <span>{METRIC_META[c.key as keyof typeof METRIC_META].title}</span>
                <InfoTip title={METRIC_META[c.key as keyof typeof METRIC_META].title} body={c.tip} />
              </div>
              <div className={`text-3xl font-extrabold font-mono mt-1.5 leading-none ${c.numColor}`}>{c.num}</div>
              <div className="text-[11px] font-semibold text-accent-ember mt-1.5">{c.val}</div>
              <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 3D Rule Prism City */}
      <div data-tour="prism-city" className="glass-panel rounded-3xl p-6 space-y-3">
        <div>
          <h2 className="text-base font-extrabold text-[var(--text-primary)]">
            3D Benchmark Prism City — Rules C1 to C15
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Each 3D tower represents one consistency check. Hover any tower to see what it catches in plain English and its exact TP/FP/FN counts.
          </p>
        </div>
        <EvalMetrics3D checks={evalChecks} theme={theme} />
      </div>

      {/* Live HITL Rule Health */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              <Activity className="w-5 h-5 text-accent-emerald" /> Live Rule Health (From Reviewer Feedback)
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Every time you click Confirm or Dismiss in the Review Queue, that rule’s real-world precision updates here automatically.
            </p>
          </div>
          <InfoTip
            title="Noisy Rule Protection"
            body="Once a rule has ≥3 decisive human reviews (confirmed + dismissed), if fewer than 60% are confirmed it gets flagged as NOISY_REVIEW_THRESHOLD so engineers can tune config.toml."
          />
        </div>

        {ruleHealth.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-inset)] p-8 text-center">
            <ShieldCheck className="w-8 h-8 text-accent-ember mx-auto mb-2 opacity-80" />
            <div className="text-sm font-bold text-[var(--text-primary)]">No human reviews logged yet</div>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-md mx-auto">
              Head to <strong>Review Queue</strong> and click <strong>Confirm Issue</strong> or <strong>Dismiss</strong> on any finding to watch live precision arcs light up here!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {ruleHealth.map((r) => {
              const pct = r.reviewer_precision !== null ? Math.round(r.reviewer_precision * 100) : null;
              const isNoisy = r.health_status === "NOISY_REVIEW_THRESHOLD";
              return (
                <div
                  key={r.check_id}
                  className={`rounded-2xl p-4 bg-[var(--surface-inset)] border ${
                    isNoisy ? "border-rose-500/45" : "border-[var(--border-subtle)]"
                  } space-y-2.5`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-accent-ember text-xs">{r.check_id}</div>
                      <div className="font-bold text-sm text-[var(--text-primary)]">
                        {CHECK_META[r.check_id]?.shortTitle || r.check_id}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isNoisy
                          ? "bg-rose-500/15 text-accent-rose"
                          : r.health_status === "HEALTHY"
                            ? "bg-emerald-500/15 text-accent-emerald"
                            : "bg-track text-[var(--text-muted)]"
                      }`}
                    >
                      {r.health_status === "NOISY_REVIEW_THRESHOLD"
                        ? "Tune Rule"
                        : r.health_status === "HEALTHY"
                          ? "Healthy"
                          : "Needs ≥3 Reviews"}
                    </span>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[var(--text-muted)]">Reviewer Precision</span>
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {pct === null ? "Waiting" : `${pct}%`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-track overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isNoisy ? "bg-rose-500" : "bg-emerald-500"}`}
                        style={{ width: `${pct ?? 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)]">
                    <span className="text-accent-emerald">✓ {r.confirmed}</span>
                    <span className="text-accent-rose">✗ {r.dismissed}</span>
                    <span className="text-accent-amber">⏳ {r.needs_followup}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Adversarial Stress Test + 100-dot Waffle Simulation */}
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-accent-ember" /> Stress Test — Real-World Messy Text
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-xl">
              Deliberately scrambles spelling, phrasing, casing, spacing, and OCR characters (like turning “5 mg” into “5 mq”) to reveal where SafetyLens is strong — and where real scanned PDFs still trip it up.
            </p>
          </div>
          <button
            onClick={() => void runStress()}
            disabled={busy}
            className="px-5 py-2.5 rounded-full btn-ember font-extrabold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" /> {busy ? "Running stress test…" : "Run Live Stress Test"}
          </button>
        </div>

        {stress && (
          <div className="space-y-5 animate-fade-in">
            {/* Bar comparison across 5 channels */}
            <div className="space-y-3">
              {stress.channels.map((ch) => (
                <div key={ch.channel} className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                    <div>
                      <span className="font-mono font-bold text-[var(--text-primary)]">{ch.channel}</span>
                      <span className="ml-2 text-[11px] text-[var(--text-muted)]">{ch.notes}</span>
                    </div>
                    <span className={`font-mono font-extrabold ${ch.f1 < 0.99 ? "text-accent-amber" : "text-accent-emerald"}`}>
                      {(ch.f1 * 100).toFixed(1)}% F1
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-track overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        ch.f1 < 0.99
                          ? "bg-gradient-to-r from-amber-500 to-orange-400"
                          : "bg-gradient-to-r from-emerald-500 to-orange-400"
                      }`}
                      style={{ width: `${ch.f1 * 100}%` }}
                    />
                  </div>
                  <div className="text-[10px] font-mono text-[var(--text-muted)] mt-1">
                    Caught {ch.TP} / {ch.TP + ch.FN} planted (case × check) pairs · False alarms {ch.FP} · Missed {ch.FN}
                  </div>
                </div>
              ))}
            </div>

            {/* 100-dot Waffle Matrix for Low-Prevalence Base-Rate Simulation */}
            <div className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-5 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-5 items-center">
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                  100-Case Real-World Alert-Burden Simulation (10% Defect Rate)
                  <InfoTip
                    title="Why Low Prevalence Matters"
                    body="In real safety databases, ~90% of cases are fine and only ~10% have defects. Each dot represents 1 simulated case: emerald = clean passed silently, crimson = defect caught accurately, amber = missed, ember = false alarm."
                  />
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Out of <strong>{stress.low_prevalence.total}</strong> simulated cases (
                  <strong>{stress.low_prevalence.positive_cases}</strong> truly defective,{" "}
                  {stress.low_prevalence.total - stress.low_prevalence.positive_cases} clean), SafetyLens caught{" "}
                  <strong className="text-accent-emerald">
                    {stress.low_prevalence.tp} of {stress.low_prevalence.positive_cases}
                  </strong>{" "}
                  defective cases, missed{" "}
                  <strong className="text-accent-amber">{stress.low_prevalence.fn}</strong> cases, and raised{" "}
                  <strong className="text-accent-rose">{stress.low_prevalence.fp}</strong> false alarms across{" "}
                  {stress.low_prevalence.total - stress.low_prevalence.positive_cases} clean cases (
                  <strong>{(stress.low_prevalence.fpr * 100).toFixed(1)}%</strong> FPR). Each dot = 1 case.
                </p>
              </div>
              <div className="grid grid-cols-10 gap-1.5 p-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                {Array.from({ length: stress.low_prevalence.total }).map((_, idx) => {
                  const isTp = idx < stress.low_prevalence.tp;
                  const isFn = idx >= stress.low_prevalence.tp && idx < stress.low_prevalence.tp + stress.low_prevalence.fn;
                  const isFp =
                    idx >= stress.low_prevalence.tp + stress.low_prevalence.fn &&
                    idx < stress.low_prevalence.tp + stress.low_prevalence.fn + stress.low_prevalence.fp;
                  const col = isTp ? "bg-rose-500" : isFn ? "bg-amber-400" : isFp ? "bg-orange-400" : "bg-emerald-500/45";
                  return <span key={idx} className={`w-3 h-3 rounded-[4px] ${col}`} />;
                })}
              </div>
            </div>

            {stress.missed_examples.length > 0 && (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-accent-amber-soft space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Honest Exposed Blind Spots (Why OCR Review Warnings Matter)
                </div>
                {stress.missed_examples.map((m, i) => (
                  <div key={i} className="font-mono text-[11px]">{m}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
