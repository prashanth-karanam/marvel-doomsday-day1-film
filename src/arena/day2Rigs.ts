import * as THREE from 'three';
import { makeBeveledBox, type SharedGeometries } from './geometries';
import { buildArticulatedMouth, type FaceRig } from './day1Rigs';

export interface DramaCastRig {
  id: 'reed_828' | 'sue_828' | 'ben_828' | 'johnny_828' | 'franklin_828';
  root: THREE.Group;
  scaleFactor: number;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  head: THREE.Group;
  rShoulder: THREE.Group;
  rElbow: THREE.Group;
  lShoulder: THREE.Group;
  lElbow: THREE.Group;
  rHip: THREE.Group;
  rKnee: THREE.Group;
  lHip: THREE.Group;
  lKnee: THREE.Group;
  face: FaceRig;
  dispose: () => void;
}

function makeTracker() {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  return {
    trackGeo<T extends THREE.BufferGeometry>(g: T): T {
      geos.push(g);
      return g;
    },
    geo<T extends THREE.BufferGeometry>(g: T): T {
      geos.push(g);
      return g;
    },
    mat(opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
      const m = new THREE.MeshStandardMaterial({ roughness: opts.roughness ?? 0.85, metalness: opts.metalness ?? 0.02, ...opts });
      mats.push(m);
      return m;
    },
    phys(opts: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial {
      const m = new THREE.MeshPhysicalMaterial(opts);
      mats.push(m);
      return m;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

function add(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

interface CastSpec {
  id: DramaCastRig['id'];
  scaleFactor: number;
  bulk: number;
  heightStretch: number;
  skin: string;
  iris: string;
  lip: string;
  hair: string;
  shirt: string;
  pants: string;
  shoes: string;
  accent?: string;
  silverTemples?: boolean;
  rockySkin?: boolean;
  ponytail?: boolean;
  child?: boolean;
}

function buildDramaRig(geo: SharedGeometries, spec: CastSpec): DramaCastRig {
  const tr = makeTracker();
  const skinMat = tr.mat({ color: spec.skin, roughness: spec.rockySkin ? 0.92 : 0.72 });
  const hairMat = tr.mat({ color: spec.hair, roughness: 0.84 });
  const shirtMat = tr.mat({ color: spec.shirt, roughness: 0.88 });
  const pantsMat = tr.mat({ color: spec.pants, roughness: 0.9 });
  const shoesMat = tr.mat({ color: spec.shoes, roughness: 0.62 });
  const accentMat = spec.accent ? tr.mat({ color: spec.accent, roughness: 0.75 }) : shirtMat;

  const root = new THREE.Group();
  root.scale.setScalar(spec.scaleFactor);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.22, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyPivot.add(torso);

  add(torso, geo.uTorso, shirtMat, 0, 0.6, 0, 0, 0, 0, spec.bulk, spec.heightStretch, spec.bulk * 0.96);
  add(torso, geo.lTorso, pantsMat, 0, -0.04, 0, 0, 0, 0, spec.bulk * 0.98, 1.0, spec.bulk * 0.94);

  // Subtle retro-casual knit sweater collar / cardigan trim
  const collarG = tr.geo(makeBeveledBox(0.9 * spec.bulk, 0.2, 0.68 * spec.bulk, 0.05, 0.02));
  add(torso, collarG, accentMat, 0, 1.24, 0.02);

  // Neck & Head
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.24, 0.02);
  torso.add(neckPivot);
  add(neckPivot, tr.geo(new THREE.CylinderGeometry(0.23, 0.27, 0.36, 14)), skinMat, 0, 0.14, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.24, 0);
  neckPivot.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  headPivot.add(head);

  const hScale = spec.child ? 1.12 : spec.rockySkin ? 1.04 : 0.94;
  add(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, hScale, spec.child ? 1.08 : 1.0, hScale);
  add(head, tr.geo(makeBeveledBox(0.14, 0.24, 0.16, 0.04, 0.02)), skinMat, 0, -0.05, 0.5 * hScale, 0.16);

  if (!spec.rockySkin) {
    add(head, geo.hairCap, hairMat, 0, 0.24, -0.15, -0.12, 0, 0, hScale * 1.0, 0.88, hScale * 0.96);
    add(head, tr.geo(makeBeveledBox(1.0 * hScale, 0.56, 0.28, 0.08, 0.03)), hairMat, 0, 0.04, -0.44 * hScale);
    if (spec.silverTemples) {
      const silverMat = tr.mat({ color: '#c8cfd6', roughness: 0.72 });
      const sGeo = tr.geo(makeBeveledBox(0.1, 0.28, 0.34, 0.03, 0.01));
      add(head, sGeo, silverMat, -0.47, 0.1, -0.04);
      add(head, sGeo, silverMat, 0.47, 0.1, -0.04);
    }
    if (spec.ponytail) {
      const pGeo = tr.geo(makeBeveledBox(0.32, 0.72, 0.24, 0.08, 0.02));
      add(head, pGeo, hairMat, 0, -0.18, -0.52, 0.22);
    }
  } else {
    // Ben Grimm heavy brow ridge
    add(head, tr.geo(makeBeveledBox(0.96, 0.24, 0.32, 0.06, 0.03)), skinMat, 0, 0.24, 0.44);
  }

  // Non-emissive recessed human eyes + lids
  const scleraM = tr.mat({ color: '#e2dfd7', roughness: 0.24 });
  const irisM = tr.mat({ color: spec.iris, roughness: 0.18 });
  const pupilM = tr.mat({ color: '#0a0c0e', roughness: 0.12 });
  const eyeG = tr.geo(new THREE.SphereGeometry(0.09, 14, 10));
  const irisG = tr.geo(new THREE.CircleGeometry(0.044, 14));
  const pupilG = tr.geo(new THREE.CircleGeometry(0.022, 12));
  const lidG = tr.geo(makeBeveledBox(0.21, 0.08, 0.08, 0.02, 0.01));
  const zF = 0.48 * hScale;

  const mkEye = (side: -1 | 1) => {
    const x = side * 0.2 * hScale;
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.06, zF - 0.02);
    head.add(pivot);
    add(pivot, eyeG, scleraM, 0, 0, 0, 0, 0, 0, 1, 0.92, 0.72);
    add(pivot, irisG, irisM, 0, 0, 0.068);
    add(pivot, pupilG, pupilM, 0, 0, 0.072);
    const u = add(head, lidG, skinMat, x, 0.125, zF + 0.03, 0.1, 0, side * -0.05, 1, 0.72, 1);
    const l = add(head, lidG, skinMat, x, -0.005, zF + 0.025, -0.08, 0, side * 0.04, 0.96, 0.56, 0.85);
    return { pivot, u, l };
  };
  const rE = mkEye(-1);
  const lE = mkEye(1);

  const browG = tr.geo(makeBeveledBox(0.25, 0.065, 0.08, 0.02, 0.01));
  const exposedBrow = new THREE.Group();
  exposedBrow.position.set(-0.2 * hScale, 0.22, zF + 0.02);
  add(exposedBrow, browG, spec.rockySkin ? skinMat : hairMat, 0, 0, 0, 0, 0, -0.04);
  head.add(exposedBrow);

  const otherBrow = new THREE.Group();
  otherBrow.position.set(0.2 * hScale, 0.22, zF + 0.02);
  add(otherBrow, browG, spec.rockySkin ? skinMat : hairMat, 0, 0, 0, 0, 0, 0.04);
  head.add(otherBrow);

  // Articulated jaw & lips for real speech lip-sync!
  const mouth = buildArticulatedMouth(head, tr, spec.lip, -0.26, zF + 0.01, spec.child ? 0.22 : 0.27);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.26, zF + 0.08);
  head.add(mouthAnchor);

  const face: FaceRig = {
    rEye: rE.pivot, lEye: lE.pivot,
    rUpperLid: rE.u, lUpperLid: lE.u,
    rLowerLid: rE.l, lLowerLid: lE.l,
    exposedBrow, otherBrow,
    ...mouth, mouthAnchor,
  };

  // Arms
  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.32 * spec.bulk, 0.96, 0);
    torso.add(sh);
    add(sh, geo.uArm, shirtMat, 0, -0.32, 0, 0, 0, 0, 0.88 * spec.bulk, 1, 0.88 * spec.bulk);
    const el = new THREE.Group();
    el.position.set(0, -0.78, 0);
    sh.add(el);
    add(el, geo.lArm, spec.rockySkin ? skinMat : shirtMat, 0, -0.28, 0, 0, 0, 0, 0.82 * spec.bulk, 0.94, 0.82 * spec.bulk);
    add(el, geo.hand, skinMat, 0, -0.72, 0, 0, 0, 0, 0.72 * spec.bulk, 0.85, 0.72 * spec.bulk);
    return { sh, el };
  };
  const rA = mkArm(-1);
  const lA = mkArm(1);

  // Legs
  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.48 * spec.bulk, 0.2, 0);
    bodyPivot.add(hip);
    add(hip, geo.uLeg, pantsMat, 0, -0.44, 0, 0, 0, 0, 0.9 * spec.bulk, 1, 0.9 * spec.bulk);
    const knee = new THREE.Group();
    knee.position.set(0, -0.9, 0);
    hip.add(knee);
    add(knee, geo.lLeg, pantsMat, 0, -0.42, 0, 0, 0, 0, 0.86 * spec.bulk, 0.98, 0.86 * spec.bulk);
    add(knee, geo.foot, shoesMat, 0, -1.02, 0.14, 0, 0, 0, 0.92 * spec.bulk, 0.95, 0.95);
    return { hip, knee };
  };
  const rL = mkLeg(-1);
  const lL = mkLeg(1);

  return {
    id: spec.id, root, scaleFactor: spec.scaleFactor,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el,
    lShoulder: lA.sh, lElbow: lA.el,
    rHip: rL.hip, rKnee: rL.knee,
    lHip: lL.hip, lKnee: lL.knee,
    face,
    dispose: () => tr.dispose(),
  };
}

