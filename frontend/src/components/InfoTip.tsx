import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

interface Props {
  title?: string;
  body: string;
  size?: "sm" | "md";
}

export function InfoTip({ title, body, size = "sm" }: Props) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);

  const reposition = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const br = btn.getBoundingClientRect();
    const tipW = tipRef.current?.offsetWidth || 264;
    const tipH = tipRef.current?.offsetHeight || 110;
    const margin = 12;

    // Auto-flip vertically: open below if not enough room above (e.g., top header pills)
    const spaceAbove = br.top - margin;
    const openAbove = spaceAbove >= tipH + 10;
    const rawTop = openAbove ? br.top - tipH - 8 : br.bottom + 8;
    const top = Math.min(Math.max(rawTop, margin), window.innerHeight - tipH - margin);

    // Clamp horizontally so right-edge icons never clip off screen
    const rawLeft = br.left + br.width / 2 - tipW / 2;
    const left = Math.min(Math.max(rawLeft, margin), window.innerWidth - tipW - margin);

    setCoords({ top, left, ready: true });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    reposition();
    const raf = requestAnimationFrame(reposition);
    return () => cancelAnimationFrame(raf);
  }, [open, reposition]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (btnRef.current?.contains(target) || tipRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScroll = () => setOpen(false);
    const onResize = () => reposition();

    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, reposition]);

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={btnRef}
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

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            onClick={(e) => e.stopPropagation()}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            className="fixed z-[9999] w-[264px] max-w-[calc(100vw-24px)] rounded-xl p-3 text-left text-[11px] leading-relaxed shadow-2xl border border-[var(--border-strong)] pointer-events-auto"
            style={{
              top: coords.top,
              left: coords.left,
              background: "var(--tip-bg)",
              color: "var(--text-primary)",
              visibility: coords.ready ? "visible" : "hidden",
            }}
          >
            {title && <span className="block font-bold text-accent-ember mb-1">{title}</span>}
            <span className="block text-[var(--text-secondary)]">{body}</span>
          </div>,
          document.body
        )}
    </span>
  );
}
