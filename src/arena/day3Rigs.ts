import * as THREE from 'three';
import { makeBeveledBox, type SharedGeometries } from './geometries';
import { buildArticulatedMouth, type FaceRig } from './day1Rigs';
import { buildAnimeHair } from './animeHair';
import { createRobloxFace, type RobloxFaceController } from './robloxFace';
import type { TextureBundle } from './textures';

export interface Seq3CastRig {
  id: 'loki_warden' | 'steve_porch' | 'peggy_porch';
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
  cloakFlaps: THREE.Group[];
  face: FaceRig;
  robloxFace: RobloxFaceController;
  keycardProp?: THREE.Group;
  logsProp?: THREE.Group;
  dispose: () => void;
}

function makeTracker() {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  return {
    trackGeo<T extends THREE.BufferGeometry>(g: T): T { geos.push(g); return g; },
    mat(opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
      const m = new THREE.MeshStandardMaterial({ roughness: opts.roughness ?? 0.84, metalness: opts.metalness ?? 0.03, ...opts });
      mats.push(m);
      return m;
    },
    phys(opts: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial {
      const m = new THREE.MeshPhysicalMaterial({ roughness: opts.roughness ?? 0.45, metalness: opts.metalness ?? 0.05, ...opts });
      mats.push(m);
      return m;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

function add(
  parent: THREE.Object3D,
  g: THREE.BufferGeometry,
  m: THREE.Material,
  x = 0, y = 0, z = 0,
  rx = 0, ry = 0, rz = 0,
  sx = 1, sy = 1, sz = 1
) {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildNaturalEyes(
  head: THREE.Object3D,
  tr: ReturnType<typeof makeTracker>,
  skinMat: THREE.Material,
  browMat: THREE.Material,
  irisColor: string,
  xSpread: number,
  yOffset: number,
  zFront: number
) {
  const scleraM = tr.mat({ color: '#e9e6de', roughness: 0.22 });
  const irisM = tr.mat({ color: irisColor, roughness: 0.16 });
  const pupilM = tr.mat({ color: '#090b0d', roughness: 0.1 });
  const catchM = tr.mat({ color: '#ffffff', roughness: 0.05 });
  const eyeG = tr.trackGeo(new THREE.SphereGeometry(0.09, 16, 12));
  const irisG = tr.trackGeo(new THREE.CircleGeometry(0.046, 14));
  const pupilG = tr.trackGeo(new THREE.CircleGeometry(0.023, 12));
  const catchG = tr.trackGeo(new THREE.CircleGeometry(0.011, 10));
  const lidG = tr.trackGeo(makeBeveledBox(0.21, 0.068, 0.036, 0.015, 0.006));

  const mk = (side: -1 | 1) => {
    const x = side * xSpread;
    const pivot = new THREE.Group();
    pivot.position.set(x, yOffset, zFront - 0.025);
    head.add(pivot);
    add(pivot, eyeG, scleraM, 0, 0, 0, 0, 0, 0, 1, 0.92, 0.65);
    add(pivot, irisG, irisM, 0, 0, 0.062);
    add(pivot, pupilG, pupilM, 0, 0, 0.066);
    add(pivot, catchG, catchM, 0.015, 0.015, 0.07);
    const u = add(head, lidG, skinMat, x, yOffset + 0.072, zFront + 0.016, 0.04, 0, side * -0.04, 1.02, 0.78, 1.1);
    const l = add(head, lidG, skinMat, x, yOffset - 0.072, zFront + 0.014, -0.04, 0, side * 0.03, 1.0, 0.62, 1.0);
    return { pivot, u, l };
  };
  const rE = mk(-1);
  const lE = mk(1);

  const browG = tr.trackGeo(makeBeveledBox(0.25, 0.06, 0.055, 0.016, 0.008));
  const exposedBrow = new THREE.Group();
  exposedBrow.position.set(-xSpread, yOffset + 0.16, zFront + 0.016);
  add(exposedBrow, browG, browMat, 0, 0, 0, 0, 0, -0.04);
  head.add(exposedBrow);
  const otherBrow = new THREE.Group();
  otherBrow.position.set(xSpread, yOffset + 0.16, zFront + 0.016);
  add(otherBrow, browG, browMat, 0, 0, 0, 0, 0, 0.04);
  head.add(otherBrow);

  return { rEye: rE.pivot, lEye: lE.pivot, rUpperLid: rE.u, lUpperLid: lE.u, rLowerLid: rE.l, lLowerLid: lE.l, exposedBrow, otherBrow };
}

/**
 * 1. LOKI — GOD OF STORIES / TVA WARDEN (No horned crown — exhausted mythic loner!)
 * Heavy dark forest-emerald wool cloak, tarnished gold clasps, swept raven hair, weary green-slate eyes.
 */
export function buildLokiWardenRig(geo: SharedGeometries, baseTex: TextureBundle): Seq3CastRig {
  const tr = makeTracker();
  const skinMat = tr.mat({ color: '#e6cfc0', roughness: 0.68 });
  const coatMat = tr.mat({ color: 0xffffff, map: baseTex.lokiCoat, roughness: 0.88, metalness: 0.06 });
  const cloakMat = tr.mat({ color: '#142b21', roughness: 0.92, metalness: 0.04, side: THREE.DoubleSide });
  const goldMat = tr.mat({ color: '#b59246', roughness: 0.36, metalness: 0.84 });
  const bootMat = tr.mat({ color: '#171311', roughness: 0.56 });
  const hairMat = tr.mat({ color: '#151414', roughness: 0.78 });

  const root = new THREE.Group();
  root.scale.setScalar(0.42);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.22, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyPivot.add(torso);

  // Tailored long emerald warden coat + weathered draped mantle
  add(torso, geo.uTorso, coatMat, 0, 0.6, 0, 0, 0, 0, 0.92, 1.06, 0.9);
  add(torso, geo.lTorso, coatMat, 0, -0.04, 0, 0, 0, 0, 0.9, 1.0, 0.88);
  add(torso, tr.trackGeo(makeBeveledBox(2.08, 0.28, 1.08, 0.1, 0.04)), cloakMat, 0, 1.18, -0.04);
  // Subtle tarnished gold mantle clasps (no cartoon armor spikes!)
  add(torso, tr.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16)), goldMat, -0.44, 1.12, 0.5, Math.PI / 2);
  add(torso, tr.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16)), goldMat, 0.44, 1.12, 0.5, Math.PI / 2);

  // Articulated heavy warden cape + skirt flaps
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.16, -0.46);
  add(capePivot, geo.cape, cloakMat, 0, 0, 0, 0.05, 0, 0, 0.84, 0.92, 0.82);
  torso.add(capePivot);
  const frontL = new THREE.Group();
  frontL.position.set(0.46, -0.22, 0.46);
  add(frontL, tr.trackGeo(makeBeveledBox(0.76, 1.48, 0.1, 0.035, 0.02)), cloakMat, 0, -0.74, 0);
  torso.add(frontL);
  const frontR = new THREE.Group();
  frontR.position.set(-0.46, -0.22, 0.46);
  add(frontR, tr.trackGeo(makeBeveledBox(0.76, 1.48, 0.1, 0.035, 0.02)), cloakMat, 0, -0.74, 0);
  torso.add(frontR);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.26, 0.02);
  torso.add(neckPivot);
  add(neckPivot, tr.trackGeo(new THREE.CylinderGeometry(0.21, 0.25, 0.38, 14)), skinMat, 0, 0.14, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.25, 0);
  neckPivot.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  headPivot.add(head);

  add(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, 0.9, 1.04, 0.93);
  // Lush layered spiky anime-Roblox raven hair locks catching golden Yggdrasil rim light!
  buildAnimeHair(head, tr, 'loki', 0.9, 1.04, 0.93);

  // Clean invisible dummy FaceRig handles so App.tsx/lipSync stay unified + ultra-crisp 2D Roblox anime face!
  const eyes = buildNaturalEyes(head, tr, skinMat, hairMat, '#3e6e58', 0.19, 0.06, 0.46);
  const mouth = buildArticulatedMouth(head, tr, '#9e6860', -0.27, 0.48, 0.26);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  eyes.exposedBrow.visible = false; eyes.otherBrow.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#e6cfc0',
    irisTop: '#234a3a',
    irisBottom: '#439c73',
    eyeAccent: '#c4a852',
    browColor: '#161a1f',
    blushAlpha: 0.0,
    eyeShape: 'sharp',
    gritLine: 0.58,
    eyeScale: 0.98,
    lashThickness: 14,
    lipTint: '#4d2228',
    noseStyle: 'dot',
  }, 0.88, 0.96, 0.485, -0.02);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.27, 0.56);
  head.add(mouthAnchor);

  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.24, 0.96, 0);
    torso.add(sh);
    add(sh, geo.uArm, coatMat, 0, -0.32, 0, 0, 0, 0, 0.8, 1.0, 0.8);
    const el = new THREE.Group();
    el.position.set(0, -0.78, 0);
    sh.add(el);
    add(el, geo.lArm, coatMat, 0, -0.28, 0, 0, 0, 0, 0.74, 0.94, 0.74);
    add(el, geo.hand, skinMat, 0, -0.74, 0, 0, 0, 0, 0.66, 0.85, 0.66);
    return { sh, el };
  };
  const rA = mkArm(-1);
  const lA = mkArm(1);

  // Brass TVA keycard held visibly upright in Loki's outstretched right hand during Scene 21
  const keycardProp = new THREE.Group();
  keycardProp.position.set(0, -0.82, 0.34);
  keycardProp.rotation.set(-0.22, 0.18, 0.05);
  keycardProp.visible = false;
  add(keycardProp, tr.trackGeo(makeBeveledBox(0.38, 0.25, 0.038, 0.015, 0.005)), goldMat, 0, 0, 0);
  rA.el.add(keycardProp);

  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.44, 0.2, 0);
    bodyPivot.add(hip);
    add(hip, geo.uLeg, cloakMat, 0, -0.44, 0, 0, 0, 0, 0.84, 1, 0.84);
    const knee = new THREE.Group();
    knee.position.set(0, -0.9, 0);
    hip.add(knee);
    add(knee, geo.lLeg, cloakMat, 0, -0.42, 0, 0, 0, 0, 0.8, 0.98, 0.8);
    add(knee, geo.foot, bootMat, 0, -1.02, 0.14, 0, 0, 0, 0.84, 0.95, 0.92);
    return { hip, knee };
  };
  const rL = mkLeg(-1);
  const lL = mkLeg(1);

  return {
    id: 'loki_warden', root, scaleFactor: 0.42,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el, lShoulder: lA.sh, lElbow: lA.el,
    rHip: rL.hip, rKnee: rL.knee, lHip: lL.hip, lKnee: lL.knee,
    cloakFlaps: [capePivot, frontL, frontR],
    face: { ...eyes, ...mouth, mouthAnchor },
    robloxFace,
    keycardProp,
    dispose: () => { robloxFace.dispose(); tr.dispose(); },
  };
}

