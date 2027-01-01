import * as THREE from 'three';
import { makeBeveledBox, type SharedGeometries } from './geometries';
import { buildArticulatedMouth, type FaceRig } from './day1Rigs';
import { buildAnimeHair } from './animeHair';
import { createRobloxFace, type RobloxFaceController } from './robloxFace';
import type { TextureBundle } from './textures';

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
  robloxFace: RobloxFaceController;
  dispose: () => void;
}

function makeTracker() {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  return {
    trackGeo<T extends THREE.BufferGeometry>(g: T): T { geos.push(g); return g; },
    trackTex<T extends THREE.Texture>(t: T): T { texs.push(t); return t; },
    mat(opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
      const m = new THREE.MeshStandardMaterial({ roughness: opts.roughness ?? 0.82, metalness: opts.metalness ?? 0.03, ...opts });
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
      texs.forEach((t) => t.dispose());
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

/** Crisp retro-blue Fantastic Four "4" emblem disc CanvasTexture */
function makeFourEmblemTex(bg: string, fg: string, ring: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ring;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '900 158px "Inter", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('4', 128, 138);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Cozy striped knit sweater texture for Franklin so he reads unmistakably as a young kid */
function makeKidSweaterTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cf5c44';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#e7c36a';
  ctx.fillRect(0, 28, 128, 16);
  ctx.fillRect(0, 72, 128, 16);
  ctx.fillStyle = '#2d445d';
  ctx.fillRect(0, 108, 128, 20);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeNaturalEyes(
  head: THREE.Object3D,
  tr: ReturnType<typeof makeTracker>,
  skinMat: THREE.Material,
  browMat: THREE.Material,
  irisColor: string,
  eyeScale: number,
  xSpread: number,
  yOffset: number,
  zFront: number
) {
  const scleraM = tr.mat({ color: '#eceae2', roughness: 0.22 });
  const irisM = tr.mat({ color: irisColor, roughness: 0.16 });
  const pupilM = tr.mat({ color: '#090b0e', roughness: 0.1 });
  const catchM = tr.mat({ color: '#ffffff', roughness: 0.05, metalness: 0.0 });
  const eyeG = tr.trackGeo(new THREE.SphereGeometry(0.092 * eyeScale, 16, 12));
  const irisG = tr.trackGeo(new THREE.CircleGeometry(0.048 * eyeScale, 16));
  const pupilG = tr.trackGeo(new THREE.CircleGeometry(0.024 * eyeScale, 14));
  const catchG = tr.trackGeo(new THREE.CircleGeometry(0.011 * eyeScale, 10));
  const lidG = tr.trackGeo(makeBeveledBox(0.21 * eyeScale, 0.068 * eyeScale, 0.036, 0.015, 0.006));

  const mkOne = (side: -1 | 1) => {
    const x = side * xSpread;
    const pivot = new THREE.Group();
    pivot.position.set(x, yOffset, zFront - 0.02);
    head.add(pivot);
    add(pivot, eyeG, scleraM, 0, 0, 0, 0, 0, 0, 1, 0.94, 0.68);
    add(pivot, irisG, irisM, 0, 0, 0.064 * eyeScale);
    add(pivot, pupilG, pupilM, 0, 0, 0.068 * eyeScale);
    // Tiny specular catchlight dot brings eyes immediately to life without fake emissive glow!
    add(pivot, catchG, catchM, 0.016 * eyeScale, 0.016 * eyeScale, 0.072 * eyeScale);
    const u = add(head, lidG, skinMat, x, yOffset + 0.068 * eyeScale, zFront + 0.012, 0.04, 0, side * -0.04, 1, 0.68, 1);
    const l = add(head, lidG, skinMat, x, yOffset - 0.064 * eyeScale, zFront + 0.01, -0.04, 0, side * 0.03, 0.96, 0.52, 0.85);
    return { pivot, u, l };
  };
  const rE = mkOne(-1);
  const lE = mkOne(1);

  const browG = tr.trackGeo(makeBeveledBox(0.24 * eyeScale, 0.058 * eyeScale, 0.055, 0.016, 0.008));
  const exposedBrow = new THREE.Group();
  exposedBrow.position.set(-xSpread, yOffset + 0.16 * eyeScale, zFront + 0.016);
  add(exposedBrow, browG, browMat, 0, 0, 0, 0, 0, -0.04);
  head.add(exposedBrow);

  const otherBrow = new THREE.Group();
  otherBrow.position.set(xSpread, yOffset + 0.16 * eyeScale, zFront + 0.016);
  add(otherBrow, browG, browMat, 0, 0, 0, 0, 0, 0.04);
  head.add(otherBrow);

  return { rEye: rE.pivot, lEye: lE.pivot, rUpperLid: rE.u, lUpperLid: lE.u, rLowerLid: rE.l, lLowerLid: lE.l, exposedBrow, otherBrow };
}

/**
 * 1. REED RICHARDS (Earth-828) — Instantly recognizable!
 * Tall lean frame, crisp retro-blue Fantastic Four ribbed knit + white collar stripe + iconic "4" badge,
 * sculpted swept dark hair with bold silver temple wings, subtle thin tortoiseshell glasses option & tired scientist brow.
 */
export function buildReed828Rig(geo: SharedGeometries): DramaCastRig {
  const tr = makeTracker();
  const skinMat = tr.mat({ color: '#e0be9f', roughness: 0.72 });
  const navyMat = tr.mat({ color: '#2b6199', roughness: 0.84 });
  const deepNavyMat = tr.mat({ color: '#1b3f66', roughness: 0.88 });
  const whiteMat = tr.mat({ color: '#eef2f5', roughness: 0.78 });
  const bootMat = tr.mat({ color: '#1d2228', roughness: 0.56 });
  const hairMat = tr.mat({ color: '#231e1a', roughness: 0.82 });
  const rimMat = tr.mat({ color: '#2b2420', roughness: 0.34, metalness: 0.45 });
  const emblemTex = tr.trackTex(makeFourEmblemTex('#f0f4f8', '#1f5a96', '#2b6199'));
  const emblemMat = tr.mat({ map: emblemTex, roughness: 0.45, metalness: 0.08 });

  const root = new THREE.Group();
  root.scale.setScalar(0.415);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.22, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyPivot.add(torso);

  // Lean iconic F4 sweater + white shoulder yoke + crisp chest "4" emblem!
  add(torso, geo.uTorso, navyMat, 0, 0.6, 0, 0, 0, 0, 0.92, 1.06, 0.9);
  add(torso, tr.trackGeo(makeBeveledBox(1.8, 0.24, 0.9, 0.08, 0.03)), whiteMat, 0, 1.12, 0);
  add(torso, geo.lTorso, deepNavyMat, 0, -0.04, 0, 0, 0, 0, 0.9, 1.0, 0.88);
  // Crisp white belt & buckle
  add(torso, tr.trackGeo(makeBeveledBox(1.82, 0.16, 0.92, 0.04, 0.02)), whiteMat, 0, 0.14, 0);
  // Chest "4" emblem (unmistakable Reed Richards!)
  const badgeGeo = tr.trackGeo(new THREE.CircleGeometry(0.26, 24));
  add(torso, badgeGeo, emblemMat, 0.0, 0.72, 0.47);
  // Subtle rolled lab cuff accent
  add(torso, tr.trackGeo(makeBeveledBox(0.66, 0.18, 0.66, 0.04, 0.015)), whiteMat, 0, 1.24, 0.02);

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

  // Slightly narrower, sharp scientist jaw + sleek anime hair w/ feathered silver Reed wings!
  add(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, 0.9, 1.02, 0.94);
  buildAnimeHair(head, tr, 'reed', 0.9, 1.02, 0.94);

  const eyes = makeNaturalEyes(head, tr, skinMat, hairMat, '#365873', 1.0, 0.19, 0.06, 0.465);
  // Iconic subtle thin retro scholar glasses sitting cleanly in front of 2D anime face!
  const ringG = tr.trackGeo(new THREE.TorusGeometry(0.145, 0.015, 8, 20));
  add(head, ringG, rimMat, -0.185, 0.02, 0.515);
  add(head, ringG, rimMat, 0.185, 0.02, 0.515);
  add(head, tr.trackGeo(makeBeveledBox(0.09, 0.018, 0.02, 0.005, 0.002)), rimMat, 0, 0.03, 0.515);

  const mouth = buildArticulatedMouth(head, tr, '#946256', -0.27, 0.485, 0.27);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  eyes.exposedBrow.visible = false; eyes.otherBrow.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#e7c6ae',
    irisTop: '#243c52',
    irisBottom: '#4b7fa8',
    eyeAccent: '#9bc6de',
    browColor: '#241e19',
    blushAlpha: 0.0,
    eyeShape: 'sharp',
    gritLine: 0.42,
    eyeScale: 0.94,
    lashThickness: 12,
    lipTint: '#592c2d',
    noseStyle: 'tinyLine',
  }, 0.88, 0.96, 0.492, -0.02);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.27, 0.56);
  head.add(mouthAnchor);

  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.24, 0.96, 0);
    torso.add(sh);
    add(sh, geo.uArm, navyMat, 0, -0.32, 0, 0, 0, 0, 0.8, 1.0, 0.8);
    const el = new THREE.Group();
    el.position.set(0, -0.78, 0);
    sh.add(el);
    add(el, geo.lArm, navyMat, 0, -0.28, 0, 0, 0, 0, 0.74, 0.94, 0.74);
    add(el, tr.trackGeo(makeBeveledBox(0.66, 0.14, 0.66, 0.03, 0.01)), whiteMat, 0, -0.56, 0);
    add(el, geo.hand, skinMat, 0, -0.74, 0, 0, 0, 0, 0.66, 0.85, 0.66);
    return { sh, el };
  };
  const rA = mkArm(-1);
  const lA = mkArm(1);

  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.44, 0.2, 0);
    bodyPivot.add(hip);
    add(hip, geo.uLeg, deepNavyMat, 0, -0.44, 0, 0, 0, 0, 0.84, 1, 0.84);
    const knee = new THREE.Group();
    knee.position.set(0, -0.9, 0);
    hip.add(knee);
    add(knee, geo.lLeg, deepNavyMat, 0, -0.42, 0, 0, 0, 0, 0.8, 0.98, 0.8);
    add(knee, geo.foot, bootMat, 0, -1.02, 0.14, 0, 0, 0, 0.84, 0.95, 0.92);
    return { hip, knee };
  };
  const rL = mkLeg(-1);
  const lL = mkLeg(1);

  return {
    id: 'reed_828', root, scaleFactor: 0.415,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el, lShoulder: lA.sh, lElbow: lA.el,
    rHip: rL.hip, rKnee: rL.knee, lHip: lL.hip, lKnee: lL.knee,
    face: { ...eyes, ...mouth, mouthAnchor },
    robloxFace,
    dispose: () => { robloxFace.dispose(); tr.dispose(); },
  };
}

