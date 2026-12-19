import { useState } from "react";
import { CheckCircle2, FileCode2, Play, UploadCloud } from "lucide-react";
import { api } from "../api";
import type { CaseDetailData } from "../types";
import { CaseTimeline, HighlightedEvidence, SeverityBadge, StatusBadge } from "./Badges";

export function AnalyzerView() {
  const [filename, setFilename] = useState("sample_e2b_r3_icsr.xml");
  const [content, setContent] = useState("");
  const [result, setResult] = useState<CaseDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSampleXml = async () => {
    const s = await api.sampleXml();
    setFilename(s.filename);
    setContent(s.content);
    setError(null);
  };

  const loadSampleClean = async () => {
    const s = await api.sampleClean();
    setFilename(s.filename);
    setContent(s.content);
    setError(null);
  };

  const runAnalysis = async () => {
    if (!content.trim()) {
      setError("Paste a JSON or ICH E2B(R3) XML case, or load a sample above.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await api.analyzeText(filename, content);
      setResult(data);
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
    try {
      const text = await file.text();
      setContent(text);
      const data = await api.analyzeFile(file);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FileCode2 className="w-5 h-5 text-cyan-400" /> Live ICSR Analyzer (JSON &amp; ICH E2B(R3) XML)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Drop any case file or paste raw XML/JSON to run pre-lock consistency checks in real time.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadSampleXml}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-xs font-semibold text-cyan-200 cursor-pointer"
            >
              Load Sample E2B(R3) XML
            </button>
            <button
              onClick={loadSampleClean}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-200 cursor-pointer"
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
          className="flex items-center justify-center gap-2.5 border border-dashed border-slate-600/70 hover:border-cyan-400/60 bg-slate-950/50 rounded-xl py-4 px-4 text-xs text-slate-300 cursor-pointer mb-4 transition"
        >
          <UploadCloud className="w-4 h-4 text-cyan-400" />
          <span>Drag &amp; drop a <strong>.json</strong> or <strong>.xml</strong> ICSR file here, or click to browse</span>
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
          placeholder='Paste ICH E2B(R3) XML or SafetyLens case JSON here — or click "Load Sample E2B(R3) XML".'
          className="w-full h-56 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500/50 outline-none p-4 font-mono text-xs text-slate-200 resize-y"
        />

        <div className="flex items-center justify-between gap-3 mt-4">
          <input
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300 w-64"
          />
          <button
            onClick={() => void runAnalysis()}
            disabled={busy}
            className="px-5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" /> {busy ? "Analyzing…" : "Run Pre-Lock Checks"}
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {result && (
        <div className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-lg font-bold font-mono text-white">{result.case.case_id}</h3>
              <StatusBadge status={result.readiness.status} />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
              <span className="text-slate-300">
                Completeness: <strong className="text-cyan-300">{result.readiness.completeness_score.toFixed(2)}</strong>
              </span>
              <span className="text-slate-300">
                Consistency: <strong className="text-emerald-300">{result.readiness.consistency_score}/100</strong>
              </span>
              <span className="text-slate-400">{result.elapsed_ms?.toFixed(2)} ms</span>
            </div>
          </div>

          <CaseTimeline points={result.timeline} />

          {result.findings.length === 0 ? (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-5 flex items-center gap-3 text-emerald-200 text-sm">
              <CheckCircle2 className="w-5 h-5" />
              Ready to lock — zero consistency issues detected across active checks.
            </div>
          ) : (
            <div className="space-y-3">
              {result.findings.map((f) => (
                <div key={f.finding_hash} className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={f.severity} />
                      <span className="font-mono font-semibold text-white">{f.check_id}</span>
                    </div>
                    <span className="font-mono text-slate-400">Risk {f.risk_score}/100</span>
                  </div>
                  <p><strong className="text-slate-400">1. Found:</strong> {f.what_was_found}</p>
                  <p><strong className="text-slate-400">2. Why:</strong> {f.why_flagged}</p>
                  <p><strong className="text-slate-400">3. Evidence:</strong> <HighlightedEvidence text={f.where_evidence_is} /></p>
                  <p><strong className="text-slate-400">4. Uncertain:</strong> {f.what_remains_uncertain}</p>
                  <p className="text-cyan-200"><strong>5. Review:</strong> {f.what_needs_review}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