/**
 * 2. STEVE ROGERS — PEACEFUL CIVILIAN (Porch Dusk — Scene 19–22)
 * Warm charcoal-olive knit wool sweater, canvas work jacket collar, gold wedding band,
 * graying golden-brown temples, calm weathered soldier eyes. NO shield, NO uniform!
 */
export function buildStevePorchRig(geo: SharedGeometries): Seq3CastRig {
  const tr = makeTracker();
  const skinMat = tr.mat({ color: '#e1bc9c', roughness: 0.72 });
  const sweaterMat = tr.mat({ color: '#464d42', roughness: 0.92 });
  const collarMat = tr.mat({ color: '#6b5e4c', roughness: 0.9 });
  const pantsMat = tr.mat({ color: '#2b3038', roughness: 0.9 });
  const bootMat = tr.mat({ color: '#2c1f16', roughness: 0.65 });
  const hairMat = tr.mat({ color: '#8f724d', roughness: 0.82 });
  const ringMat = tr.mat({ color: '#d8b257', roughness: 0.25, metalness: 0.9 });
  const barkMat = tr.mat({ color: '#4f3825', roughness: 0.94 });

  const root = new THREE.Group();
  root.scale.setScalar(0.425);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.22, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyPivot.add(torso);

  // Broad calm shoulder build (classic Steve silhouette in humble wool)
  add(torso, geo.uTorso, sweaterMat, 0, 0.6, 0, 0, 0, 0, 1.06, 1.04, 1.0);
  add(torso, tr.trackGeo(makeBeveledBox(1.16, 0.24, 0.84, 0.06, 0.02)), collarMat, 0, 1.2, 0.0);
  add(torso, geo.lTorso, pantsMat, 0, -0.04, 0, 0, 0, 0, 1.0, 1.0, 0.96);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.26, 0.02);
  torso.add(neckPivot);
  add(neckPivot, tr.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.36, 14)), skinMat, 0, 0.14, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.25, 0);
  neckPivot.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  headPivot.add(head);

  add(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, 0.96, 1.0, 0.96);
  buildAnimeHair(head, tr, 'steve', 0.96, 1.0, 0.96);

  const eyes = buildNaturalEyes(head, tr, skinMat, hairMat, '#4a77a3', 0.2, 0.06, 0.475);
  const mouth = buildArticulatedMouth(head, tr, '#9e685c', -0.27, 0.495, 0.27);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  eyes.exposedBrow.visible = false; eyes.otherBrow.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#e1bc9c',
    irisTop: '#294c70',
    irisBottom: '#4e8cc7',
    eyeAccent: '#91c4ea',
    browColor: '#695035',
    blushAlpha: 0.0,
    eyeShape: 'sharp',
    gritLine: 0.45,
    eyeScale: 0.94,
    lashThickness: 13,
    lipTint: '#5b2a2a',
    noseStyle: 'tinyLine',
  }, 0.94, 0.94, 0.502, -0.02);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.27, 0.58);
  head.add(mouthAnchor);

  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.4, 0.96, 0);
    torso.add(sh);
    add(sh, geo.uArm, sweaterMat, 0, -0.32, 0, 0, 0, 0, 0.94, 1.0, 0.94);
    const el = new THREE.Group();
    el.position.set(0, -0.78, 0);
    sh.add(el);
    add(el, geo.lArm, sweaterMat, 0, -0.28, 0, 0, 0, 0, 0.86, 0.94, 0.86);
    add(el, geo.hand, skinMat, 0, -0.74, 0, 0, 0, 0, 0.76, 0.85, 0.76);
    // Gold wedding band on Steve's left hand!
    if (side === 1) {
      add(el, tr.trackGeo(new THREE.TorusGeometry(0.11, 0.022, 6, 14)), ringMat, 0.14, -0.76, 0.24, Math.PI / 2);
    }
    return { sh, el };
  };
  const rA = mkArm(-1);
  const lA = mkArm(1);

  // Split firewood logs carried in Scene 19
  const logsProp = new THREE.Group();
  logsProp.position.set(0.15, -0.58, 0.48);
  const logG = tr.trackGeo(new THREE.CylinderGeometry(0.16, 0.17, 1.35, 8));
  add(logsProp, logG, barkMat, 0, 0, 0, 0, 0, Math.PI / 2);
  add(logsProp, logG, barkMat, 0, 0.22, 0.16, 0, 0.08, Math.PI / 2);
  lA.el.add(logsProp);

  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.5, 0.2, 0);
    bodyPivot.add(hip);
    add(hip, geo.uLeg, pantsMat, 0, -0.44, 0, 0, 0, 0, 0.94, 1, 0.94);
    const knee = new THREE.Group();
    knee.position.set(0, -0.9, 0);
    hip.add(knee);
    add(knee, geo.lLeg, pantsMat, 0, -0.42, 0, 0, 0, 0, 0.88, 0.98, 0.88);
    add(knee, geo.foot, bootMat, 0, -1.02, 0.14, 0, 0, 0, 0.94, 0.95, 0.95);
    return { hip, knee };
  };
  const rL = mkLeg(-1);
  const lL = mkLeg(1);

  return {
    id: 'steve_porch', root, scaleFactor: 0.425,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el, lShoulder: lA.sh, lElbow: lA.el,
    rHip: rL.hip, rKnee: rL.knee, lHip: lL.hip, lKnee: lL.knee,
    cloakFlaps: [],
    face: { ...eyes, ...mouth, mouthAnchor },
    robloxFace,
    logsProp,
    dispose: () => { robloxFace.dispose(); tr.dispose(); },
  };
}

