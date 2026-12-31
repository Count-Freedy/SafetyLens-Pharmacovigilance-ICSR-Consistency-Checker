import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CHECK_META } from "../data/glossary";
import { disposeScene, getCappedPixelRatio, prefersReducedMotion } from "../lib/threeUtils";
import type { CheckEvalRow } from "../types";

interface Props {
  checks: CheckEvalRow[];
  theme: "dark" | "light";
}

function makeTextSprite(text: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.font = "700 30px monospace";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 80, 32);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(1.05, 0.42, 1);
  return sp;
}

export function EvalMetrics3D({ checks, theme }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<{ row: CheckEvalRow; x: number; y: number } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !checks.length) return;

    const isDark = theme === "dark";
    const reduced = prefersReducedMotion();
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 310;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(isDark ? 0x09090b : 0xefece4, isDark ? 0.032 : 0.02);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(8.5, 6.2, 10.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(getCappedPixelRatio());
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.65;
    controls.target.set(0, 1.3, 0);
    controls.minDistance = 6;
    controls.maxDistance = 19;

    scene.add(new THREE.AmbientLight(isDark ? 0xd6d3d1 : 0xf5f2eb, isDark ? 1.0 : 1.15));
    const dir = new THREE.DirectionalLight(isDark ? 0xfff7ed : 0xffffff, isDark ? 1.8 : 1.35);
    dir.position.set(8, 12, 8);
    scene.add(dir);
    const rim = new THREE.PointLight(isDark ? 0xf97316 : 0xc2410c, isDark ? 16 : 6, 28);
    rim.position.set(-7, 5, -5);
    scene.add(rim);

    const grid = new THREE.GridHelper(12, 12, isDark ? 0x574c42 : 0x57534e, isDark ? 0x1f1d1a : 0xd6d0c4);
    scene.add(grid);

    const pickable: THREE.Mesh[] = [];
    const cols = 5;
    const spacingX = 1.9;
    const spacingZ = 2.0;

    checks.forEach((row, idx) => {
      const col = idx % cols;
      const r = Math.floor(idx / cols);
      const x = (col - (cols - 1) / 2) * spacingX;
      const z = (r - 1) * spacingZ;
      const h = Math.max(0.35, row.f2 * 3.1);
      const color = row.f2 >= 0.9 ? 0x10b981 : row.f2 >= 0.7 ? 0xf59e0b : 0xf43f5e;
      const baseW = 0.72 + Math.min(0.28, row.TP * 0.08);

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isDark ? 0.34 : 0.14,
        roughness: isDark ? 0.25 : 0.34,
        metalness: isDark ? 0.28 : 0.14,
        transparent: true,
        opacity: 0.92,
      });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(baseW, h, baseW), mat);
      tower.position.set(x, h / 2, z);
      tower.userData = { row, phase: idx * 0.4 };
      scene.add(tower);
      pickable.push(tower);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(baseW + 0.06, 0.08, baseW + 0.06),
        new THREE.MeshBasicMaterial({ color: isDark ? 0xf97316 : 0xc2410c })
      );
      cap.position.set(x, h + 0.05, z);
      scene.add(cap);

      const lbl = makeTextSprite(row.check_id, isDark ? "#fafafa" : "#141311");
      lbl.position.set(x, h + 0.42, z);
      scene.add(lbl);
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let active: THREE.Mesh | null = null;

    const onMove = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickable);
      if (hits.length > 0) {
        const mesh = hits[0].object as THREE.Mesh;
        if (active && active !== mesh) active.scale.setScalar(1);
        active = mesh;
        mesh.scale.set(1.12, 1.04, 1.12);
        setHovered({ row: mesh.userData.row, x: ev.clientX - rect.left, y: ev.clientY - rect.top });
      } else {
        if (active) {
          active.scale.setScalar(1);
          active = null;
        }
        setHovered(null);
      }
    };
    renderer.domElement.addEventListener("mousemove", onMove);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 310;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    let isVisible = true;
    let isInView = true;
    let disposed = false;

    const renderFrame = (t: number) => {
      if (!reduced) {
        pickable.forEach((m) => {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = (isDark ? 0.34 : 0.14) + 0.08 * Math.sin(t * 2 + m.userData.phase);
        });
      }
      controls.update();
      renderer.render(scene, camera);
    };

    const animate = () => {
      if (disposed || !isVisible || !isInView) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      renderFrame(clock.getElapsedTime());
    };

    const ensureLoop = () => {
      if (!disposed && isVisible && isInView && !rafId) animate();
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
    io.observe(container);

    renderFrame(0);
    ensureLoop();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      io.disconnect();
      ro.disconnect();
      renderer.domElement.removeEventListener("mousemove", onMove);
      controls.dispose();
      disposeScene(scene);
      renderer.dispose();
    };
  }, [checks, theme]);

  return (
    <div
      className="relative w-full h-[310px] rounded-2xl overflow-hidden border border-[var(--border-subtle)]"
      style={{ background: "var(--bg-canvas-3d)" }}
    >
      <div ref={mountRef} className="w-full h-full" />
      <div
        className="pointer-events-none absolute top-3 left-3 text-[11px] font-mono font-semibold px-3 py-1 rounded-full border border-[var(--border-subtle)] text-accent-ember backdrop-blur-md"
        style={{ background: "var(--surface-overlay)" }}
      >
        3D Rule Tower Height = F2 Safety Score · Drag to Rotate
      </div>
      {hovered && (
        <div
          className="pointer-events-none absolute z-20 px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] shadow-2xl text-xs max-w-[260px]"
          style={{
            background: "var(--tip-bg)",
            color: "var(--text-primary)",
            left: Math.min(hovered.x + 14, 480),
            top: Math.max(hovered.y - 10, 44),
          }}
        >
          <div className="font-bold text-accent-ember font-mono">
            {hovered.row.check_id} · {CHECK_META[hovered.row.check_id]?.shortTitle}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-snug">
            {CHECK_META[hovered.row.check_id]?.plainEnglish}
          </p>
          <div className="grid grid-cols-4 gap-2 mt-2 pt-1.5 border-t border-[var(--border-subtle)] font-mono text-[10px]">
            <span>P: {hovered.row.precision.toFixed(2)}</span>
            <span>R: {hovered.row.recall.toFixed(2)}</span>
            <span>F1: {hovered.row.f1.toFixed(2)}</span>
            <span className="text-accent-emerald font-bold">F2: {hovered.row.f2.toFixed(2)}</span>
          </div>
          <div className="text-[10px] text-[var(--text-muted)] mt-1 font-mono">
            TP {hovered.row.TP} · FP {hovered.row.FP} · FN {hovered.row.FN}
          </div>
        </div>
      )}
    </div>
  );
}
