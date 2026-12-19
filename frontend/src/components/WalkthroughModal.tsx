import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Sparkles, X } from "lucide-react";
import { TOUR_STEPS } from "../data/glossary";

interface Props {
  open: boolean;
  step: number;
  onStepChange: (s: number) => void;
  onJumpTab: (tab: "overview" | "queue" | "analyzer" | "cases" | "health") => void;
  onClose: () => void;
}

export function WalkthroughModal({ open, step, onStepChange, onJumpTab, onClose }: Props) {
  if (!open) return null;
  const current = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, next));
    onStepChange(clamped);
    onJumpTab(TOUR_STEPS[clamped].tab);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-xl glass-panel rounded-3xl p-6 sm:p-7 shadow-2xl border border-cyan-500/30">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <Compass className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                {current.eyebrow}
              </div>
              <h2 className="text-lg font-extrabold text-[var(--text-primary)] leading-tight">
                {current.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[var(--surface-hover)] text-[var(--text-muted)] cursor-pointer"
            aria-label="Close walkthrough"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress segments */}
        <div className="grid grid-cols-6 gap-1.5 mb-5">
          {TOUR_STEPS.map((_, idx) => (
            <button
              key={idx}
              onClick={() => go(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx <= step
                  ? "bg-gradient-to-r from-cyan-400 to-indigo-500"
                  : "bg-[var(--border-subtle)] hover:bg-slate-500/50"
              }`}
              aria-label={`Jump to step ${idx + 1}`}
            />
          ))}
        </div>

        <p className="text-sm leading-relaxed text-[var(--text-secondary)] mb-4">
          {current.body}
        </p>

        <ul className="space-y-2.5 mb-6">
          {current.bullets.map((b, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 text-xs leading-relaxed p-2.5 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{b}</span>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
          <button
            onClick={() => go(step - 1)}
            disabled={step === 0}
            className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>

          <button
            onClick={() => {
              onJumpTab(current.tab);
              if (isLast) onClose();
              else go(step + 1);
            }}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 flex items-center gap-1.5 cursor-pointer"
          >
            {isLast ? (
              <>
                <Sparkles className="w-3.5 h-3.5" /> Finish Tour
              </>
            ) : (
              <>
                {current.actionLabel} <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
