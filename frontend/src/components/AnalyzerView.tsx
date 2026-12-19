import { useState } from "react";
import { CheckCircle2, Code2, Download, FileCode2, Play, SlidersHorizontal, UploadCloud } from "lucide-react";
import { api } from "../api";
import { CHECK_META, FORM_PRESETS, STATUS_META } from "../data/glossary";
import type { CaseDetailData } from "../types";
import { CaseTimeline, HighlightedEvidence, SeverityBadge, StatusBadge } from "./Badges";
import { InfoTip } from "./InfoTip";
import { MiniRiskBeacon3D } from "./MiniRiskBeacon3D";

interface Props {
  theme: "dark" | "light";
}

export function AnalyzerView({ theme }: Props) {
  const [mode, setMode] = useState<"builder" | "code">("builder");
  const [filename, setFilename] = useState("sample_e2b_r3_icsr.xml");
  const [content, setContent] = useState("");
  const [form, setForm] = useState(FORM_PRESETS[0].data);
  const [result, setResult] = useState<CaseDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runFormCheck = async (data = form) => {
    setBusy(true);
    setError(null);
    const payload = {
      case_id: data.case_id,
      version: 1,
      jurisdiction: "EU",
      assessment_date: "2026-06-15",
      patient: { age: 48, sex: "female", medical_history: [] },
      suspect_product: {
        name: data.product,
        strength: data.strength,
        dose_per_intake: data.dose_per_intake,
        frequency_text: data.frequency_text,
        daily_dose: data.daily_dose,
        indication: data.indication,
        start_date: data.start_date,
        end_date: null,
      },
      concomitant_products: [],
      events: [
        {
          coded_term: data.event,
          onset_date: data.onset_date,
          end_date: null,
          seriousness_hospitalisation: data.hosp_flag,
          outcome: data.outcome,
          dechallenge: "unknown",
          causality: "possible",
          causality_rationale: "",
          listedness: "unknown",
          label_version: null,
          listedness_basis: "",
        },
      ],
      narrative: data.narrative,
      source_documents: [
        {
          doc_id: "LIVE-DOC-01",
          doc_type: "source document",
          date: "2026-06-10",
          page: 1,
          text: data.source_text,
        },
      ],
      follow_ups: [],
    };
    try {
      const res = await api.analyzeText(`${data.case_id}.json`, JSON.stringify(payload, null, 2));
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const runCodeCheck = async () => {
    if (!content.trim()) {
      setError("Paste a JSON or ICH E2B(R3) XML case, or click a sample button above.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setResult(await api.analyzeText(filename, content));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file: File) => {
    setBusy(true);
    setError(null);
    setFilename(file.name);
    setMode("code");
    try {
      setContent(await file.text());
      setResult(await api.analyzeFile(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const downloadResultJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${result.case.case_id}_report.json`;
    a.click();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top interactive banner with live 3D beacon */}
      <div className="glass-panel rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6">
        <MiniRiskBeacon3D status={result ? result.readiness.status : "IDLE"} theme={theme} />
        <div className="flex-1 text-center md:text-left">
          <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
            Real-Time Pre-Lock Sandbox
          </div>
          <h2 className="text-xl font-extrabold text-[var(--text-primary)] mt-0.5">
            {result ? (
              <>
                {result.case.case_id} —{" "}
                <span
                  className={
                    result.readiness.status === "HOLD_BEFORE_LOCK"
                      ? "text-rose-400"
                      : result.readiness.status === "REVIEW_RECOMMENDED"
                        ? "text-amber-400"
                        : "text-emerald-400"
                  }
                >
                  {STATUS_META[result.readiness.status].label}
                </span>
              </>
            ) : (
              "Live Case Analyzer & Guided Builder"
            )}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xl leading-relaxed">
            {result
              ? `Analyzed in ${result.elapsed_ms?.toFixed(2) ?? "?"} ms · ${result.findings.length} finding(s) · Completeness ${(result.readiness.completeness_score * 100).toFixed(0)}% · Consistency ${result.readiness.consistency_score}/100`
              : "No JSON or XML knowledge required! Use the Visual Form Builder to test mismatches live, or drop any ICH E2B(R3) XML / JSON case file."}
          </p>
        </div>
        <div className="flex items-center gap-1.5 bg-[var(--surface-inset)] p-1.5 rounded-2xl border border-[var(--border-subtle)] shrink-0">
          <button
            onClick={() => setMode("builder")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              mode === "builder" ? "bg-cyan-500 text-slate-950" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Guided Form
          </button>
          <button
            onClick={() => setMode("code")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              mode === "code" ? "bg-cyan-500 text-slate-950" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" /> JSON / XML
          </button>
        </div>
      </div>

      {mode === "builder" ? (
        <div className="glass-panel rounded-3xl p-6 space-y-5">
          {/* Quick Presets */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2 flex items-center gap-1.5">
              One-Click Scenario Presets
              <InfoTip
                title="Try Planting Errors Live"
                body="Click any preset to fill the form and instantly test how SafetyLens catches contradictions (or ignores negated statements like 'no hospitalisation')."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
              {FORM_PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setForm(p.data);
                    void runFormCheck(p.data);
                  }}
                  className="text-left rounded-2xl p-3 bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-cyan-400/50 transition cursor-pointer"
                >
                  <div className="text-xs font-bold text-[var(--text-primary)]">{p.label}</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Editable Form */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-400">Structured Database Fields</div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Suspect Drug</span>
                  <input
                    value={form.product}
                    onChange={(e) => setForm({ ...form, product: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Adverse Event</span>
                  <input
                    value={form.event}
                    onChange={(e) => setForm({ ...form, event: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Strength</span>
                  <input
                    value={form.strength}
                    onChange={(e) => setForm({ ...form, strength: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] font-mono text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Daily Dose</span>
                  <input
                    value={form.daily_dose}
                    onChange={(e) => setForm({ ...form, daily_dose: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] font-mono text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Frequency</span>
                  <select
                    value={form.frequency_text}
                    onChange={(e) => setForm({ ...form, frequency_text: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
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
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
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
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] font-mono text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Event Onset</span>
                  <input
                    type="date"
                    value={form.onset_date}
                    onChange={(e) => setForm({ ...form, onset_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] font-mono text-[var(--text-primary)]"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2.5 text-xs pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.hosp_flag}
                  onChange={(e) => setForm({ ...form, hosp_flag: e.target.checked })}
                  className="w-4 h-4 accent-cyan-500"
                />
                <span className="text-[var(--text-secondary)]">
                  Hospitalisation seriousness flag checked (<code>E.i.3.2c</code>)
                </span>
              </label>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-400">Free-Text Story &amp; Source</div>
              <label className="block space-y-1 text-xs">
                <span className="text-[var(--text-muted)]">Case Narrative</span>
                <textarea
                  value={form.narrative}
                  onChange={(e) => setForm({ ...form, narrative: e.target.value })}
                  className="w-full h-28 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[var(--text-muted)]">Attached Source Document</span>
                <textarea
                  value={form.source_text}
                  onChange={(e) => setForm({ ...form, source_text: e.target.value })}
                  className="w-full h-24 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => void runFormCheck()}
              disabled={busy}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4" /> {busy ? "Analyzing…" : "Run Pre-Lock Consistency Checks"}
            </button>
          </div>
        </div>
      ) : (
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
              <FileCode2 className="w-4 h-4 text-cyan-400" /> Paste raw SafetyLens JSON or ICH E2B(R3) XML
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const s = await api.sampleXml();
                  setFilename(s.filename);
                  setContent(s.content);
                }}
                className="px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-xs font-semibold text-cyan-400 cursor-pointer"
              >
                Load Sample E2B(R3) XML
              </button>
              <button
                onClick={async () => {
                  const s = await api.sampleClean();
                  setFilename(s.filename);
                  setContent(s.content);
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-400 cursor-pointer"
              >
                Load Clean JSON
              </button>
            </div>
          </div>

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFile(f);
            }}
            className="flex items-center justify-center gap-2 border border-dashed border-cyan-500/40 bg-cyan-500/5 hover:bg-cyan-500/10 rounded-2xl py-5 text-xs text-[var(--text-secondary)] cursor-pointer transition"
          >
            <UploadCloud className="w-5 h-5 text-cyan-400" />
            <span>Drop any <strong>.json</strong> or <strong>.xml</strong> ICSR file here, or click to browse</span>
            <input
              type="file"
              accept=".json,.xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
              }}
            />
          </label>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder='Paste ICH E2B(R3) XML or JSON case here, or click "Load Sample E2B(R3) XML".'
            className="w-full h-56 rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] focus:border-cyan-500/50 outline-none p-4 font-mono text-xs text-[var(--text-primary)] resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)] w-64"
            />
            <button
              onClick={() => void runCodeCheck()}
              disabled={busy}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4" /> {busy ? "Analyzing…" : "Run Pre-Lock Checks"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-400">
          {error}
        </div>
      )}

      {result && (
        <div className="glass-panel rounded-3xl p-6 space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-lg font-extrabold font-mono text-[var(--text-primary)]">{result.case.case_id}</h3>
              <StatusBadge status={result.readiness.status} showTip />
            </div>
            <button
              onClick={downloadResultJson}
              className="px-3 py-1.5 rounded-lg bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-cyan-400/50 text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download Report JSON
            </button>
          </div>

          <CaseTimeline points={result.timeline} />

          {result.findings.length === 0 ? (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-5 flex items-center gap-3 text-emerald-400 text-sm font-semibold">
              <CheckCircle2 className="w-5 h-5" />
              Clean pass — zero discrepancies detected across all active consistency checks.
            </div>
          ) : (
            <div className="space-y-3">
              {result.findings.map((f) => (
                <div
                  key={f.finding_hash}
                  className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-4 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={f.severity} />
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {f.check_id} · {CHECK_META[f.check_id]?.title || f.check_id}
                      </span>
                    </div>
                    <span className="font-mono text-[var(--text-muted)]">Risk {f.risk_score}/100</span>
                  </div>
                  <p><strong className="text-[var(--text-muted)]">1. Found:</strong> {f.what_was_found}</p>
                  <p><strong className="text-[var(--text-muted)]">2. Why:</strong> {f.why_flagged}</p>
                  <p><strong className="text-[var(--text-muted)]">3. Evidence:</strong> <HighlightedEvidence text={f.where_evidence_is} /></p>
                  <p><strong className="text-[var(--text-muted)]">4. Uncertain:</strong> {f.what_remains_uncertain}</p>
                  <p className="text-cyan-400 font-semibold"><strong>5. Review:</strong> {f.what_needs_review}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