export const buildReed828Rig = (geo: SharedGeometries) => buildDramaRig(geo, {
  id: 'reed_828', scaleFactor: 0.41, bulk: 0.92, heightStretch: 1.04,
  skin: '#dfbe9f', iris: '#3c5468', lip: '#9a685b', hair: '#2e2621',
  shirt: '#6e8194', pants: '#2f343b', shoes: '#2a1f18', accent: '#dfe5ea', silverTemples: true,
});

export const buildSue828Rig = (geo: SharedGeometries) => buildDramaRig(geo, {
  id: 'sue_828', scaleFactor: 0.38, bulk: 0.86, heightStretch: 1.0,
  skin: '#eacbb0', iris: '#46749a', lip: '#b4746a', hair: '#c7a467',
  shirt: '#c6bfb0', pants: '#455464', shoes: '#3a2c22', accent: '#dfd9cc', ponytail: true,
});

export const buildBen828Rig = (geo: SharedGeometries) => buildDramaRig(geo, {
  id: 'ben_828', scaleFactor: 0.44, bulk: 1.38, heightStretch: 0.98,
  skin: '#be6a36', iris: '#486d8a', lip: '#8a4c28', hair: '#be6a36',
  shirt: '#6f5c44', pants: '#2f3e52', shoes: '#2a1e16', accent: '#967b56', rockySkin: true,
});

export const buildJohnny828Rig = (geo: SharedGeometries) => buildDramaRig(geo, {
  id: 'johnny_828', scaleFactor: 0.40, bulk: 0.94, heightStretch: 1.02,
  skin: '#e4c2a3', iris: '#487096', lip: '#a46c5e', hair: '#b88f4c',
  shirt: '#324457', pants: '#26292e', shoes: '#221c18', accent: '#d8ccb8',
});

export const buildFranklin828Rig = (geo: SharedGeometries) => buildDramaRig(geo, {
  id: 'franklin_828', scaleFactor: 0.24, bulk: 0.88, heightStretch: 0.92,
  skin: '#edd0b6', iris: '#4f7ca6', lip: '#b67d70', hair: '#caa562',
  shirt: '#c95c48', pants: '#3c536e', shoes: '#dedbd2', accent: '#e9c87a', child: true,
});
