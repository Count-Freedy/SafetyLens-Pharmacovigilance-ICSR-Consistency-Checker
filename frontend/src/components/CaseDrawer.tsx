import { FileText, Layers, MessageSquare, ShieldAlert, X } from "lucide-react";
import type { CaseDetailData, FeedbackDecision } from "../types";
import { CaseTimeline, HighlightedEvidence, SeverityBadge, StatusBadge } from "./Badges";

interface Props {
  detail: CaseDetailData | null;
  loading: boolean;
  onClose: () => void;
  onFeedback: (caseId: string, checkId: string, hash: string, decision: FeedbackDecision) => void;
}

export function CaseDrawer({ detail, loading, onClose, onFeedback }: Props) {
  if (!detail && !loading) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative w-full max-w-4xl h-full overflow-y-auto bg-[#080d1a] border-l border-slate-700/60 shadow-2xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            {detail ? (
              <>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl font-bold font-mono text-white">{detail.case.case_id}</h2>
                  <StatusBadge status={detail.readiness.status} />
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    v{detail.case.version} · {detail.case.jurisdiction}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Completeness <strong className="text-cyan-300 font-mono">{detail.readiness.completeness_score.toFixed(2)}</strong>
                  {" · "}Consistency{" "}
                  <strong className="text-emerald-300 font-mono">{detail.readiness.consistency_score}/100</strong>
                  {" · "}Assessed <span className="font-mono">{detail.case.assessment_date || "—"}</span>
                </p>
              </>
            ) : (
              <h2 className="text-lg font-semibold text-slate-200">Loading case evidence…</h2>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading && !detail && (
          <div className="py-16 text-center text-slate-400 text-sm">Loading structured record and sources…</div>
        )}

        {detail && (
          <div className="mt-5 space-y-6">
            {/* Timeline */}
            {detail.timeline.length >= 2 && (
              <section>
                <h3 className="text-xs uppercase tracking-wider font-semibold text-slate-400 mb-2">
                  Chronological Timeline
                </h3>
                <CaseTimeline points={detail.timeline} />
              </section>
            )}

            {/* Split Structured vs Narrative */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="glass-panel rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
                  <Layers className="w-3.5 h-3.5" /> Structured Fields
                </div>
                <dl className="grid grid-cols-[120px_1fr] gap-y-2 gap-x-2 text-xs">
                  <dt className="text-slate-400">Patient</dt>
                  <dd className="text-slate-100">
                    {detail.case.patient.age ?? "unknown"}y · {detail.case.patient.sex}
                    {detail.case.patient.age_is_estimate ? " (est.)" : ""}
                  </dd>
                  <dt className="text-slate-400">History</dt>
                  <dd className="text-slate-100">{detail.case.patient.medical_history.join(", ") || "—"}</dd>
                  <dt className="text-slate-400">Suspect Drug</dt>
                  <dd className="text-white font-semibold">{detail.case.suspect_product.name}</dd>
                  <dt className="text-slate-400">Strength / Dose</dt>
                  <dd className="font-mono text-slate-100">
                    {detail.case.suspect_product.strength || "—"} / {detail.case.suspect_product.dose_per_intake || "—"}
                  </dd>
                  <dt className="text-slate-400">Frequency / Daily</dt>
                  <dd className="font-mono text-slate-100">
                    {detail.case.suspect_product.frequency_text || "—"} · {detail.case.suspect_product.daily_dose || "—"}
                  </dd>
                  <dt className="text-slate-400">Indication</dt>
                  <dd className="text-slate-100">{detail.case.suspect_product.indication || "—"}</dd>
                  <dt className="text-slate-400">Conmeds</dt>
                  <dd className="text-slate-100">{detail.case.concomitant_products.join(", ") || "—"}</dd>
                  <dt className="text-slate-400">Events</dt>
                  <dd className="space-y-1">
                    {detail.case.events.map((ev, i) => (
                      <div key={i} className="bg-slate-900/80 border border-slate-800 rounded p-2 text-[11px]">
                        <div className="font-semibold text-white">{ev.coded_term}</div>
                        <div className="text-slate-400 font-mono">
                          onset: {ev.onset_date || "—"} · hosp: {String(ev.seriousness_hospitalisation)} · outcome: {ev.outcome}
                        </div>
                        <div className="text-slate-400">
                          dech: {ev.dechallenge} · causality: {ev.causality} · listed: {ev.listedness}{" "}
                          {ev.label_version ? `(${ev.label_version})` : ""}
                        </div>
                      </div>
                    ))}
                  </dd>
                </dl>
              </div>

              <div className="space-y-4">
                <div className="glass-panel rounded-xl p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-2">
                    <FileText className="w-3.5 h-3.5" /> Case Narrative (v{detail.case.version})
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">{detail.case.narrative || "No narrative."}</p>
                </div>

                {detail.case.source_documents.map((doc) => (
                  <div key={doc.doc_id} className="glass-panel rounded-xl p-4">
                    <div className="flex items-center justify-between text-[11px] text-amber-300 font-semibold mb-1.5">
                      <span>{doc.doc_id} · {doc.doc_type}</span>
                      <span className="font-mono text-slate-400">{doc.date} · p.{doc.page}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-200 italic">&ldquo;{doc.text}&rdquo;</p>
                  </div>
                ))}

                {detail.case.follow_ups.map((fu) => (
                  <div key={fu.followup_id} className="glass-panel rounded-xl p-4 border-purple-500/25">
                    <div className="flex items-center justify-between text-[11px] text-purple-300 font-semibold mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" /> Follow-up {fu.followup_id}
                      </span>
                      <span className="font-mono text-slate-400">{fu.date}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-200">&ldquo;{fu.text}&rdquo;</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Case Findings */}
            <section>
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-slate-400 mb-3">
                <ShieldAlert className="w-3.5 h-3.5" /> Findings for {detail.case.case_id} ({detail.findings.length})
              </div>
              {detail.findings.length === 0 ? (
                <div className="glass-panel rounded-xl p-6 text-center text-sm text-emerald-300">
                  Zero discrepancies detected — consistent across all active checks.
                </div>
              ) : (
                <div className="space-y-3">
                  {detail.findings.map((f) => {
                    const cur = f.feedback?.decision;
                    return (
                      <div key={f.finding_hash} className="glass-panel rounded-xl p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <SeverityBadge severity={f.severity} />
                            <span className="font-semibold text-white font-mono">{f.check_id}</span>
                          </div>
                          <span className="font-mono text-slate-400">Score {f.risk_score}/100</span>
                        </div>
                        <p><strong className="text-slate-400">1. Found:</strong> {f.what_was_found}</p>
                        <p><strong className="text-slate-400">2. Why:</strong> {f.why_flagged}</p>
                        <p><strong className="text-slate-400">3. Evidence:</strong> <HighlightedEvidence text={f.where_evidence_is} /></p>
                        <p><strong className="text-slate-400">4. Uncertain:</strong> {f.what_remains_uncertain}</p>
                        <p className="text-cyan-200"><strong>5. Review:</strong> {f.what_needs_review}</p>
                        <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                          {(["confirmed", "dismissed", "needs_followup"] as FeedbackDecision[]).map((dec) => (
                            <button
                              key={dec}
                              onClick={() => onFeedback(f.case_id, f.check_id, f.finding_hash, dec)}
                              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition ${
                                cur === dec
                                  ? dec === "confirmed"
                                    ? "bg-emerald-600/40 border-emerald-400 text-white"
                                    : dec === "dismissed"
                                      ? "bg-rose-600/40 border-rose-400 text-white"
                                      : "bg-amber-600/40 border-amber-400 text-white"
                                  : "bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500"
                              }`}
                            >
                              {dec === "confirmed" ? "Confirm" : dec === "dismissed" ? "Dismiss" : "Needs Follow-Up"}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}
