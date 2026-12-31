import { STATUS_META } from "../data/glossary";
import type { ReadinessStatus, Severity, TimelinePoint } from "../types";
import { InfoTip } from "./InfoTip";

export function SeverityBadge({ severity }: { severity: Severity }) {
  const styles: Record<Severity, string> = {
    CRITICAL: "bg-rose-500/12 text-accent-rose border-rose-500/40",
    HIGH: "bg-orange-500/12 text-accent-ember border-orange-500/40",
    MEDIUM: "bg-amber-500/12 text-accent-amber border-amber-500/35",
    LOW: "bg-emerald-500/12 text-accent-emerald border-emerald-500/35",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold tracking-wider ${styles[severity]}`}>
      {severity}
    </span>
  );
}

export function StatusBadge({ status, showTip = false }: { status?: ReadinessStatus; showTip?: boolean }) {
  if (!status) return null;
  const meta = STATUS_META[status];
  const styles: Record<ReadinessStatus, string> = {
    HOLD_BEFORE_LOCK: "bg-rose-500/12 text-accent-rose border-rose-500/35",
    REVIEW_RECOMMENDED: "bg-amber-500/12 text-accent-amber border-amber-500/35",
    READY_TO_LOCK: "bg-emerald-500/12 text-accent-emerald border-emerald-500/35",
  };
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-bold tracking-wide ${styles[status]}`}>
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            status === "HOLD_BEFORE_LOCK"
              ? "bg-rose-400 animate-pulse"
              : status === "REVIEW_RECOMMENDED"
                ? "bg-amber-400"
                : "bg-emerald-400"
          }`}
        />
        {meta.label}
      </span>
      {showTip && <InfoTip title={meta.label} body={meta.tip} />}
    </span>
  );
}

export function RiskGauge({
  score,
  severity,
  size = "md",
}: {
  score: number;
  severity: Severity;
  size?: "sm" | "md";
}) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(100, score)) / 100);
  const stroke =
    severity === "CRITICAL" ? "#ef4444" : severity === "HIGH" ? "#f97316" : severity === "MEDIUM" ? "#f59e0b" : "#10b981";
  const box = size === "sm" ? "w-10 h-10" : "w-12 h-12";
  return (
    <div className={`relative ${box} flex items-center justify-center shrink-0`}>
      <svg className={`${box} -rotate-90`} viewBox="0 0 44 44">
        <circle cx="22" cy="22" r={r} fill="none" stroke="var(--svg-track)" strokeWidth="3.5" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="3.5"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[11px] font-extrabold font-mono text-[var(--text-primary)]">{score}</span>
    </div>
  );
}

export function ConsistencyRing({ score, status }: { score: number; status: ReadinessStatus }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(100, score)) / 100);
  const stroke = status === "HOLD_BEFORE_LOCK" ? "#ef4444" : status === "REVIEW_RECOMMENDED" ? "#f59e0b" : "#10b981";
  return (
    <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--svg-track)" strokeWidth="4" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="4"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-xs font-extrabold font-mono text-[var(--text-primary)]">{score}</span>
    </div>
  );
}

const KIND_COLOR: Record<string, string> = {
  start: "#f97316",
  onset: "#f43f5e",
  stop: "#71717a",
  end: "#10b981",
  label: "#d97706",
  assessed: "#a1a1aa",
};

export function CaseTimeline({ points }: { points?: TimelinePoint[] }) {
  if (!points || points.length < 2) return null;
  const timestamps = points.map((p) => new Date(p.date).getTime());
  const minT = Math.min(...timestamps);
  const maxT = Math.max(...timestamps);
  const span = Math.max(86400000, maxT - minT);

  const w = 680;
  const pad = 54;
  let lastX = -999;
  let stagger = 0;

  return (
    <div className="rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] px-3 py-2">
      <svg viewBox={`0 0 ${w} 80`} className="w-full h-[80px]">
        <line x1={pad} y1={40} x2={w - pad} y2={40} stroke="var(--svg-axis)" strokeWidth="2.5" strokeLinecap="round" />
        {points.map((pt, i) => {
          const x = pad + ((new Date(pt.date).getTime() - minT) / span) * (w - 2 * pad);
          stagger = Math.abs(x - lastX) < 84 ? (stagger + 1) % 2 : 0;
          lastX = x;
          const col = KIND_COLOR[pt.kind] ?? "#f97316";
          const yLbl = stagger === 0 ? 17 : 63;
          const yDt = stagger === 0 ? 28 : 74;
          return (
            <g key={`${pt.date}-${pt.label}-${i}`}>
              <circle cx={x} cy={40} r={5.5} fill={col} stroke="var(--bg-canvas)" strokeWidth={1.8} />
              <text x={x} y={yLbl} textAnchor="middle" fill={col} fontSize="10" fontWeight="700">
                {pt.label}
              </text>
              <text x={x} y={yDt} textAnchor="middle" fill="var(--svg-label-muted)" fontSize="9" fontFamily="monospace">
                {pt.date}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ChannelBadge({ evidence }: { evidence: string }) {
  const low = evidence.toLowerCase();
  let label = "Field Check";
  if (low.includes("vs source") || low.includes("doc-")) label = "vs. Source Doc";
  else if (low.includes("vs narrative")) label = "vs. Narrative";
  else if (low.includes("follow-up") || low.includes("follow_up") || low.includes("fu-")) label = "vs. Follow-Up";
  else if (low.includes("label")) label = "vs. Reference Label";
  else if (low.includes("peer") || low.includes("comparable") || low.includes("duplicate")) label = "vs. Peer Case";

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[10px] font-mono font-semibold text-[var(--text-secondary)]">
      {label}
    </span>
  );
}

export function HighlightedEvidence({ text }: { text: string }) {
  const parts = text.split(/("[^"]{1,260}")/g);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith('"') && part.endsWith('"') ? (
          <mark
            key={idx}
            className="bg-amber-400/20 text-accent-amber-soft border border-amber-500/40 rounded-md px-1.5 py-0.5 font-mono text-[11px]"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}