/**
 * 2. BEN GRIMM / THE THING (Earth-828) — Real craggy stone PBR texture (`thingRock` + bump!)
 * Massive barrel torso, overhanging rock brow, rugged rocky fists & warm blue eyes.
 */
export function buildBen828Rig(geo: SharedGeometries, baseTex: TextureBundle): DramaCastRig {
  const tr = makeTracker();
  const rockMat = tr.mat({
    color: 0xffffff,
    map: baseTex.thingRock,
    bumpMap: baseTex.thingRockBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.02,
  });
  const shirtMat = tr.mat({ color: '#5f5240', roughness: 0.9 });
  const jeansMat = tr.mat({ color: '#274363', roughness: 0.92 });
  const beltMat = tr.mat({ color: '#241a13', roughness: 0.7 });
  const emblemTex = tr.trackTex(makeFourEmblemTex('#e8edf2', '#21588f', '#274363'));
  const emblemMat = tr.mat({ map: emblemTex, roughness: 0.55 });

  const root = new THREE.Group();
  root.scale.setScalar(0.44);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.22, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyPivot.add(torso);

  // Massive wide rock-shouldered torso + subtle F4 patch
  add(torso, geo.uTorso, shirtMat, 0, 0.62, 0, 0, 0, 0, 1.38, 1.06, 1.28);
  add(torso, geo.rockChunk, rockMat, -1.02, 1.12, 0.15, 0.3, 0.4, 0.2, 1.05, 0.72, 0.92);
  add(torso, geo.rockChunk, rockMat, 1.02, 1.12, 0.15, -0.2, 0.5, -0.2, 1.05, 0.72, 0.92);
  add(torso, geo.lTorso, jeansMat, 0, -0.04, 0, 0, 0, 0, 1.32, 1.0, 1.22);
  add(torso, tr.trackGeo(makeBeveledBox(2.5, 0.2, 1.24, 0.06, 0.02)), beltMat, 0, 0.16, 0);
  add(torso, tr.trackGeo(new THREE.CircleGeometry(0.24, 22)), emblemMat, -0.62, 0.76, 0.66);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.26, 0.04);
  torso.add(neckPivot);
  add(neckPivot, tr.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.34, 12)), rockMat, 0, 0.12, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.22, 0);
  neckPivot.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.5, 0);
  headPivot.add(head);

  // Heavy craggy rock skull & iconic shelf brow (keep real Thing rock PBR!)
  add(head, geo.headCore, rockMat, 0, 0, 0, 0, 0, 0, 1.08, 1.02, 1.06);
  add(head, tr.trackGeo(makeBeveledBox(1.12, 0.26, 0.32, 0.07, 0.04)), rockMat, 0, 0.31, 0.45);

  const eyes = makeNaturalEyes(head, tr, rockMat, rockMat, '#4682b4', 1.05, 0.23, 0.06, 0.52);
  const mouth = buildArticulatedMouth(head, tr, '#7a3f1d', -0.27, 0.54, 0.32);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  eyes.exposedBrow.visible = false; eyes.otherBrow.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#d96b27',
    irisTop: '#24588c',
    irisBottom: '#5ea6e0',
    eyeAccent: '#bfe4ff',
    browColor: '#4f240b',
    browThickness: 22,
    blushAlpha: 0.0,
    eyeShape: 'sharp',
    gritLine: 0.68,
    eyeScale: 0.95,
    lashThickness: 14,
    lipTint: '#471e09',
    noseStyle: 'tinyLine',
  }, 1.06, 0.96, 0.548, -0.02);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.27, 0.62);
  head.add(mouthAnchor);

  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.72, 0.96, 0);
    torso.add(sh);
    add(sh, geo.uArm, shirtMat, 0, -0.32, 0, 0, 0, 0, 1.24, 1.0, 1.22);
    const el = new THREE.Group();
    el.position.set(0, -0.78, 0);
    sh.add(el);
    add(el, geo.lArm, rockMat, 0, -0.3, 0, 0, 0, 0, 1.26, 0.98, 1.26);
    add(el, geo.hand, rockMat, 0, -0.76, 0.02, 0, 0, 0, 1.28, 1.05, 1.28);
    return { sh, el };
  };
  const rA = mkArm(-1);
  const lA = mkArm(1);

  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.62, 0.2, 0);
    bodyPivot.add(hip);
    add(hip, geo.uLeg, jeansMat, 0, -0.44, 0, 0, 0, 0, 1.26, 1, 1.24);
    const knee = new THREE.Group();
    knee.position.set(0, -0.9, 0);
    hip.add(knee);
    add(knee, geo.lLeg, jeansMat, 0, -0.42, 0, 0, 0, 0, 1.22, 0.98, 1.22);
    add(knee, geo.foot, rockMat, 0, -1.02, 0.16, 0, 0, 0, 1.32, 1.0, 1.28);
    return { hip, knee };
  };
  const rL = mkLeg(-1);
  const lL = mkLeg(1);

  return {
    id: 'ben_828', root, scaleFactor: 0.44,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el, lShoulder: lA.sh, lElbow: lA.el,
    rHip: rL.hip, rKnee: rL.knee, lHip: lL.hip, lKnee: lL.knee,
    face: { ...eyes, ...mouth, mouthAnchor },
    robloxFace,
    dispose: () => { robloxFace.dispose(); tr.dispose(); },
  };
}

