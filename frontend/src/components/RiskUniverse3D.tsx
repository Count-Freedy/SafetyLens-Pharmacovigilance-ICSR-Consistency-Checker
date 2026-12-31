import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, Sparkles, UnfoldHorizontal } from "lucide-react";
import { CHECK_META, STATUS_META } from "../data/glossary";
import { disposeScene, getCappedPixelRatio, prefersReducedMotion } from "../lib/threeUtils";
import type { CaseReadiness, GraphLink } from "../types";

interface Props {
  cases: CaseReadiness[];
  links: GraphLink[];
  theme: "dark" | "light";
  onSelectCase: (caseId: string) => void;
}

const STATUS_COLORS: Record<string, number> = {
  HOLD_BEFORE_LOCK: 0xf43f5e,
  REVIEW_RECOMMENDED: 0xf59e0b,
  READY_TO_LOCK: 0x10b981,
};

const PRESETS: Record<string, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  iso: { pos: [11.2, 6.4, 12.6], target: [0, 0, 0], label: "Isometric" },
  front: { pos: [0, 0.2, 14.5], target: [0, 0, 0], label: "Comp × Cons" },
  top: { pos: [0, 15.2, 0.8], target: [0, 0, 0], label: "Top View" },
  danger: { pos: [6.8, 1.4, 7.6], target: [2.6, -1.6, 0], label: "Danger Slab" },
};

function makeLabelSprite(text: string, color: string, bg: string, border: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  const x = 36, y = 16, w = 440, h = 64, r = 32;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
  ctx.font = "700 26px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.1, 0.58, 1);
  return sprite;
}

