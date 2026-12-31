import { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";

interface Props {
  title?: string;
  body: string;
  size?: "sm" | "md";
}

export function InfoTip({ title, body, size = "sm" }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={title || "More information"}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-accent-ember hover:bg-orange-500/10 transition cursor-pointer ${
          size === "sm" ? "w-4 h-4" : "w-5 h-5"
        }`}
      >
        <Info className={size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} />
      </button>
      {open && (
        <span
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-[70] w-64 rounded-xl p-3 text-left text-[11px] leading-relaxed shadow-2xl border border-[var(--border-strong)] bg-[var(--tip-bg)] text-[var(--text-primary)] pointer-events-auto"
        >
          {title && <span className="block font-bold text-accent-ember mb-1">{title}</span>}
          <span className="block text-[var(--text-secondary)]">{body}</span>
        </span>
      )}
    </span>
  );
}
