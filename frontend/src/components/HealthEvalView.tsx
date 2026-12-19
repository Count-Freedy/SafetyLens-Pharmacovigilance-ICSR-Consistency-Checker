import { useState } from "react";
import { Activity, AlertTriangle, FlaskConical, Play } from "lucide-react";
import { api } from "../api";
import type { CheckEvalRow, RuleHealthRow, StressTestData } from "../types";

interface Props {
  ruleHealth: RuleHealthRow[];
  evalChecks: CheckEvalRow[];
}

export function HealthEvalView({ ruleHealth, evalChecks }: Props) {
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
      {/* Live HITL Rule Health */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-400" /> Live Rule Health (Human-in-the-Loop Feedback)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Aggregated straight from reviewer Confirm / Dismiss dispositions. Flags noisy rules below configured precision threshold.
            </p>
          </div>
        </div>

        {ruleHealth.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
            No reviewer feedback logged yet. Confirm or Dismiss findings in the Review Queue to populate live rule precision.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Check</th>
                  <th className="py-2.5 px-3">Reviews</th>
                  <th className="py-2.5 px-3">Confirmed</th>
                  <th className="py-2.5 px-3">Dismissed</th>
                  <th className="py-2.5 px-3">Follow-Up</th>
                  <th className="py-2.5 px-3">Precision</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {ruleHealth.map((r) => (
                  <tr key={r.check_id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 font-mono font-bold text-white">{r.check_id}</td>
                    <td className="py-2.5 px-3 font-mono">{r.total_reviews}</td>
                    <td className="py-2.5 px-3 font-mono text-emerald-300">{r.confirmed}</td>
                    <td className="py-2.5 px-3 font-mono text-rose-300">{r.dismissed}</td>
                    <td className="py-2.5 px-3 font-mono text-amber-300">{r.needs_followup}</td>
                    <td className="py-2.5 px-3">
                      {r.reviewer_precision === null ? (
                        <span className="text-slate-500">n/a</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full ${r.reviewer_precision < 0.6 ? "bg-rose-500" : "bg-emerald-500"}`}
                              style={{ width: `${Math.round(r.reviewer_precision * 100)}%` }}
                            />
                          </div>
                          <span className="font-mono">{Math.round(r.reviewer_precision * 100)}%</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.health_status === "NOISY_REVIEW_THRESHOLD"
                            ? "bg-rose-500/20 text-rose-300"
                            : r.health_status === "HEALTHY"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-slate-700/60 text-slate-300"
                        }`}
                      >
                        {r.health_status.replaceAll("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adversarial Stress Test Runner */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-purple-400" /> Adversarial Stress Test &amp; Low-Prevalence Simulator
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Injects UK/US spelling swaps, frequency paraphrases, ALL-CAPS/whitespace noise, OCR corruption, and a 10% base-rate batch.
            </p>
          </div>
          <button
            onClick={() => void runStress()}
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" /> {busy ? "Running…" : "Run Live Stress Test"}
          </button>
        </div>

        {stress && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {stress.channels.map((ch) => (
                <div key={ch.channel} className="rounded-xl bg-slate-950/75 border border-slate-800 p-3.5">
                  <div className="text-[11px] font-mono text-slate-400 mb-1 truncate">{ch.channel}</div>
                  <div className={`text-2xl font-bold font-mono ${ch.f1 < 0.99 ? "text-amber-300" : "text-emerald-300"}`}>
                    {(ch.f1 * 100).toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    P {ch.precision.toFixed(2)} · R {ch.recall.toFixed(2)} · FN {ch.FN}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div>
                <span className="font-semibold text-white">Low-Prevalence Simulation</span>{" "}
                <span className="text-slate-400">
                  ({stress.low_prevalence.total} cases, {stress.low_prevalence.positive_cases} defective / 10% base rate)
                </span>
              </div>
              <div className="flex flex-wrap gap-4 font-mono">
                <span className="text-emerald-300">TP: {stress.low_prevalence.tp}</span>
                <span className="text-rose-300">FP: {stress.low_prevalence.fp}</span>
                <span className="text-amber-300">FN: {stress.low_prevalence.fn}</span>
                <span className="text-cyan-300">FPR: {(stress.low_prevalence.fpr * 100).toFixed(1)}%</span>
              </div>
            </div>

            {stress.missed_examples.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Exposed Failure Modes (Honest Recall Drops)
                </div>
                {stress.missed_examples.map((m, i) => (
                  <div key={i} className="font-mono text-[11px]">{m}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Per-check Benchmark Matrix */}
      <div className="glass-panel rounded-2xl p-6">
        <h2 className="text-sm font-bold text-white mb-3">Per-Check Manifest Benchmark (C1–C15)</h2>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
          {evalChecks.map((row) => (
            <div
              key={row.check_id}
              className="rounded-lg bg-slate-950/75 border border-slate-800 p-2.5 text-center"
            >
              <div className="font-mono text-xs font-bold text-cyan-300">{row.check_id}</div>
              <div className="text-sm font-bold text-emerald-300 mt-0.5">{row.f2.toFixed(2)}</div>
              <div className="text-[10px] text-slate-500">TP {row.TP}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