/**
 * 3. SUE STORM (Earth-828) — Slender tapered silhouette, warm ivory knit cardigan over retro-blue F4 collar,
 * sculpted blonde bob + bangs + low ponytail.
 */
export function buildSue828Rig(geo: SharedGeometries): DramaCastRig {
  const tr = makeTracker();
  const skinMat = tr.mat({ color: '#edcbb0', roughness: 0.68 });
  const ivoryMat = tr.mat({ color: '#dcd5c6', roughness: 0.88 });
  const blueMat = tr.mat({ color: '#3b73a8', roughness: 0.84 });
  const pantsMat = tr.mat({ color: '#2b4766', roughness: 0.88 });
  const shoeMat = tr.mat({ color: '#362921', roughness: 0.56 });
  const hairMat = tr.mat({ color: '#c8a35d', roughness: 0.78 });

  const root = new THREE.Group();
  root.scale.setScalar(0.385);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.22, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyPivot.add(torso);

  // Tapered graceful torso
  add(torso, geo.uTorso, ivoryMat, 0, 0.6, 0, 0, 0, 0, 0.84, 1.0, 0.82);
  add(torso, tr.trackGeo(makeBeveledBox(0.92, 0.24, 0.78, 0.06, 0.02)), blueMat, 0, 1.18, 0.02);
  add(torso, geo.lTorso, pantsMat, 0, -0.04, 0, 0, 0, 0, 0.82, 1.0, 0.8);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.24, 0.02);
  torso.add(neckPivot);
  add(neckPivot, tr.trackGeo(new THREE.CylinderGeometry(0.19, 0.22, 0.36, 14)), skinMat, 0, 0.14, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.24, 0);
  neckPivot.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.5, 0);
  headPivot.add(head);

  add(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, 0.9, 0.96, 0.92);
  buildAnimeHair(head, tr, 'sue', 0.9, 0.96, 0.92);

  const eyes = makeNaturalEyes(head, tr, skinMat, hairMat, '#467ba8', 1.02, 0.19, 0.06, 0.46);
  const mouth = buildArticulatedMouth(head, tr, '#b56e64', -0.25, 0.475, 0.24);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  eyes.exposedBrow.visible = false; eyes.otherBrow.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#efd1ba',
    irisTop: '#24588a',
    irisBottom: '#5ea6db',
    eyeAccent: '#b4e4ff',
    browColor: '#9c783c',
    blushAlpha: 0.08,
    eyeShape: 'almond',
    eyeScale: 0.98,
    lashThickness: 14,
    lipTint: '#853844',
    noseStyle: 'dot',
  }, 0.88, 0.92, 0.478, -0.02);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.25, 0.54);
  head.add(mouthAnchor);

  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.12, 0.94, 0);
    torso.add(sh);
    add(sh, geo.uArm, ivoryMat, 0, -0.32, 0, 0, 0, 0, 0.72, 0.98, 0.72);
    const el = new THREE.Group();
    el.position.set(0, -0.76, 0);
    sh.add(el);
    add(el, geo.lArm, ivoryMat, 0, -0.28, 0, 0, 0, 0, 0.68, 0.92, 0.68);
    add(el, geo.hand, skinMat, 0, -0.72, 0, 0, 0, 0, 0.62, 0.8, 0.62);
    return { sh, el };
  };
  const rA = mkArm(-1);
  const lA = mkArm(1);

  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.4, 0.2, 0);
    bodyPivot.add(hip);
    add(hip, geo.uLeg, pantsMat, 0, -0.44, 0, 0, 0, 0, 0.78, 1, 0.78);
    const knee = new THREE.Group();
    knee.position.set(0, -0.9, 0);
    hip.add(knee);
    add(knee, geo.lLeg, pantsMat, 0, -0.42, 0, 0, 0, 0, 0.74, 0.98, 0.74);
    add(knee, geo.foot, shoeMat, 0, -1.02, 0.14, 0, 0, 0, 0.78, 0.92, 0.9);
    return { hip, knee };
  };
  const rL = mkLeg(-1);
  const lL = mkLeg(1);

  return {
    id: 'sue_828', root, scaleFactor: 0.385,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el, lShoulder: lA.sh, lElbow: lA.el,
    rHip: rL.hip, rKnee: rL.knee, lHip: lL.hip, lKnee: lL.knee,
    face: { ...eyes, ...mouth, mouthAnchor },
    robloxFace,
    dispose: () => { robloxFace.dispose(); tr.dispose(); },
  };
}

