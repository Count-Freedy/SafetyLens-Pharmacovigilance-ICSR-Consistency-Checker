import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/threeUtils";

interface Props {
  theme: "dark" | "light";
  className?: string;
}

interface Dot {
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  heat: number;
}

/**
 * Interactive physics dot field for editorial pages.
 * - Gentle ambient organic drift around each home anchor
 * - Cursor repulsion velocity within ~150px with ember-orange illumination
 * - Soft dot-to-dot elastic separation among displaced neighbors
 * - Faint hairline energy links between nearby active dots
 * - Caps DPR <= 1.5, pauses on document.hidden, static fallback on reduced motion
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
    const spacing = 42;
    const influenceRadius = 152;
    const influenceSq = influenceRadius * influenceRadius;
    const collisionDist = 20;
    const collisionSq = collisionDist * collisionDist;
    const linkDist = 66;
    const linkSq = linkDist * linkDist;

    let width = 0;
    let height = 0;
    let dots: Dot[] = [];

    const pointer = { x: -9999, y: -9999, active: false };
    let rafId = 0;
    let isVisible = true;
    let disposed = false;
    let time = 0;

    const buildGrid = () => {
      const parent = canvas.parentElement;
      width = parent?.clientWidth || window.innerWidth;
      height = parent?.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const nextDots: Dot[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const hx = c * spacing + spacing * 0.5;
          const hy = r * spacing + spacing * 0.5;
          nextDots.push({
            hx,
            hy,
            x: hx,
            y: hy,
            vx: 0,
            vy: 0,
            phase: (r * 0.73 + c * 1.17) % (Math.PI * 2),
            heat: 0,
          });
        }
      }
      dots = nextDots;
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      const baseColor = isDark ? "rgba(255,255,255,0.1)" : "rgba(20,19,17,0.11)";
      ctx.fillStyle = baseColor;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        ctx.beginPath();
        ctx.arc(d.hx, d.hy, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const stepAndDraw = () => {
      if (disposed || !isVisible) {
        rafId = 0;
        return;
      }

      time += 0.016;
      ctx.clearRect(0, 0, width, height);

      const baseRgb = isDark ? "255,255,255" : "20,19,17";
      const baseAlpha = isDark ? 0.1 : 0.11;
      const emberRgb = isDark ? "249,115,22" : "194,65,12";
      const activeIndices: number[] = [];

      // 1. Drift + cursor repulsion + spring restoration
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const driftX = Math.sin(time * 0.7 + d.phase) * 3.2;
        const driftY = Math.cos(time * 0.58 + d.phase * 1.3) * 3.2;
        const tx = d.hx + driftX;
        const ty = d.hy + driftY;

        // Spring pull back toward drifting anchor
        d.vx += (tx - d.x) * 0.045;
        d.vy += (ty - d.y) * 0.045;

        let targetHeat = 0;
        if (pointer.active) {
          const dx = d.x - pointer.x;
          const dy = d.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.01 && distSq < influenceSq) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / influenceRadius);
            const push = force * force * 2.65;
            d.vx += (dx / dist) * push;
            d.vy += (dy / dist) * push;
            targetHeat = Math.pow(force, 1.35);
          }
        }

        // Gentle velocity damping
        d.vx *= 0.84;
        d.vy *= 0.84;
        d.x += d.vx;
        d.y += d.vy;

        const disp = Math.hypot(d.x - tx, d.y - ty);
        const motionHeat = Math.min(1, disp / 30);
        const goalHeat = Math.max(targetHeat, motionHeat * 0.75);
        d.heat += (goalHeat - d.heat) * (goalHeat > d.heat ? 0.25 : 0.06);
        if (d.heat > 0.09) activeIndices.push(i);
      }

      // 2. Soft dot-to-dot elastic separation & hairline energy links among active dots
      const maxActive = Math.min(activeIndices.length, 48);
      for (let a = 0; a < maxActive; a++) {
        const da = dots[activeIndices[a]];
        for (let b = a + 1; b < maxActive; b++) {
          const db = dots[activeIndices[b]];
          const dx = db.x - da.x;
          const dy = db.y - da.y;
          const distSq = dx * dx + dy * dy;

          if (distSq > 0.01 && distSq < collisionSq) {
            const dist = Math.sqrt(distSq);
            const overlap = (collisionDist - dist) * 0.22;
            const nx = dx / dist;
            const ny = dy / dist;
            da.vx -= nx * overlap;
            da.vy -= ny * overlap;
            db.vx += nx * overlap;
            db.vy += ny * overlap;
          }

          if (distSq < linkSq) {
            const dist = Math.sqrt(distSq);
            const alpha = (1 - dist / linkDist) * Math.min(da.heat, db.heat) * (isDark ? 0.38 : 0.32);
            if (alpha > 0.025) {
              ctx.strokeStyle = `rgba(${emberRgb},${alpha.toFixed(3)})`;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(da.x, da.y);
              ctx.lineTo(db.x, db.y);
              ctx.stroke();
            }
          }
        }
      }

      // 3. Draw dots
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const radius = 1.15 + d.heat * 2.15;
        ctx.beginPath();
        ctx.arc(d.x, d.y, radius, 0, Math.PI * 2);
        if (d.heat > 0.04) {
          const alpha = Math.min(0.95, baseAlpha + d.heat * (isDark ? 0.82 : 0.72));
          ctx.fillStyle = `rgba(${emberRgb},${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(${baseRgb},${baseAlpha})`;
        }
        ctx.fill();
      }

      rafId = requestAnimationFrame(stepAndDraw);
    };

    const startLoop = () => {
      if (!disposed && isVisible && !reduced && !rafId) {
        rafId = requestAnimationFrame(stepAndDraw);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active =
        pointer.x >= -influenceRadius &&
        pointer.y >= -influenceRadius &&
        pointer.x <= width + influenceRadius &&
        pointer.y <= height + influenceRadius;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onVisibility = () => {
      isVisible = !document.hidden;
      if (isVisible) {
        if (reduced) drawStatic();
        else startLoop();
      }
    };

    const ro = new ResizeObserver(() => {
      buildGrid();
      if (reduced) drawStatic();
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    buildGrid();
    if (reduced) drawStatic();
    else startLoop();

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