/**
 * 3. PEGGY CARTER (Warm silhouette reading peacefully inside cabin window)
 */
export function buildPeggyPorchRig(geo: SharedGeometries): Seq3CastRig {
  const tr = makeTracker();
  const skinMat = tr.mat({ color: '#e6c6ac', roughness: 0.68 });
  const cardiganMat = tr.mat({ color: '#6b2d34', roughness: 0.9 });
  const quiltMat = tr.mat({ color: '#3b4a5e', roughness: 0.94 });
  const hairMat = tr.mat({ color: '#3b2419', roughness: 0.8 });

  const root = new THREE.Group();
  root.scale.setScalar(0.38);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 1.85, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.54, 0);
  bodyPivot.add(torso);
  add(torso, geo.uTorso, cardiganMat, 0, 0.56, 0, 0, 0, 0, 0.84, 0.98, 0.82);
  add(torso, geo.lTorso, quiltMat, 0, -0.06, 0, 0, 0, 0, 0.92, 1.0, 0.96);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.2, 0.02);
  torso.add(neckPivot);
  add(neckPivot, tr.trackGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.32, 12)), skinMat, 0, 0.12, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.2, 0);
  neckPivot.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.48, 0);
  headPivot.add(head);
  add(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, 0.88, 0.95, 0.9);
  buildAnimeHair(head, tr, 'peggy', 0.88, 0.95, 0.9);

  const eyes = buildNaturalEyes(head, tr, skinMat, hairMat, '#4a3525', 0.18, 0.06, 0.45);
  const mouth = buildArticulatedMouth(head, tr, '#a84f4a', -0.24, 0.46, 0.22);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  eyes.exposedBrow.visible = false; eyes.otherBrow.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#e6c6ac',
    irisTop: '#3c2519',
    irisBottom: '#784c34',
    eyeAccent: '#c48d62',
    browColor: '#362015',
    blushAlpha: 0.09,
    eyeShape: 'almond',
    eyeScale: 0.98,
    lashThickness: 14,
    lipTint: '#7a2b34',
    noseStyle: 'dot',
  }, 0.86, 0.9, 0.47, -0.02);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.24, 0.52);
  head.add(mouthAnchor);

  const rA = { sh: new THREE.Group(), el: new THREE.Group() };
  rA.sh.position.set(-1.1, 0.9, 0);
  torso.add(rA.sh);
  rA.sh.add(rA.el);
  add(rA.sh, geo.uArm, cardiganMat, 0, -0.32, 0, 0, 0, 0, 0.72, 0.94, 0.72);
  const lA = { sh: new THREE.Group(), el: new THREE.Group() };
  lA.sh.position.set(1.1, 0.9, 0);
  torso.add(lA.sh);
  lA.sh.add(lA.el);
  add(lA.sh, geo.uArm, cardiganMat, 0, -0.32, 0, 0, 0, 0, 0.72, 0.94, 0.72);

  return {
    id: 'peggy_porch', root, scaleFactor: 0.38,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el, lShoulder: lA.sh, lElbow: lA.el,
    rHip: new THREE.Group(), rKnee: new THREE.Group(), lHip: new THREE.Group(), lKnee: new THREE.Group(),
    cloakFlaps: [],
    face: { ...eyes, ...mouth, mouthAnchor },
    robloxFace,
    dispose: () => { robloxFace.dispose(); tr.dispose(); },
  };
}