/**
 * 4. JOHNNY STORM (Earth-828) — Athletic pilot bomber jacket + crisp white collar trim + F4 chest patch + golden quiff!
 */
export function buildJohnny828Rig(geo: SharedGeometries): DramaCastRig {
  const tr = makeTracker();
  const skinMat = tr.mat({ color: '#e6c2a2', roughness: 0.7 });
  const jacketMat = tr.mat({ color: '#263a52', roughness: 0.74 });
  const flameTrimMat = tr.mat({ color: '#d45a35', roughness: 0.68 });
  const creamMat = tr.mat({ color: '#e3d8c3', roughness: 0.85 });
  const pantsMat = tr.mat({ color: '#242930', roughness: 0.88 });
  const bootMat = tr.mat({ color: '#221c18', roughness: 0.56 });
  const hairMat = tr.mat({ color: '#bf9245', roughness: 0.76 });
  const emblemTex = tr.trackTex(makeFourEmblemTex('#f0f4f8', '#c94c2c', '#263a52'));
  const emblemMat = tr.mat({ map: emblemTex, roughness: 0.45 });

  const root = new THREE.Group();
  root.scale.setScalar(0.405);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.22, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyPivot.add(torso);

  // Athletic bomber silhouette with shearling collar & orange racing stripe
  add(torso, geo.uTorso, jacketMat, 0, 0.6, 0, 0, 0, 0, 0.96, 1.02, 0.94);
  add(torso, tr.trackGeo(makeBeveledBox(1.88, 0.14, 0.94, 0.05, 0.02)), flameTrimMat, 0, 0.98, 0);
  add(torso, tr.trackGeo(makeBeveledBox(1.16, 0.24, 0.86, 0.06, 0.02)), creamMat, 0, 1.24, 0.0);
  add(torso, tr.trackGeo(new THREE.CircleGeometry(0.18, 20)), emblemMat, -0.44, 0.72, 0.49);
  add(torso, geo.lTorso, pantsMat, 0, -0.04, 0, 0, 0, 0, 0.94, 1.0, 0.92);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.24, 0.02);
  torso.add(neckPivot);
  add(neckPivot, tr.trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 0.36, 14)), skinMat, 0, 0.14, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.24, 0);
  neckPivot.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.51, 0);
  headPivot.add(head);

  add(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, 0.92, 0.99, 0.94);
  buildAnimeHair(head, tr, 'johnny', 0.92, 1.0, 0.94);

  const eyes = makeNaturalEyes(head, tr, skinMat, hairMat, '#4674a2', 1.02, 0.19, 0.06, 0.47);
  const mouth = buildArticulatedMouth(head, tr, '#a46b5c', -0.26, 0.485, 0.27);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  eyes.exposedBrow.visible = false; eyes.otherBrow.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#e6c0a2',
    irisTop: '#2b5882',
    irisBottom: '#579ad6',
    eyeAccent: '#f0b865',
    browColor: '#8d6628',
    blushAlpha: 0.0,
    eyeShape: 'sharp',
    gritLine: 0.25,
    eyeScale: 0.96,
    lashThickness: 13,
    lipTint: '#632e2c',
    noseStyle: 'tinyLine',
  }, 0.90, 0.94, 0.492, -0.02);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.26, 0.56);
  head.add(mouthAnchor);

  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.28, 0.96, 0);
    torso.add(sh);
    add(sh, geo.uArm, jacketMat, 0, -0.32, 0, 0, 0, 0, 0.86, 1, 0.86);
    const el = new THREE.Group();
    el.position.set(0, -0.78, 0);
    sh.add(el);
    add(el, geo.lArm, jacketMat, 0, -0.28, 0, 0, 0, 0, 0.8, 0.94, 0.8);
    add(el, tr.trackGeo(makeBeveledBox(0.68, 0.12, 0.68, 0.03, 0.01)), creamMat, 0, -0.56, 0);
    add(el, geo.hand, skinMat, 0, -0.74, 0, 0, 0, 0, 0.7, 0.84, 0.7);
    return { sh, el };
  };
  const rA = mkArm(-1);
  const lA = mkArm(1);

  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.46, 0.2, 0);
    bodyPivot.add(hip);
    add(hip, geo.uLeg, pantsMat, 0, -0.44, 0, 0, 0, 0, 0.88, 1, 0.88);
    const knee = new THREE.Group();
    knee.position.set(0, -0.9, 0);
    hip.add(knee);
    add(knee, geo.lLeg, pantsMat, 0, -0.42, 0, 0, 0, 0, 0.82, 0.98, 0.82);
    add(knee, geo.foot, bootMat, 0, -1.02, 0.14, 0, 0, 0, 0.88, 0.95, 0.94);
    return { hip, knee };
  };
  const rL = mkLeg(-1);
  const lL = mkLeg(1);

  return {
    id: 'johnny_828', root, scaleFactor: 0.405,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el, lShoulder: lA.sh, lElbow: lA.el,
    rHip: rL.hip, rKnee: rL.knee, lHip: lL.hip, lKnee: lL.knee,
    face: { ...eyes, ...mouth, mouthAnchor },
    robloxFace,
    dispose: () => { robloxFace.dispose(); tr.dispose(); },
  };
}

