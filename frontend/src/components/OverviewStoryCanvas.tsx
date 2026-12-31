import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { disposeScene, getCappedPixelRatio, prefersReducedMotion } from "../lib/threeUtils";

interface Props {
  theme: "dark" | "light";
  scrollProgressRef: MutableRefObject<number>;
}

/**
 * Fixed full-screen Three.js sculpture synced to Overview scroll progress via GSAP ScrollTrigger.
 * - Orbiting SafetyLens Aperture Core + glowing ember prism + gimbal wireframe rings
 * - Two separating data planes (Structured DB vs Source Narrative) during the Quick-Diff chapter
 * - Floating faceted octahedron/icosahedron risk nodes morphing from orbit -> pipeline -> vista
 * - Caps DPR <= 1.5, pauses on document.hidden, full GPU disposal on unmount
 */
export function OverviewStoryCanvas({ theme, scrollProgressRef }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isDark = theme === "dark";
    const reduced = prefersReducedMotion();
    const width = window.innerWidth;
    const height = window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(isDark ? 0x09090b : 0xf8f6f1, isDark ? 0.048 : 0.036);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(2.8, 0.6, 10.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(getCappedPixelRatio());
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const emberHex = isDark ? 0xf97316 : 0xc2410c;
    const wireHex = isDark ? 0x524c44 : 0x78716c;
    const crimsonHex = isDark ? 0xf43f5e : 0xbe123c;
    const emeraldHex = isDark ? 0x10b981 : 0x047857;

    // Lighting — warm tungsten + ember rim
    scene.add(new THREE.AmbientLight(isDark ? 0xd6d3d1 : 0xfaf7f2, isDark ? 0.85 : 1.15));
    const keyLight = new THREE.DirectionalLight(isDark ? 0xfff7ed : 0xffffff, isDark ? 1.7 : 1.35);
    keyLight.position.set(7, 9, 10);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(emberHex, isDark ? 26 : 8, 30);
    rimLight.position.set(-6, 3, 4);
    scene.add(rimLight);

    // Master sculpture group positioned gently right-of-center on hero
    const sculpture = new THREE.Group();
    scene.add(sculpture);

    // 1. Aperture Core — chamfered hexagonal ember prism + orbiting gimbal rings
    const coreGroup = new THREE.Group();
    sculpture.add(coreGroup);

    const coreMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.55, 6),
      new THREE.MeshStandardMaterial({
        color: emberHex,
        emissive: emberHex,
        emissiveIntensity: isDark ? 0.52 : 0.16,
        roughness: 0.25,
        metalness: isDark ? 0.5 : 0.2,
        flatShading: true,
        transparent: true,
        opacity: isDark ? 0.88 : 0.65,
      })
    );
    coreMesh.rotation.x = Math.PI / 2;
    coreGroup.add(coreMesh);

    const coreWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.CylinderGeometry(1.18, 1.18, 0.72, 6)),
      new THREE.LineBasicMaterial({ color: isDark ? 0xfafafa : 0x292524, transparent: true, opacity: isDark ? 0.35 : 0.28 })
    );
    coreWire.rotation.x = Math.PI / 2;
    coreGroup.add(coreWire);

    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.025, 10, 72),
      new THREE.MeshBasicMaterial({ color: emberHex, transparent: true, opacity: isDark ? 0.55 : 0.36 })
    );
    ringA.rotation.x = Math.PI / 3;
    coreGroup.add(ringA);

    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(3.15, 0.016, 10, 84),
      new THREE.MeshBasicMaterial({ color: wireHex, transparent: true, opacity: isDark ? 0.45 : 0.35 })
    );
    ringB.rotation.y = Math.PI / 4;
    ringB.rotation.x = -Math.PI / 5;
    coreGroup.add(ringB);

    // 2. Two Separating Data Planes (Structured DB vs Source Narrative)
    const planeGeo = new THREE.PlaneGeometry(5.2, 3.3, 6, 4);
    const dbPlane = new THREE.LineSegments(
      new THREE.WireframeGeometry(planeGeo),
      new THREE.LineBasicMaterial({ color: emeraldHex, transparent: true, opacity: 0.0 })
    );
    const srcPlane = new THREE.LineSegments(
      new THREE.WireframeGeometry(planeGeo),
      new THREE.LineBasicMaterial({ color: crimsonHex, transparent: true, opacity: 0.0 })
    );
    sculpture.add(dbPlane);
    sculpture.add(srcPlane);

    // 3. Orbiting Faceted Risk Nodes (morph from Orbit -> Pipeline -> Vista)
    interface OrbitNode {
      mesh: THREE.Mesh;
      orbitPos: THREE.Vector3;
      pipePos: THREE.Vector3;
      vistaPos: THREE.Vector3;
      phase: number;
      speed: number;
    }

    const nodes: OrbitNode[] = [];
    const nodeCount = 15;
    for (let i = 0; i < nodeCount; i++) {
      const isHold = i % 5 === 0;
      const isReady = i % 3 === 1;
      const geo = isHold
        ? new THREE.OctahedronGeometry(0.28, 0)
        : isReady
          ? new THREE.CylinderGeometry(0.22, 0.22, 0.16, 6)
          : new THREE.IcosahedronGeometry(0.22, 0);
      const col = isHold ? crimsonHex : isReady ? emeraldHex : emberHex;
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: isDark ? 0.48 : 0.14,
        roughness: 0.28,
        metalness: 0.35,
        flatShading: true,
        transparent: true,
        opacity: isDark ? 0.9 : 0.72,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const angle = (i / nodeCount) * Math.PI * 2;
      const r = 3.5 + (i % 3) * 0.7;
      const orbitPos = new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle * 2) * 1.4, Math.sin(angle) * r * 0.7);
      const pipePos = new THREE.Vector3((i - (nodeCount - 1) / 2) * 0.68, Math.sin(i * 0.7) * 0.55, -0.5);
      const vistaPos = new THREE.Vector3(
        Math.cos(angle) * (r + 1.9),
        ((i % 5) - 2) * 1.1,
        Math.sin(angle) * (r + 1.4) - 1.2
      );
      mesh.position.copy(orbitPos);
      sculpture.add(mesh);
      nodes.push({ mesh, orbitPos, pipePos, vistaPos, phase: i * 0.6, speed: 0.4 + (i % 4) * 0.14 });
    }

    // 4. Subtle ambient star/ember dust field
    const dustCount = 160;
    const dustArr = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustArr[i * 3] = (Math.random() - 0.5) * 26;
      dustArr[i * 3 + 1] = (Math.random() - 0.5) * 18;
      dustArr[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustArr, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: isDark ? 0xa8a29e : 0x57534e,
        size: 0.055,
        transparent: true,
        opacity: isDark ? 0.36 : 0.2,
      })
    );
    scene.add(dust);

    const mouse = { tx: 0, ty: 0, cx: 0, cy: 0 };
    const onPointerMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    const tmpPos = new THREE.Vector3();
    let rafId = 0;
    let isVisible = true;
    let disposed = false;

    const renderFrame = (t: number) => {
      const p = Math.max(0, Math.min(1, scrollProgressRef.current));
      mouse.cx += (mouse.tx - mouse.cx) * 0.05;
      mouse.cy += (mouse.ty - mouse.cy) * 0.05;

      // Scroll choreography phases:
      // 0.00 - 0.28: Hero (sculpture right-of-center)
      // 0.28 - 0.55: Live Case Diff (two data planes separate visually)
      // 0.55 - 0.78: Architecture (15 risk nodes align into horizontal pipeline)
      // 0.78 - 1.00: Benchmarks & CTA (nodes expand into crisp orbital vista)
      const splitAmt = THREE.MathUtils.smoothstep(p, 0.16, 0.34) * (1 - THREE.MathUtils.smoothstep(p, 0.48, 0.62));
      const pipeAmt = THREE.MathUtils.smoothstep(p, 0.46, 0.64) * (1 - THREE.MathUtils.smoothstep(p, 0.72, 0.86));
      const vistaAmt = THREE.MathUtils.smoothstep(p, 0.72, 0.94);

      const camX = THREE.MathUtils.lerp(2.2, 0.0, THREE.MathUtils.smoothstep(p, 0.05, 0.32)) + (reduced ? 0 : mouse.cx * 0.65);
      const camY = THREE.MathUtils.lerp(0.5, 1.35, vistaAmt) - (reduced ? 0 : mouse.cy * 0.45);
      const camZ = THREE.MathUtils.lerp(10.2, 12.6, vistaAmt) - splitAmt * 1.4;
      camera.position.set(camX, camY, camZ);
      camera.lookAt(THREE.MathUtils.lerp(1.4, 0, THREE.MathUtils.smoothstep(p, 0.05, 0.35)), 0, 0);

      // Gentle core rotation
      if (!reduced) {
        coreGroup.rotation.y = t * 0.28 + p * Math.PI * 1.5;
        coreGroup.rotation.x = Math.sin(t * 0.35) * 0.15 + p * 0.5;
        ringA.rotation.z = t * 0.32;
        ringB.rotation.x = -Math.PI / 5 + t * 0.18;
        dust.rotation.y = t * 0.025;
      }

      // Data planes separate during Live Case Diff chapter
      dbPlane.position.set(-splitAmt * 2.4, splitAmt * 0.45, 0.5);
      srcPlane.position.set(splitAmt * 2.4, -splitAmt * 0.45, -0.5);
      dbPlane.rotation.y = splitAmt * 0.32;
      srcPlane.rotation.y = -splitAmt * 0.32;
      (dbPlane.material as THREE.LineBasicMaterial).opacity = splitAmt * (isDark ? 0.55 : 0.42);
      (srcPlane.material as THREE.LineBasicMaterial).opacity = splitAmt * (isDark ? 0.55 : 0.42);

      // Morph 15 risk nodes smoothly: Orbit -> Pipeline -> Vista
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        tmpPos.copy(n.orbitPos);
        if (!reduced) {
          tmpPos.y += Math.sin(t * n.speed + n.phase) * 0.22;
        }
        tmpPos.lerp(n.pipePos, pipeAmt);
        tmpPos.lerp(n.vistaPos, vistaAmt);
        n.mesh.position.copy(tmpPos);
        if (!reduced) {
          n.mesh.rotation.y = t * n.speed + n.phase;
          n.mesh.rotation.x = t * 0.25 + n.phase;
        }
      }

      // Slightly dim core during text-heavy diff & pipeline bands
      coreGroup.scale.setScalar(1 - pipeAmt * 0.35 + vistaAmt * 0.18);
      renderer.render(scene, camera);
    };

    const animate = () => {
      if (disposed || !isVisible) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      renderFrame(clock.getElapsedTime());
    };

    const onVisibility = () => {
      isVisible = !document.hidden;
      if (isVisible && !reduced && !rafId) animate();
    };
    document.addEventListener("visibilitychange", onVisibility);

    renderFrame(0);
    if (!reduced) animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      disposeScene(scene);
      renderer.dispose();
    };
  }, [theme, scrollProgressRef]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] opacity-85"
    />
  );
}
