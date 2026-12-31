import * as THREE from "three";

/** Cap pixel ratio at 1.5 for smooth performance on integrated laptop GPUs and mobile. */
export function getCappedPixelRatio(): number {
  return typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
}

/** Check whether the user prefers reduced motion at the OS/browser level. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Recursively dispose geometries, materials, and texture maps inside a Three.js scene. */
export function disposeScene(scene: THREE.Scene): void {
  scene.traverse((obj) => {
    const anyObj = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (anyObj.geometry) {
      anyObj.geometry.dispose();
    }
    if (anyObj.material) {
      const materials = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
      for (const mat of materials) {
        const matAny = mat as THREE.Material & { map?: THREE.Texture | null };
        if (matAny.map) {
          matAny.map.dispose();
        }
        mat.dispose();
      }
    }
  });
  scene.clear();
}
