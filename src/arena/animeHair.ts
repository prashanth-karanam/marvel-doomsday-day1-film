import * as THREE from 'three';
import { makeBeveledBox } from './geometries';

export type AnimeHairPreset = 'loki' | 'steve' | 'peggy' | 'victor' | 'boris' | 'reed' | 'sue' | 'johnny' | 'franklin';

interface HairTracker {
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  mat: (opts: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
}

/** Creates a sleek tapered hair lock (curved-feeling diamond/cone spike, NOT a boxy brick!). */
function makeHairLock(length: number, width: number, depth: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(width, length, 5);
  geo.scale(1, 1, depth / Math.max(0.01, width));
  // Pivot from root so tip points gracefully downward (+y = root, -y = tip)
  geo.rotateX(Math.PI);
  geo.translate(0, -length * 0.5, 0);
  return geo;
}

function addLock(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Builds lush, layered, spiky/feathered anime-Roblox hair locks tailored cleanly around `headCore`.
 * Replaces flat blocky headband caps with gorgeous rim-light-catching silhouettes!
 */
export function buildAnimeHair(
  head: THREE.Object3D,
  tr: HairTracker,
  preset: AnimeHairPreset,
  sx = 0.9,
  sy = 1.04,
  sz = 0.93
): THREE.Group {
  const g = new THREE.Group();
  g.name = `anime_hair_${preset}`;
  g.scale.set(sx, sy, sz);
  head.add(g);

  if (preset === 'loki') {
    const baseMat = tr.mat({ color: '#111419', roughness: 0.62, metalness: 0.08 });
    const sheenMat = tr.mat({ color: '#243436', roughness: 0.48, metalness: 0.16 }); // subtle emerald rim sheen!
    const darkMat = tr.mat({ color: '#090b0f', roughness: 0.72, metalness: 0.04 });

    // Clean snug crown base (covers forehead & side hairline gap seamlessly under layered spikes!)
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.34, 1.09, 0.16, 0.05)), baseMat, 0, 0.43, -0.01);
    // Lush full nape shell
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.84, 0.34, 0.12, 0.04)), darkMat, 0, 0.04, -0.41);

    // Swept feathered crown volume catching golden Yggdrasil backlight (smoothly covers top!)
    const crownSpike = tr.trackGeo(makeHairLock(0.76, 0.28, 0.18));
    const crownData: [number, number, number, number, number, number, boolean][] = [
      [-0.4, 0.6, 0.14, -1.28, 0.24, -0.22, true],
      [-0.16, 0.66, 0.22, -1.22, 0.1, -0.08, false],
      [0.14, 0.66, 0.22, -1.22, -0.1, 0.08, true],
      [0.4, 0.6, 0.14, -1.28, -0.24, 0.22, false],
      [0.0, 0.64, -0.1, -1.42, 0.0, 0.02, true],
    ];
    for (const [x, y, z, rx, ry, rz, isSheen] of crownData) {
      addLock(g, crownSpike, isSheen ? sheenMat : baseMat, x, y, z, rx, ry, rz);
    }

    // Iconic soft anime swept side-bangs parted cleanly AROUND both glowing eyes!
    const bangLock = tr.trackGeo(makeHairLock(0.52, 0.17, 0.11));
    const sideLocks: [number, number, number, number, number, number, boolean][] = [
      [-0.48, 0.48, 0.40, -0.16, 0.16, -0.18, false],
      [-0.36, 0.52, 0.46, -0.2, 0.12, -0.28, true],
      [-0.22, 0.54, 0.48, -0.24, 0.06, -0.26, false],
      [0.48, 0.48, 0.40, -0.16, -0.16, 0.20, true],
      [0.36, 0.52, 0.46, -0.2, -0.12, 0.30, false],
      [0.22, 0.54, 0.48, -0.24, -0.06, 0.26, false],
    ];
    for (const [x, y, z, rx, ry, rz, isSheen] of sideLocks) {
      addLock(g, bangLock, isSheen ? sheenMat : baseMat, x, y, z, rx, ry, rz);
    }

    // Graceful cheek-framing long strands + sweeping shoulder-length back locks
    const longLock = tr.trackGeo(makeHairLock(0.88, 0.19, 0.13));
    for (const side of [-1, 1]) {
      addLock(g, longLock, baseMat, side * 0.54, 0.28, 0.16, -0.04, side * 0.14, side * 0.1);
      addLock(g, longLock, sheenMat, side * 0.54, 0.26, -0.08, 0.08, side * 0.18, side * 0.12);
      addLock(g, longLock, darkMat, side * 0.42, 0.1, -0.44, 0.24, side * 0.1, side * 0.1);
    }
    addLock(g, longLock, baseMat, -0.18, 0.02, -0.5, 0.28, 0, -0.08);
    addLock(g, longLock, sheenMat, 0.02, 0.0, -0.52, 0.3, 0, 0.02);
    addLock(g, longLock, darkMat, 0.2, 0.02, -0.5, 0.28, 0, 0.08);

    // ICONIC LOKI GOD-OF-STORIES WEATHERED GOLD HORNED CROWN (Loki S2 finale lore-accurate!)
    const hornGold = tr.mat({ color: '#c49d46', roughness: 0.34, metalness: 0.86 });
    const hornDark = tr.mat({ color: '#8a6928', roughness: 0.44, metalness: 0.8 });
    // Sculpted circlet band sweeping across forehead
    addLock(g, tr.trackGeo(makeBeveledBox(1.16, 0.13, 0.14, 0.04, 0.015)), hornGold, 0, 0.39, 0.50);
    addLock(g, tr.trackGeo(makeBeveledBox(0.14, 0.19, 0.16, 0.04, 0.015)), hornGold, 0, 0.41, 0.515, 0, 0, Math.PI * 0.25);
    addLock(g, tr.trackGeo(makeBeveledBox(0.13, 0.11, 0.72, 0.03, 0.012)), hornDark, -0.56, 0.39, 0.18);
    addLock(g, tr.trackGeo(makeBeveledBox(0.13, 0.11, 0.72, 0.03, 0.012)), hornDark, 0.56, 0.39, 0.18);
    // Twin graceful sweeping curved golden horns rising heroically above brow!
    for (const side of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.34, 0.40, 0.51),
        new THREE.Vector3(side * 0.46, 0.74, 0.48),
        new THREE.Vector3(side * 0.42, 1.18, 0.22),
        new THREE.Vector3(side * 0.28, 1.54, -0.02),
      ]);
      const hornGeo = tr.trackGeo(new THREE.TubeGeometry(hornCurve, 20, 0.068, 8, false));
      const hMesh = new THREE.Mesh(hornGeo, hornGold);
      hMesh.castShadow = true;
      g.add(hMesh);
      // Tapered golden horn tip finial
      const tip = new THREE.Mesh(tr.trackGeo(new THREE.ConeGeometry(0.066, 0.28, 8)), hornGold);
      tip.position.set(side * 0.24, 1.66, -0.08);
      tip.rotation.set(-0.28, 0, side * 0.26);
      tip.castShadow = true;
      g.add(tip);
      // Base socket collar
      const baseCollar = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.092, 0.105, 0.11, 10)), hornDark);
      baseCollar.position.set(side * 0.34, 0.43, 0.51);
      baseCollar.rotation.z = side * -0.22;
      g.add(baseCollar);
    }
  } else if (preset === 'steve') {
    const baseMat = tr.mat({ color: '#8f7049', roughness: 0.72 });
    const lightMat = tr.mat({ color: '#b49464', roughness: 0.65 });
    const grayMat = tr.mat({ color: '#ada89e', roughness: 0.68 }); // feathered natural graying temples!

    addLock(g, tr.trackGeo(makeBeveledBox(1.14, 0.34, 1.12, 0.15, 0.05)), baseMat, 0, 0.43, -0.02);
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.74, 0.3, 0.11, 0.04)), baseMat, 0, 0.08, -0.43);

    // Classic swept parted top locks (clean heroic silhouette)
    const topLock = tr.trackGeo(makeHairLock(0.6, 0.22, 0.14));
    addLock(g, topLock, lightMat, -0.24, 0.62, 0.24, -1.24, 0.22, -0.24);
    addLock(g, topLock, baseMat, 0.06, 0.64, 0.22, -1.2, 0.14, -0.14);
    addLock(g, topLock, lightMat, 0.32, 0.59, 0.18, -1.26, -0.14, 0.16);

    // Soft side-part bangs framing forehead cleanly
    const bang = tr.trackGeo(makeHairLock(0.42, 0.15, 0.09));
    addLock(g, bang, lightMat, -0.36, 0.48, 0.45, -0.22, 0.12, -0.3);
    addLock(g, bang, baseMat, -0.12, 0.5, 0.47, -0.26, 0.05, -0.18);
    addLock(g, bang, baseMat, 0.32, 0.47, 0.45, -0.22, -0.1, 0.26);

    // Sleek feathered graying temple streaks (NOT protruding square boxes!)
    const streak = tr.trackGeo(makeHairLock(0.48, 0.12, 0.09));
    for (const side of [-1, 1]) {
      addLock(g, streak, baseMat, side * 0.54, 0.36, 0.06, 0.06, 0, side * 0.08);
      addLock(g, streak, grayMat, side * 0.53, 0.34, 0.24, -0.08, side * 0.08, side * 0.08);
    }
  } else if (preset === 'peggy') {
    // Peggy Carter — warm vintage 1940s curled chestnut brunette bob!
    const baseMat = tr.mat({ color: '#3b2419', roughness: 0.66 });
    const sheenMat = tr.mat({ color: '#5c3826', roughness: 0.54 });
    addLock(g, tr.trackGeo(makeBeveledBox(1.16, 0.36, 1.12, 0.16, 0.05)), baseMat, 0, 0.43, -0.02);
    addLock(g, tr.trackGeo(makeBeveledBox(1.18, 0.78, 0.36, 0.14, 0.04)), baseMat, 0, 0.04, -0.44);

    // Soft vintage cheek curls + victory-roll front sweep
    const curl = tr.trackGeo(new THREE.SphereGeometry(0.18, 12, 10));
    for (const side of [-1, 1]) {
      addLock(g, tr.trackGeo(makeBeveledBox(0.2, 0.58, 0.56, 0.09, 0.03)), baseMat, side * 0.52, 0.04, -0.08, 0, 0, side * -0.06);
      const cMesh = addLock(g, curl, sheenMat, side * 0.48, -0.22, 0.06);
      cMesh.scale.set(0.85, 1.0, 1.25);
    }
    const wave = tr.trackGeo(makeHairLock(0.46, 0.18, 0.11));
    addLock(g, wave, sheenMat, -0.28, 0.5, 0.44, -0.24, 0.12, -0.32);
    addLock(g, wave, baseMat, 0.24, 0.48, 0.44, -0.22, -0.1, 0.28);
  } else if (preset === 'victor') {
    // Victor von Doom (pre-mask Latveria) — brooding tousled dark raven hair leaving bandage clear!
    const baseMat = tr.mat({ color: '#171517', roughness: 0.72 });
    const sheenMat = tr.mat({ color: '#2b2d34', roughness: 0.54 });
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.34, 1.08, 0.15, 0.05)), baseMat, 0, 0.43, -0.02);
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.78, 0.32, 0.12, 0.04)), baseMat, 0, 0.06, -0.42);
    const sp = tr.trackGeo(makeHairLock(0.64, 0.24, 0.15));
    addLock(g, sp, sheenMat, -0.32, 0.62, 0.14, -1.24, 0.18, -0.16);
    addLock(g, sp, baseMat, 0.02, 0.66, 0.16, -1.2, 0.06, 0.04);
    addLock(g, sp, sheenMat, 0.34, 0.60, 0.12, -1.25, -0.18, 0.18);
    const bang = tr.trackGeo(makeHairLock(0.46, 0.16, 0.1));
    addLock(g, bang, baseMat, -0.44, 0.50, 0.44, -0.2, 0.12, -0.26);
    addLock(g, bang, sheenMat, -0.22, 0.52, 0.47, -0.24, 0.06, -0.24);
    addLock(g, bang, baseMat, 0.24, 0.52, 0.47, -0.24, -0.08, 0.28);
    const sideLock = tr.trackGeo(makeHairLock(0.62, 0.16, 0.1));
    addLock(g, sideLock, baseMat, -0.54, 0.28, 0.12, 0.04, -0.12, -0.1);
  } else if (preset === 'boris') {
    // Boris (caretaker smith) — receding weathered silver-gray crown & neat side tufts
    const gray = tr.mat({ color: '#7e7d78', roughness: 0.82 });
    const light = tr.mat({ color: '#9c9a93', roughness: 0.78 });
    addLock(g, tr.trackGeo(makeBeveledBox(1.06, 0.24, 0.9, 0.12, 0.04)), gray, 0, 0.44, -0.12);
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.62, 0.3, 0.11, 0.035)), gray, 0, 0.10, -0.42);
    const tuft = tr.trackGeo(makeHairLock(0.44, 0.15, 0.1));
    for (const side of [-1, 1]) {
      addLock(g, tuft, light, side * 0.53, 0.34, 0.04, 0.06, 0, side * 0.08);
      addLock(g, tuft, gray, side * 0.52, 0.30, -0.18, 0.14, 0, side * 0.1);
    }
  } else if (preset === 'reed') {
    // Reed Richards (Earth-828) — sleek swept dark-brown hair + iconic feathered silver temple wings!
    const baseMat = tr.mat({ color: '#241e19', roughness: 0.66 });
    const sheenMat = tr.mat({ color: '#3b312a', roughness: 0.52 });
    const silverMat = tr.mat({ color: '#d4dae2', roughness: 0.56, metalness: 0.12 });
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.34, 1.09, 0.15, 0.05)), baseMat, 0, 0.43, -0.01);
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.74, 0.32, 0.11, 0.04)), baseMat, 0, 0.08, -0.42);
    const top = tr.trackGeo(makeHairLock(0.62, 0.22, 0.14));
    addLock(g, top, sheenMat, -0.26, 0.62, 0.2, -1.24, 0.2, -0.2);
    addLock(g, top, baseMat, 0.06, 0.64, 0.18, -1.2, 0.1, -0.1);
    addLock(g, top, sheenMat, 0.34, 0.60, 0.16, -1.26, -0.14, 0.16);
    const bang = tr.trackGeo(makeHairLock(0.42, 0.15, 0.09));
    addLock(g, bang, baseMat, -0.34, 0.50, 0.46, -0.22, 0.1, -0.26);
    addLock(g, bang, sheenMat, 0.26, 0.50, 0.46, -0.22, -0.1, 0.24);
    // Iconic sleek silver Reed wings sweeping back from both temples!
    const wing = tr.trackGeo(makeHairLock(0.50, 0.15, 0.10));
    for (const side of [-1, 1]) {
      addLock(g, wing, silverMat, side * 0.53, 0.34, 0.22, -0.12, side * 0.08, side * 0.08);
      addLock(g, wing, silverMat, side * 0.54, 0.32, 0.02, 0.16, side * 0.14, side * 0.1);
    }
  } else if (preset === 'sue') {
    // Sue Storm (Earth-828) — luminous honey-blonde layered bob + low ponytail + soft side bangs
    const baseMat = tr.mat({ color: '#d0ad62', roughness: 0.58 });
    const sheenMat = tr.mat({ color: '#ead08b', roughness: 0.48 });
    addLock(g, tr.trackGeo(makeBeveledBox(1.14, 0.34, 1.1, 0.16, 0.05)), baseMat, 0, 0.43, -0.02);
    addLock(g, tr.trackGeo(makeBeveledBox(1.14, 0.80, 0.32, 0.13, 0.04)), baseMat, 0, 0.04, -0.43);
    const bang = tr.trackGeo(makeHairLock(0.54, 0.16, 0.1));
    addLock(g, bang, sheenMat, -0.42, 0.48, 0.44, -0.18, 0.14, -0.24);
    addLock(g, bang, baseMat, -0.22, 0.52, 0.47, -0.24, 0.08, -0.32);
    addLock(g, bang, sheenMat, 0.28, 0.50, 0.46, -0.22, -0.1, 0.28);
    addLock(g, bang, baseMat, 0.46, 0.46, 0.42, -0.18, -0.14, 0.24);
    const cheek = tr.trackGeo(makeHairLock(0.84, 0.18, 0.12));
    for (const side of [-1, 1]) {
      addLock(g, cheek, baseMat, side * 0.53, 0.26, 0.12, -0.04, side * 0.14, side * 0.1);
    }
    const bandMat = tr.mat({ color: '#395778', roughness: 0.65 });
    addLock(g, tr.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 12)), bandMat, 0, -0.10, -0.57, Math.PI * 0.42);
    addLock(g, tr.trackGeo(makeBeveledBox(0.28, 0.66, 0.24, 0.10, 0.035)), sheenMat, 0, -0.38, -0.62, 0.2);
  } else if (preset === 'johnny') {
    // Johnny Storm (Earth-828) — dynamic flame-swept golden-blonde anime quiff!
    const baseMat = tr.mat({ color: '#c49342', roughness: 0.58 });
    const brightMat = tr.mat({ color: '#e8c468', roughness: 0.48 });
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.34, 1.09, 0.15, 0.05)), baseMat, 0, 0.43, -0.01);
    addLock(g, tr.trackGeo(makeBeveledBox(1.12, 0.72, 0.32, 0.11, 0.04)), baseMat, 0, 0.09, -0.42);
    const quiff = tr.trackGeo(makeHairLock(0.72, 0.26, 0.17));
    addLock(g, quiff, brightMat, -0.22, 0.66, 0.28, -1.08, 0.18, -0.22);
    addLock(g, quiff, baseMat, 0.08, 0.70, 0.30, -1.02, 0.08, -0.1);
    addLock(g, quiff, brightMat, 0.34, 0.62, 0.22, -1.16, -0.14, 0.16);
    const bang = tr.trackGeo(makeHairLock(0.46, 0.16, 0.1));
    addLock(g, bang, brightMat, -0.36, 0.52, 0.46, -0.22, 0.12, -0.28);
    addLock(g, bang, baseMat, 0.32, 0.50, 0.46, -0.22, -0.1, 0.28);
  } else {
    // Franklin Richards (Earth-828 child) — adorable fluffy golden-blonde kid locks on round head!
    const baseMat = tr.mat({ color: '#e2c574', roughness: 0.62 });
    const brightMat = tr.mat({ color: '#f4df9a', roughness: 0.52 });
    const sp = tr.trackGeo(makeHairLock(0.44, 0.18, 0.12));
    addLock(g, sp, brightMat, -0.22, 0.52, 0.30, -1.12, 0.18, -0.28);
    addLock(g, sp, baseMat, 0.04, 0.55, 0.32, -1.08, 0.06, -0.14);
    addLock(g, sp, brightMat, 0.28, 0.50, 0.28, -1.14, -0.14, 0.22);
    const tuft = tr.trackGeo(makeHairLock(0.36, 0.15, 0.09));
    addLock(g, tuft, brightMat, -0.34, 0.42, 0.44, -0.2, 0.1, -0.3);
    addLock(g, tuft, baseMat, 0.28, 0.42, 0.44, -0.2, -0.1, 0.28);
  }

  return g;
}
