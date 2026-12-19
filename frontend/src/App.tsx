import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Box,
  Compass,
  Database,
  FileCode2,
  FolderKanban,
  ListChecks,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { api } from "./api";
import { AnalyzerView } from "./components/AnalyzerView";
import { CaseDrawer } from "./components/CaseDrawer";
import { CasesDirectoryView } from "./components/CasesDirectoryView";
import { ExportImportModal } from "./components/ExportImportMenu";
import { HealthEvalView } from "./components/HealthEvalView";
import { InfoTip } from "./components/InfoTip";
import { ReviewQueueView } from "./components/ReviewQueueView";
import { RiskUniverse3D } from "./components/RiskUniverse3D";
import { WalkthroughModal } from "./components/WalkthroughModal";
import { CHECK_META, METRIC_META, STATUS_META } from "./data/glossary";
import type {
  CaseDetailData,
  CaseListItem,
  FeedbackDecision,
  FeedbackRecord,
  FindingItem,
  OverviewData,
  RuleHealthRow,
} from "./types";

type NavTab = "overview" | "queue" | "analyzer" | "cases" | "health";

export function App() {
  const [tab, setTab] = useState<NavTab>("overview");
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    return (localStorage.getItem("safetylens_theme") as "dark" | "light") || "dark";
  });
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [findings, setFindings] = useState<FindingItem[]>([]);
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [ruleHealth, setRuleHealth] = useState<RuleHealthRow[]>([]);
  const [feedbackLog, setFeedbackLog] = useState<FeedbackRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Navigation / cross-view handoff
  const [queueCheckSeed, setQueueCheckSeed] = useState("");
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [showWelcome, setShowWelcome] = useState(() => !localStorage.getItem("safetylens_welcome_hidden"));
  const [dataHubOpen, setDataHubOpen] = useState(false);

  // Drawer
  const [drawerDetail, setDrawerDetail] = useState<CaseDetailData | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("safetylens_theme", theme);
  }, [theme]);

  const loadAll = useCallback(async () => {
    try {
      const [ov, fd, cs, fb] = await Promise.all([api.overview(), api.findings(), api.cases(), api.feedback()]);
      setOverview(ov);
      setFindings(fd.findings);
      setCases(cs.cases);
      setRuleHealth(fb.rule_health);
      setFeedbackLog(fb.records as FeedbackRecord[]);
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
      setDrawerDetail(await api.caseDetail(caseId));
    } finally {
      setDrawerLoading(false);
    }
  }, []);

  const submitFeedback = useCallback(
    async (caseId: string, checkId: string, hash: string, decision: FeedbackDecision, note = "") => {
      const resp = await api.submitFeedback({
        case_id: caseId,
        check_id: checkId,
        finding_hash: hash,
        decision,
        reviewer_note: note,
      });
      setRuleHealth(resp.rule_health);
      const saved = resp.record as FeedbackRecord;
      setFeedbackLog((prev) => [saved, ...prev]);

      setFindings((prev) =>
        prev.map((f) => (f.finding_hash === hash ? { ...f, feedback: saved } : f))
      );
      setDrawerDetail((prev) =>
        prev && prev.case.case_id === caseId
          ? {
              ...prev,
              findings: prev.findings.map((f) => (f.finding_hash === hash ? { ...f, feedback: saved } : f)),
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

  const navItems: { id: NavTab; label: string; desc: string; icon: typeof Box; badge?: number }[] = [
    { id: "overview", label: "3D Command", desc: "Spatial risk map", icon: Box },
    { id: "queue", label: "Review Queue", desc: "5-part triage inbox", icon: ListChecks, badge: findings.length },
    { id: "analyzer", label: "Live Analyzer", desc: "Form, JSON & XML", icon: FileCode2 },
    { id: "cases", label: "Cases Directory", desc: "Portfolio & table", icon: FolderKanban, badge: cases.length },
    { id: "health", label: "Rule Health & Eval", desc: "3D metrics & stress", icon: Activity },
  ];

  const tabMeta: Record<NavTab, { title: string; subtitle: string }> = {
    overview: {
      title: "Pre-Lock Quality Command Center",
      subtitle: "Interactive 3D overview of every safety report before lock and submission.",
    },
    queue: {
      title: "Five-Part Findings Review Queue",
      subtitle: "Plain-English evidence briefings — you decide Confirm, Dismiss, or Needs Follow-Up.",
    },
    analyzer: {
      title: "Live Case Analyzer & Sandbox",
      subtitle: "Test any case via visual form sliders, JSON, or ICH E2B(R3) XML in real time.",
    },
    cases: {
      title: "ICSR Cases Directory",
      subtitle: "Browse every case by Completeness, Consistency, Region, and Lock Readiness.",
    },
    health: {
      title: "Rule Health & Adversarial Evaluation",
      subtitle: "Plain-English accuracy metrics, 3D rule towers, live feedback health, and stress testing.",
    },
  };

  return (
    <div className="min-h-screen flex">
      {/* Enterprise Sidebar */}
      <aside
        className="hidden lg:flex flex-col w-68 shrink-0 border-r border-[var(--border-subtle)] p-5 sticky top-0 h-screen"
        style={{ background: "var(--surface-sidebar)", backdropFilter: "blur(16px)" }}
      >
        <div className="flex items-center gap-3 mb-7">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-extrabold text-[var(--text-primary)] tracking-tight text-base leading-none">
              SafetyLens
            </div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-400 mt-1">
              ICSR Studio · v0.4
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
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-left transition cursor-pointer border ${
                  active
                    ? "bg-gradient-to-r from-cyan-500/18 to-indigo-500/15 text-[var(--text-primary)] border-cyan-500/40 shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border-transparent"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? "text-cyan-400" : ""}`} />
                  <span>
                    <span className="block text-xs font-bold leading-tight">{item.label}</span>
                    <span className="block text-[10px] opacity-75">{item.desc}</span>
                  </span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Data Hub + Tour triggers */}
        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
          <button
            onClick={() => setDataHubOpen(true)}
            className="w-full py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-indigo-500/15 to-cyan-500/15 hover:from-indigo-500/25 hover:to-cyan-500/25 border border-cyan-500/35 text-xs font-bold text-cyan-400 flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Database className="w-4 h-4" /> Import / Export Hub
          </button>
          <button
            onClick={() => {
              setTourStep(0);
              setTourOpen(true);
            }}
            className="w-full py-2 px-3.5 rounded-xl bg-[var(--surface-inset)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Compass className="w-4 h-4 text-emerald-400" /> Guided Walkthrough
          </button>
          <div className="text-[10px] text-[var(--text-muted)] pt-1 leading-relaxed text-center">
            Read-only · Zero auto-edits · 100% offline core
          </div>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="sticky top-0 z-30 border-b border-[var(--border-subtle)] px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{ background: "var(--surface-header)", backdropFilter: "blur(16px)" }}
        >
          <div>
            <h1 className="text-lg font-extrabold text-[var(--text-primary)] tracking-tight leading-tight">
              {tabMeta[tab].title}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">{tabMeta[tab].subtitle}</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Clickable metric pills with plain-English tooltips */}
            {overview && (
              <div className="hidden xl:flex items-center gap-2 text-[11px] font-mono mr-1">
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse-slow" />
                  {overview.ms_per_case.toFixed(2)} ms/case
                  <InfoTip title={METRIC_META.ms_per_case.title} body={METRIC_META.ms_per_case.tip} />
                </span>
                <span className="px-2.5 py-1 rounded-full bg-cyan-500/12 border border-cyan-500/30 text-cyan-400 inline-flex items-center gap-1.5">
                  FPR {(overview.clean_fpr * 100).toFixed(1)}%
                  <InfoTip title={METRIC_META.clean_fpr.title} body={METRIC_META.clean_fpr.tip} />
                </span>
              </div>
            )}

            <button
              onClick={() => setDataHubOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[var(--surface-inset)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Data Hub</span>
            </button>

            <button
              onClick={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-cyan-500/20 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Guided Tour</span>
            </button>

            <button
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              className="p-2 rounded-xl bg-[var(--surface-inset)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
              title={`Switch to ${theme === "dark" ? "Clinical Daylight" : "Midnight Pro"} theme`}
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            </button>
          </div>

          {/* Mobile/tablet nav pills */}
          <div className="flex w-full lg:hidden items-center gap-1.5 flex-wrap pt-1">
            {navItems.map((n) => (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  tab === n.id
                    ? "bg-cyan-500 text-slate-950"
                    : "bg-[var(--surface-inset)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                }`}
              >
                {n.label}
              </button>
            ))}
          </div>
        </header>

        <main className="p-5 sm:p-7 max-w-[1440px] w-full mx-auto space-y-6 flex-1">
          {error && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-400">
              API connection error: {error}
            </div>
          )}

          {/* First-visit friendly welcome banner */}
          {showWelcome && tab === "overview" && (
            <div className="no-print glass-panel rounded-3xl p-5 border-l-4 border-l-cyan-400 flex flex-wrap items-center justify-between gap-4 animate-fade-in">
              <div className="max-w-2xl">
                <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                  New to SafetyLens or ICSRs?
                </div>
                <p className="text-sm text-[var(--text-primary)] font-semibold mt-0.5">
                  Take a 60-second interactive walkthrough covering what safety reports are, how to spin the 3D Risk Universe, and how reviewers triage alerts.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setTourStep(0);
                    setTourOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Start 6-Step Tour
                </button>
                <button
                  onClick={() => {
                    setShowWelcome(false);
                    localStorage.setItem("safetylens_welcome_hidden", "1");
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Hide
                </button>
              </div>
            </div>
          )}

          {overview && tab === "overview" && (
            <div className="space-y-6 animate-fade-in">
              {/* Executive KPI Grid */}
              <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
                {[
                  {
                    label: "Cases Checked",
                    val: overview.cases_checked,
                    color: "text-[var(--text-primary)]",
                    tip: "Total ICSRs scanned read-only across structured fields, narratives, attachments, and labels.",
                  },
                  {
                    label: "Hold Before Lock",
                    val: overview.status_counts.HOLD_BEFORE_LOCK,
                    color: "text-rose-400",
                    tip: STATUS_META.HOLD_BEFORE_LOCK.tip,
                  },
                  {
                    label: "Review Needed",
                    val: overview.status_counts.REVIEW_RECOMMENDED,
                    color: "text-amber-400",
                    tip: STATUS_META.REVIEW_RECOMMENDED.tip,
                  },
                  {
                    label: "Ready to Lock",
                    val: overview.status_counts.READY_TO_LOCK,
                    color: "text-emerald-400",
                    tip: STATUS_META.READY_TO_LOCK.tip,
                  },
                  {
                    label: "Total Findings",
                    val: `${overview.findings_count}`,
                    sub: `${overview.severity_counts.CRITICAL}C · ${overview.severity_counts.HIGH}H`,
                    color: "text-orange-400",
                    tip: "Potential discrepancies requiring human review (not automatic errors!).",
                  },
                  {
                    label: "Reviews Logged",
                    val: overview.feedback_count,
                    color: "text-cyan-400",
                    tip: "Total human Confirm/Dismiss/Follow-Up dispositions powering live Rule Health.",
                  },
                ].map((k) => (
                  <div key={k.label} className="glass-panel glass-panel-hover rounded-2xl p-4">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-bold flex items-center justify-between gap-1">
                      <span>{k.label}</span>
                      <InfoTip title={k.label} body={k.tip} />
                    </div>
                    <div className={`text-2xl font-extrabold font-mono mt-1.5 ${k.color}`}>
                      {k.val}
                      {k.sub && (
                        <span className="ml-1.5 text-[11px] font-semibold text-[var(--text-muted)]">{k.sub}</span>
                      )}
                    </div>
                  </div>
                ))}
              </section>

              {/* Hero 3D Universe + Readable Findings by Rule */}
              <section className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <div className="xl:col-span-2 glass-panel rounded-3xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-cyan-400" /> 3D Case Risk Universe
                        <InfoTip
                          title="Completeness × Consistency × Risk"
                          body="Format checks only inspect the X-axis (Completeness). SafetyLens reveals the Y-axis (Consistency). Any sphere inside the red slab looks complete yet contains a dangerous conflict!"
                        />
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        Drag to orbit, use camera presets, or click any glowing sphere to open its side-by-side dossier.
                      </p>
                    </div>
                  </div>
                  <RiskUniverse3D
                    cases={overview.readiness}
                    links={overview.links}
                    theme={theme}
                    onSelectCase={(id) => void openCase(id)}
                  />
                </div>

                <div className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                        Findings by Rule
                        <InfoTip
                          title="Interactive Rule Breakdown"
                          body="Shows which of the 15 checks triggered alerts. Click any row to jump straight to those findings inside the Review Queue."
                        />
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">Click any rule to filter the Review Queue.</p>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[345px] overflow-y-auto pr-1.5 flex-1">
                    {overview.check_counts.map((cc) => {
                      const maxC = Math.max(...overview.check_counts.map((x) => x.count), 1);
                      const meta = CHECK_META[cc.check_id];
                      return (
                        <button
                          key={cc.check_id}
                          onClick={() => {
                            setQueueCheckSeed(cc.check_id);
                            setTab("queue");
                          }}
                          className="w-full text-left group p-2.5 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-cyan-400/45 transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono font-extrabold text-cyan-400 shrink-0">{cc.check_id}</span>
                              <span className="font-semibold text-[var(--text-primary)] truncate group-hover:text-cyan-400">
                                {meta?.shortTitle || cc.check_id}
                              </span>
                              {meta && (
                                <InfoTip title={`${meta.id} · ${meta.title}`} body={meta.plainEnglish} />
                              )}
                            </span>
                            <span className="font-mono font-bold text-[var(--text-secondary)] shrink-0">
                              {cc.count}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-800/35 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-500 to-indigo-500 transition-all"
                              style={{ width: `${(cc.count / maxC) * 100}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)] flex items-center gap-1">
                      Benchmark F1 / F2
                      <InfoTip title="Safety-Weighted Benchmark" body={METRIC_META.f2.tip} />
                    </span>
                    <span className="font-mono font-extrabold text-emerald-400">
                      {overview.micro_f1.toFixed(3)} / {overview.micro_f2.toFixed(3)}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          )}

          {tab === "queue" && (
            <ReviewQueueView
              findings={findings}
              initialCheckFilter={queueCheckSeed}
              onClearInitialCheck={() => setQueueCheckSeed("")}
              onOpenCase={(id) => void openCase(id)}
              onFeedback={(cid, chk, h, dec, note) => void submitFeedback(cid, chk, h, dec, note)}
            />
          )}

          {tab === "analyzer" && <AnalyzerView theme={theme} />}

          {tab === "cases" && (
            <CasesDirectoryView cases={cases} onOpenCase={(id) => void openCase(id)} />
          )}

          {tab === "health" && overview && (
            <HealthEvalView ruleHealth={ruleHealth} evalChecks={overview.evaluation_checks} theme={theme} />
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
        onFeedback={(cid, chk, h, dec, note) => void submitFeedback(cid, chk, h, dec, note)}
      />

      <WalkthroughModal
        open={tourOpen}
        step={tourStep}
        onStepChange={setTourStep}
        onJumpTab={setTab}
        onClose={() => setTourOpen(false)}
      />

      <ExportImportModal
        open={dataHubOpen}
        onClose={() => setDataHubOpen(false)}
        findingsCount={findings.length}
        feedbackItems={feedbackLog}
        onImportedCase={(detail) => setDrawerDetail(detail)}
      />
    </div>
  );
}

export default App;
