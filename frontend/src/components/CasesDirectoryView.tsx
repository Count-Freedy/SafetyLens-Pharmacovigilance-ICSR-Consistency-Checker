import { useMemo, useState } from "react";
import { ArrowUpDown, Eye, Globe2, LayoutGrid, Search, Table2 } from "lucide-react";
import { CHECK_META, METRIC_META } from "../data/glossary";
import type { CaseListItem } from "../types";
import { ConsistencyRing, StatusBadge } from "./Badges";
import { InfoTip } from "./InfoTip";

interface Props {
  cases: CaseListItem[];
  onOpenCase: (caseId: string) => void;
}

export function CasesDirectoryView({ cases, onOpenCase }: Props) {
  const [view, setView] = useState<"grid" | "table">("grid");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [jurFilter, setJurFilter] = useState("");
  const [sortBy, setSortBy] = useState<"risk" | "completeness" | "consistency" | "case_id">("risk");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = cases.filter((c) => {
      if (statusFilter && c.readiness.status !== statusFilter) return false;
      if (jurFilter && c.jurisdiction !== jurFilter) return false;
      if (q) {
        const hay = `${c.case_id} ${c.product} ${c.event} ${c.readiness.triggered_checks.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "completeness") return a.readiness.completeness_score - b.readiness.completeness_score;
      if (sortBy === "consistency") return a.readiness.consistency_score - b.readiness.consistency_score;
      if (sortBy === "case_id") return a.case_id.localeCompare(b.case_id);
      return b.readiness.max_finding_risk - a.readiness.max_finding_risk;
    });
  }, [cases, search, statusFilter, jurFilter, sortBy]);

  const jurisdictions = useMemo(() => Array.from(new Set(cases.map((c) => c.jurisdiction))).sort(), [cases]);

  const stats = useMemo(() => {
    const hold = cases.filter((c) => c.readiness.status === "HOLD_BEFORE_LOCK").length;
    const rev = cases.filter((c) => c.readiness.status === "REVIEW_RECOMMENDED").length;
    const ready = cases.filter((c) => c.readiness.status === "READY_TO_LOCK").length;
    const wellDoc = cases.filter((c) => c.readiness.well_documented).length;
    return { hold, rev, ready, wellDoc };
  }, [cases]);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Mini stats strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total Cases", val: cases.length, color: "text-[var(--text-primary)]", tip: "Every ICSR loaded from data/cases/ and analyzed read-only." },
          { label: "Well Documented (≥0.8)", val: stats.wellDoc, color: "text-accent-ember", tip: METRIC_META.completeness.tip },
          { label: "Hold / Review", val: `${stats.hold} / ${stats.rev}`, color: "text-accent-amber", tip: "Cases needing human check before locking and submitting." },
          { label: "Ready to Lock", val: stats.ready, color: "text-accent-emerald", tip: "Zero consistency issues found across all 15 checks." },
        ].map((s) => (
          <div key={s.label} className="glass-panel rounded-2xl p-4">
            <div className="text-[11px] text-[var(--text-muted)] font-medium flex items-center gap-1.5">
              {s.label} <InfoTip title={s.label} body={s.tip} />
            </div>
            <div className={`text-2xl font-extrabold font-mono mt-1 ${s.color}`}>{s.val}</div>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Case ID, product, reaction, or rule…"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none text-xs text-[var(--text-primary)]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
        >
          <option value="">All Statuses</option>
          <option value="HOLD_BEFORE_LOCK">Hold Before Lock</option>
          <option value="REVIEW_RECOMMENDED">Review Recommended</option>
          <option value="READY_TO_LOCK">Ready to Lock</option>
        </select>
        <select
          value={jurFilter}
          onChange={(e) => setJurFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
        >
          <option value="">All Regions</option>
          {jurisdictions.map((j) => (
            <option key={j} value={j}>{j}</option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
        >
          <option value="risk">Sort: Highest Risk</option>
          <option value="consistency">Sort: Lowest Consistency</option>
          <option value="completeness">Sort: Lowest Completeness</option>
          <option value="case_id">Sort: Case ID</option>
        </select>
        <div className="flex items-center gap-1 bg-[var(--surface-inset)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            onClick={() => setView("grid")}
            className={`p-1.5 rounded-lg cursor-pointer ${view === "grid" ? "btn-ember" : "text-[var(--text-muted)]"}`}
            title="Portfolio cards"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setView("table")}
            className={`p-1.5 rounded-lg cursor-pointer ${view === "table" ? "btn-ember" : "text-[var(--text-muted)]"}`}
            title="Sortable table"
          >
            <Table2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Grid view */}
      {view === "grid" ? (
        <div data-tour="cases-grid" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const borderGlow =
              c.readiness.status === "HOLD_BEFORE_LOCK"
                ? "border-t-2 border-t-rose-500/80"
                : c.readiness.status === "REVIEW_RECOMMENDED"
                  ? "border-t-2 border-t-amber-400/80"
                  : "border-t-2 border-t-emerald-500/70";
            return (
              <div
                key={c.case_id}
                onClick={() => onOpenCase(c.case_id)}
                className={`glass-panel glass-panel-hover rounded-2xl p-5 cursor-pointer flex flex-col gap-4 ${borderGlow}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-[var(--text-primary)]">{c.case_id}</span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-muted)]">
                        <Globe2 className="w-2.5 h-2.5" /> {c.jurisdiction} · v{c.version}
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <StatusBadge status={c.readiness.status} />
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-primary)] mt-2">{c.product}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {c.event} · {c.age ?? "?"}y {c.sex}
                    </div>
                  </div>
                  <div className="text-center">
                    <ConsistencyRing score={c.readiness.consistency_score} status={c.readiness.status} />
                    <div className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] font-semibold mt-0.5">
                      Consistency
                    </div>
                  </div>
                </div>

                {/* Completeness bar */}
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[var(--text-muted)]">Completeness</span>
                    <span className="font-mono font-bold text-accent-ember">
                      {(c.readiness.completeness_score * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--surface-inset)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                      style={{ width: `${c.readiness.completeness_score * 100}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap gap-1">
                    {c.readiness.triggered_checks.length > 0 ? (
                      c.readiness.triggered_checks.map((cid) => (
                        <span
                          key={cid}
                          className="px-2 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/35 text-[10px] font-mono font-bold text-accent-amber"
                          title={CHECK_META[cid]?.title}
                        >
                          {cid}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-accent-emerald font-semibold">✓ Clean</span>
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-accent-ember inline-flex items-center gap-1 shrink-0">
                    <Eye className="w-3.5 h-3.5" /> Inspect
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-4 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[var(--text-muted)] uppercase tracking-wider text-[10px] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="py-3 px-3">Case ID</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Product / Event</th>
                <th className="py-3 px-3">Region</th>
                <th className="py-3 px-3">
                  <button onClick={() => setSortBy("completeness")} className="inline-flex items-center gap-1 cursor-pointer">
                    Completeness <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button onClick={() => setSortBy("consistency")} className="inline-flex items-center gap-1 cursor-pointer">
                    Consistency <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">Triggered Rules</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((c) => (
                <tr key={c.case_id} className="hover:bg-[var(--surface-hover)] transition">
                  <td className="py-3 px-3 font-mono font-bold text-[var(--text-primary)]">{c.case_id}</td>
                  <td className="py-3 px-3"><StatusBadge status={c.readiness.status} /></td>
                  <td className="py-3 px-3 text-[var(--text-secondary)]">{c.product} · {c.event}</td>
                  <td className="py-3 px-3 font-mono text-[var(--text-muted)]">{c.jurisdiction}</td>
                  <td className="py-3 px-3 font-mono text-accent-ember">{(c.readiness.completeness_score * 100).toFixed(0)}%</td>
                  <td className="py-3 px-3 font-mono text-accent-emerald">{c.readiness.consistency_score}/100</td>
                  <td className="py-3 px-3 font-mono text-accent-amber">
                    {c.readiness.triggered_checks.map((id) => `${id} (${CHECK_META[id]?.shortTitle})`).join(", ") || "—"}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={() => onOpenCase(c.case_id)}
                      className="px-2.5 py-1 rounded-full bg-ember-soft hover:opacity-90 text-accent-ember border font-semibold cursor-pointer"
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
    </div>
  );
}
