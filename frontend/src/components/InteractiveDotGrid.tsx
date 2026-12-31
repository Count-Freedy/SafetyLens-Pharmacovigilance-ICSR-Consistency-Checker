import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/threeUtils";

interface Props {
  theme: "dark" | "light";
  className?: string;
}

/**
 * Lightweight 2D canvas interactive dot matrix for editorial pages.
 * Dots react to cursor proximity with warm ember-orange illumination and spring decay.
 */
export function InteractiveDotGrid({ theme, className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = theme === "dark";
    const reduced = prefersReducedMotion();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const spacing = 28;
    const influenceRadius = 148;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let glow: Float32Array = new Float32Array(0);

    const pointer = { x: -9999, y: -9999, active: false };
    let rafId = 0;
    let isVisible = true;
    let disposed = false;

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent?.clientWidth || window.innerWidth;
      height = parent?.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(width / spacing) + 1;
      rows = Math.ceil(height / spacing) + 1;
      glow = new Float32Array(cols * rows);
      drawFrame();
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      let anyHot = false;
      const baseRgb = isDark ? "255,255,255" : "20,19,17";
      const baseAlpha = isDark ? 0.085 : 0.1;
      const emberRgb = isDark ? "249,115,22" : "217,93,36";

      for (let r = 0; r < rows; r++) {
        const y = r * spacing + spacing * 0.5;
        for (let c = 0; c < cols; c++) {
          const x = c * spacing + spacing * 0.5;
          const idx = r * cols + c;
          let target = 0;

          if (pointer.active && !reduced) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < influenceRadius) {
              target = Math.pow(1 - dist / influenceRadius, 1.75);
            }
          }

          const current = glow[idx];
          const next = reduced ? 0 : current + (target - current) * (target > current ? 0.24 : 0.075);
          glow[idx] = next < 0.004 ? 0 : next;
          if (glow[idx] > 0) anyHot = true;

          const intensity = glow[idx];
          const radius = 1.05 + intensity * 2.15;

          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          if (intensity > 0.02) {
            const alpha = Math.min(0.92, baseAlpha + intensity * (isDark ? 0.78 : 0.7));
            ctx.fillStyle = `rgba(${emberRgb},${alpha.toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(${baseRgb},${baseAlpha})`;
          }
          ctx.fill();
        }
      }

      if (!anyHot && !pointer.active) {
        rafId = 0;
        return;
      }
      if (!disposed && isVisible && !reduced) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    };

    const kick = () => {
      if (!disposed && isVisible && !reduced && !rafId) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = pointer.x >= -influenceRadius && pointer.y >= -influenceRadius && pointer.x <= width + influenceRadius && pointer.y <= height + influenceRadius;
      if (pointer.active) kick();
    };

    const onPointerLeave = () => {
      pointer.active = false;
      kick();
    };

    const onVisibility = () => {
      isVisible = !document.hidden;
      if (isVisible) kick();
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    resize();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 ${className}`}
    />
  );
}
