import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Code2, Download, Play, Radio, SlidersHorizontal, Sparkles, WifiOff } from "lucide-react";
import { api, getApiMode } from "../api";
import { CHECK_META, FORM_PRESETS } from "../data/glossary";
import type { CaseDetailData } from "../types";
import { CaseTimeline, ChannelBadge, HighlightedEvidence, SeverityBadge, StatusBadge } from "./Badges";

const FREQ_MULT: Record<string, number> = {
  "once daily": 1,
  "twice daily": 2,
  "three times daily": 3,
  "four times daily": 4,
};

function computeDailyDose(strength: string, freq: string): string | null {
  const m = strength.match(/(\d+(?:\.\d+)?)\s*(mg|g|mcg|ug|µg|μg)\b/i);
  const mult = FREQ_MULT[freq.toLowerCase()];
  if (!m || !mult) return null;
  const val = parseFloat(m[1]) * mult;
  const pretty = Number.isInteger(val) ? String(val) : Number(val.toFixed(4)).toString();
  return `${pretty} ${m[2]}`;
}

export function SandboxView() {
  const [mode, setMode] = useState<"api" | "static" | "checking">("checking");
  const [tab, setTab] = useState<"form" | "xml">("form");
  const [form, setForm] = useState(FORM_PRESETS[0].data);
  const [xmlContent, setXmlContent] = useState("");
  const [xmlName, setXmlName] = useState("sample_e2b_r3_icsr.xml");
  const [result, setResult] = useState<CaseDetailData | null>(null);
  const [ranMode, setRanMode] = useState<"api" | "static" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const scrollToResults = () => {
    window.setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  };

  useEffect(() => {
    void getApiMode().then(setMode);
  }, []);

  const runForm = async (data = form) => {
    setBusy(true);
    setError(null);
    try {
      const resp = await api.analyzePreviewForm(data);
      setResult(resp.result);
      setRanMode(resp.mode);
      scrollToResults();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run check.");
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const runXml = async () => {
    if (!xmlContent.trim()) {
      setError("Paste JSON or ICH E2B(R3) XML, or load the sample XML below.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.analyzeText(xmlName, xmlContent);
      setResult(res);
      setRanMode(mode === "api" ? "api" : "static");
      scrollToResults();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse input.");
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const downloadJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${result.case.case_id}_report.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const autoSyncDailyDose = () => {
    const computed = computeDailyDose(form.strength, form.frequency_text);
    if (computed) {
      setForm({ ...form, dose_per_intake: form.strength, daily_dose: computed });
    }
  };

  const expectedDaily = computeDailyDose(form.strength, form.frequency_text);

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-24 sm:pt-28 pb-10 space-y-6 animate-fade-in overflow-x-clip">
      {/* Header + Honest Mode Badge */}
      <div className="glass-panel rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[var(--text-primary)]">
              Sandbox — Try SafetyLens Live
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-mono font-bold ${
                mode === "api"
                  ? "bg-emerald-500/12 border-emerald-500/40 text-accent-emerald"
                  : "bg-amber-500/12 border-amber-500/40 text-accent-amber"
              }`}
            >
              {mode === "api" ? <Radio className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {mode === "checking"
                ? "Detecting Engine…"
                : mode === "api"
                  ? "Live API Connected (15 Rules)"
                  : "Static Preview Mode (C1 / C3 / C5 / C6)"}
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] max-w-2xl leading-relaxed">
            {mode === "api"
              ? "No login needed. Connected to the full deterministic Python FastAPI engine — all 15 checks and custom E2B(R3) XML parsing run live."
              : "No login needed. Static mode runs a lightweight client-side preview for core rules C1, C3, C5, and C6 — run `uvicorn api.server:app` locally for all 15 rules and arbitrary XML."}
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[var(--surface-inset)] p-1 rounded-full border border-[var(--border-subtle)] shrink-0">
          <button
            onClick={() => setTab("form")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tab === "form" ? "btn-ember" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Guided Form
          </button>
          <button
            onClick={() => setTab("xml")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tab === "xml" ? "btn-ember" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" /> JSON / E2B XML
          </button>
        </div>
      </div>

      {tab === "form" ? (
        <div className="glass-panel rounded-3xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {FORM_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setForm(p.data);
                  void runForm(p.data);
                }}
                className="text-left rounded-2xl p-3.5 bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer transition min-w-0"
              >
                <div className="text-xs font-bold text-[var(--text-primary)]">{p.label}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{p.desc}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3 text-xs min-w-0">
              <div className="font-mono font-bold uppercase tracking-wider text-accent-ember">Structured Database Fields</div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Suspect Drug</span>
                  <input
                    value={form.product}
                    onChange={(e) => setForm({ ...form, product: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Adverse Event</span>
                  <input
                    value={form.event}
                    onChange={(e) => setForm({ ...form, event: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Strength</span>
                  <input
                    value={form.strength}
                    onChange={(e) => setForm({ ...form, strength: e.target.value, dose_per_intake: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none font-mono text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="flex items-center justify-between gap-1 text-[var(--text-muted)]">
                    <span>Daily Dose (C4)</span>
                    {expectedDaily && expectedDaily.toLowerCase() !== form.daily_dose.trim().toLowerCase() && (
                      <button
                        type="button"
                        onClick={autoSyncDailyDose}
                        className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-accent-ember hover:underline cursor-pointer"
                        title={`Auto-sync daily dose to ${expectedDaily}`}
                      >
                        <Sparkles className="w-2.5 h-2.5" /> Sync ({expectedDaily})
                      </button>
                    )}
                  </span>
                  <input
                    value={form.daily_dose}
                    onChange={(e) => setForm({ ...form, daily_dose: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none font-mono text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Frequency</span>
                  <select
                    value={form.frequency_text}
                    onChange={(e) => setForm({ ...form, frequency_text: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none text-[var(--text-primary)]"
                  >
                    <option value="once daily">once daily</option>
                    <option value="twice daily">twice daily</option>
                    <option value="three times daily">three times daily</option>
                    <option value="four times daily">four times daily</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Outcome</span>
                  <select
                    value={form.outcome}
                    onChange={(e) => setForm({ ...form, outcome: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none text-[var(--text-primary)]"
                  >
                    <option value="unknown">unknown</option>
                    <option value="recovered">recovered</option>
                    <option value="not recovered">not recovered</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Therapy Start</span>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none font-mono text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Event Onset</span>
                  <input
                    type="date"
                    value={form.onset_date}
                    onChange={(e) => setForm({ ...form, onset_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none font-mono text-[var(--text-primary)]"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.hosp_flag}
                  onChange={(e) => setForm({ ...form, hosp_flag: e.target.checked })}
                  className="w-4 h-4 accent-orange-500"
                />
                <span className="text-[var(--text-secondary)]">
                  Hospitalisation seriousness flag (<code>E.i.3.2c</code>)
                </span>
              </label>
            </div>

            <div className="space-y-3 text-xs min-w-0">
              <div className="font-mono font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Clinical Narrative &amp; Source
              </div>
              <label className="block space-y-1">
                <span className="text-[var(--text-muted)]">Case Narrative</span>
                <textarea
                  value={form.narrative}
                  onChange={(e) => setForm({ ...form, narrative: e.target.value })}
                  className="w-full h-28 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none p-3 text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-muted)]">Attached Source Document</span>
                <textarea
                  value={form.source_text}
                  onChange={(e) => setForm({ ...form, source_text: e.target.value })}
                  className="w-full h-24 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none p-3 text-[var(--text-primary)]"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              Tip: Changing Frequency without syncing Daily Dose intentionally triggers <strong>C4</strong> math verification.
            </span>
            <button
              onClick={() => void runForm()}
              disabled={busy}
              className="px-6 py-2.5 rounded-full btn-ember font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4" /> {busy ? "Running…" : "Inspect Case"}
            </button>
          </div>
        </div>
      ) : (
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={async () => {
                const s = await api.sampleXml();
                setXmlName(s.filename);
                setXmlContent(s.content);
              }}
              className="px-3.5 py-1.5 rounded-full bg-ember-soft border text-xs font-bold text-accent-ember cursor-pointer"
            >
              Load Sample ICH E2B(R3) XML
            </button>
            <button
              onClick={async () => {
                const s = await api.sampleClean();
                setXmlName(s.filename);
                setXmlContent(s.content);
              }}
              className="px-3.5 py-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/35 text-xs font-bold text-accent-emerald cursor-pointer"
            >
              Load Clean JSON
            </button>
          </div>
          <textarea
            value={xmlContent}
            onChange={(e) => setXmlContent(e.target.value)}
            placeholder="Paste ICH E2B(R3) XML or SafetyLens JSON here…"
            className="w-full h-52 rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-[var(--border-strong)] outline-none p-4 font-mono text-xs text-[var(--text-primary)]"
          />
          <div className="flex justify-end">
            <button
              onClick={() => void runXml()}
              disabled={busy}
              className="px-6 py-2.5 rounded-full btn-ember font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4" /> {busy ? "Inspecting…" : "Run Inspection"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-accent-rose font-medium">
          {error}
        </div>
      )}

      {result && (
        <div ref={resultsRef} className="glass-panel rounded-3xl p-6 space-y-4 animate-fade-in scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono font-extrabold text-lg text-[var(--text-primary)]">{result.case.case_id}</span>
              <StatusBadge status={result.readiness.status} showTip />
              {ranMode === "static" && (
                <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-500/12 border border-amber-500/35 text-accent-amber">
                  Client-side preview · C1/C3/C5/C6
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-[var(--text-muted)]">
                {result.elapsed_ms?.toFixed(2) ?? "?"} ms · {result.findings.length} finding(s)
              </span>
              <button
                onClick={downloadJson}
                className="px-3 py-1.5 rounded-full bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Download className="w-3.5 h-3.5 text-accent-ember" /> Download JSON
              </button>
            </div>
          </div>

          <CaseTimeline points={result.timeline} />

          {result.findings.length === 0 ? (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-4 text-sm font-semibold text-accent-emerald flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" /> Zero discrepancies detected in this check.
            </div>
          ) : (
            <div className="space-y-3">
              {result.findings.map((f) => (
                <div
                  key={f.finding_hash}
                  className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-4 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={f.severity} />
                      <strong className="font-mono text-[var(--text-primary)]">
                        {f.check_id} · {CHECK_META[f.check_id]?.title || f.check_id}
                      </strong>
                      <ChannelBadge evidence={f.where_evidence_is} />
                    </span>
                    <span className="font-mono text-[var(--text-muted)]">Risk {f.risk_score}/100</span>
                  </div>
                  <p><strong className="text-[var(--text-muted)]">1. Found:</strong> {f.what_was_found}</p>
                  <p><strong className="text-[var(--text-muted)]">2. Why:</strong> {f.why_flagged}</p>
                  <p><strong className="text-[var(--text-muted)]">3. Evidence:</strong> <HighlightedEvidence text={f.where_evidence_is} /></p>
                  <p><strong className="text-[var(--text-muted)]">4. Uncertain:</strong> {f.what_remains_uncertain}</p>
                  <p className="text-accent-ember font-semibold"><strong>5. Review:</strong> {f.what_needs_review}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
