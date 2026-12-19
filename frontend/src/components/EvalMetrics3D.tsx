import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CHECK_META } from "../data/glossary";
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
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 310;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(isDark ? 0x050914 : 0xeef3fb, 0.032);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(8.5, 6.2, 10.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.65;
    controls.target.set(0, 1.3, 0);
    controls.minDistance = 6;
    controls.maxDistance = 19;

    scene.add(new THREE.AmbientLight(isDark ? 0x94a3b8 : 0xffffff, 1.0));
    const dir = new THREE.DirectionalLight(0xe0f2fe, 1.8);
    dir.position.set(8, 12, 8);
    scene.add(dir);
    const rim = new THREE.PointLight(0x6366f1, isDark ? 16 : 6, 28);
    rim.position.set(-7, 5, -5);
    scene.add(rim);

    const grid = new THREE.GridHelper(12, 12, isDark ? 0x1e3a5f : 0x94a3b8, isDark ? 0x121d30 : 0xcbd5e1);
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
      const color = row.f2 >= 0.9 ? 0x10b981 : row.f2 >= 0.7 ? 0xf59e0b : 0xef4444;
      const baseW = 0.72 + Math.min(0.28, row.TP * 0.08);

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isDark ? 0.38 : 0.16,
        roughness: 0.25,
        metalness: 0.3,
        transparent: true,
        opacity: 0.92,
      });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(baseW, h, baseW), mat);
      tower.position.set(x, h / 2, z);
      tower.userData = { row, baseH: h, phase: idx * 0.4 };
      scene.add(tower);
      pickable.push(tower);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(baseW + 0.06, 0.08, baseW + 0.06),
        new THREE.MeshBasicMaterial({ color: isDark ? 0x67e8f9 : 0x0284c7 })
      );
      cap.position.set(x, h + 0.05, z);
      scene.add(cap);

      const lbl = makeTextSprite(row.check_id, isDark ? "#e2e8f0" : "#0f172a");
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
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      pickable.forEach((m) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = (isDark ? 0.34 : 0.14) + 0.08 * Math.sin(t * 2 + m.userData.phase);
      });
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener("mousemove", onMove);
      controls.dispose();
      renderer.dispose();
    };
  }, [checks, theme]);

  return (
    <div
      className={`relative w-full h-[310px] rounded-2xl overflow-hidden border border-[var(--border-subtle)] ${
        theme === "dark" ? "bg-[#050914]" : "bg-[#eef3fb]"
      }`}
    >
      <div ref={mountRef} className="w-full h-full" />
      <div
        className={`pointer-events-none absolute top-3 left-3 text-[11px] px-2.5 py-1 rounded-full border backdrop-blur-md ${
          theme === "dark"
            ? "bg-slate-900/75 border-slate-700 text-emerald-300"
            : "bg-white/85 border-slate-300 text-emerald-700"
        }`}
      >
        3D Rule Tower Height = F2 Safety Score · Drag to Rotate
      </div>
      {hovered && (
        <div
          className="pointer-events-none absolute z-20 px-3.5 py-2.5 rounded-xl border border-cyan-500/45 shadow-2xl text-xs max-w-[260px]"
          style={{
            background: "var(--tip-bg)",
            color: "var(--text-primary)",
            left: Math.min(hovered.x + 14, 480),
            top: Math.max(hovered.y - 10, 44),
          }}
        >
          <div className="font-bold text-cyan-400 font-mono">
            {hovered.row.check_id} · {CHECK_META[hovered.row.check_id]?.shortTitle}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-snug">
            {CHECK_META[hovered.row.check_id]?.plainEnglish}
          </p>
          <div className="grid grid-cols-4 gap-2 mt-2 pt-1.5 border-t border-[var(--border-subtle)] font-mono text-[10px]">
            <span>P: {hovered.row.precision.toFixed(2)}</span>
            <span>R: {hovered.row.recall.toFixed(2)}</span>
            <span>F1: {hovered.row.f1.toFixed(2)}</span>
            <span className="text-emerald-400 font-bold">F2: {hovered.row.f2.toFixed(2)}</span>
          </div>
          <div className="text-[10px] text-[var(--text-muted)] mt-1 font-mono">
            TP {hovered.row.TP} · FP {hovered.row.FP} · FN {hovered.row.FN}
          </div>
        </div>
      )}
    </div>
  );
}
