import { useState } from "react";
import { Check, FileText, Link2, Layers, MessageSquare, Printer, ShieldAlert, X } from "lucide-react";
import { CHECK_META } from "../data/glossary";
import { getCaseDeepLink } from "../lib/router";
import type { CaseDetailData, FeedbackDecision } from "../types";
import { CaseTimeline, ChannelBadge, HighlightedEvidence, SeverityBadge, StatusBadge } from "./Badges";
import { InfoTip } from "./InfoTip";

interface Props {
  detail: CaseDetailData | null;
  loading: boolean;
  onClose: () => void;
  onFeedback: (caseId: string, checkId: string, hash: string, decision: FeedbackDecision, note: string) => void;
}

export function CaseDrawer({ detail, loading, onClose, onFeedback }: Props) {
  const [copied, setCopied] = useState(false);
  if (!detail && !loading) return null;

  const copyLink = () => {
    if (!detail) return;
    const url = getCaseDeepLink(detail.case.case_id);
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 transition-opacity duration-150"
        style={{ background: "var(--surface-backdrop)" }}
        onClick={onClose}
      />
      <aside
        className="relative w-full max-w-4xl h-full overflow-y-auto border-l border-[var(--border-subtle)] shadow-2xl p-6"
        style={{ background: "var(--bg-canvas)" }}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)] sticky top-0 z-10 py-2" style={{ background: "var(--bg-canvas)" }}>
          <div>
            {detail ? (
              <>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl font-extrabold font-mono text-[var(--text-primary)]">{detail.case.case_id}</h2>
                  <StatusBadge status={detail.readiness.status} showTip />
                  <span className="text-xs px-2 py-0.5 rounded-md bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-mono">
                    v{detail.case.version} · {detail.case.jurisdiction}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Completeness <strong className="text-accent-ember font-mono">{(detail.readiness.completeness_score * 100).toFixed(0)}%</strong>
                  {" · "}Consistency <strong className="text-accent-emerald font-mono">{detail.readiness.consistency_score}/100</strong>
                  {" · "}Assessed <span className="font-mono">{detail.case.assessment_date || "—"}</span>
                </p>
              </>
            ) : (
              <h2 className="text-lg font-semibold text-[var(--text-secondary)]">Loading evidence dossier…</h2>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {detail && (
              <>
                <button
                  onClick={copyLink}
                  className="px-2.5 py-1.5 rounded-full bg-[var(--surface-inset)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition"
                  title="Copy shareable case deep link"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-accent-emerald" /> : <Link2 className="w-3.5 h-3.5 text-accent-ember" />}
                  <span className="hidden sm:inline">{copied ? "Copied!" : "Copy Link"}</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="p-2 rounded-xl hover:bg-[var(--surface-hover)] text-[var(--text-muted)] cursor-pointer"
                  title="Print dossier"
                >
                  <Printer className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-[var(--surface-hover)] text-[var(--text-muted)] cursor-pointer"
              aria-label="Close inspector"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {loading && !detail && (
          <div className="py-16 text-center text-[var(--text-muted)] text-sm">Loading structured record and sources…</div>
        )}

        {detail && (
          <div className="mt-5 space-y-6">
            {detail.timeline.length >= 2 && (
              <section>
                <h3 className="text-xs uppercase tracking-wider font-bold text-[var(--text-muted)] mb-2 flex items-center gap-1.5">
                  Chronological Timeline
                  <InfoTip title="Why Timelines Matter" body="Comparing Tx Start, Event Onset, Stop, Label Effective Date, and Assessment Date immediately catches impossible sequences and premature labels." />
                </h3>
                <CaseTimeline points={detail.timeline} />
              </section>
            )}

            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="glass-panel rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-accent-ember mb-3">
                  <Layers className="w-3.5 h-3.5" /> Structured Database Fields
                </div>
                <dl className="grid grid-cols-[120px_1fr] gap-y-2 gap-x-2 text-xs">
                  <dt className="text-[var(--text-muted)]">Patient</dt>
                  <dd className="text-[var(--text-primary)] font-medium">
                    {detail.case.patient.age ?? "unknown"}y · {detail.case.patient.sex}
                    {detail.case.patient.age_is_estimate ? " (est.)" : ""}
                  </dd>
                  <dt className="text-[var(--text-muted)]">History</dt>
                  <dd className="text-[var(--text-primary)]">{detail.case.patient.medical_history.join(", ") || "—"}</dd>
                  <dt className="text-[var(--text-muted)]">Suspect Drug</dt>
                  <dd className="text-[var(--text-primary)] font-bold">{detail.case.suspect_product.name}</dd>
                  <dt className="text-[var(--text-muted)]">Strength / Dose</dt>
                  <dd className="font-mono text-[var(--text-primary)]">
                    {detail.case.suspect_product.strength || "—"} / {detail.case.suspect_product.dose_per_intake || "—"}
                  </dd>
                  <dt className="text-[var(--text-muted)]">Freq / Daily</dt>
                  <dd className="font-mono text-[var(--text-primary)]">
                    {detail.case.suspect_product.frequency_text || "—"} · {detail.case.suspect_product.daily_dose || "—"}
                  </dd>
                  <dt className="text-[var(--text-muted)]">Indication</dt>
                  <dd className="text-[var(--text-primary)]">{detail.case.suspect_product.indication || "—"}</dd>
                  <dt className="text-[var(--text-muted)]">Conmeds</dt>
                  <dd className="text-[var(--text-primary)]">{detail.case.concomitant_products.join(", ") || "—"}</dd>
                  <dt className="text-[var(--text-muted)]">Events</dt>
                  <dd className="space-y-1.5">
                    {detail.case.events.map((ev, i) => (
                      <div key={i} className="bg-[var(--surface-inset)] border border-[var(--border-subtle)] rounded-xl p-2.5 text-[11px]">
                        <div className="font-bold text-[var(--text-primary)]">{ev.coded_term}</div>
                        <div className="text-[var(--text-muted)] font-mono mt-0.5">
                          onset: {ev.onset_date || "—"} · hosp: {String(ev.seriousness_hospitalisation)} · outcome: {ev.outcome}
                        </div>
                        <div className="text-[var(--text-muted)] mt-0.5">
                          dechallenge: {ev.dechallenge} · causality: {ev.causality} · {ev.listedness}{" "}
                          {ev.label_version ? `(${ev.label_version})` : ""}
                        </div>
                      </div>
                    ))}
                  </dd>
                </dl>
              </div>

              <div className="space-y-4">
                <div className="glass-panel rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[var(--text-primary)] mb-2">
                    <FileText className="w-3.5 h-3.5" /> Written Case Narrative (v{detail.case.version})
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {detail.case.narrative || "No narrative provided."}
                  </p>
                </div>

                {detail.case.source_documents.map((doc) => (
                  <div key={doc.doc_id} className="glass-panel rounded-2xl p-4">
                    <div className="flex items-center justify-between text-[11px] text-accent-amber font-bold mb-1.5">
                      <span>{doc.doc_id} · {doc.doc_type}</span>
                      <span className="font-mono text-[var(--text-muted)]">{doc.date} · p.{doc.page}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)] italic">&ldquo;{doc.text}&rdquo;</p>
                  </div>
                ))}

                {detail.case.follow_ups.map((fu) => (
                  <div key={fu.followup_id} className="glass-panel rounded-2xl p-4 border-orange-500/30">
                    <div className="flex items-center justify-between text-[11px] text-accent-ember font-bold mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" /> Follow-up {fu.followup_id}
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">{fu.date}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">&ldquo;{fu.text}&rdquo;</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-bold text-[var(--text-muted)] mb-3">
                <ShieldAlert className="w-3.5 h-3.5" /> Findings for {detail.case.case_id} ({detail.findings.length})
              </div>
              {detail.findings.length === 0 ? (
                <div className="glass-panel rounded-2xl p-6 text-center text-sm text-accent-emerald font-semibold">
                  Zero discrepancies detected — consistent across all 15 checks.
                </div>
              ) : (
                <div className="space-y-3">
                  {detail.findings.map((f) => {
                    const cur = f.feedback?.decision;
                    return (
                      <div key={f.finding_hash} className="glass-panel rounded-2xl p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityBadge severity={f.severity} />
                            <span className="font-bold text-[var(--text-primary)]">
                              {f.check_id} · {CHECK_META[f.check_id]?.title || f.check_id}
                            </span>
                            <ChannelBadge evidence={f.where_evidence_is} />
                          </div>
                          <span className="font-mono text-[var(--text-muted)]">Score {f.risk_score}/100</span>
                        </div>
                        <p><strong className="text-[var(--text-muted)]">1. Found:</strong> {f.what_was_found}</p>
                        <p><strong className="text-[var(--text-muted)]">2. Why:</strong> {f.why_flagged}</p>
                        <p><strong className="text-[var(--text-muted)]">3. Evidence:</strong> <HighlightedEvidence text={f.where_evidence_is} /></p>
                        <p><strong className="text-[var(--text-muted)]">4. Uncertain:</strong> {f.what_remains_uncertain}</p>
                        <p className="text-accent-ember font-semibold"><strong>5. Review:</strong> {f.what_needs_review}</p>
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                          {(["confirmed", "dismissed", "needs_followup"] as FeedbackDecision[]).map((dec) => (
                            <button
                              key={dec}
                              onClick={() => onFeedback(f.case_id, f.check_id, f.finding_hash, dec, "")}
                              className={`px-3 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                                cur === dec
                                  ? dec === "confirmed"
                                    ? "bg-emerald-600 border-emerald-400 text-white"
                                    : dec === "dismissed"
                                      ? "bg-rose-600 border-rose-400 text-white"
                                      : "bg-amber-500 border-amber-300 text-slate-950"
                                  : "bg-[var(--surface-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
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
