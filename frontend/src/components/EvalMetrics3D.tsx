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

type PrismMode = "f2" | "tp" | "stress";

// Real stress-test resilience/exposure index grounded in docs/EVALUATION.md:
// C1 dropped in ocr_corruption (5 mq / 5O mg -> 0.55); C5 was previously affected by whitespace (0.85 hardened->0.88);
// C3/C14 exercise paraphrases/UK-US swaps cleanly (0.94/0.96); remaining rules held 1.00 across channels.
const STRESS_RESILIENCE: Record<string, { score: number; note: string }> = {
  C1: { score: 0.52, note: "Sensitive to OCR swaps (5 mq / 5O mg missed in ICSR-101 ocr_corruption)." },
  C2: { score: 0.92, note: "Sensitive to partial dates / DMY-MDY ambiguity (flagged explicitly)." },
  C3: { score: 0.96, note: "Passed q12h / every 24h / TID frequency paraphrase channel (1.000 F1)." },
  C4: { score: 0.78, note: "Depends on clean numeric/unit OCR tokens for Decimal multiplication." },
  C5: { score: 0.88, note: "Hardened against double-space negation bypass (was 0.849 F1 -> 1.000)." },
  C6: { score: 0.95, note: "Held 1.000 F1 across ALL CAPS, whitespace, and spelling swaps." },
  C7: { score: 0.94, note: "Handles casing/whitespace cleanly; relies on product token match." },
  C8: { score: 0.9, note: "Passed UK/US spelling swaps; limited by lexicon breadth." },
  C9: { score: 0.91, note: "Held 1.000 F1 across stress channels; sensitive to narrative phrasing." },
  C10: { score: 0.99, note: "Structured label-date & jurisdiction check — immune to prose noise." },
  C11: { score: 0.84, note: "Cascades from C1/C4 dose parsing under severe OCR noise." },
  C12: { score: 0.89, note: "Multi-fact follow-up extraction; sensitive to unusual paraphrases." },
  C13: { score: 0.97, note: "Numeric age extraction; flags 54↔45 digit swaps cleanly." },
  C14: { score: 0.96, note: "Passed Diarrhoea↔Diarrhea UK/US spelling channel cleanly." },
  C15: { score: 0.9, note: "Lexicon-driven medical history traceability assertions." },
};

