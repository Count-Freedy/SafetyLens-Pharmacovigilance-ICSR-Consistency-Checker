import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Box,
  Download,
  FileCode2,
  FolderKanban,
  ListChecks,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api } from "./api";
import { CaseTimeline, HighlightedEvidence, RiskGauge, SeverityBadge, StatusBadge } from "./components/Badges";
import { AnalyzerView } from "./components/AnalyzerView";
import { CaseDrawer } from "./components/CaseDrawer";
import { HealthEvalView } from "./components/HealthEvalView";
import { RiskUniverse3D } from "./components/RiskUniverse3D";
import type {
  CaseDetailData,
  CaseListItem,
  FeedbackDecision,
  FindingItem,
  OverviewData,
  RuleHealthRow,
} from "./types";

type NavTab = "overview" | "queue" | "analyzer" | "cases" | "health";

export function App() {
  const [tab, setTab] = useState<NavTab>("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [findings, setFindings] = useState<FindingItem[]>([]);
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [ruleHealth, setRuleHealth] = useState<RuleHealthRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [sevFilter, setSevFilter] = useState("");
  const [chkFilter, setChkFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Drawer
  const [drawerDetail, setDrawerDetail] = useState<CaseDetailData | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [ov, fd, cs, fb] = await Promise.all([api.overview(), api.findings(), api.cases(), api.feedback()]);
      setOverview(ov);
      setFindings(fd.findings);
      setCases(cs.cases);
      setRuleHealth(fb.rule_health);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to SafetyLens API");
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openCase = useCallback(async (caseId: string) => {
    setDrawerLoading(true);
    setDrawerDetail(null);
    try {
      const detail = await api.caseDetail(caseId);
      setDrawerDetail(detail);
    } finally {
      setDrawerLoading(false);
    }
  }, []);

  const submitFeedback = useCallback(
    async (caseId: string, checkId: string, hash: string, decision: FeedbackDecision) => {
      const resp = await api.submitFeedback({ case_id: caseId, check_id: checkId, finding_hash: hash, decision });
      setRuleHealth(resp.rule_health);
      setFindings((prev) =>
        prev.map((f) =>
          f.finding_hash === hash
            ? {
                ...f,
                feedback: {
                  timestamp: new Date().toISOString(),
                  case_id: caseId,
                  check_id: checkId,
                  finding_hash: hash,
                  decision,
                  reviewer_note: "",
                },
              }
            : f
        )
      );
      setDrawerDetail((prev) =>
        prev && prev.case.case_id === caseId
          ? {
              ...prev,
              findings: prev.findings.map((f) =>
                f.finding_hash === hash
                  ? {
                      ...f,
                      feedback: {
                        timestamp: new Date().toISOString(),
                        case_id: caseId,
                        check_id: checkId,
                        finding_hash: hash,
                        decision,
                        reviewer_note: "",
                      },
                    }
                  : f
              ),
            }
          : prev
      );
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              feedback_count: resp.rule_health.reduce((acc, r) => acc + r.total_reviews, 0),
              noisy_rules: resp.rule_health.filter((r) => r.health_status === "NOISY_REVIEW_THRESHOLD").length,
            }
          : prev
      );
    },
    []
  );

  const filteredFindings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return findings.filter((f) => {
      if (sevFilter && f.severity !== sevFilter) return false;
      if (chkFilter && f.check_id !== chkFilter) return false;
      if (statusFilter && f.readiness_status !== statusFilter) return false;
      if (q) {
        const hay = [
          f.case_id,
          f.check_id,
          f.what_was_found,
          f.why_flagged,
          f.where_evidence_is,
          f.what_remains_uncertain,
          f.what_needs_review,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [findings, search, sevFilter, chkFilter, statusFilter]);

  const checkOptions = useMemo(() => Array.from(new Set(findings.map((f) => f.check_id))).sort(), [findings]);

  const navItems: { id: NavTab; label: string; icon: typeof Box; badge?: number }[] = [
    { id: "overview", label: "3D Overview", icon: Box },
    { id: "queue", label: "Review Queue", icon: ListChecks, badge: findings.length },
    { id: "analyzer", label: "Live Analyzer", icon: FileCode2 },
    { id: "cases", label: "Cases Directory", icon: FolderKanban, badge: cases.length },
    { id: "health", label: "Rule Health & Eval", icon: Activity },
  ];

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-slate-800/80 bg-[#070b15]/90 p-5 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold text-white tracking-tight leading-none">SafetyLens</div>
            <div className="text-[10px] uppercase tracking-widest text-cyan-400 mt-1">
              Studio v{overview?.version || "0.3.0"}
            </div>
          </div>
        </div>

        <nav className="space-y-1.5 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-gradient-to-r from-cyan-500/20 to-indigo-500/15 text-white border border-cyan-500/35"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-6 pt-4 border-t border-slate-800/80 space-y-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Exports</div>
          <div className="grid grid-cols-2 gap-2">
            <a
              href="/api/export/json"
              className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/70 text-[11px] text-slate-200"
            >
              <Download className="w-3 h-3" /> JSON
            </a>
            <a
              href="/api/export/csv"
              className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/70 text-[11px] text-slate-200"
            >
              <Download className="w-3 h-3" /> CSV
            </a>
          </div>
          <div className="text-[10px] text-slate-500 pt-2 leading-relaxed">
            Read-only engine · Zero case edits · 100% offline deterministic core
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060a14]/85 backdrop-blur-md px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">
              {tab === "overview"
                ? "Pre-Lock Quality Command Center"
                : tab === "queue"
                  ? "Five-Part Findings Review Queue"
                  : tab === "analyzer"
                    ? "Live Case Analyzer"
                    : tab === "cases"
                      ? "ICSR Cases Directory"
                      : "Rule Health & Adversarial Evaluation"}
            </h1>
            <p className="text-xs text-slate-400">
              Explainable ICSR consistency assurance · Human-in-the-loop governance · Real-time FastAPI engine
            </p>
          </div>
          <div className="flex items-center gap-2 lg:hidden flex-wrap">
            {navItems.map((n) => (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  tab === n.id ? "bg-cyan-500 text-slate-950" : "bg-slate-900 text-slate-300"
                }`}
              >
                {n.label}
              </button>
            ))}
          </div>
          {overview && (
            <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse-slow" />
                {overview.ms_per_case.toFixed(2)} ms/case
              </span>
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/12 border border-cyan-500/30 text-cyan-300">
                FPR {(overview.clean_fpr * 100).toFixed(1)}%
              </span>
            </div>
          )}
        </header>

        <main className="p-6 max-w-[1400px] w-full mx-auto space-y-6 flex-1">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
              API connection error: {error}
            </div>
          )}

          {overview && tab === "overview" && (
            <>
              {/* KPI Strip */}
              <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
                <div className="glass-panel glass-panel-hover rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Cases Checked</div>
                  <div className="text-2xl font-bold text-white font-mono mt-1">{overview.cases_checked}</div>
                </div>
                <div className="glass-panel glass-panel-hover rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-wider text-rose-300/80">Hold Before Lock</div>
                  <div className="text-2xl font-bold text-rose-400 font-mono mt-1">
                    {overview.status_counts.HOLD_BEFORE_LOCK}
                  </div>
                </div>
                <div className="glass-panel glass-panel-hover rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-wider text-amber-300/80">Review Needed</div>
                  <div className="text-2xl font-bold text-amber-300 font-mono mt-1">
                    {overview.status_counts.REVIEW_RECOMMENDED}
                  </div>
                </div>
                <div className="glass-panel glass-panel-hover rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">Ready to Lock</div>
                  <div className="text-2xl font-bold text-emerald-400 font-mono mt-1">
                    {overview.status_counts.READY_TO_LOCK}
                  </div>
                </div>
                <div className="glass-panel glass-panel-hover rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Findings (Crit/High)</div>
                  <div className="text-2xl font-bold text-orange-300 font-mono mt-1">
                    {overview.findings_count}{" "}
                    <span className="text-xs text-slate-400">
                      ({overview.severity_counts.CRITICAL}/{overview.severity_counts.HIGH})
                    </span>
                  </div>
                </div>
                <div className="glass-panel glass-panel-hover rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Reviewed Feedback</div>
                  <div className="text-2xl font-bold text-cyan-300 font-mono mt-1">{overview.feedback_count}</div>
                </div>
              </section>

              {/* Hero 3D Universe + Check Distribution */}
              <section className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <div className="xl:col-span-2 glass-panel rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-white flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-cyan-400" /> 3D Case Risk Universe (Completeness × Consistency × Risk)
                      </h2>
                      <p className="text-xs text-slate-400">
                        Red slab marks cases that pass completeness yet fail consistency — arcs link related cases across batches.
                      </p>
                    </div>
                  </div>
                  <RiskUniverse3D cases={overview.readiness} links={overview.links} onSelectCase={(id) => void openCase(id)} />
                </div>

                <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-bold text-white mb-1">Findings by Rule</h2>
                    <p className="text-xs text-slate-400 mb-4">Click any rule bar to filter the Review Queue.</p>
                    <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                      {overview.check_counts.map((cc) => {
                        const maxC = Math.max(...overview.check_counts.map((x) => x.count), 1);
                        return (
                          <button
                            key={cc.check_id}
                            onClick={() => {
                              setChkFilter(cc.check_id);
                              setTab("queue");
                            }}
                            className="w-full text-left group cursor-pointer"
                          >
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-mono font-semibold text-slate-200 group-hover:text-cyan-300">
                                {cc.check_id}
                              </span>
                              <span className="font-mono text-slate-400">{cc.count}</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 group-hover:from-cyan-400 group-hover:to-sky-400 transition-all"
                                style={{ width: `${(cc.count / maxC) * 100}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Benchmark F1 / F2</span>
                    <span className="font-mono font-bold text-emerald-300">
                      {overview.micro_f1.toFixed(3)} / {overview.micro_f2.toFixed(3)}
                    </span>
                  </div>
                </div>
              </section>
            </>
          )}

          {tab === "queue" && (
            <div className="space-y-5">
              {/* Filter Bar */}
              <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search case ID, product, evidence passage, or question…"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500/50 outline-none text-xs text-slate-100"
                  />
                </div>
                <select
                  value={chkFilter}
                  onChange={(e) => setChkFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <option value="">All checks</option>
                  {checkOptions.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <option value="">All readiness</option>
                  <option value="HOLD_BEFORE_LOCK">Hold Before Lock</option>
                  <option value="REVIEW_RECOMMENDED">Review Recommended</option>
                </select>
                <div className="flex items-center gap-1.5">
                  {["", "CRITICAL", "HIGH", "MEDIUM"].map((sev) => (
                    <button
                      key={sev || "ALL"}
                      onClick={() => setSevFilter(sev)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border cursor-pointer transition ${
                        sevFilter === sev
                          ? "bg-cyan-500 text-slate-950 border-cyan-400"
                          : "bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      {sev || "All"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {filteredFindings.length === 0 ? (
                  <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-400">
                    No findings match the current filters.
                  </div>
                ) : (
                  filteredFindings.map((f) => {
                    const cur = f.feedback?.decision;
                    return (
                      <article
                        key={f.finding_hash}
                        className="glass-panel glass-panel-hover rounded-2xl p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3.5">
                            <RiskGauge score={f.risk_score} severity={f.severity} />
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <SeverityBadge severity={f.severity} />
                                <StatusBadge status={f.readiness_status} />
                                <span className="font-mono font-bold text-white text-sm">
                                  {f.check_id} — {f.case_id}
                                </span>
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                Hash #{f.finding_hash}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => void openCase(f.case_id)}
                            className="px-3.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-500/40 text-xs font-semibold text-cyan-200 cursor-pointer transition"
                          >
                            Inspect Side-by-Side
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-[170px_1fr] gap-y-2 gap-x-4 text-xs leading-relaxed">
                          <div className="text-slate-400 font-semibold">1. What was found</div>
                          <div className="text-slate-100">{f.what_was_found}</div>
                          <div className="text-slate-400 font-semibold">2. Why flagged</div>
                          <div className="text-slate-200">{f.why_flagged}</div>
                          <div className="text-slate-400 font-semibold">3. Evidence</div>
                          <div className="text-slate-200">
                            <HighlightedEvidence text={f.where_evidence_is} />
                          </div>
                          <div className="text-slate-400 font-semibold">4. What remains uncertain</div>
                          <div className="text-slate-300">{f.what_remains_uncertain}</div>
                          <div className="text-cyan-300 font-semibold">5. What needs review</div>
                          <div className="text-cyan-100 font-medium">{f.what_needs_review}</div>
                        </div>

                        {(f.uncertainty_tags.length > 0 || f.related_case_ids.length > 0) && (
                          <div className="flex flex-wrap gap-1.5">
                            {f.uncertainty_tags.map((t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-full bg-slate-800/90 border border-slate-700 text-[10px] font-mono text-sky-300"
                              >
                                {t}
                              </span>
                            ))}
                            {f.related_case_ids.map((rid) => (
                              <button
                                key={rid}
                                onClick={() => void openCase(rid)}
                                className="px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/35 text-[10px] font-mono text-purple-200 hover:bg-purple-500/25 cursor-pointer"
                              >
                                related: {rid}
                              </button>
                            ))}
                          </div>
                        )}

                        {f.timeline && f.timeline.length >= 2 && <CaseTimeline points={f.timeline} />}

                        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800/80">
                          {(["confirmed", "dismissed", "needs_followup"] as FeedbackDecision[]).map((dec) => (
                            <button
                              key={dec}
                              onClick={() => void submitFeedback(f.case_id, f.check_id, f.finding_hash, dec)}
                              className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                                cur === dec
                                  ? dec === "confirmed"
                                    ? "bg-emerald-600/40 border-emerald-400 text-white"
                                    : dec === "dismissed"
                                      ? "bg-rose-600/40 border-rose-400 text-white"
                                      : "bg-amber-600/40 border-amber-400 text-white"
                                  : "bg-slate-950/70 border-slate-700/80 text-slate-300 hover:border-slate-500"
                              }`}
                            >
                              {dec === "confirmed" ? "Confirm" : dec === "dismissed" ? "Dismiss" : "Needs Follow-Up"}
                            </button>
                          ))}
                          {cur && (
                            <span className="ml-2 text-[11px] text-slate-400">
                              Saved to server JSONL ({cur.replaceAll("_", " ")})
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === "analyzer" && <AnalyzerView />}

          {tab === "cases" && (
            <div className="glass-panel rounded-2xl p-5 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-3">Case ID</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Product / Event</th>
                    <th className="py-3 px-3">Jur.</th>
                    <th className="py-3 px-3">Completeness</th>
                    <th className="py-3 px-3">Consistency</th>
                    <th className="py-3 px-3">Checks</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {cases.map((c) => (
                    <tr key={c.case_id} className="hover:bg-slate-800/35 transition">
                      <td className="py-3 px-3 font-mono font-bold text-white">{c.case_id}</td>
                      <td className="py-3 px-3"><StatusBadge status={c.readiness.status} /></td>
                      <td className="py-3 px-3 text-slate-200">{c.product} · {c.event}</td>
                      <td className="py-3 px-3 font-mono text-slate-400">{c.jurisdiction}</td>
                      <td className="py-3 px-3 font-mono text-cyan-300">{c.readiness.completeness_score.toFixed(2)}</td>
                      <td className="py-3 px-3 font-mono text-emerald-300">{c.readiness.consistency_score}/100</td>
                      <td className="py-3 px-3 font-mono text-amber-300">
                        {c.readiness.triggered_checks.join(", ") || "—"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => void openCase(c.case_id)}
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-cyan-500/20 text-cyan-200 border border-slate-700 cursor-pointer"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "health" && overview && (
            <HealthEvalView ruleHealth={ruleHealth} evalChecks={overview.evaluation_checks} />
          )}
        </main>
      </div>

      <CaseDrawer
        detail={drawerDetail}
        loading={drawerLoading}
        onClose={() => {
          setDrawerDetail(null);
          setDrawerLoading(false);
        }}
        onFeedback={(cid, chk, h, dec) => void submitFeedback(cid, chk, h, dec)}
      />
    </div>
  );
}
export default App;
