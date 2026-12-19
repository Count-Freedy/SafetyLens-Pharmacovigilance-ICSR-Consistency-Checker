import type { ReadinessStatus, Severity, TimelinePoint } from "../types";

export function SeverityBadge({ severity }: { severity: Severity }) {
  const styles: Record<Severity, string> = {
    CRITICAL: "bg-rose-500/15 text-rose-300 border-rose-500/40",
    HIGH: "bg-orange-500/15 text-orange-300 border-orange-500/40",
    MEDIUM: "bg-amber-500/15 text-amber-300 border-amber-500/35",
    LOW: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold tracking-wide ${styles[severity]}`}>
      {severity}
    </span>
  );
}

export function StatusBadge({ status }: { status?: ReadinessStatus }) {
  if (!status) return null;
  const styles: Record<ReadinessStatus, string> = {
    HOLD_BEFORE_LOCK: "bg-rose-500/12 text-rose-300 border-rose-500/35",
    REVIEW_RECOMMENDED: "bg-amber-500/12 text-amber-300 border-amber-500/35",
    READY_TO_LOCK: "bg-emerald-500/12 text-emerald-300 border-emerald-500/35",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold tracking-wide ${styles[status]}`}>
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status === "HOLD_BEFORE_LOCK"
            ? "bg-rose-400 animate-pulse"
            : status === "REVIEW_RECOMMENDED"
              ? "bg-amber-400"
              : "bg-emerald-400"
        }`}
      />
      {status.replaceAll("_", " ")}
    </span>
  );
}

export function RiskGauge({ score, severity }: { score: number; severity: Severity }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(100, score)) / 100);
  const stroke =
    severity === "CRITICAL" ? "#ef4444" : severity === "HIGH" ? "#f97316" : severity === "MEDIUM" ? "#facc15" : "#10b981";
  return (
    <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 44 44">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="3.5" />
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
      <span className="absolute text-[11px] font-bold font-mono text-white">{score}</span>
    </div>
  );
}

const KIND_COLOR: Record<string, string> = {
  start: "#38bdf8",
  onset: "#f97316",
  stop: "#94a3b8",
  end: "#10b981",
  label: "#c084fc",
  assessed: "#facc15",
};

export function CaseTimeline({ points }: { points?: TimelinePoint[] }) {
  if (!points || points.length < 2) return null;
  const timestamps = points.map((p) => new Date(p.date).getTime());
  const minT = Math.min(...timestamps);
  const maxT = Math.max(...timestamps);
  const span = Math.max(86400000, maxT - minT);

  const w = 680;
  const pad = 52;
  let lastX = -999;
  let stagger = 0;

  return (
    <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 px-3 py-2">
      <svg viewBox={`0 0 ${w} 78`} className="w-full h-[78px]">
        <line x1={pad} y1={39} x2={w - pad} y2={39} stroke="#334155" strokeWidth="2" strokeLinecap="round" />
        {points.map((pt, i) => {
          const x = pad + ((new Date(pt.date).getTime() - minT) / span) * (w - 2 * pad);
          stagger = Math.abs(x - lastX) < 82 ? (stagger + 1) % 2 : 0;
          lastX = x;
          const col = KIND_COLOR[pt.kind] ?? "#38bdf8";
          const yLbl = stagger === 0 ? 17 : 61;
          const yDt = stagger === 0 ? 28 : 72;
          return (
            <g key={`${pt.date}-${pt.label}-${i}`}>
              <circle cx={x} cy={39} r={5} fill={col} stroke="#060a14" strokeWidth={1.5} />
              <text x={x} y={yLbl} textAnchor="middle" fill={col} fontSize="10" fontWeight="600">
                {pt.label}
              </text>
              <text x={x} y={yDt} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                {pt.date}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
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
            className="bg-amber-400/15 text-amber-200 border border-amber-400/25 rounded px-1 py-0.5 font-mono text-[12px]"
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
