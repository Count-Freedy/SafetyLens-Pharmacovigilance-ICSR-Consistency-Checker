import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Maximize2, Minimize2, Pause, Play, RotateCcw } from "lucide-react";
import { CHECK_META, STATUS_META } from "../data/glossary";
import type { CaseReadiness, GraphLink } from "../types";

interface Props {
  cases: CaseReadiness[];
  links: GraphLink[];
  theme: "dark" | "light";
  onSelectCase: (caseId: string) => void;
}

const STATUS_COLORS: Record<string, number> = {
  HOLD_BEFORE_LOCK: 0xef4444,
  REVIEW_RECOMMENDED: 0xf59e0b,
  READY_TO_LOCK: 0x10b981,
};

const PRESETS: Record<string, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  iso: { pos: [10.6, 6.2, 12.2], target: [0, 0, 0], label: "Isometric" },
  front: { pos: [0, 0.2, 14.5], target: [0, 0, 0], label: "Comp × Cons" },
  top: { pos: [0, 15.2, 0.8], target: [0, 0, 0], label: "Top View" },
  danger: { pos: [6.8, 1.2, 7.6], target: [2.6, -1.6, 0], label: "Danger Slab" },
};

function makeLabelSprite(text: string, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "700 28px Inter, system-ui, sans-serif";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.2, 0.6, 1);
  return sprite;
}

