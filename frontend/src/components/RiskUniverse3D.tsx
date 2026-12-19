import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { CaseReadiness, GraphLink } from "../types";

interface Props {
  cases: CaseReadiness[];
  links: GraphLink[];
  onSelectCase: (caseId: string) => void;
}

const STATUS_COLORS: Record<string, number> = {
  HOLD_BEFORE_LOCK: 0xef4444,
  REVIEW_RECOMMENDED: 0xf59e0b,
  READY_TO_LOCK: 0x10b981,
};

function makeLabelSprite(text: string, color = "#94a3b8") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "600 30px Inter, system-ui, sans-serif";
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

export function RiskUniverse3D({ cases, links, onSelectCase }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [hovered, setHovered] = useState<{ item: CaseReadiness; x: number; y: number } | null>(null);
  const autoRotateRef = useRef(autoRotate);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !cases.length) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060a14, 0.032);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(10.5, 6.2, 12.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.7;
    controls.minDistance = 6;
    controls.maxDistance = 24;
    controlsRef.current = controls;

    // Subtle ambient + colored rim lighting
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.9));
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.8);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x38bdf8, 18, 30);
    rimLight.position.set(-8, 6, -6);
    scene.add(rimLight);

    // Coordinate cube (-4..+4 on each axis)
    const HALF = 4;
    const cubeGeo = new THREE.BoxGeometry(HALF * 2, HALF * 2, HALF * 2);
    const edges = new THREE.EdgesGeometry(cubeGeo);
    const cubeWire = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.45 })
    );
    scene.add(cubeWire);

    // Floor grid
    const grid = new THREE.GridHelper(HALF * 2, 8, 0x1e3a5f, 0x172033);
    grid.position.y = -HALF;
    scene.add(grid);

    // Highlighted "Danger Zone" translucent slab:
    // Complete (x >= 0.8 -> +2.4..+4.0) yet Inconsistent (y <= 60 -> -4..+0.8)
    const dangerGeo = new THREE.BoxGeometry(2.0, 4.8, 8.0);
    const dangerMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
    });
    const dangerZone = new THREE.Mesh(dangerGeo, dangerMat);
    dangerZone.position.set(3.0, -1.6, 0);
    scene.add(dangerZone);

    // Axis labels
    const lblX = makeLabelSprite("Completeness →", "#38bdf8");
    lblX.position.set(0, -HALF - 0.75, HALF + 0.6);
    scene.add(lblX);
    const lblY = makeLabelSprite("Consistency ↑", "#10b981");
    lblY.position.set(-HALF - 1.15, 0, HALF);
    scene.add(lblY);
    const lblZ = makeLabelSprite("Risk Depth", "#f59e0b");
    lblZ.position.set(HALF + 0.85, -HALF - 0.75, 0);
    scene.add(lblZ);
    const lblDanger = makeLabelSprite("Complete & Inconsistent", "#fca5a5");
    lblDanger.scale.set(2.8, 0.52, 1);
    lblDanger.position.set(3.0, -HALF + 0.45, HALF - 0.3);
    scene.add(lblDanger);

    // Place ambient starfield particles for visual depth
    const starCount = 160;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 30;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: 0x64748b, size: 0.06, transparent: true, opacity: 0.5 })
      )
    );

    // Deterministic spread for overlapping coordinates
    const bucketSeen = new Map<string, number>();
    const nodePos = new Map<string, THREE.Vector3>();
    const pickable: THREE.Mesh[] = [];
    const glowRings: THREE.Mesh[] = [];

    cases.forEach((c) => {
      const baseX = (c.completeness_score - 0.5) * (HALF * 1.75);
      const baseY = (c.consistency_score / 100 - 0.5) * (HALF * 1.75);
      const baseZ = (c.max_finding_risk / 100 - 0.5) * (HALF * 1.6);

      const key = `${Math.round(baseX)}_${Math.round(baseY)}_${Math.round(baseZ)}`;
      const idx = bucketSeen.get(key) ?? 0;
      bucketSeen.set(key, idx + 1);
      const angle = idx * 2.39996;
      const spread = idx === 0 ? 0 : 0.42 + idx * 0.14;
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
        emissiveIntensity: c.status === "HOLD_BEFORE_LOCK" ? 0.65 : 0.35,
        roughness: 0.22,
        metalness: 0.25,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 28), mat);
      sphere.position.copy(pos);
      sphere.userData = { caseItem: c, baseY: pos.y, phase: Math.random() * Math.PI * 2, baseRadius: radius };
      scene.add(sphere);
      pickable.push(sphere);

      // Subtle vertical drop-line to floor for clear 3D spatial grounding
      const dropGeo = new THREE.BufferGeometry().setFromPoints([
        pos.clone(),
        new THREE.Vector3(pos.x, -HALF, pos.z),
      ]);
      scene.add(
        new THREE.Line(
          dropGeo,
          new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.16 })
        )
      );

      // Pulsing halo ring around HOLD_BEFORE_LOCK nodes
      if (c.status === "HOLD_BEFORE_LOCK") {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(radius + 0.09, radius + 0.16, 32),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
        );
        ring.position.copy(pos);
        ring.userData = { phase: sphere.userData.phase };
        scene.add(ring);
        glowRings.push(ring);
      }
    });

    // Glowing curved arcs linking related cases (C9 peer, C10 label, C14 duplicate)
    links.forEach((lnk) => {
      const p1 = nodePos.get(lnk.source);
      const p2 = nodePos.get(lnk.target);
      if (!p1 || !p2) return;
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      mid.y += 1.05;
      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(32));
      const arcColor = lnk.check_id === "C14" ? 0xc084fc : lnk.check_id === "C10" ? 0x38bdf8 : 0xfbbf24;
      scene.add(
        new THREE.Line(
          arcGeo,
          new THREE.LineBasicMaterial({ color: arcColor, transparent: true, opacity: 0.78 })
        )
      );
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
        if (activeMesh && activeMesh !== mesh) {
          activeMesh.scale.setScalar(1);
        }
        activeMesh = mesh;
        mesh.scale.setScalar(1.32);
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
      if (activeMesh) {
        const item = activeMesh.userData.caseItem as CaseReadiness;
        onSelectCase(item.case_id);
      }
    };

    renderer.domElement.addEventListener("mousemove", handleMove);
    renderer.domElement.addEventListener("click", handleClick);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    const clock = new THREE.Clock();
    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      pickable.forEach((m) => {
        m.position.y = m.userData.baseY + Math.sin(t * 1.4 + m.userData.phase) * 0.06;
      });
      glowRings.forEach((ring, i) => {
        const parent = pickable.find((p) => p.userData.phase === ring.userData.phase && p.userData.caseItem.status === "HOLD_BEFORE_LOCK");
        if (parent) {
          ring.position.copy(parent.position);
        }
        ring.lookAt(camera.position);
        const pulse = 1 + 0.25 * Math.sin(t * 2.8 + i);
        ring.scale.setScalar(pulse);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.28 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.8 + i));
      });
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("mousemove", handleMove);
      renderer.domElement.removeEventListener("click", handleClick);
      controls.dispose();
      renderer.dispose();
    };
  }, [cases, links, onSelectCase]);

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(10.5, 6.2, 12.2);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div className="relative w-full h-[430px] rounded-xl overflow-hidden border border-slate-700/40 bg-[#050811]">
      <div ref={mountRef} className="w-full h-full" />

      {/* Top overlay legend */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700/60 text-rose-300 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" /> Hold Before Lock
        </span>
        <span className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700/60 text-amber-300 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> Review Recommended
        </span>
        <span className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700/60 text-emerald-300 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" /> Ready to Lock
        </span>
        <span className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700/60 text-purple-300">
          Arcs: C9 · C10 · C14 Links
        </span>
      </div>

      {/* Camera controls */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        <button
          onClick={() => setAutoRotate((v) => !v)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-900/85 hover:bg-slate-800 border border-slate-700/60 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
          title="Toggle auto-orbit"
        >
          {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {autoRotate ? "Orbit" : "Paused"}
        </button>
        <button
          onClick={resetCamera}
          className="p-1.5 rounded-lg bg-slate-900/85 hover:bg-slate-800 border border-slate-700/60 text-slate-200 cursor-pointer"
          title="Reset camera"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 text-[11px] text-slate-400 bg-slate-900/70 px-2.5 py-1 rounded-md border border-slate-800">
        Drag to orbit · Scroll to zoom · Click any sphere to inspect evidence
      </div>

      {/* Dynamic hover tooltip */}
      {hovered && (
        <div
          className="pointer-events-none absolute z-20 px-3 py-2 rounded-lg bg-slate-950/95 border border-cyan-500/40 shadow-2xl text-xs min-w-[200px]"
          style={{ left: Math.min(hovered.x + 14, 520), top: Math.max(hovered.y - 10, 48) }}
        >
          <div className="flex items-center justify-between gap-3 mb-1">
            <span className="font-semibold text-white font-mono">{hovered.item.case_id}</span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                hovered.item.status === "HOLD_BEFORE_LOCK"
                  ? "bg-rose-500/20 text-rose-300"
                  : hovered.item.status === "REVIEW_RECOMMENDED"
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-emerald-500/20 text-emerald-300"
              }`}
            >
              {hovered.item.status.replaceAll("_", " ")}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-300">
            <span>Completeness</span>
            <span className="text-right font-mono">{hovered.item.completeness_score.toFixed(2)}</span>
            <span>Consistency</span>
            <span className="text-right font-mono">{hovered.item.consistency_score}/100</span>
            <span>Findings</span>
            <span className="text-right font-mono">{hovered.item.findings_count}</span>
            <span>Checks</span>
            <span className="text-right font-mono text-cyan-300">
              {hovered.item.triggered_checks.join(", ") || "None"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
