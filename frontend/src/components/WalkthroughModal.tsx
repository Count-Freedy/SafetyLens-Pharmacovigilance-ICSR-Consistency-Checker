import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Sparkles, X } from "lucide-react";

type WorkbenchTab = "overview" | "queue" | "analyzer" | "cases" | "health";

interface SpotlightStep {
  tab: WorkbenchTab;
  selector: string;
  title: string;
  body: string;
  tryIt: string;
}

const SPOTLIGHT_STEPS: SpotlightStep[] = [
  {
    tab: "overview",
    selector: '[data-tour="risk-universe"]',
    title: "3D Case Risk Universe",
    body: "Each faceted shape is one safety report plotted across Completeness, Consistency, and Risk. Crimson octahedrons sit inside the danger zone — complete on paper, conflicted in text.",
    tryIt: "Toggle Spread or click any 3D node to focus & open its dossier.",
  },
  {
    tab: "queue",
    selector: '[data-tour="review-briefing"]',
    title: "Five-Part Evidence Briefing",
    body: "Every alert separates finding, rationale, exact quote, uncertainty, and reviewer question. Channel badges show whether a conflict hits the Source Doc or Narrative.",
    tryIt: "Use J/K to navigate and C / D / F to Confirm, Dismiss, or Follow Up.",
  },
  {
    tab: "analyzer",
    selector: '[data-tour="analyzer-presets"]',
    title: "Live Analyzer & Presets",
    body: "Test mismatches immediately with one-click scenarios, tweak Daily Dose (C4), or drop any ICH E2B(R3) XML file straight into the browser.",
    tryIt: "Click a preset card and watch the 3D Risk Beacon react live.",
  },
  {
    tab: "cases",
    selector: '[data-tour="cases-grid"]',
    title: "Portfolio Cases Directory",
    body: "Compare Completeness bars against Consistency rings across every case. Notice how ICSR-103 scores 100% Complete yet only 3/100 Consistent.",
    tryIt: "Click any card to open its timeline and copy a shareable deep link.",
  },
  {
    tab: "health",
    selector: '[data-tour="prism-city"]',
    title: "3D Benchmark Prism City",
    body: "Inspect live rule metrics across C1–C15 — real counts, F2 safety focus, and honest adversarial OCR exposure.",
    tryIt: "Switch between Defects Caught (TP), Stress Impact, and F2 Score.",
  },
];

interface Props {
  open: boolean;
  step: number;
  onStepChange: (s: number) => void;
  onJumpTab: (tab: WorkbenchTab) => void;
  onClose: () => void;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function WalkthroughModal({ open, step, onStepChange, onJumpTab, onClose }: Props) {
  const [rect, setRect] = useState<RectBox | null>(null);
  const [cardSize, setCardSize] = useState({ w: 340, h: 250 });
  const [vp, setVp] = useState({ w: 1280, h: 720 });
  const cardRef = useRef<HTMLDivElement | null>(null);

  const clampedStep = Math.max(0, Math.min(SPOTLIGHT_STEPS.length - 1, step));
  const current = SPOTLIGHT_STEPS[clampedStep];
  const isLast = clampedStep === SPOTLIGHT_STEPS.length - 1;

  const go = useCallback(
    (next: number) => {
      const idx = Math.max(0, Math.min(SPOTLIGHT_STEPS.length - 1, next));
      onStepChange(idx);
      onJumpTab(SPOTLIGHT_STEPS[idx].tab);
    },
    [onStepChange, onJumpTab]
  );

  // Immediately sync Workbench tab when tour opens so Step 1 works from ANY active tab
  useEffect(() => {
    if (open) {
      onJumpTab(current.tab);
    }
  }, [open, current.tab, onJumpTab]);

  // Poll cleanly via requestAnimationFrame (up to ~650ms) until target element mounts & has non-zero rect
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let raf = 0;
    const startTime = performance.now();
    let scrolled = false;

    const measure = () => {
      if (cancelled) return;
      setVp({ w: window.innerWidth, h: window.innerHeight });
      const el = document.querySelector(current.selector) as HTMLElement | null;
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          if (!scrolled) {
            scrolled = true;
            el.scrollIntoView({ behavior: "smooth", block: "center" });
          }
          const pad = 8;
          setRect({
            top: Math.max(4, r.top - pad),
            left: Math.max(4, r.left - pad),
            width: Math.min(window.innerWidth - 8, r.width + pad * 2),
            height: Math.min(window.innerHeight - 8, r.height + pad * 2),
          });
        } else {
          setRect(null);
        }
      } else {
        setRect(null);
      }

