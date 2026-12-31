import { useEffect, useRef } from "react";
import * as THREE from "three";
import { disposeScene, getCappedPixelRatio, prefersReducedMotion } from "../lib/threeUtils";
import type { ReadinessStatus } from "../types";

interface Props {
  status?: ReadinessStatus | "IDLE";
  theme: "dark" | "light";
}

const COLOR_MAP: Record<string, number> = {
  IDLE: 0xf97316,
  READY_TO_LOCK: 0x10b981,
  REVIEW_RECOMMENDED: 0xf59e0b,
  HOLD_BEFORE_LOCK: 0xf43f5e,
};

export function MiniRiskBeacon3D({ status = "IDLE", theme }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isDark = theme === "dark";
    const reduced = prefersReducedMotion();
    const size = 132;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 20);
    camera.position.z = 4.2;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(getCappedPixelRatio());
    renderer.setSize(size, size);
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const color = COLOR_MAP[status] ?? 0xf97316;
    scene.add(new THREE.AmbientLight(isDark ? 0xfff7ed : 0xf5f2eb, isDark ? 0.9 : 1.15));
    const pl = new THREE.PointLight(color, isDark ? 11 : 6, 12);
    pl.position.set(2, 2, 3);
    scene.add(pl);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.86, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: status === "HOLD_BEFORE_LOCK" ? (isDark ? 0.65 : 0.25) : isDark ? 0.34 : 0.14,
        roughness: 0.24,
        metalness: isDark ? 0.45 : 0.2,
        flatShading: true,
      })
    );
    scene.add(core);

    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.02, 0)),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: isDark ? 0.55 : 0.65 })
    );
    scene.add(wire);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.32, 0.032, 12, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 })
    );
    ring1.rotation.x = Math.PI / 2.6;
    scene.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.02, 12, 48),
      new THREE.MeshBasicMaterial({ color: isDark ? 0xa1a1aa : 0x57534e, transparent: true, opacity: 0.45 })
    );
    ring2.rotation.y = Math.PI / 3;
    scene.add(ring2);

    const speed = status === "HOLD_BEFORE_LOCK" ? 2.1 : status === "REVIEW_RECOMMENDED" ? 1.2 : 0.65;
    const clock = new THREE.Clock();
    let rafId = 0;
    let isVisible = true;
    let isInView = true;
    let disposed = false;

    const renderFrame = (elapsed: number) => {
      const t = elapsed * speed;
      core.rotation.y = t * 0.7;
      core.rotation.x = t * 0.4;
      wire.rotation.y = -t * 0.5;
      ring1.rotation.z = t * 0.9;
      ring2.rotation.x = t * 0.6;
      const pulse = 1 + (status === "HOLD_BEFORE_LOCK" ? 0.08 : 0.03) * Math.sin(t * 3.5);
      core.scale.setScalar(pulse);
      renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed || reduced || !isVisible || !isInView) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);
      renderFrame(clock.getElapsedTime());
    };

    const ensureLoop = () => {
      if (!disposed && !reduced && isVisible && isInView && !rafId) tick();
    };

    const onVisibility = () => {
      isVisible = !document.hidden;
      ensureLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const io = new IntersectionObserver(
      (entries) => {
        isInView = entries[0]?.isIntersecting ?? true;
        ensureLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(el);

    renderFrame(0.6);
    ensureLoop();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      io.disconnect();
      disposeScene(scene);
      renderer.dispose();
    };
  }, [status, theme]);

  return <div ref={ref} className="w-[132px] h-[132px] shrink-0 flex items-center justify-center" />;
}
