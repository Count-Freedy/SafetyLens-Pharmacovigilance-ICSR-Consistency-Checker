import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ReadinessStatus } from "../types";

interface Props {
  status?: ReadinessStatus | "IDLE";
  theme: "dark" | "light";
}

const COLOR_MAP: Record<string, number> = {
  IDLE: 0x38bdf8,
  READY_TO_LOCK: 0x10b981,
  REVIEW_RECOMMENDED: 0xf59e0b,
  HOLD_BEFORE_LOCK: 0xef4444,
};

export function MiniRiskBeacon3D({ status = "IDLE", theme }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const size = 132;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 20);
    camera.position.z = 4.2;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(size, size);
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const color = COLOR_MAP[status] ?? 0x38bdf8;
    scene.add(new THREE.AmbientLight(0xffffff, theme === "dark" ? 0.9 : 1.3));
    const pl = new THREE.PointLight(color, 10, 12);
    pl.position.set(2, 2, 3);
    scene.add(pl);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.86, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: status === "HOLD_BEFORE_LOCK" ? 0.7 : 0.35,
        roughness: 0.2,
        metalness: 0.45,
        flatShading: true,
      })
    );
    scene.add(core);

    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.02, 0)),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 })
    );
    scene.add(wire);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.32, 0.032, 12, 64),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 })
    );
    ring1.rotation.x = Math.PI / 2.6;
    scene.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.02, 12, 64),
      new THREE.MeshBasicMaterial({ color: theme === "dark" ? 0x94a3b8 : 0x475569, transparent: true, opacity: 0.45 })
    );
    ring2.rotation.y = Math.PI / 3;
    scene.add(ring2);

    const speed = status === "HOLD_BEFORE_LOCK" ? 2.1 : status === "REVIEW_RECOMMENDED" ? 1.2 : 0.65;
    const clock = new THREE.Clock();
    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const t = clock.getElapsedTime() * speed;
      core.rotation.y = t * 0.7;
      core.rotation.x = t * 0.4;
      wire.rotation.y = -t * 0.5;
      ring1.rotation.z = t * 0.9;
      ring2.rotation.x = t * 0.6;
      const pulse = 1 + (status === "HOLD_BEFORE_LOCK" ? 0.08 : 0.03) * Math.sin(t * 3.5);
      core.scale.setScalar(pulse);
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    };
  }, [status, theme]);

  return <div ref={ref} className="w-[132px] h-[132px] shrink-0 flex items-center justify-center" />;
}