      if (performance.now() - startTime < 680) {
        raf = requestAnimationFrame(measure);
      }
    };

    raf = requestAnimationFrame(measure);

    const onScrollOrResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open, current.selector]);

  // Measure actual rendered coachmark card dimensions so Back/Next NEVER clip on smaller laptops
  useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const updateSize = () => {
      const r = cardRef.current?.getBoundingClientRect();
      if (r && r.width > 0 && r.height > 0) {
        setCardSize({ w: r.width, h: r.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(cardRef.current);
    return () => ro.disconnect();
  }, [open, clampedStep]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") {
        if (isLast) onClose();
        else go(clampedStep + 1);
      } else if (e.key === "ArrowLeft" && clampedStep > 0) {
        go(clampedStep - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, clampedStep, isLast, go, onClose]);

  if (!open || typeof document === "undefined") return null;

  const cardW = Math.min(344, vp.w - 32);
  const cardH = Math.min(cardSize.h || 250, vp.h - 96);

  let preferredTop = Math.max(72, vp.h / 2 - cardH / 2);
  let preferredLeft = Math.max(16, vp.w / 2 - cardW / 2);

  if (rect) {
    const spaceRight = vp.w - (rect.left + rect.width);
    const spaceLeft = rect.left;
    const spaceBelow = vp.h - (rect.top + rect.height);
    const spaceAbove = rect.top - 72;

    if (spaceRight >= cardW + 24) {
      preferredLeft = rect.left + rect.width + 16;
      preferredTop = rect.top;
    } else if (spaceLeft >= cardW + 24) {
      preferredLeft = rect.left - cardW - 16;
      preferredTop = rect.top;
    } else if (spaceBelow >= cardH + 28) {
      preferredTop = rect.top + rect.height + 14;
      preferredLeft = rect.left;
    } else if (spaceAbove >= cardH + 28) {
      preferredTop = rect.top - cardH - 14;
      preferredLeft = rect.left;
    } else {
      preferredTop = vp.h - cardH - 20;
      preferredLeft = vp.w - cardW - 20;
    }
  }

  // Strictly clamp inside viewport with >= 20px bottom breathing room
  const top = Math.min(Math.max(preferredTop, 72), Math.max(72, vp.h - cardH - 20));
  const left = Math.min(Math.max(preferredLeft, 16), Math.max(16, vp.w - cardW - 16));

  return createPortal(
    <div className="fixed inset-0 z-[9990] pointer-events-none">
      {/* Unblurred crisp SVG spotlight cutout mask */}
      <svg className="fixed inset-0 w-full h-full pointer-events-auto" onClick={onClose}>
        <defs>
          <mask id="sl-spotlight-mask">
            <rect width="100%" height="100%" fill="#ffffff" />
            {rect && (
              <rect
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx={20}
                fill="#000000"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="var(--surface-backdrop)"
          mask="url(#sl-spotlight-mask)"
        />
        {rect && (
          <rect
            x={rect.left}
            y={rect.top}
            width={rect.width}
            height={rect.height}
            rx={20}
            fill="none"
            stroke="var(--accent-brand)"
            strokeWidth={2.5}
          />
        )}
      </svg>

      {/* Strictly viewport-clamped coachmark card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-label={`Tour step ${clampedStep + 1} of ${SPOTLIGHT_STEPS.length}`}
        className="fixed pointer-events-auto rounded-2xl border border-[var(--border-strong)] p-4 sm:p-5 shadow-2xl space-y-3 max-h-[calc(100vh-96px)] overflow-y-auto"
        style={{
          top,
          left,
          width: cardW,
          background: "var(--surface-card-elevated)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-accent-ember">
              Step {clampedStep + 1} / {SPOTLIGHT_STEPS.length}
            </div>
            <h3 className="text-sm font-extrabold text-[var(--text-primary)] mt-0.5 leading-tight">
              {current.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            aria-label="Close tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{current.body}</p>

        <div className="rounded-xl bg-ember-soft border px-3 py-2 text-[11px] text-[var(--text-primary)] leading-snug">
          <strong className="text-accent-ember">Try it:</strong> {current.tryIt}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1.5">
          <div className="flex items-center gap-1.5">
            {SPOTLIGHT_STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => go(i)}
                aria-label={`Go to step ${i + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === clampedStep ? "w-5 bg-orange-500" : "w-1.5 bg-[var(--surface-track)] hover:bg-orange-500/50"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => go(clampedStep - 1)}
              disabled={clampedStep === 0}
              className="p-1.5 rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
              aria-label="Previous step"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                if (isLast) onClose();
                else go(clampedStep + 1);
              }}
              className="px-3.5 py-1.5 rounded-full btn-ember text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              {isLast ? (
                <>
                  <Sparkles className="w-3 h-3" /> Done
                </>
              ) : (
                <>
                  Next <ArrowRight className="w-3 h-3" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