function makeTextSprite(text: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.font = "700 28px ui-monospace, SFMono-Regular, Menlo, monospace";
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
  const [mode, setMode] = useState<PrismMode>("tp");
  const modeRef = useRef<PrismMode>("tp");
  const [hovered, setHovered] = useState<{ row: CheckEvalRow; x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<CheckEvalRow | null>(() => checks[0] || null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    if (!selected && checks.length) setSelected(checks[0]);
  }, [checks, selected]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !checks.length) return;

    const isDark = theme === "dark";
    const reduced = prefersReducedMotion();
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 320;
    const maxTP = Math.max(...checks.map((c) => c.TP), 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(isDark ? 0x0b0a09 : 0xefece4, isDark ? 0.03 : 0.019);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(8.6, 6.2, 10.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(getCappedPixelRatio());
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.5;
    controls.target.set(0, 1.3, 0);
    controls.minDistance = 6;
    controls.maxDistance = 19;

    scene.add(new THREE.AmbientLight(isDark ? 0xd6d3d1 : 0xfaf7f2, isDark ? 0.95 : 1.15));
    const dir = new THREE.DirectionalLight(isDark ? 0xfff7ed : 0xffffff, isDark ? 1.85 : 1.35);
    dir.position.set(8, 12, 8);
    scene.add(dir);
    const rim = new THREE.PointLight(isDark ? 0xf97316 : 0xc2410c, isDark ? 18 : 7, 28);
    rim.position.set(-7, 5, -5);
    scene.add(rim);

    const grid = new THREE.GridHelper(12, 12, isDark ? 0x574c42 : 0x78716c, isDark ? 0x201d19 : 0xd6d0c4);
    scene.add(grid);

    const refPts: THREE.Vector3[] = [];
    for (const hLevel of [1.55, 3.1]) {
      refPts.push(new THREE.Vector3(-5.8, hLevel, -3.5), new THREE.Vector3(5.8, hLevel, -3.5));
    }
    scene.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(refPts),
        new THREE.LineBasicMaterial({ color: isDark ? 0xf97316 : 0x78716c, transparent: true, opacity: isDark ? 0.24 : 0.28 })
      )
    );

    interface ColumnItem {
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      bodyGroup: THREE.Group;
      cap: THREE.Mesh;
      lbl: THREE.Sprite;
      coreMat: THREE.MeshBasicMaterial;
      edgeMat: THREE.LineBasicMaterial;
      row: CheckEvalRow;
      phase: number;
      curScaleY: number;
    }

    const columns: ColumnItem[] = [];
    const pickable: THREE.Mesh[] = [];
    const cols = 5;
    const spacingX = 1.92;
    const spacingZ = 2.02;
    const baseH = 3.1;

    checks.forEach((row, idx) => {
      const col = idx % cols;
      const r = Math.floor(idx / cols);
      const x = (col - (cols - 1) / 2) * spacingX;
      const z = (r - 1) * spacingZ;
      const shellR = 0.44 + Math.min(0.14, row.TP * 0.04);

      const group = new THREE.Group();
      group.position.set(x, 0, z);
      scene.add(group);

      // Scalable unit-height body group anchored at y=0
      const bodyGroup = new THREE.Group();
      group.add(bodyGroup);

      const shellGeo = new THREE.CylinderGeometry(shellR, shellR * 1.06, baseH, 6);
      const shellMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x1a1816 : 0xdfd9cc,
        roughness: isDark ? 0.28 : 0.36,
        metalness: isDark ? 0.55 : 0.18,
        transparent: true,
        opacity: isDark ? 0.84 : 0.78,
      });
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.position.y = baseH / 2;
      shell.userData = { row };
      bodyGroup.add(shell);
      pickable.push(shell);

      const coreGeo = new THREE.CylinderGeometry(shellR * 0.4, shellR * 0.4, baseH * 0.9, 6);
      const coreMat = new THREE.MeshBasicMaterial({
        color: isDark ? 0xf97316 : 0xc2410c,
        transparent: true,
        opacity: isDark ? 0.65 : 0.55,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = baseH / 2;
      bodyGroup.add(core);

      const edgeMat = new THREE.LineBasicMaterial({
        color: isDark ? 0xf97316 : 0x57534e,
        transparent: true,
        opacity: isDark ? 0.42 : 0.45,
      });
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(shellGeo), edgeMat);
      edges.position.y = baseH / 2;
      bodyGroup.add(edges);

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(shellR * 0.92, shellR * 0.92, 0.06, 6),
        new THREE.MeshBasicMaterial({ color: isDark ? 0xfb923c : 0xc2410c })
      );
      cap.position.y = baseH + 0.04;
      group.add(cap);

      const lbl = makeTextSprite(row.check_id, isDark ? "#fafafa" : "#141311");
      lbl.position.y = baseH + 0.42;
      group.add(lbl);

      columns.push({ group, hitMesh: shell, bodyGroup, cap, lbl, coreMat, edgeMat, row, phase: idx * 0.42, curScaleY: 0.5 });
    });

    const getTargetScaleAndColor = (row: CheckEvalRow, activeMode: PrismMode): { sy: number; color: number } => {
      if (activeMode === "tp") {
        const ratio = Math.max(0.28, row.TP / maxTP);
        return { sy: ratio, color: row.TP >= 2 ? (isDark ? 0xf97316 : 0xc2410c) : (isDark ? 0xfbbf24 : 0xb45309) };
      }
      if (activeMode === "stress") {
        const info = STRESS_RESILIENCE[row.check_id] ?? { score: 0.9, note: "" };
        const color = info.score < 0.7 ? 0xf43f5e : info.score < 0.88 ? 0xf59e0b : (isDark ? 0x10b981 : 0x047857);
        return { sy: Math.max(0.22, info.score), color };
      }
      const color = row.f2 >= 0.9 ? (isDark ? 0xf97316 : 0xc2410c) : row.f2 >= 0.7 ? 0xf59e0b : 0xf43f5e;
      return { sy: Math.max(0.2, row.f2), color };
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let activeCol: ColumnItem | null = null;

    const onMove = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickable, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        const found = columns.find((c) => c.hitMesh === hitMesh) || null;
        if (activeCol && activeCol !== found) activeCol.edgeMat.opacity = isDark ? 0.42 : 0.45;
        activeCol = found;
        if (activeCol) {
          activeCol.edgeMat.opacity = 1;
          renderer.domElement.style.cursor = "pointer";
          setHovered({ row: activeCol.row, x: ev.clientX - rect.left, y: ev.clientY - rect.top });
        }
      } else {
        if (activeCol) {
          activeCol.edgeMat.opacity = isDark ? 0.42 : 0.45;
          activeCol = null;
        }
        renderer.domElement.style.cursor = "grab";
        setHovered(null);
      }
    };

    const onClick = () => {
      if (activeCol) setSelected(activeCol.row);
    };

    renderer.domElement.addEventListener("mousemove", onMove);
    renderer.domElement.addEventListener("click", onClick);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 320;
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
      const curMode = modeRef.current;
      columns.forEach((c) => {
        const { sy, color } = getTargetScaleAndColor(c.row, curMode);
        c.curScaleY += (sy - c.curScaleY) * (reduced ? 1 : 0.1);
        c.bodyGroup.scale.y = c.curScaleY;
        const hActual = baseH * c.curScaleY;
        c.cap.position.y = hActual + 0.04;
        c.lbl.position.y = hActual + 0.42;
        c.coreMat.color.setHex(color);
        (c.cap.material as THREE.MeshBasicMaterial).color.setHex(color);

        const targetY = activeCol === c ? 0.22 : 0;
        c.group.position.y += (targetY - c.group.position.y) * 0.14;
        if (!reduced) {
          c.coreMat.opacity = (isDark ? 0.56 : 0.48) + 0.14 * Math.sin(t * 2.1 + c.phase);
        }
      });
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
      renderer.domElement.removeEventListener("click", onClick);
      controls.dispose();
      disposeScene(scene);
      renderer.dispose();
    };
  }, [checks, theme]);

  const modeCaption =
    mode === "tp"
      ? "Height = Defects Caught (TP) in benchmark"
      : mode === "stress"
        ? "Height = Adversarial Stress Resilience (OCR exposes C1)"
        : "Height = F2 Safety Score (recall weighted 2×)";

  return (
    <div className="space-y-3">
      {/* 3-pill dynamic height toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 bg-[var(--surface-inset)] p-1 rounded-full border border-[var(--border-subtle)]">
          {(
            [
              { id: "tp", label: "Defects Caught (TP)" },
              { id: "stress", label: "Stress Impact" },
              { id: "f2", label: "F2 Score" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMode(tab.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                mode === tab.id ? "btn-ember" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-mono text-[var(--text-muted)]">{modeCaption}</span>
      </div>

      <div
        className="relative w-full h-[320px] rounded-2xl overflow-hidden border border-[var(--border-subtle)]"
        style={{ background: "var(--bg-canvas-3d)" }}
      >
        <div ref={mountRef} className="w-full h-full" />
        <div
          className="pointer-events-none absolute top-3 left-3 text-[11px] font-mono font-semibold px-3 py-1 rounded-full border border-[var(--border-subtle)] text-accent-ember backdrop-blur-md"
          style={{ background: "var(--surface-overlay)" }}
        >
          Click any hexagonal column for breakdown · Drag to rotate
        </div>
        {hovered && (
          <div
            className="pointer-events-none absolute z-20 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] shadow-2xl text-xs max-w-[260px]"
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
            <div className="font-mono text-[10px] text-[var(--text-muted)] mt-1">
              {mode === "stress"
                ? STRESS_RESILIENCE[hovered.row.check_id]?.note
                : `F2 ${hovered.row.f2.toFixed(2)} · TP ${hovered.row.TP} · FP ${hovered.row.FP} · FN ${hovered.row.FN}`}
            </div>
          </div>
        )}
      </div>

      {selected && (
        <div className="rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-full bg-ember-soft border text-accent-ember">
                {selected.check_id}
              </span>
              <span className="font-bold text-sm text-[var(--text-primary)]">
                {CHECK_META[selected.check_id]?.title || selected.check_id}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {mode === "stress"
                ? STRESS_RESILIENCE[selected.check_id]?.note
                : CHECK_META[selected.check_id]?.plainEnglish}
            </p>
          </div>
          <div className="grid grid-cols-5 gap-2.5 text-center font-mono shrink-0">
            {[
              { lbl: "TP", val: String(selected.TP), cls: "text-accent-emerald" },
              { lbl: "FP", val: String(selected.FP), cls: "text-accent-rose" },
              { lbl: "FN", val: String(selected.FN), cls: "text-accent-amber" },
              { lbl: "F1", val: selected.f1.toFixed(2), cls: "text-[var(--text-primary)]" },
              { lbl: "F2", val: selected.f2.toFixed(2), cls: "text-accent-ember" },
            ].map((stat) => (
              <div key={stat.lbl} className="px-2.5 py-1.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                <div className="text-[10px] text-[var(--text-muted)]">{stat.lbl}</div>
                <div className={`text-sm font-extrabold ${stat.cls}`}>{stat.val}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
