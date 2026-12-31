import * as THREE from 'three';
import { makeBeveledBox } from './geometries';

export type HairStyleId = 'victor' | 'boris' | 'reed' | 'sue' | 'johnny' | 'franklin';

interface HairTracker {
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  mat: (opts: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Builds sculpted, layered hair tailored EXACTLY to `headCore` (`1.06 × 1.06 × 1.02` beveled box).
 * Zero SphereGeometry clipping through square skull corners from ANY angle (front, side, back, top-down).
 */
export function buildSculptedHair(
  head: THREE.Object3D,
  tr: HairTracker,
  style: HairStyleId,
  color: string,
  sx = 0.94,
  sy = 1.0,
  sz = 0.96,
  silverTempleColor?: string
): THREE.Group {
  const group = new THREE.Group();
  group.name = `hair_${style}`;
  // Match headCore's exact proportions so corners never poke through!
  group.scale.set(sx, sy, sz);
  head.add(group);

  const hairMat = tr.mat({ color, roughness: 0.78, metalness: 0.03 });
  const darkMat = tr.mat({
    color: new THREE.Color(color).multiplyScalar(0.84).getStyle(),
    roughness: 0.82,
    metalness: 0.02,
  });

  // Base full-width cap matching headCore width (1.06 + overhang -> 1.14) and depth (1.02 -> 1.12)
  const capW = style === 'boris' ? 1.08 : 1.14;
  const capH = style === 'boris' ? 0.30 : style === 'johnny' ? 0.44 : 0.38;
  const capY = style === 'boris' ? 0.44 : 0.42;
  const capD = style === 'boris' ? 0.92 : 1.12;
  const capZ = style === 'boris' ? -0.10 : -0.02;

  // Main crown shell (always completely covers all 4 top skull corners!)
  addPart(group, tr.trackGeo(makeBeveledBox(capW, capH, capD, 0.14, 0.05)), hairMat, 0, capY, capZ);

  // Full back hair shell (covers back of head smoothly down to nape, zero bald gaps)
  const backH = style === 'sue' ? 0.86 : style === 'boris' ? 0.62 : 0.78;
  const backY = style === 'sue' ? 0.02 : style === 'boris' ? 0.12 : 0.10;
  addPart(group, tr.trackGeo(makeBeveledBox(1.13, backH, 0.28, 0.10, 0.035)), darkMat, 0, backY, -0.44);

  // Flush left & right side shells (temple + above-ear coverage, matches skull cube walls)
  const sideH = style === 'sue' ? 0.82 : style === 'boris' ? 0.50 : 0.64;
  const sideY = style === 'sue' ? 0.08 : style === 'boris' ? 0.18 : 0.18;
  const sideD = style === 'sue' ? 0.86 : style === 'boris' ? 0.70 : 0.78;
  const sideZ = style === 'sue' ? -0.12 : -0.18;
  const sideGeo = tr.trackGeo(makeBeveledBox(0.16, sideH, sideD, 0.06, 0.02));
  addPart(group, sideGeo, hairMat, -0.51, sideY, sideZ);
  addPart(group, sideGeo, hairMat, 0.51, sideY, sideZ);

  // Character-specific sculpted top silhouettes & front fringe
  if (style === 'victor') {
    // Swept-back exhausted insomniac volume + slight parted strands over right temple
    addPart(group, tr.trackGeo(makeBeveledBox(1.06, 0.18, 0.78, 0.08, 0.03)), hairMat, 0, 0.58, -0.06, -0.08);
    // Clean parted front locks staying comfortably above brow (never hiding eyes or bandage)
    addPart(group, tr.trackGeo(makeBeveledBox(0.56, 0.18, 0.26, 0.06, 0.025)), hairMat, -0.26, 0.42, 0.45, 0.12, 0.06, 0.10);
    addPart(group, tr.trackGeo(makeBeveledBox(0.46, 0.16, 0.24, 0.06, 0.025)), darkMat, 0.28, 0.44, 0.42, 0.08, -0.08, -0.08);
  } else if (style === 'boris') {
    // Older receding smith crown + crisp side tufts (intentionally weathered, cleanly sculpted)
    addPart(group, tr.trackGeo(makeBeveledBox(0.96, 0.12, 0.66, 0.06, 0.02)), darkMat, 0, 0.55, -0.18);
  } else if (style === 'reed') {
    // Sleek brushed-back scientist hair + iconic crisp silver wings at both temples
    addPart(group, tr.trackGeo(makeBeveledBox(1.08, 0.19, 0.92, 0.09, 0.03)), hairMat, 0, 0.56, -0.04, -0.06);
    // Neat swept side-part front edge (high enough to show clean forehead & brows)
    addPart(group, tr.trackGeo(makeBeveledBox(1.04, 0.16, 0.26, 0.06, 0.02)), hairMat, 0.0, 0.45, 0.44, 0.06, 0, -0.04);
    if (silverTempleColor) {
      const silverMat = tr.mat({ color: silverTempleColor, roughness: 0.68, metalness: 0.08 });
      const sGeo = tr.trackGeo(makeBeveledBox(0.18, 0.30, 0.36, 0.05, 0.015));
      addPart(group, sGeo, silverMat, -0.515, 0.18, 0.16);
      addPart(group, sGeo, silverMat, 0.515, 0.18, 0.16);
    }
  } else if (style === 'sue') {
    // Full blonde crown, soft side-swept face-framing bangs, and sculpted low ponytail
    addPart(group, tr.trackGeo(makeBeveledBox(1.10, 0.18, 0.96, 0.09, 0.03)), hairMat, 0, 0.56, -0.02);
    // Soft side bangs framing cheeks
    const bangGeo = tr.trackGeo(makeBeveledBox(0.22, 0.48, 0.22, 0.06, 0.02));
    addPart(group, bangGeo, hairMat, -0.47, 0.24, 0.38, 0.04, 0.08, 0.06);
    addPart(group, bangGeo, hairMat, 0.47, 0.24, 0.38, 0.04, -0.08, -0.06);
    // Top side-part sweep
    addPart(group, tr.trackGeo(makeBeveledBox(0.92, 0.16, 0.24, 0.06, 0.02)), hairMat, 0.08, 0.46, 0.45, 0.08, 0, -0.08);
    // Smooth low ponytail + hair band
    const bandMat = tr.mat({ color: '#455464', roughness: 0.7 });
    addPart(group, tr.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 12)), bandMat, 0, -0.14, -0.58, Math.PI * 0.42);
    addPart(group, tr.trackGeo(makeBeveledBox(0.32, 0.68, 0.26, 0.10, 0.03)), hairMat, 0, -0.42, -0.64, 0.18);
  } else if (style === 'johnny') {
    // Classic golden-blonde swept quiff + crisp full sides & tapered back
    addPart(group, tr.trackGeo(makeBeveledBox(1.10, 0.24, 0.96, 0.10, 0.03)), hairMat, 0, 0.58, 0.0, -0.12);
    // Front swept wave catching retro-blue daylight
    addPart(group, tr.trackGeo(makeBeveledBox(0.98, 0.22, 0.34, 0.08, 0.025)), hairMat, -0.04, 0.54, 0.42, -0.22, 0.06, 0.08);
    addPart(group, tr.trackGeo(makeBeveledBox(0.42, 0.18, 0.28, 0.06, 0.02)), darkMat, 0.32, 0.44, 0.44, 0.06, -0.08, -0.08);
  } else {
    // Franklin — adorable soft full kid hair cap with neat rounded bangs & full back
    addPart(group, tr.trackGeo(makeBeveledBox(1.14, 0.22, 1.04, 0.11, 0.035)), hairMat, 0, 0.55, -0.01);
    addPart(group, tr.trackGeo(makeBeveledBox(1.06, 0.18, 0.26, 0.07, 0.02)), hairMat, 0, 0.42, 0.46, 0.08, 0, 0.04);
  }

  return group;
}
