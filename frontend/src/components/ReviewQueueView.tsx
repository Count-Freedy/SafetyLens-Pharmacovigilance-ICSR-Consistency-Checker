import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Columns2,
  Eye,
  LayoutList,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { CHECK_META, TAG_META } from "../data/glossary";
import type { FeedbackDecision, FindingItem } from "../types";
import { CaseTimeline, ChannelBadge, HighlightedEvidence, RiskGauge, SeverityBadge, StatusBadge } from "./Badges";
import { InfoTip } from "./InfoTip";

interface Props {
  findings: FindingItem[];
  initialCheckFilter: string;
  onClearInitialCheck: () => void;
  onOpenCase: (caseId: string) => void;
  onFeedback: (caseId: string, checkId: string, hash: string, decision: FeedbackDecision, note: string) => void;
}

type ReviewStateTab = "all" | "pending" | "confirmed" | "dismissed" | "needs_followup";

export function ReviewQueueView({
  findings,
  initialCheckFilter,
  onClearInitialCheck,
  onOpenCase,
  onFeedback,
}: Props) {
  const [search, setSearch] = useState("");
  const [sevFilter, setSevFilter] = useState("");
  const [chkFilter, setChkFilter] = useState(initialCheckFilter);
  const [tagFilter, setTagFilter] = useState("");
  const [stateTab, setStateTab] = useState<ReviewStateTab>("all");
  const [sortBy, setSortBy] = useState<"risk" | "check" | "case" | "unreviewed">("risk");
  const [viewMode, setViewMode] = useState<"cards" | "split">("split");
  const [selectedHash, setSelectedHash] = useState<string>("");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialCheckFilter) {
      setChkFilter(initialCheckFilter);
      onClearInitialCheck();
    }
  }, [initialCheckFilter, onClearInitialCheck]);

  const counts = useMemo(() => {
    let confirmed = 0;
    let dismissed = 0;
    let followup = 0;
    findings.forEach((f) => {
      if (f.feedback?.decision === "confirmed") confirmed++;
      else if (f.feedback?.decision === "dismissed") dismissed++;
      else if (f.feedback?.decision === "needs_followup") followup++;
    });
    const reviewed = confirmed + dismissed + followup;
    return { total: findings.length, reviewed, pending: findings.length - reviewed, confirmed, dismissed, followup };
  }, [findings]);

  const checkOptions = useMemo(() => Array.from(new Set(findings.map((f) => f.check_id))).sort(), [findings]);
  const tagOptions = useMemo(() => Array.from(new Set(findings.flatMap((f) => f.uncertainty_tags))).sort(), [findings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = findings.filter((f) => {
      if (sevFilter && f.severity !== sevFilter) return false;
      if (chkFilter && f.check_id !== chkFilter) return false;
      if (tagFilter && !f.uncertainty_tags.includes(tagFilter)) return false;
      const dec = f.feedback?.decision;
      if (stateTab === "pending" && dec) return false;
      if (stateTab === "confirmed" && dec !== "confirmed") return false;
      if (stateTab === "dismissed" && dec !== "dismissed") return false;
      if (stateTab === "needs_followup" && dec !== "needs_followup") return false;
      if (q) {
        const meta = CHECK_META[f.check_id];
        const hay = [
          f.case_id,
          f.check_id,
          meta?.title || "",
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

    return [...list].sort((a, b) => {
      if (sortBy === "check") return a.check_id.localeCompare(b.check_id) || b.risk_score - a.risk_score;
      if (sortBy === "case") return a.case_id.localeCompare(b.case_id) || b.risk_score - a.risk_score;
      if (sortBy === "unreviewed") {
        const au = a.feedback?.decision ? 1 : 0;
        const bu = b.feedback?.decision ? 1 : 0;
        return au - bu || b.risk_score - a.risk_score;
      }
      return b.risk_score - a.risk_score || a.case_id.localeCompare(b.case_id);
    });
  }, [findings, search, sevFilter, chkFilter, tagFilter, stateTab, sortBy]);

  const activeFinding = useMemo(() => {
    return filtered.find((f) => f.finding_hash === selectedHash) || filtered[0] || null;
  }, [filtered, selectedHash]);

  // Keyboard shortcuts in Split Triage mode (J/K navigate, C confirm, D dismiss, F follow-up)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (!activeFinding || !filtered.length) return;
      const idx = filtered.findIndex((f) => f.finding_hash === activeFinding.finding_hash);
      const k = ev.key.toLowerCase();
      if (k === "j") {
        const next = filtered[(idx + 1) % filtered.length];
        setSelectedHash(next.finding_hash);
      } else if (k === "k") {
        const prev = filtered[(idx - 1 + filtered.length) % filtered.length];
        setSelectedHash(prev.finding_hash);
      } else if (k === "c") {
        onFeedback(activeFinding.case_id, activeFinding.check_id, activeFinding.finding_hash, "confirmed", notesDraft[activeFinding.finding_hash] || "");
      } else if (k === "d") {
        onFeedback(activeFinding.case_id, activeFinding.check_id, activeFinding.finding_hash, "dismissed", notesDraft[activeFinding.finding_hash] || "");
      } else if (k === "f") {
        onFeedback(activeFinding.case_id, activeFinding.check_id, activeFinding.finding_hash, "needs_followup", notesDraft[activeFinding.finding_hash] || "");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeFinding, filtered, onFeedback, notesDraft]);

  const resetFilters = () => {
    setSearch("");
    setSevFilter("");
    setChkFilter("");
    setTagFilter("");
    setStateTab("all");
  };

  const renderFindingBody = (f: FindingItem) => {
    const meta = CHECK_META[f.check_id];
    const cur = f.feedback?.decision;
    const draft = notesDraft[f.finding_hash] ?? f.feedback?.reviewer_note ?? "";
    const steps = [
      { n: 1, label: "What was found", hint: "The exact field or statement that needs attention.", text: f.what_was_found, accent: "border-l-orange-500" },
      { n: 2, label: "Why it was flagged", hint: "Why standard format checks missed this issue.", text: f.why_flagged, accent: "border-l-zinc-500" },
      { n: 3, label: "Where the evidence is", hint: "Exact document, version, page, and quoted line.", text: f.where_evidence_is, accent: "border-l-amber-500", evidence: true },
      { n: 4, label: "What remains uncertain", hint: "Alternative explanations — source text is evidence, not automatic truth.", text: f.what_remains_uncertain, accent: "border-l-rose-500" },
      { n: 5, label: "Question for the reviewer", hint: "Decision prompt — SafetyLens never auto-edits case data.", text: f.what_needs_review, accent: "border-l-emerald-500", highlight: true },
    ];

    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3.5">
            <RiskGauge score={f.risk_score} severity={f.severity} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={f.severity} />
                <StatusBadge status={f.readiness_status} showTip />
                <span className="font-mono text-xs font-bold text-accent-ember">{f.check_id}</span>
                <ChannelBadge evidence={f.where_evidence_is} />
                {meta && <InfoTip title={`${meta.id} · ${meta.title}`} body={`${meta.plainEnglish} (E2B: ${meta.e2b})`} />}
              </div>
              <h3 className="text-base font-extrabold text-[var(--text-primary)] mt-1">
                {meta?.title || f.check_id}{" "}
                <span className="font-mono text-sm font-medium text-[var(--text-muted)]">· {f.case_id}</span>
              </h3>
              {meta && (
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Category: <strong className="text-[var(--text-secondary)]">{meta.category}</strong> · E2B(R3):{" "}
                  <code className="font-mono">{meta.e2b}</code> · Ref #{f.finding_hash}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={() => onOpenCase(f.case_id)}
            className="px-3.5 py-2 rounded-full bg-ember-soft hover:opacity-90 border text-xs font-bold text-accent-ember flex items-center gap-1.5 cursor-pointer transition"
          >
            <Eye className="w-3.5 h-3.5" /> Inspect Full Case
          </button>
        </div>

        {/* 5-step vertical stepper */}
        <ol className="space-y-2.5">
          {steps.map((st) => (
            <li
              key={st.n}
              className={`rounded-xl border-l-[3px] ${st.accent} bg-[var(--surface-inset)] border border-[var(--border-subtle)] px-4 py-2.5 text-xs leading-relaxed`}
            >
              <div className="flex items-center gap-1.5 font-bold text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-ember-soft text-accent-ember font-mono text-[10px]">
                  {st.n}
                </span>
                <span>{st.label}</span>
                <InfoTip title={st.label} body={st.hint} />
              </div>
              <div className={st.highlight ? "text-[var(--text-primary)] font-semibold" : "text-[var(--text-secondary)]"}>
                {st.evidence ? <HighlightedEvidence text={st.text} /> : st.text}
              </div>
            </li>
          ))}
        </ol>

        {/* Uncertainty Tags (clickable!) + Related Cases */}
        {(f.uncertainty_tags.length > 0 || f.related_case_ids.length > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {f.uncertainty_tags.map((t) => {
              const tm = TAG_META[t];
              return (
                <span key={t} className="inline-flex items-center gap-1">
                  <button
                    onClick={() => setTagFilter((prev) => (prev === t ? "" : t))}
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold transition cursor-pointer ${
                      tagFilter === t
                        ? "btn-ember border-transparent"
                        : "bg-[var(--surface-inset)] border-[var(--border-subtle)] text-accent-ember hover:border-[var(--border-strong)]"
                    }`}
                  >
                    {tm?.label || t}
                  </button>
                  {tm && <InfoTip title={tm.label} body={tm.tip} />}
                </span>
              );
            })}
            {f.related_case_ids.map((rid) => (
              <button
                key={rid}
                onClick={() => onOpenCase(rid)}
                className="px-2.5 py-1 rounded-full bg-amber-500/12 border border-amber-500/35 text-[11px] font-mono font-semibold text-accent-amber hover:bg-amber-500/22 cursor-pointer"
              >
                ↗ Related: {rid}
              </button>
            ))}
          </div>
        )}

        {/* Timeline */}
        {f.timeline && f.timeline.length >= 2 && <CaseTimeline points={f.timeline} />}

        {/* Reviewer Disposition + Note */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
          <input
            value={draft}
            onChange={(e) => setNotesDraft((prev) => ({ ...prev, [f.finding_hash]: e.target.value }))}
            placeholder="Optional reviewer note (e.g., 'Confirmed typo on page 2 letter' or 'Valid titration')…"
            className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none text-xs text-[var(--text-primary)]"
          />
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "confirmed", label: "Confirm Issue", shortKey: "C", icon: CheckCircle2, active: "bg-emerald-600 border-emerald-400 text-white" },
                { id: "dismissed", label: "Dismiss (False Alarm)", shortKey: "D", icon: XCircle, active: "bg-rose-600 border-rose-400 text-white" },
                { id: "needs_followup", label: "Needs Follow-Up", shortKey: "F", icon: Clock, active: "bg-amber-500 border-amber-300 text-slate-950" },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              const isSelected = cur === btn.id;
              return (
                <button
                  key={btn.id}
                  onClick={() => onFeedback(f.case_id, f.check_id, f.finding_hash, btn.id, draft)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    isSelected
                      ? btn.active
                      : "bg-[var(--surface-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {btn.label}
                  <kbd className="ml-1 text-[9px] font-mono opacity-60 px-1 rounded border border-current">
                    {btn.shortKey}
                  </kbd>
                </button>
              );
            })}
            {cur && (
              <span className="ml-auto text-[11px] font-medium text-accent-emerald">
                ✓ Saved to server ({cur.replaceAll("_", " ")})
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Triage Progress Strip */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
              Review Progress
              <InfoTip
                title="Human-in-the-Loop Triage"
                body="Confirming or dismissing findings logs your audit decision to reviewer_feedback.jsonl and continuously updates per-rule precision inside Rule Health — without ever altering source case data."
              />
            </span>
            <span className="font-mono text-[var(--text-muted)]">
              <strong className="text-accent-ember">{counts.reviewed}</strong> / {counts.total} reviewed
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--surface-inset)] overflow-hidden border border-[var(--border-subtle)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-500 transition-all duration-300"
              style={{ width: `${counts.total ? (counts.reviewed / counts.total) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* View switcher */}
        <div className="flex items-center gap-1.5 bg-[var(--surface-inset)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            onClick={() => setViewMode("split")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              viewMode === "split" ? "btn-ember" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" /> Split Inbox
          </button>
          <button
            onClick={() => setViewMode("cards")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              viewMode === "cards" ? "btn-ember" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" /> Cards
          </button>
        </div>
      </div>

      {/* State Tabs + Filters */}
      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `All (${counts.total})` },
              { id: "pending", label: `Unreviewed (${counts.pending})` },
              { id: "confirmed", label: `Confirmed (${counts.confirmed})` },
              { id: "dismissed", label: `Dismissed (${counts.dismissed})` },
              { id: "needs_followup", label: `Follow-Up (${counts.followup})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setStateTab(t.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition ${
                stateTab === t.id
                  ? "btn-contrast border-transparent"
                  : "bg-[var(--surface-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              {t.label}
            </button>
          ))}
          <span className="ml-auto hidden xl:inline text-[11px] text-[var(--text-muted)] font-mono">
            Shortcuts: J/K next·prev · C confirm · D dismiss · F follow-up
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case ID, drug name, symptom, quote, or rule…"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none text-xs text-[var(--text-primary)]"
            />
          </div>
          <select
            value={chkFilter}
            onChange={(e) => setChkFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="">All Rules</option>
            {checkOptions.map((c) => (
              <option key={c} value={c}>
                {c} · {CHECK_META[c]?.shortTitle || c}
              </option>
            ))}
          </select>
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="">All Uncertainty Tags</option>
            {tagOptions.map((t) => (
              <option key={t} value={t}>
                {TAG_META[t]?.label || t}
              </option>
            ))}
          </select>
          <select
            value={sevFilter}
            onChange={(e) => setSevFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          >
            <option value="risk">Sort: Highest Risk</option>
            <option value="unreviewed">Sort: Unreviewed First</option>
            <option value="check">Sort: Rule ID</option>
            <option value="case">Sort: Case ID</option>
          </select>
          {(search || sevFilter || chkFilter || tagFilter || stateTab !== "all") && (
            <button
              onClick={resetFilters}
              className="px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-500/10 text-accent-rose text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Main queue view */}
      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-sm text-[var(--text-muted)]">
          No findings match these filters. Click Reset above to view all alerts.
        </div>
      ) : viewMode === "split" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 items-start">
          {/* Left compact inbox list */}
          <div className="glass-panel rounded-2xl p-2 space-y-1.5 max-h-[720px] overflow-y-auto sticky top-24">
            {filtered.map((f) => {
              const selected = activeFinding?.finding_hash === f.finding_hash;
              const dec = f.feedback?.decision;
              return (
                <button
                  key={f.finding_hash}
                  onClick={() => setSelectedHash(f.finding_hash)}
                  className={`w-full text-left rounded-xl p-3 border transition cursor-pointer ${
                    selected
                      ? "bg-ember-soft border shadow-md"
                      : "bg-transparent border-transparent hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5">
                      <SeverityBadge severity={f.severity} />
                      <span className="font-mono text-[11px] font-bold text-[var(--text-primary)]">{f.case_id}</span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[var(--text-muted)]">{f.risk_score}</span>
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {f.check_id} · {CHECK_META[f.check_id]?.shortTitle || f.check_id}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">{f.what_was_found}</div>
                  {dec && (
                    <span className="inline-block mt-1.5 text-[10px] font-bold uppercase tracking-wide text-accent-emerald">
                      ✓ {dec.replaceAll("_", " ")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right rich detail pane */}
          <div data-tour="review-briefing" className="glass-panel rounded-2xl p-6">
            {activeFinding && renderFindingBody(activeFinding)}
          </div>
        </div>
      ) : (
        <div data-tour="review-briefing" className="space-y-4">
          {filtered.map((f) => (
            <article key={f.finding_hash} className="glass-panel glass-panel-hover rounded-2xl p-6">
              {renderFindingBody(f)}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