export function RiskUniverse3D({ cases, links, theme, onSelectCase }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(() => !prefersReducedMotion());
  const [spreadClusters, setSpreadClusters] = useState(false);
  const [signalFlow, setSignalFlow] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState<{ item: CaseReadiness; x: number; y: number } | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const goalPosRef = useRef<THREE.Vector3 | null>(null);
  const goalTargetRef = useRef<THREE.Vector3 | null>(null);
  const filterRef = useRef<string>("ALL");
  const spreadRef = useRef<boolean>(false);
  const flowRef = useRef<boolean>(true);

  useEffect(() => {
    filterRef.current = statusFilter;
  }, [statusFilter]);

  useEffect(() => {
    spreadRef.current = spreadClusters;
  }, [spreadClusters]);

  useEffect(() => {
    flowRef.current = signalFlow;
  }, [signalFlow]);

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate && !prefersReducedMotion();
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !cases.length) return;

    const isDark = theme === "dark";
    const reduced = prefersReducedMotion();
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(isDark ? 0x0b0a09 : 0xefece4, isDark ? 0.024 : 0.017);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(11.2, 6.4, 12.6);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(getCappedPixelRatio());
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = autoRotate && !reduced;
    controls.autoRotateSpeed = 0.45;
    controls.minDistance = 4.2;
    controls.maxDistance = 24;
    controls.addEventListener("start", () => {
      goalPosRef.current = null;
      goalTargetRef.current = null;
    });
    controlsRef.current = controls;

    // Tungsten + ember-orange lighting
    scene.add(new THREE.AmbientLight(isDark ? 0xd6d3d1 : 0xfaf7f2, isDark ? 0.9 : 1.15));
    const keyLight = new THREE.DirectionalLight(isDark ? 0xfff7ed : 0xffffff, isDark ? 1.9 : 1.4);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(isDark ? 0xf97316 : 0xc2410c, isDark ? 24 : 8, 34);
    rimLight.position.set(-8, 6, -6);
    scene.add(rimLight);

    const HALF = 4;

    // Holographic chamber wireframe + corner brackets
    const frameColor = isDark ? 0x3f3a34 : 0x78716c;
    const chamberEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(HALF * 2, HALF * 2, HALF * 2));
    scene.add(
      new THREE.LineSegments(
        chamberEdges,
        new THREE.LineBasicMaterial({ color: frameColor, transparent: true, opacity: isDark ? 0.55 : 0.48 })
      )
    );

    const bracketMat = new THREE.LineBasicMaterial({ color: isDark ? 0xf97316 : 0xc2410c, transparent: true, opacity: 0.78 });
    const bLen = 0.75;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cx = sx * HALF;
          const cy = sy * HALF;
          const cz = sz * HALF;
          const pts = [
            new THREE.Vector3(cx, cy, cz), new THREE.Vector3(cx - sx * bLen, cy, cz),
            new THREE.Vector3(cx, cy, cz), new THREE.Vector3(cx, cy - sy * bLen, cz),
            new THREE.Vector3(cx, cy, cz), new THREE.Vector3(cx, cy, cz - sz * bLen),
          ];
          const bGeo = new THREE.BufferGeometry().setFromPoints(pts);
          scene.add(new THREE.LineSegments(bGeo, bracketMat));
        }
      }
    }

    // Floor radar grid + concentric radar rings
    const grid = new THREE.GridHelper(HALF * 2, 8, isDark ? 0x574c42 : 0x78716c, isDark ? 0x201d19 : 0xd6d0c4);
    grid.position.y = -HALF;
    scene.add(grid);

    for (const r of [1.4, 2.7, 3.85]) {
      const radar = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.02, r + 0.02, 64),
        new THREE.MeshBasicMaterial({
          color: isDark ? 0xf97316 : 0x78716c,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: isDark ? 0.14 : 0.18,
          depthWrite: false,
        })
      );
      radar.rotation.x = -Math.PI / 2;
      radar.position.y = -HALF + 0.01;
      scene.add(radar);
    }

    // Danger slab ("Complete & Inconsistent")
    const dangerSlab = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 4.9, 8.0),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: isDark ? 0.08 : 0.1, depthWrite: false })
    );
    dangerSlab.position.set(2.95, -1.55, 0);
    scene.add(dangerSlab);
    scene.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(2.1, 4.9, 8.0)),
        new THREE.LineBasicMaterial({ color: 0xe11d48, transparent: true, opacity: isDark ? 0.36 : 0.48 })
      ).translateX(2.95).translateY(-1.55)
    );

    const lblBg = isDark ? "rgba(19,18,17,0.88)" : "rgba(255,255,255,0.94)";
    const lblBorder = isDark ? "rgba(249,115,22,0.45)" : "rgba(120,113,108,0.5)";
    const lblX = makeLabelSprite("Completeness →", isDark ? "#fb923c" : "#9a3412", lblBg, lblBorder);
    lblX.position.set(0, -HALF - 0.72, HALF + 0.65);
    scene.add(lblX);
    const lblY = makeLabelSprite("Consistency ↑", isDark ? "#34d399" : "#047857", lblBg, isDark ? "rgba(16,185,129,0.4)" : "rgba(4,120,87,0.4)");
    lblY.position.set(-HALF - 1.25, 0, HALF);
    scene.add(lblY);
    const lblZ = makeLabelSprite("Risk Depth", isDark ? "#fbbf24" : "#b45309", lblBg, isDark ? "rgba(245,158,11,0.4)" : "rgba(180,83,9,0.4)");
    lblZ.position.set(HALF + 0.95, -HALF - 0.72, 0);
    scene.add(lblZ);
    const lblDanger = makeLabelSprite("Complete & Inconsistent", isDark ? "#fda4af" : "#be123c", lblBg, "rgba(225,29,72,0.5)");
    lblDanger.scale.set(2.8, 0.5, 1);
    lblDanger.position.set(2.95, -HALF + 0.45, HALF - 0.25);
    scene.add(lblDanger);

    // Subtle floating dust particles
    const starPos = new Float32Array(120 * 3);
    for (let i = 0; i < 120; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 30;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: isDark ? 0xa8a29e : 0x57534e, size: 0.055, transparent: true, opacity: isDark ? 0.34 : 0.2 })
      )
    );

    // Hover target reticle
    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.53, 32),
      new THREE.MeshBasicMaterial({ color: isDark ? 0xf97316 : 0xc2410c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    reticle.visible = false;
    scene.add(reticle);

    interface CaseNode {
      mesh: THREE.Mesh;
      item: CaseReadiness;
      basePos: THREE.Vector3;
      spreadPos: THREE.Vector3;
      phase: number;
      dropLine: THREE.Line;
      shadowRing: THREE.Mesh;
      orbital?: THREE.Mesh;
    }

    const bucketSeen = new Map<string, number>();
    const nodeMap = new Map<string, CaseNode>();
    const nodes: CaseNode[] = [];
    const pickable: THREE.Mesh[] = [];

    cases.forEach((c) => {
      const baseX = (c.completeness_score - 0.5) * (HALF * 1.72);
      const baseY = (c.consistency_score / 100 - 0.5) * (HALF * 1.72);
      const baseZ = (c.max_finding_risk / 100 - 0.5) * (HALF * 1.56);

      const key = `${Math.round(baseX)}_${Math.round(baseY)}_${Math.round(baseZ)}`;
      const idx = bucketSeen.get(key) ?? 0;
      bucketSeen.set(key, idx + 1);
      const angle = idx * 2.39996;
      const spreadTight = idx === 0 ? 0 : 0.42 + idx * 0.14;
      const spreadWide = idx === 0 ? 0 : 1.05 + idx * 0.28;

      const basePos = new THREE.Vector3(
        Math.max(-HALF + 0.55, Math.min(HALF - 0.55, baseX + Math.cos(angle) * spreadTight * 0.55)),
        Math.max(-HALF + 0.55, Math.min(HALF - 0.55, baseY + Math.sin(angle) * spreadTight * 0.25)),
        Math.max(-HALF + 0.55, Math.min(HALF - 0.55, baseZ + Math.sin(angle) * spreadTight * 0.85))
      );
      const spreadPos = new THREE.Vector3(
        Math.max(-HALF + 0.55, Math.min(HALF - 0.55, baseX + Math.cos(angle) * spreadWide * 0.8)),
        Math.max(-HALF + 0.55, Math.min(HALF - 0.55, baseY + Math.sin(angle) * spreadWide * 0.45)),
        Math.max(-HALF + 0.55, Math.min(HALF - 0.55, baseZ + Math.sin(angle) * spreadWide))
      );

      const color = STATUS_COLORS[c.status] ?? 0xf97316;
      const radius = 0.24 + (c.findings_count > 0 ? Math.min(0.2, c.findings_count * 0.048) : 0);

      // Distinct 3D geometric tech objects per status
      const geometry =
        c.status === "HOLD_BEFORE_LOCK"
          ? new THREE.OctahedronGeometry(radius * 1.15, 0)
          : c.status === "REVIEW_RECOMMENDED"
            ? new THREE.IcosahedronGeometry(radius * 1.05, 0)
            : new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, radius * 0.65, 6);

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: c.status === "HOLD_BEFORE_LOCK" ? (isDark ? 0.58 : 0.2) : isDark ? 0.3 : 0.12,
        roughness: isDark ? 0.22 : 0.3,
        metalness: isDark ? 0.38 : 0.22,
        flatShading: true,
        transparent: true,
        opacity: c.status === "READY_TO_LOCK" ? 0.88 : 0.96,
      });

      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.copy(basePos);
      mesh.userData = { caseItem: c };
      scene.add(mesh);
      pickable.push(mesh);

      // Wireframe highlight edge on each node for crisp tech look
      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({ color: isDark ? 0xffffff : 0x1c1917, transparent: true, opacity: isDark ? 0.28 : 0.22 })
      );
      mesh.add(wire);

      // Vertical laser drop-beam to floor grid
      const dropGeo = new THREE.BufferGeometry().setFromPoints([
        basePos.clone(),
        new THREE.Vector3(basePos.x, -HALF, basePos.z),
      ]);
      const dropLine = new THREE.Line(
        dropGeo,
        new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: c.status === "HOLD_BEFORE_LOCK" ? (isDark ? 0.42 : 0.48) : isDark ? 0.16 : 0.22,
        })
      );
      scene.add(dropLine);

      // Floor ground marker ring
      const shadowRing = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.55, radius * 0.8, 24),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: isDark ? 0.36 : 0.38 })
      );
      shadowRing.rotation.x = -Math.PI / 2;
      shadowRing.position.set(basePos.x, -HALF + 0.02, basePos.z);
      scene.add(shadowRing);

      // Orbital wireframe ring for HOLD & REVIEW
      let orbital: THREE.Mesh | undefined;
      if (c.status === "HOLD_BEFORE_LOCK" || c.status === "REVIEW_RECOMMENDED") {
        orbital = new THREE.Mesh(
          new THREE.RingGeometry(radius + 0.12, radius + 0.175, 32),
          new THREE.MeshBasicMaterial({
            color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: c.status === "HOLD_BEFORE_LOCK" ? 0.72 : 0.42,
          })
        );
        orbital.position.copy(basePos);
        scene.add(orbital);
      }

      const node: CaseNode = {
        mesh,
        item: c,
        basePos,
        spreadPos,
        phase: Math.random() * Math.PI * 2,
        dropLine,
        shadowRing,
        orbital,
      };
      nodes.push(node);
      nodeMap.set(c.case_id, node);
    });

    // Cross-case curved arcs + animated signal pulses
    const linkObjects: { line: THREE.Line; pulse: THREE.Mesh; src: CaseNode; dst: CaseNode; speed: number; offset: number }[] = [];
    links.forEach((lnk, i) => {
      const src = nodeMap.get(lnk.source);
      const dst = nodeMap.get(lnk.target);
      if (!src || !dst) return;
      const arcColor =
        lnk.check_id === "C14"
          ? isDark ? 0xf97316 : 0xc2410c
          : lnk.check_id === "C10"
            ? isDark ? 0xd4d4d8 : 0x44403c
            : isDark ? 0xfbbf24 : 0xb45309;

      const mid = src.basePos.clone().add(dst.basePos).multiplyScalar(0.5);
      mid.y += 1.15;
      const curve = new THREE.QuadraticBezierCurve3(src.basePos, mid, dst.basePos);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
        new THREE.LineBasicMaterial({ color: arcColor, transparent: true, opacity: isDark ? 0.65 : 0.78 })
      );
      scene.add(line);

      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 14, 14),
        new THREE.MeshBasicMaterial({ color: arcColor })
      );
      scene.add(pulse);
      linkObjects.push({ line, pulse, src, dst, speed: 0.28 + (i % 3) * 0.08, offset: i * 0.37 });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let activeNode: CaseNode | null = null;

    const handleMove = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickable, false);
      if (hits.length > 0) {
        const mesh = hits[0].object as THREE.Mesh;
        const found = nodeMap.get((mesh.userData.caseItem as CaseReadiness).case_id) || null;
        if (activeNode && activeNode !== found) activeNode.mesh.scale.setScalar(1);
        activeNode = found;
        if (activeNode) {
          activeNode.mesh.scale.setScalar(1.3);
          reticle.visible = true;
          renderer.domElement.style.cursor = "pointer";
          setHovered({
            item: activeNode.item,
            x: ev.clientX - rect.left,
            y: ev.clientY - rect.top,
          });
        }
      } else {
        if (activeNode) {
          activeNode.mesh.scale.setScalar(1);
          activeNode = null;
        }
        reticle.visible = false;
        renderer.domElement.style.cursor = "grab";
        setHovered(null);
      }
    };

    const handleClick = () => {
      if (!activeNode) return;
      // Smooth Click-to-Focus camera tween
      const targetPos = activeNode.mesh.position.clone();
      const offsetDir = camera.position.clone().sub(targetPos).normalize();
      setAutoRotate(false);
      goalTargetRef.current = targetPos;
      goalPosRef.current = targetPos.clone().add(offsetDir.multiplyScalar(4.6));
      onSelectCase(activeNode.item.case_id);
    };

    renderer.domElement.addEventListener("mousemove", handleMove);
    renderer.domElement.addEventListener("click", handleClick);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    let isVisible = true;
    let isInView = true;
    let disposed = false;

    const renderFrame = (t: number) => {
      if (goalPosRef.current && goalTargetRef.current) {
        camera.position.lerp(goalPosRef.current, 0.085);
        controls.target.lerp(goalTargetRef.current, 0.085);
        if (camera.position.distanceTo(goalPosRef.current) < 0.06) {
          goalPosRef.current = null;
          goalTargetRef.current = null;
        }
      }

      const activeFilter = filterRef.current;
      const spread = spreadRef.current;
      const flow = flowRef.current;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const target = spread ? n.spreadPos : n.basePos;
        n.mesh.position.x += (target.x - n.mesh.position.x) * 0.1;
        n.mesh.position.z += (target.z - n.mesh.position.z) * 0.1;
        const bob = reduced ? 0 : Math.sin(t * 1.45 + n.phase) * 0.055;
        n.mesh.position.y += (target.y + bob - n.mesh.position.y) * 0.12;

        if (!reduced) {
          if (n.item.status === "HOLD_BEFORE_LOCK") {
            n.mesh.rotation.y = t * 0.8 + n.phase;
            n.mesh.rotation.x = t * 0.35;
          } else if (n.item.status === "REVIEW_RECOMMENDED") {
            n.mesh.rotation.y = t * 0.45 + n.phase;
          } else {
            n.mesh.rotation.y = t * 0.25 + n.phase;
          }
        }

        const match = activeFilter === "ALL" || n.item.status === activeFilter;
        (n.mesh.material as THREE.MeshStandardMaterial).opacity = match
          ? n.item.status === "READY_TO_LOCK" ? 0.88 : 0.96
          : 0.13;

        // Update drop-beam & floor shadow ring
        const dPos = n.dropLine.geometry.attributes.position as THREE.BufferAttribute;
        dPos.setXYZ(0, n.mesh.position.x, n.mesh.position.y, n.mesh.position.z);
        dPos.setXYZ(1, n.mesh.position.x, -HALF, n.mesh.position.z);
        dPos.needsUpdate = true;
        n.dropLine.visible = match;
        n.shadowRing.position.set(n.mesh.position.x, -HALF + 0.02, n.mesh.position.z);
        n.shadowRing.visible = match;

        if (n.orbital) {
          n.orbital.position.copy(n.mesh.position);
          n.orbital.lookAt(camera.position);
          n.orbital.visible = match;
          if (!reduced && n.item.status === "HOLD_BEFORE_LOCK") {
            n.orbital.scale.setScalar(1 + 0.22 * Math.sin(t * 2.8 + n.phase));
          }
        }
      }

      if (activeNode) {
        reticle.position.copy(activeNode.mesh.position);
        reticle.lookAt(camera.position);
        if (!reduced) reticle.rotation.z = t * 1.4;
      }

      // Dynamic curved arcs + signal flow pulses
      for (let i = 0; i < linkObjects.length; i++) {
        const lo = linkObjects[i];
        const mid = lo.src.mesh.position.clone().add(lo.dst.mesh.position).multiplyScalar(0.5);
        mid.y += 1.15;
        const curve = new THREE.QuadraticBezierCurve3(lo.src.mesh.position, mid, lo.dst.mesh.position);
        lo.line.geometry.setFromPoints(curve.getPoints(28));
        lo.pulse.visible = flow;
        if (flow) {
          const u = reduced ? lo.offset % 1 : (t * lo.speed + lo.offset) % 1;
          lo.pulse.position.copy(curve.getPoint(u));
        }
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
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("mousemove", handleMove);
      renderer.domElement.removeEventListener("click", handleClick);
      controls.dispose();
      disposeScene(scene);
      renderer.dispose();
    };
  }, [cases, links, theme, onSelectCase, autoRotate]);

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
        expanded ? "h-[640px]" : "h-[460px]"
      }`}
      style={{ background: "var(--bg-canvas-3d)" }}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Status filter pills */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 text-[11px]">
        {[
          { key: "ALL", label: "All", dot: "bg-orange-500" },
          { key: "HOLD_BEFORE_LOCK", label: "Hold", dot: "bg-rose-500" },
          { key: "REVIEW_RECOMMENDED", label: "Review", dot: "bg-amber-500" },
          { key: "READY_TO_LOCK", label: "Ready", dot: "bg-emerald-500" },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setStatusFilter(item.key)}
            className={`px-2.5 py-1 rounded-full border backdrop-blur-md flex items-center gap-1.5 font-semibold transition cursor-pointer ${
              statusFilter === item.key
                ? "btn-ember border-transparent shadow-md"
                : "border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            }`}
            style={statusFilter === item.key ? undefined : { background: "var(--surface-overlay)" }}
          >
            <span className={`w-2 h-2 rounded-full ${statusFilter === item.key ? "bg-current opacity-80" : item.dot}`} />
            {item.label}
          </button>
        ))}
      </div>

      {/* Playground toolbar & camera presets */}
      <div className="absolute top-3 right-3 flex flex-wrap items-center justify-end gap-1.5 max-w-[62%]">
        {Object.entries(PRESETS).map(([k, p]) => (
          <button
            key={k}
            onClick={() => flyTo(k)}
            className="hidden xl:inline-flex px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] backdrop-blur-md cursor-pointer transition"
            style={{ background: "var(--surface-overlay)" }}
          >
            {p.label}
          </button>
        ))}
        <button
          onClick={() => setSpreadClusters((v) => !v)}
          className={`px-2.5 py-1 rounded-full border text-[10px] font-bold backdrop-blur-md inline-flex items-center gap-1 cursor-pointer transition ${
            spreadClusters
              ? "btn-ember border-transparent"
              : "border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          }`}
          style={spreadClusters ? undefined : { background: "var(--surface-overlay)" }}
          title="Expand tightly stacked nodes outward"
        >
          <UnfoldHorizontal className="w-3 h-3" />
          <span className="hidden sm:inline">Spread</span>
        </button>
        <button
          onClick={() => setSignalFlow((v) => !v)}
          className={`px-2.5 py-1 rounded-full border text-[10px] font-bold backdrop-blur-md inline-flex items-center gap-1 cursor-pointer transition ${
            signalFlow
              ? "bg-ember-soft border text-accent-ember"
              : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)]"
          }`}
          style={signalFlow ? undefined : { background: "var(--surface-overlay)" }}
          title="Toggle cross-case signal pulses"
        >
          <Sparkles className="w-3 h-3" />
          <span className="hidden sm:inline">Flow</span>
        </button>
        <button
          onClick={() => setAutoRotate((v) => !v)}
          className="px-2 py-1 rounded-full border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] backdrop-blur-md flex items-center gap-1 cursor-pointer"
          style={{ background: "var(--surface-overlay)" }}
          title="Toggle auto-orbit"
        >
          {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => flyTo("iso")}
          className="p-1.5 rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] backdrop-blur-md cursor-pointer"
          style={{ background: "var(--surface-overlay)" }}
          title="Reset camera"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setExpanded((v) => !v)}
          className="p-1.5 rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] backdrop-blur-md cursor-pointer"
          style={{ background: "var(--surface-overlay)" }}
          title={expanded ? "Compact view" : "Expand 3D view"}
        >
          {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div
        className="pointer-events-none absolute bottom-3 left-3 text-[10px] sm:text-[11px] font-mono px-3 py-1 rounded-full border border-[var(--border-subtle)] text-[var(--text-muted)] backdrop-blur-md"
        style={{ background: "var(--surface-overlay)" }}
      >
        ◆ Hold (Octahedron) · ⬡Review (Icosahedron) · ⬢ Ready (Hex) · Click node to focus &amp; inspect
      </div>

      {hovered && (
        <div
          className="pointer-events-none absolute z-20 px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] shadow-2xl text-xs min-w-[230px]"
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
                  ? "bg-rose-500/15 text-accent-rose"
                  : hovered.item.status === "REVIEW_RECOMMENDED"
                    ? "bg-amber-500/15 text-accent-amber"
                    : "bg-emerald-500/15 text-accent-emerald"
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
                <div key={cid} className="text-[10px] text-accent-ember font-medium">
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