export function RiskUniverse3D({ cases, links, theme, onSelectCase }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState<{ item: CaseReadiness; x: number; y: number } | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const goalPosRef = useRef<THREE.Vector3 | null>(null);
  const goalTargetRef = useRef<THREE.Vector3 | null>(null);
  const filterRef = useRef<string>("ALL");

  useEffect(() => {
    filterRef.current = statusFilter;
  }, [statusFilter]);

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !cases.length) return;

    const isDark = theme === "dark";
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 440;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(isDark ? 0x050914 : 0xeef3fb, 0.026);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(10.6, 6.2, 12.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 0.55;
    controls.minDistance = 5;
    controls.maxDistance = 24;
    controls.addEventListener("start", () => {
      goalPosRef.current = null;
      goalTargetRef.current = null;
    });
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(isDark ? 0x94a3b8 : 0xffffff, isDark ? 0.95 : 1.35));
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, isDark ? 1.9 : 1.5);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x38bdf8, isDark ? 20 : 6, 32);
    rimLight.position.set(-8, 6, -6);
    scene.add(rimLight);

    const HALF = 4;
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(HALF * 2, HALF * 2, HALF * 2));
    scene.add(
      new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: isDark ? 0x334155 : 0x94a3b8, transparent: true, opacity: isDark ? 0.5 : 0.45 })
      )
    );

    const grid = new THREE.GridHelper(HALF * 2, 8, isDark ? 0x1e3a5f : 0x94a3b8, isDark ? 0x142033 : 0xcbd5e1);
    grid.position.y = -HALF;
    scene.add(grid);

    // Translucent danger zone: Complete (>= 0.80) yet Inconsistent (<= 60)
    const dangerSlab = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 4.9, 8.0),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: isDark ? 0.08 : 0.11, depthWrite: false })
    );
    dangerSlab.position.set(2.95, -1.55, 0);
    scene.add(dangerSlab);
    scene.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(2.1, 4.9, 8.0)),
        new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.25 })
      ).translateX(2.95).translateY(-1.55)
    );

    const lblX = makeLabelSprite("Completeness →", isDark ? "#38bdf8" : "#0284c7");
    lblX.position.set(0, -HALF - 0.72, HALF + 0.65);
    scene.add(lblX);
    const lblY = makeLabelSprite("Consistency ↑", isDark ? "#34d399" : "#059669");
    lblY.position.set(-HALF - 1.15, 0, HALF);
    scene.add(lblY);
    const lblZ = makeLabelSprite("Risk Depth", isDark ? "#fbbf24" : "#d97706");
    lblZ.position.set(HALF + 0.85, -HALF - 0.72, 0);
    scene.add(lblZ);
    const lblDanger = makeLabelSprite("Complete & Inconsistent", isDark ? "#fca5a5" : "#dc2626");
    lblDanger.scale.set(2.8, 0.5, 1);
    lblDanger.position.set(2.95, -HALF + 0.45, HALF - 0.25);
    scene.add(lblDanger);

    // Subtle particle field
    const starPos = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 32;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: isDark ? 0x64748b : 0x94a3b8, size: 0.06, transparent: true, opacity: isDark ? 0.45 : 0.3 })
      )
    );

    const bucketSeen = new Map<string, number>();
    const nodePos = new Map<string, THREE.Vector3>();
    const pickable: THREE.Mesh[] = [];
    const glowRings: { ring: THREE.Mesh; parent: THREE.Mesh }[] = [];

    cases.forEach((c) => {
      const baseX = (c.completeness_score - 0.5) * (HALF * 1.75);
      const baseY = (c.consistency_score / 100 - 0.5) * (HALF * 1.75);
      const baseZ = (c.max_finding_risk / 100 - 0.5) * (HALF * 1.6);

      const key = `${Math.round(baseX)}_${Math.round(baseY)}_${Math.round(baseZ)}`;
      const idx = bucketSeen.get(key) ?? 0;
      bucketSeen.set(key, idx + 1);
      const angle = idx * 2.39996;
      const spread = idx === 0 ? 0 : 0.44 + idx * 0.14;
      const pos = new THREE.Vector3(
        Math.max(-HALF + 0.5, Math.min(HALF - 0.5, baseX + Math.cos(angle) * spread * 0.55)),
        Math.max(-HALF + 0.5, Math.min(HALF - 0.5, baseY + Math.sin(angle) * spread * 0.25)),
        Math.max(-HALF + 0.5, Math.min(HALF - 0.5, baseZ + Math.sin(angle) * spread * 0.85))
      );
      nodePos.set(c.case_id, pos);

      const color = STATUS_COLORS[c.status] ?? 0x38bdf8;
      const radius = 0.22 + (c.findings_count > 0 ? Math.min(0.24, c.findings_count * 0.055) : 0);

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: c.status === "HOLD_BEFORE_LOCK" ? 0.65 : isDark ? 0.35 : 0.2,
        roughness: 0.22,
        metalness: 0.22,
        transparent: true,
        opacity: 1,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 32), mat);
      sphere.position.copy(pos);
      sphere.userData = { caseItem: c, baseY: pos.y, phase: Math.random() * Math.PI * 2 };
      scene.add(sphere);
      pickable.push(sphere);

      const dropGeo = new THREE.BufferGeometry().setFromPoints([
        pos.clone(),
        new THREE.Vector3(pos.x, -HALF, pos.z),
      ]);
      scene.add(
        new THREE.Line(
          dropGeo,
          new THREE.LineBasicMaterial({ color, transparent: true, opacity: isDark ? 0.16 : 0.22 })
        )
      );

      if (c.status === "HOLD_BEFORE_LOCK") {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(radius + 0.1, radius + 0.17, 36),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
        );
        ring.position.copy(pos);
        scene.add(ring);
        glowRings.push({ ring, parent: sphere });
      }
    });

    // Curved bezier links + animated traveling photon pulses!
    const pulses: { mesh: THREE.Mesh; curve: THREE.QuadraticBezierCurve3; speed: number; offset: number }[] = [];
    links.forEach((lnk, i) => {
      const p1 = nodePos.get(lnk.source);
      const p2 = nodePos.get(lnk.target);
      if (!p1 || !p2) return;
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      mid.y += 1.1;
      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const arcColor = lnk.check_id === "C14" ? 0xc084fc : lnk.check_id === "C10" ? 0x38bdf8 : 0xfbbf24;
      scene.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(curve.getPoints(36)),
          new THREE.LineBasicMaterial({ color: arcColor, transparent: true, opacity: 0.72 })
        )
      );
      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshBasicMaterial({ color: arcColor })
      );
      scene.add(pulse);
      pulses.push({ mesh: pulse, curve, speed: 0.24 + (i % 3) * 0.08, offset: i * 0.37 });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let activeMesh: THREE.Mesh | null = null;

    const handleMove = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickable);
      if (hits.length > 0) {
        const mesh = hits[0].object as THREE.Mesh;
        if (activeMesh && activeMesh !== mesh) activeMesh.scale.setScalar(1);
        activeMesh = mesh;
        mesh.scale.setScalar(1.36);
        renderer.domElement.style.cursor = "pointer";
        setHovered({
          item: mesh.userData.caseItem as CaseReadiness,
          x: ev.clientX - rect.left,
          y: ev.clientY - rect.top,
        });
      } else {
        if (activeMesh) {
          activeMesh.scale.setScalar(1);
          activeMesh = null;
        }
        renderer.domElement.style.cursor = "grab";
        setHovered(null);
      }
    };

    const handleClick = () => {
      if (activeMesh) onSelectCase((activeMesh.userData.caseItem as CaseReadiness).case_id);
    };

    renderer.domElement.addEventListener("mousemove", handleMove);
    renderer.domElement.addEventListener("click", handleClick);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 440;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Smooth preset camera transitions
      if (goalPosRef.current && goalTargetRef.current) {
        camera.position.lerp(goalPosRef.current, 0.08);
        controls.target.lerp(goalTargetRef.current, 0.08);
        if (camera.position.distanceTo(goalPosRef.current) < 0.06) {
          goalPosRef.current = null;
          goalTargetRef.current = null;
        }
      }

      const activeFilter = filterRef.current;
      pickable.forEach((m) => {
        const item = m.userData.caseItem as CaseReadiness;
        m.position.y = m.userData.baseY + Math.sin(t * 1.4 + m.userData.phase) * 0.055;
        const match = activeFilter === "ALL" || item.status === activeFilter;
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.opacity = match ? 1 : 0.14;
      });

      glowRings.forEach(({ ring, parent }, i) => {
        ring.position.copy(parent.position);
        ring.lookAt(camera.position);
        const match = activeFilter === "ALL" || activeFilter === "HOLD_BEFORE_LOCK";
        ring.visible = match;
        ring.scale.setScalar(1 + 0.25 * Math.sin(t * 2.8 + i));
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.8 + i));
      });

      pulses.forEach(({ mesh, curve, speed, offset }) => {
        const u = (t * speed + offset) % 1;
        mesh.position.copy(curve.getPoint(u));
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("mousemove", handleMove);
      renderer.domElement.removeEventListener("click", handleClick);
      controls.dispose();
      renderer.dispose();
    };
  }, [cases, links, theme, onSelectCase]);

  const flyTo = (presetKey: string) => {
    const p = PRESETS[presetKey];
    if (!p) return;
    setAutoRotate(false);
    goalPosRef.current = new THREE.Vector3(...p.pos);
    goalTargetRef.current = new THREE.Vector3(...p.target);
  };

  return (
    <div
      className={`relative w-full rounded-2xl overflow-hidden border border-[var(--border-subtle)] transition-all ${
        expanded ? "h-[640px]" : "h-[450px]"
      } ${theme === "dark" ? "bg-[#050914]" : "bg-[#eef3fb]"}`}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Interactive status filter pills */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 text-[11px]">
        {[
          { key: "ALL", label: "All Cases", dot: "bg-sky-400" },
          { key: "HOLD_BEFORE_LOCK", label: "Hold", dot: "bg-rose-500" },
          { key: "REVIEW_RECOMMENDED", label: "Review", dot: "bg-amber-400" },
          { key: "READY_TO_LOCK", label: "Ready", dot: "bg-emerald-500" },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setStatusFilter(item.key)}
            className={`px-2.5 py-1 rounded-full border backdrop-blur-md flex items-center gap-1.5 font-semibold transition cursor-pointer ${
              statusFilter === item.key
                ? "bg-cyan-500 text-slate-950 border-cyan-400 shadow-lg shadow-cyan-500/20"
                : theme === "dark"
                  ? "bg-slate-900/75 border-slate-700/70 text-slate-200 hover:border-cyan-400/50"
                  : "bg-white/85 border-slate-300 text-slate-700 hover:border-cyan-500"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${statusFilter === item.key ? "bg-slate-950" : item.dot}`} />
            {item.label}
          </button>
        ))}
      </div>

      {/* Camera presets & controls */}
      <div className="absolute top-3 right-3 flex flex-wrap items-center gap-1.5">
        {Object.entries(PRESETS).map(([k, p]) => (
          <button
            key={k}
            onClick={() => flyTo(k)}
            className={`hidden sm:inline-flex px-2 py-1 rounded-lg border text-[10px] font-semibold backdrop-blur-md cursor-pointer transition ${
              theme === "dark"
                ? "bg-slate-900/80 border-slate-700/70 text-slate-300 hover:text-white hover:border-cyan-400/50"
                : "bg-white/85 border-slate-300 text-slate-700 hover:border-cyan-500"
            }`}
          >
            {p.label}
          </button>
        ))}
        <button
          onClick={() => setAutoRotate((v) => !v)}
          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold backdrop-blur-md flex items-center gap-1 cursor-pointer ${
            theme === "dark"
              ? "bg-slate-900/80 border-slate-700/70 text-slate-200 hover:bg-slate-800"
              : "bg-white/85 border-slate-300 text-slate-700"
          }`}
          title="Toggle auto-orbit"
        >
          {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => flyTo("iso")}
          className={`p-1.5 rounded-lg border backdrop-blur-md cursor-pointer ${
            theme === "dark"
              ? "bg-slate-900/80 border-slate-700/70 text-slate-200 hover:bg-slate-800"
              : "bg-white/85 border-slate-300 text-slate-700"
          }`}
          title="Reset camera"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setExpanded((v) => !v)}
          className={`p-1.5 rounded-lg border backdrop-blur-md cursor-pointer ${
            theme === "dark"
              ? "bg-slate-900/80 border-slate-700/70 text-slate-200 hover:bg-slate-800"
              : "bg-white/85 border-slate-300 text-slate-700"
          }`}
          title={expanded ? "Compact view" : "Expand 3D view"}
        >
          {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Bottom hint */}
      <div
        className={`pointer-events-none absolute bottom-3 left-3 text-[11px] px-2.5 py-1 rounded-md border backdrop-blur-md ${
          theme === "dark"
            ? "bg-slate-900/75 border-slate-800 text-slate-400"
            : "bg-white/85 border-slate-300 text-slate-600"
        }`}
      >
        Drag to orbit · Scroll to zoom · Click any sphere to inspect evidence · Glowing pulses = cross-case links
      </div>

      {/* Hover Tooltip */}
      {hovered && (
        <div
          className="pointer-events-none absolute z-20 px-3.5 py-2.5 rounded-xl border border-cyan-500/45 shadow-2xl text-xs min-w-[230px]"
          style={{
            background: "var(--tip-bg)",
            color: "var(--text-primary)",
            left: Math.min(hovered.x + 14, 520),
            top: Math.max(hovered.y - 12, 48),
          }}
        >
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <span className="font-bold font-mono">{hovered.item.case_id}</span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                hovered.item.status === "HOLD_BEFORE_LOCK"
                  ? "bg-rose-500/20 text-rose-400"
                  : hovered.item.status === "REVIEW_RECOMMENDED"
                    ? "bg-amber-500/20 text-amber-400"
                    : "bg-emerald-500/20 text-emerald-400"
              }`}
            >
              {STATUS_META[hovered.item.status].label}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[11px] text-[var(--text-secondary)]">
            <span>Completeness</span>
            <span className="text-right font-mono font-semibold">{hovered.item.completeness_score.toFixed(2)}</span>
            <span>Consistency</span>
            <span className="text-right font-mono font-semibold">{hovered.item.consistency_score}/100</span>
            <span>Findings</span>
            <span className="text-right font-mono font-semibold">{hovered.item.findings_count}</span>
          </div>
          {hovered.item.triggered_checks.length > 0 && (
            <div className="mt-2 pt-1.5 border-t border-[var(--border-subtle)] space-y-0.5">
              {hovered.item.triggered_checks.map((cid) => (
                <div key={cid} className="text-[10px] text-cyan-400 font-medium">
                  • {cid}: {CHECK_META[cid]?.shortTitle || cid}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