/**
 * 5. FRANKLIN RICHARDS (Earth-828) — TRUE YOUNG CHILD PROPORTIONS!
 * Soft rounded face (SphereGeometry, NOT a shrunken adult cube!), bigger warm expressive eyes,
 * striped cozy knit sweater + denim overalls straps, fluffy golden hair cap.
 */
export function buildFranklin828Rig(geo: SharedGeometries): DramaCastRig {
  const tr = makeTracker();
  const skinMat = tr.mat({ color: '#f2d4ba', roughness: 0.68 });
  const sweaterTex = tr.trackTex(makeKidSweaterTex());
  const sweaterMat = tr.mat({ map: sweaterTex, roughness: 0.9 });
  const stripeSolidMat = tr.mat({ color: '#cf5c44', roughness: 0.9 });
  const denimMat = tr.mat({ color: '#395c82', roughness: 0.88 });
  const shoeMat = tr.mat({ color: '#e8e5dc', roughness: 0.72 });
  const hairMat = tr.mat({ color: '#cfa557', roughness: 0.78 });

  const root = new THREE.Group();
  root.scale.setScalar(0.265);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 1.98, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.48, 0);
  bodyPivot.add(torso);

  // Cute kid rounded torso + denim overalls straps
  add(torso, tr.trackGeo(makeBeveledBox(1.56, 1.04, 0.92, 0.24, 0.08)), sweaterMat, 0, 0.48, 0);
  add(torso, tr.trackGeo(makeBeveledBox(1.52, 0.56, 0.94, 0.2, 0.06)), denimMat, 0, -0.02, 0);
  // Overalls front bib & straps
  add(torso, tr.trackGeo(makeBeveledBox(0.86, 0.46, 0.14, 0.06, 0.02)), denimMat, 0, 0.38, 0.46);
  add(torso, tr.trackGeo(makeBeveledBox(0.16, 0.52, 0.1, 0.03, 0.01)), denimMat, -0.32, 0.74, 0.44);
  add(torso, tr.trackGeo(makeBeveledBox(0.16, 0.52, 0.1, 0.03, 0.01)), denimMat, 0.32, 0.74, 0.44);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.06, 0.02);
  torso.add(neckPivot);
  add(neckPivot, tr.trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 0.28, 12)), skinMat, 0, 0.1, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.18, 0);
  neckPivot.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);
  headPivot.add(head);

  // Soft ROUND child face (big adorable expressive anime head ratio!)
  add(head, geo.headRound, skinMat, 0, 0, 0, 0, 0, 0, 1.18, 1.1, 1.14);
  // Soft rounded fluffy blonde cap + cute anime hair tufts wrapping headRound cleanly!
  add(head, tr.trackGeo(new THREE.SphereGeometry(0.71, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat, 0, 0.1, -0.04, -0.22, 0, 0, 1.0, 0.96, 0.98);
  buildAnimeHair(head, tr, 'franklin', 1.04, 1.04, 1.02);

  const eyes = makeNaturalEyes(head, tr, skinMat, hairMat, '#4f88c2', 1.32, 0.25, 0.04, 0.60);
  const mouth = buildArticulatedMouth(head, tr, '#c27b70', -0.28, 0.60, 0.26);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  eyes.exposedBrow.visible = false; eyes.otherBrow.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#f4d9c4',
    irisTop: '#2466a8',
    irisBottom: '#6cb8f0',
    eyeAccent: '#d6f0ff',
    browColor: '#ad8b46',
    blushAlpha: 0.22,
    eyeShape: 'child',
    eyeScale: 1.12,
    lashThickness: 14,
    lipTint: '#8a3e44',
    noseStyle: 'dot',
  }, 0.86, 0.84, 0.635, -0.04);
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.28, 0.68);
  head.add(mouthAnchor);

  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.06, 0.78, 0);
    torso.add(sh);
    add(sh, tr.trackGeo(makeBeveledBox(0.56, 0.72, 0.56, 0.16, 0.05)), stripeSolidMat, 0, -0.26, 0);
    const el = new THREE.Group();
    el.position.set(0, -0.62, 0);
    sh.add(el);
    add(el, tr.trackGeo(makeBeveledBox(0.52, 0.68, 0.52, 0.15, 0.05)), stripeSolidMat, 0, -0.24, 0);
    add(el, tr.trackGeo(new THREE.SphereGeometry(0.24, 12, 10)), skinMat, 0, -0.62, 0);
    return { sh, el };
  };
  const rA = mkArm(-1);
  const lA = mkArm(1);

  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.42, 0.2, 0);
    bodyPivot.add(hip);
    add(hip, tr.trackGeo(makeBeveledBox(0.62, 0.74, 0.62, 0.16, 0.05)), denimMat, 0, -0.34, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -0.74, 0);
    hip.add(knee);
    add(knee, tr.trackGeo(makeBeveledBox(0.58, 0.72, 0.58, 0.15, 0.05)), denimMat, 0, -0.34, 0);
    add(knee, tr.trackGeo(makeBeveledBox(0.64, 0.34, 0.88, 0.12, 0.05)), shoeMat, 0, -0.82, 0.14);
    return { hip, knee };
  };
  const rL = mkLeg(-1);
  const lL = mkLeg(1);

  return {
    id: 'franklin_828', root, scaleFactor: 0.265,
    bodyPivot, torso, neckPivot, headPivot, head,
    rShoulder: rA.sh, rElbow: rA.el, lShoulder: lA.sh, lElbow: lA.el,
    rHip: rL.hip, rKnee: rL.knee, lHip: lL.hip, lKnee: lL.knee,
    face: { ...eyes, ...mouth, mouthAnchor },
    robloxFace,
    dispose: () => { robloxFace.dispose(); tr.dispose(); },
  };
}
