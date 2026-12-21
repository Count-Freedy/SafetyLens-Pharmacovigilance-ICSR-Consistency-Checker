import { Database, Download, FileJson2, FileSpreadsheet, Printer, UploadCloud, X } from "lucide-react";
import type { CaseDetailData, FeedbackRecord } from "../types";
import { api, getExportUrl } from "../api";
import { useState } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  findingsCount: number;
  feedbackItems: FeedbackRecord[];
  onImportedCase: (detail: CaseDetailData) => void;
}

export function ExportImportModal({ open, onClose, findingsCount, feedbackItems, onImportedCase }: Props) {
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const downloadFeedbackBackup = () => {
    const blob = new Blob([JSON.stringify(feedbackItems, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "safetylens_feedback_backup.json";
    a.click();
    setStatus("Downloaded reviewer feedback backup (JSON).");
  };

  const handleImport = async (file: File) => {
    setError(null);
    setStatus(`Analyzing ${file.name}…`);
    try {
      const detail = await api.analyzeFile(file);
      setStatus(`Loaded ${detail.case.case_id} — opening inspector.`);
      onImportedCase(detail);
      onClose();
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : "Could not parse uploaded file.");
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl glass-panel rounded-3xl p-6 shadow-2xl border border-cyan-500/25 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center">
              <Database className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Data Hub — Import &amp; Export</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Understand what each file format does, export reports for QA teams, or drop in a new case.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-[var(--surface-hover)] text-[var(--text-muted)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Export options */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">Export Reports</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href={getExportUrl("csv")}
              download="safetylens_findings.csv"
              className="group rounded-2xl p-4 bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-emerald-400/50 transition flex items-start gap-3"
              >
              <FileSpreadsheet className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-xs text-[var(--text-primary)] flex items-center gap-1.5">
                  Findings CSV <Download className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed">
                  Best for <strong>Excel &amp; Google Sheets</strong>. Share {findingsCount} findings in QA meetings, filter by risk, or build pivot tables.
                </p>
              </div>
            </a>

           <a
             href={getExportUrl("json")}
             download="safetylens_findings.json"
             className="group rounded-2xl p-4 bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-cyan-400/50 transition flex items-start gap-3"
             >
              <FileJson2 className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-xs text-[var(--text-primary)] flex items-center gap-1.5">
                  Findings JSON <Download className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed">
                  Best for <strong>APIs, Python scripts, &amp; audits</strong>. Preserves nested evidence spans, hashes, and uncertainty tags losslessly.
                </p>
              </div>
            </a>

            <button
              onClick={downloadFeedbackBackup}
              className="group text-left rounded-2xl p-4 bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-purple-400/50 transition flex items-start gap-3 cursor-pointer"
            >
              <Database className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-xs text-[var(--text-primary)]">Reviewer Feedback Backup</div>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed">
                  Export your <strong>{feedbackItems.length}</strong> logged Confirm / Dismiss decisions &amp; notes as an audit-friendly JSON file.
                </p>
              </div>
            </button>

            <button
              onClick={() => {
                onClose();
                setTimeout(() => window.print(), 120);
              }}
              className="group text-left rounded-2xl p-4 bg-[var(--surface-inset)] border border-[var(--border-subtle)] hover:border-amber-400/50 transition flex items-start gap-3 cursor-pointer"
            >
              <Printer className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-xs text-[var(--text-primary)]">Print / Save as PDF</div>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed">
                  Capture the current dashboard view cleanly as a PDF summary for presentations or sign-off reviews.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Import dropzone */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">Import &amp; Analyze a Case</div>
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void handleImport(f);
            }}
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5 hover:bg-cyan-500/10 py-6 px-4 text-center cursor-pointer transition"
          >
            <UploadCloud className="w-6 h-6 text-cyan-400" />
            <div className="text-xs font-bold text-[var(--text-primary)]">
              Drop any <code className="font-mono text-cyan-400">.json</code> or ICH E2B(R3) <code className="font-mono text-cyan-400">.xml</code> case file
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Parsed read-only in memory — never overwrites your benchmark folder.
            </div>
            <input
              type="file"
              accept=".json,.xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImport(f);
              }}
            />
          </label>
        </div>

        {status && <div className="text-xs text-emerald-400 font-medium">{status}</div>}
        {error && <div className="text-xs text-rose-400 font-medium">{error}</div>}
      </div>
    </div>
  );
}
