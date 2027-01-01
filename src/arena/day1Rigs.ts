import * as THREE from 'three';
import type { LipShape } from './lipSync';
import { buildAnimeHair } from './animeHair';
import { createRobloxFace, type RobloxFaceController } from './robloxFace';
import { makeBeveledBox, type SharedGeometries } from './geometries';

export interface FaceRig {
  lEye: THREE.Group;
  rEye: THREE.Group;
  lUpperLid: THREE.Mesh;
  rUpperLid: THREE.Mesh;
  lLowerLid: THREE.Mesh;
  rLowerLid: THREE.Mesh;
  exposedBrow: THREE.Group;
  otherBrow?: THREE.Group;
  linenBrowOverlay?: THREE.Group;
  jawPivot: THREE.Group;
  upperLip: THREE.Mesh;
  lowerLip: THREE.Mesh;
  mouthCavity: THREE.Mesh;
  mouthAnchor: THREE.Object3D;
}

export interface HandRig {
  pivot: THREE.Group;
  fingers: THREE.Group;
  thumb: THREE.Group;
}

export interface CoatFlaps {
  frontL: THREE.Group;
  frontR: THREE.Group;
  back: THREE.Group;
  sideL: THREE.Group;
  sideR: THREE.Group;
}

export interface VictorDay1Rig {
  id: 'victor_day1';
  root: THREE.Group;
  scaleFactor: number;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  head: THREE.Group;
  rShoulder: THREE.Group;
  rElbow: THREE.Group;
  rHand: HandRig;
  lShoulder: THREE.Group;
  lElbow: THREE.Group;
  lHand: HandRig;
  rHip: THREE.Group;
  rKnee: THREE.Group;
  lHip: THREE.Group;
  lKnee: THREE.Group;
  coatFlaps: CoatFlaps;
  silkSegs: THREE.Group[];
  face: FaceRig;
  robloxFace: RobloxFaceController;
  chalkStub: THREE.Group;
  pocketWatch: THREE.Group;
  watchLidPivot: THREE.Group;
  dispose: () => void;
}

export interface BorisDay1Rig {
  id: 'boris_day1';
  root: THREE.Group;
  scaleFactor: number;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  head: THREE.Group;
  rShoulder: THREE.Group;
  rElbow: THREE.Group;
  rHand: HandRig;
  lShoulder: THREE.Group;
  lElbow: THREE.Group;
  lHand: HandRig;
  rHip: THREE.Group;
  rKnee: THREE.Group;
  lHip: THREE.Group;
  lKnee: THREE.Group;
  coatFlaps: CoatFlaps;
  face: FaceRig;
  robloxFace: RobloxFaceController;
  mugHandAnchor: THREE.Object3D;
  bundleAnchor: THREE.Object3D;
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
    mat(opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
      const m = new THREE.MeshStandardMaterial({
        roughness: opts.roughness ?? 0.85,
        metalness: opts.metalness ?? 0.04,
        ...opts,
      });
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

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(sx, sy, sz);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Articulated hand with palm, curled finger cluster, and thumb.
 */
function buildArticulatedHand(
  parent: THREE.Object3D,
  tracker: ReturnType<typeof makeTracker>,
  skinMat: THREE.Material,
  sideSign: 1 | -1,
  palmScale = 1
): HandRig {
  const pivot = new THREE.Group();
  pivot.position.set(0, -0.52, 0);
  parent.add(pivot);

  const palmGeo = tracker.trackGeo(makeBeveledBox(0.46 * palmScale, 0.32 * palmScale, 0.36 * palmScale, 0.07, 0.03));
  addMesh(pivot, palmGeo, skinMat, 0, -0.14, 0.01);

  const fingers = new THREE.Group();
  fingers.position.set(0, -0.28 * palmScale, 0.04 * palmScale);
  pivot.add(fingers);

  const fGeo = tracker.trackGeo(makeBeveledBox(0.088 * palmScale, 0.24 * palmScale, 0.095 * palmScale, 0.025, 0.01));
  for (let i = 0; i < 4; i++) {
    const ox = (i - 1.5) * 0.105 * palmScale;
    const lenMul = i === 1 || i === 2 ? 1.06 : i === 3 ? 0.86 : 0.96;
    addMesh(fingers, fGeo, skinMat, ox, -0.11 * palmScale * lenMul, 0, 0.08, 0, 0, 1, lenMul, 1);
  }

  const thumb = new THREE.Group();
  thumb.position.set(sideSign * 0.24 * palmScale, -0.14 * palmScale, 0.12 * palmScale);
  pivot.add(thumb);
  const tGeo = tracker.trackGeo(makeBeveledBox(0.11 * palmScale, 0.22 * palmScale, 0.11 * palmScale, 0.03, 0.012));
  addMesh(thumb, tGeo, skinMat, 0, -0.09 * palmScale, 0.02, 0.18, 0, -sideSign * 0.35);

  return { pivot, fingers, thumb };
}

/**
 * Recessed, non-emissive human eyes with upper & lower eyelids.
 * IMPORTANT: NEVER tag Day 1 human eyes as emissive.
 */
function buildNaturalEyePair(
  head: THREE.Object3D,
  tracker: ReturnType<typeof makeTracker>,
  irisColor: string,
  skinMat: THREE.Material,
  yOffset = 0.06,
  zFront = 0.49
) {
  const scleraMat = tracker.mat({ color: '#dcdad2', roughness: 0.25, metalness: 0.0 });
  const irisMat = tracker.mat({ color: irisColor, roughness: 0.18, metalness: 0.05 });
  const pupilMat = tracker.mat({ color: '#090b0d', roughness: 0.12, metalness: 0.0 });
  const socketShadowMat = tracker.mat({ color: '#2b1e18', roughness: 0.95, metalness: 0.0 });

  const eyeBallGeo = tracker.trackGeo(new THREE.SphereGeometry(0.095, 16, 12));
  const irisGeo = tracker.trackGeo(new THREE.CircleGeometry(0.046, 16));
  const pupilGeo = tracker.trackGeo(new THREE.CircleGeometry(0.024, 14));
  const lidGeo = tracker.trackGeo(makeBeveledBox(0.22, 0.075, 0.045, 0.02, 0.008));
  const recessGeo = tracker.trackGeo(makeBeveledBox(0.24, 0.16, 0.06, 0.03, 0.01));

  const buildOne = (side: -1 | 1) => {
    const x = side * 0.205;
    // Recessed socket back shadow
    addMesh(head, recessGeo, socketShadowMat, x, yOffset, zFront - 0.035, 0, 0, 0, 1, 1, 1, false);

    const eyePivot = new THREE.Group();
    eyePivot.position.set(x, yOffset, zFront - 0.025);
    head.add(eyePivot);

    addMesh(eyePivot, eyeBallGeo, scleraMat, 0, 0, 0, 0, 0, 0, 1, 0.92, 0.72, false);
    const iris = addMesh(eyePivot, irisGeo, irisMat, 0, 0, 0.072, 0, 0, 0, 1, 1, 1, false);
    iris.castShadow = false;
    const pupil = addMesh(eyePivot, pupilGeo, pupilMat, 0, 0, 0.075, 0, 0, 0, 1, 1, 1, false);
    pupil.castShadow = false;

    const upperLid = addMesh(head, lidGeo, skinMat, x, yOffset + 0.068, zFront + 0.02, 0.06, 0, side * -0.04, 1, 0.72, 1, false);
    const lowerLid = addMesh(head, lidGeo, skinMat, x, yOffset - 0.064, zFront + 0.016, -0.05, 0, side * 0.03, 0.96, 0.56, 0.85, false);

    return { eyePivot, upperLid, lowerLid };
  };

  const right = buildOne(-1); // screen-right / character-right (-X faces +Z)
  const left = buildOne(1);

  return {
    rEye: right.eyePivot,
    lEye: left.eyePivot,
    rUpperLid: right.upperLid,
    lUpperLid: left.upperLid,
    rLowerLid: right.lowerLid,
    lLowerLid: left.lowerLid,
  };
}

/**
 * Articulated jaw, upper/lower lips & dark inner mouth cavity for real speech animation.
 */
export function buildArticulatedMouth(
  head: THREE.Object3D,
  tracker: ReturnType<typeof makeTracker>,
  lipColor: string,
  yOffset = -0.27,
  zFront = 0.495,
  width = 0.27
) {
  const lipMat = tracker.mat({ color: lipColor, roughness: 0.72, metalness: 0.0 });
  const cavityMat = tracker.mat({ color: '#1b0d0b', roughness: 0.96, metalness: 0.0 });

  const cavityGeo = tracker.trackGeo(makeBeveledBox(width * 0.88, 0.085, 0.04, 0.015, 0.008));
  const mouthCavity = addMesh(head, cavityGeo, cavityMat, 0, yOffset, zFront - 0.018, 0, 0, 0, 1, 0.15, 1, false);

  const upperLipGeo = tracker.trackGeo(makeBeveledBox(width, 0.032, 0.055, 0.012, 0.008));
  const upperLip = addMesh(head, upperLipGeo, lipMat, 0, yOffset + 0.016, zFront, 0, 0, 0, 1, 1, 1, false);
  upperLip.userData.baseZ = zFront;

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, yOffset + 0.04, zFront - 0.08);
  head.add(jawPivot);

  const lowerLipGeo = tracker.trackGeo(makeBeveledBox(width * 0.94, 0.034, 0.058, 0.012, 0.008));
  const lowerLip = addMesh(jawPivot, lowerLipGeo, lipMat, 0, -0.056, 0.08, 0, 0, 0, 1, 1, 1, false);
  lowerLip.userData.baseZ = 0.08;

  return { jawPivot, upperLip, lowerLip, mouthCavity };
}

/**
 * Applies deterministic syllable/phoneme lip shape to any FaceRig.
 */
export function applyFaceLipSync(face: FaceRig, lip: LipShape): void {
  // Never re-enable hidden 3D mouth cavity on characters upgraded to 2D anime robloxFace!
  if (!face.upperLip.visible) {
    face.mouthCavity.visible = false;
    return;
  }
  const open = THREE.MathUtils.clamp(lip.jawOpen, 0, 1);
  const spread = THREE.MathUtils.clamp(lip.lipSpread, -1, 1);
  const round = THREE.MathUtils.clamp(lip.lipRound, 0, 1);
  const press = THREE.MathUtils.clamp(lip.lipPress, 0, 1);

  face.jawPivot.rotation.x = open * 0.42;
  face.lowerLip.position.y = -0.056 - open * 0.058 + press * 0.012;
  face.upperLip.scale.x = 1 + spread * 0.18 - round * 0.2;
  face.lowerLip.scale.x = 1 + spread * 0.16 - round * 0.22;
  face.upperLip.scale.y = 1 + press * 0.28;
  face.lowerLip.scale.y = 1 + press * 0.28;
  const ubz = (face.upperLip.userData.baseZ as number | undefined) ?? 0.495;
  const lbz = (face.lowerLip.userData.baseZ as number | undefined) ?? 0.08;
  face.upperLip.position.z = ubz + round * 0.022;
  face.lowerLip.position.z = lbz + round * 0.022;
  face.mouthCavity.scale.y = Math.max(0.08, open * 1.85 - press * 0.12);
  face.mouthCavity.visible = open > 0.05;
}

/**
 * Articulated coat skirt flaps so stepping/turning stays grounded with zero leg clipping.
 */
function buildCoatFlaps(
  torso: THREE.Object3D,
  tracker: ReturnType<typeof makeTracker>,
  coatMat: THREE.Material,
  coatDarkMat: THREE.Material,
  widthScale: number,
  length: number
): CoatFlaps {
  const fGeo = tracker.trackGeo(makeBeveledBox(0.84 * widthScale, length, 0.1, 0.035, 0.02));
  const bGeo = tracker.trackGeo(makeBeveledBox(1.88 * widthScale, length * 1.04, 0.11, 0.04, 0.02));
  const sGeo = tracker.trackGeo(makeBeveledBox(0.11, length * 0.98, 0.98 * widthScale, 0.035, 0.02));

  const frontL = new THREE.Group();
  frontL.position.set(0.49 * widthScale, -0.22, 0.5);
  addMesh(frontL, fGeo, coatMat, 0, -length * 0.5, 0);
  torso.add(frontL);

  const frontR = new THREE.Group();
  frontR.position.set(-0.49 * widthScale, -0.22, 0.5);
  addMesh(frontR, fGeo, coatMat, 0, -length * 0.5, 0);
  torso.add(frontR);

  const back = new THREE.Group();
  back.position.set(0, -0.2, -0.5);
  addMesh(back, bGeo, coatDarkMat, 0, -length * 0.52, 0);
  torso.add(back);

  const sideL = new THREE.Group();
  sideL.position.set(0.95 * widthScale, -0.22, 0);
  addMesh(sideL, sGeo, coatDarkMat, 0, -length * 0.49, 0);
  torso.add(sideL);

  const sideR = new THREE.Group();
  sideR.position.set(-0.95 * widthScale, -0.22, 0);
  addMesh(sideR, sGeo, coatDarkMat, 0, -length * 0.49, 0);
  torso.add(sideR);

  return { frontL, frontR, back, sideL, sideR };
}

/**
 * Victor von Doom — Day 1 Pre-Mask Variant.
 * Scale normalized so 1 unit ≈ 1 meter when placed in the Day 1 workshop (~1.92 m tall).
 */
export function buildVictorDay1Rig(geo: SharedGeometries): VictorDay1Rig {
  const tracker = makeTracker();
  const scaleFactor = 0.42;

  const coatMat = tracker.mat({ color: '#1b2228', roughness: 0.92, metalness: 0.02 });
  const coatDarkMat = tracker.mat({ color: '#14191e', roughness: 0.94, metalness: 0.02 });
  const collarMat = tracker.mat({ color: '#222b31', roughness: 0.89, metalness: 0.02 });
  const shirtMat = tracker.mat({ color: '#272a2c', roughness: 0.9, metalness: 0.0 });
  const trouserMat = tracker.mat({ color: '#151618', roughness: 0.9, metalness: 0.02 });
  const bootMat = tracker.mat({ color: '#14110f', roughness: 0.52, metalness: 0.08 });
  const beltMat = tracker.mat({ color: '#221812', roughness: 0.58, metalness: 0.06 });
  const brassMat = tracker.mat({ color: '#a88948', roughness: 0.34, metalness: 0.86 });
  const skinMat = tracker.mat({ color: '#d7b49b', roughness: 0.68, metalness: 0.0 });
  const hairMat = tracker.mat({ color: '#1b1817', roughness: 0.82, metalness: 0.02 });
  const browMat = tracker.mat({ color: '#171412', roughness: 0.9, metalness: 0.0 });
  const linenMat = tracker.mat({ color: '#ddd8ce', roughness: 0.96, metalness: 0.0 });
  const linenWearMat = tracker.mat({ color: '#c4b8a6', roughness: 0.97, metalness: 0.0 });
  const silkMat = tracker.mat({ color: '#ece7dc', roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide });
  const chalkMat = tracker.mat({ color: '#f2f3ef', roughness: 0.98, metalness: 0.0 });
  const watchDialMat = tracker.mat({ color: '#dfd6c2', roughness: 0.45, metalness: 0.05 });

  const root = new THREE.Group();
  root.scale.setScalar(scaleFactor);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.24, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.9, 0);
  bodyPivot.add(torso);

  // Tailored wool overcoat body
  addMesh(torso, geo.uTorso, coatMat, 0, 0.62, 0, 0, 0, 0, 0.98, 1.04, 0.96);
  addMesh(torso, geo.lTorso, coatDarkMat, 0, -0.05, 0, 0, 0, 0, 0.96, 1.0, 0.94);

  // High shirt neck & lapels
  const lapelGeo = tracker.trackGeo(makeBeveledBox(0.32, 0.92, 0.12, 0.03, 0.015));
  addMesh(torso, lapelGeo, collarMat, -0.34, 0.86, 0.47, 0.06, 0.18, -0.24);
  addMesh(torso, lapelGeo, collarMat, 0.34, 0.86, 0.47, 0.06, -0.18, 0.24);
  const innerV = tracker.trackGeo(makeBeveledBox(0.46, 0.66, 0.08, 0.02, 0.01));
  addMesh(torso, innerV, shirtMat, 0, 0.92, 0.45);

  // Upturned coat collar
  const collarGeo = tracker.trackGeo(makeBeveledBox(1.18, 0.32, 0.14, 0.03, 0.015));
  addMesh(torso, collarGeo, collarMat, 0, 1.32, -0.44, -0.22);
  const sideCollarGeo = tracker.trackGeo(makeBeveledBox(0.14, 0.28, 0.72, 0.03, 0.015));
  addMesh(torso, sideCollarGeo, collarMat, -0.58, 1.3, -0.08, 0, 0.14, 0.12);
  addMesh(torso, sideCollarGeo, collarMat, 0.58, 1.3, -0.08, 0, -0.14, -0.12);

  // Double-breasted tarnished brass buttons
  const btnGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12));
  for (let row = 0; row < 3; row++) {
    const by = 0.76 - row * 0.28;
    addMesh(torso, btnGeo, brassMat, -0.24, by, 0.5, Math.PI / 2);
    addMesh(torso, btnGeo, brassMat, 0.24, by, 0.5, Math.PI / 2);
  }

  // Leather belt & buckle
  addMesh(torso, geo.belt, beltMat, 0, -0.22, 0, 0, 0, 0, 0.94, 0.9, 0.96);
  addMesh(torso, geo.buckle, brassMat, 0, -0.22, 0.53, 0, 0, 0, 0.75, 0.78, 0.65);

  // Articulated coat skirt flaps
  const coatFlaps = buildCoatFlaps(torso, tracker, coatMat, coatDarkMat, 0.96, 1.48);

  // Neck & Head hierarchy (split 35% neck / 65% head in animator)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.24, 0.02);
  torso.add(neckPivot);
  const neckGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.4, 16));
  addMesh(neckPivot, neckGeo, skinMat, 0, 0.16, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.26, 0);
  neckPivot.add(headPivot);

  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  headPivot.add(head);

  // Sculpted exposed face & jaw
  addMesh(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, 0.92, 1.0, 0.96);
  const earGeo = tracker.trackGeo(makeBeveledBox(0.1, 0.26, 0.16, 0.04, 0.015));
  addMesh(head, earGeo, skinMat, -0.5, -0.02, -0.02);
  addMesh(head, earGeo, skinMat, 0.5, -0.02, -0.02);

  // Lush layered anime-Roblox raven hair (zero boxy helmet!)
  buildAnimeHair(head, tracker, 'victor', 0.92, 1.0, 0.96);

  // Keep dummy FaceRig hidden cleanly + mount ultra-crisp 2D anime-Roblox face UNDER the white linen bandage!
  const eyes = buildNaturalEyePair(head, tracker, '#3b4e5e', skinMat, 0.06, 0.48);
  const exposedBrow = new THREE.Group();
  exposedBrow.position.set(-0.205, 0.22, 0.51);
  head.add(exposedBrow);
  const mouth = buildArticulatedMouth(head, tracker, '#8f6257', -0.27, 0.495, 0.28);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  mouth.upperLip.visible = false; mouth.lowerLip.visible = false; mouth.mouthCavity.visible = false;
  const robloxFace = createRobloxFace(head, {
    skin: '#e5cdb9',
    irisTop: '#263a47',
    irisBottom: '#4e7880',
    eyeAccent: '#94b8ad',
    browColor: '#1b1817',
    blushAlpha: 0.0,
    eyeShape: 'sharp',
    gritLine: 0.72,
    eyeScale: 0.94,
    lashThickness: 13,
    lipTint: '#592c2d',
    noseStyle: 'tinyLine',
  }, 0.90, 0.94, 0.495, -0.02);

  // Multi-strip white linen half-face bandage wrap (snug contour on left cheek/jaw/brow/temple, +X side)
  const linenStripGeo = tracker.trackGeo(makeBeveledBox(0.46, 0.20, 0.54, 0.04, 0.018));
  const linenBandDiag = tracker.trackGeo(makeBeveledBox(0.50, 0.16, 0.12, 0.035, 0.015));
  const linenWrapBack = tracker.trackGeo(makeBeveledBox(0.99, 0.14, 1.0, 0.04, 0.018));
  // Lower cheek & jaw wrap (clears left side of 2D mouth cleanly!)
  addMesh(head, linenStripGeo, linenMat, 0.30, -0.18, 0.26, 0.04, 0.18, -0.06);
  // Subtle stained/worn edge strip
  addMesh(head, linenBandDiag, linenWearMat, 0.31, -0.08, 0.48, 0.06, 0.22, 0.16);
  // Snug temple/crown wrap
  addMesh(head, linenWrapBack, linenMat, 0.02, 0.26, -0.01, 0.04, 0, 0.06, 0.96, 0.88, 0.96);
  // Cheek diagonal crossing bridge over left brow
  addMesh(head, linenBandDiag, linenMat, 0.30, 0.14, 0.46, -0.04, 0.28, 0.24);
  // Loose tucked linen end behind left ear
  const tuckGeo = tracker.trackGeo(makeBeveledBox(0.14, 0.28, 0.05, 0.02, 0.01));
  addMesh(head, tuckGeo, linenMat, 0.44, 0.04, -0.34, 0.12, 0.35, -0.12);

  // Coupled linen brow overlay (moves at ~40% of exposed brow tension)
  const linenBrowOverlay = new THREE.Group();
  linenBrowOverlay.position.set(0.205, 0.23, 0.515);
  head.add(linenBrowOverlay);
  const linenBrowGeo = tracker.trackGeo(makeBeveledBox(0.32, 0.11, 0.09, 0.02, 0.01));
  addMesh(linenBrowOverlay, linenBrowGeo, linenMat, 0, 0, 0, 0, 0, 0.12);

  // Mouth vapor exhale anchor (positioned just in front of lips)
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.26, 0.58);
  head.add(mouthAnchor);

  const face: FaceRig = {
    ...eyes,
    exposedBrow,
    linenBrowOverlay,
    ...mouth,
    mouthAnchor,
  };

  // Arms & articulated hands
  const buildArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.32, 0.98, 0);
    torso.add(sh);
    addMesh(sh, geo.uArm, coatMat, 0, -0.32, 0, 0, 0, 0, 0.88, 1.0, 0.88);
    // Subtle shoulder seam cap
    addMesh(sh, geo.pauldron, coatDarkMat, 0, 0.08, 0, 0, 0, 0, 0.72, 0.32, 0.76);

    const el = new THREE.Group();
    el.position.set(0, -0.78, 0);
    sh.add(el);
    addMesh(el, geo.lArm, coatDarkMat, 0, -0.28, 0, 0, 0, 0, 0.82, 0.94, 0.82);

    // Coat sleeve cuff
    const cuffGeo = tracker.trackGeo(makeBeveledBox(0.76, 0.14, 0.76, 0.03, 0.015));
    addMesh(el, cuffGeo, collarMat, 0, -0.46, 0);

    const hand = buildArticulatedHand(el, tracker, skinMat, side, 0.96);
    return { sh, el, hand };
  };

  const rightArm = buildArm(-1);
  const leftArm = buildArm(1);

  // Left-wrist white bridal silk cuff + 4-segment soft trailing ribbon chain (secondary sway!)
  const silkCuffGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.3, 0.16, 14));
  addMesh(leftArm.hand.pivot, silkCuffGeo, silkMat, 0, 0.04, 0, 0, 0, 0, 1.0, 1.0, 0.9);
  const silkKnotGeo = tracker.trackGeo(makeBeveledBox(0.12, 0.12, 0.1, 0.035, 0.012));
  addMesh(leftArm.hand.pivot, silkKnotGeo, silkMat, 0.24, 0.04, 0.08);

  const silkSegs: THREE.Group[] = [];
  let silkParent: THREE.Object3D = leftArm.hand.pivot;
  const segLen = 0.2;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(i === 0 ? 0.25 : 0, i === 0 ? -0.02 : -segLen, i === 0 ? 0.07 : 0);
    const w = 0.11 - i * 0.018;
    const g = tracker.trackGeo(makeBeveledBox(w, segLen, 0.012, 0.005, 0.003));
    addMesh(seg, g, silkMat, 0, -segLen * 0.5, 0, 0, 0, 0, 1, 1, 1, false);
    silkParent.add(seg);
    silkSegs.push(seg);
    silkParent = seg;
  }

  // Right-hand chalk stub (toggled during glass-writing beats)
  const chalkStub = new THREE.Group();
  chalkStub.position.set(0.02, -0.36, 0.18);
  chalkStub.rotation.set(Math.PI * 0.38, 0, 0);
  const chalkGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.26, 10));
  addMesh(chalkStub, chalkGeo, chalkMat, 0, 0, 0, 0, 0, 0, 1, 1, 1, false);
  rightArm.hand.pivot.add(chalkStub);

  // Brass pocket watch (held in left hand during check beat)
  const pocketWatch = new THREE.Group();
  pocketWatch.position.set(-0.04, -0.3, 0.14);
  pocketWatch.rotation.set(-0.55, 0, 0);
  pocketWatch.visible = false;
  const caseGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 22));
  const dialGeo = tracker.trackGeo(new THREE.CircleGeometry(0.185, 22));
  const lidGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.215, 0.215, 0.03, 22));
  addMesh(pocketWatch, caseGeo, brassMat, 0, 0, 0, 0, 0, 0, 1, 1, 1, false);
  addMesh(pocketWatch, dialGeo, watchDialMat, 0, 0.038, 0, -Math.PI / 2, 0, 0, 1, 1, 1, false);
  const watchLidPivot = new THREE.Group();
  watchLidPivot.position.set(0, 0.04, -0.21);
  addMesh(watchLidPivot, lidGeo, brassMat, 0, 0, 0.21, 0, 0, 0, 1, 1, 1, false);
  pocketWatch.add(watchLidPivot);
  leftArm.hand.pivot.add(pocketWatch);

  // Legs & matte leather boots
  const buildLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.48, 0.2, 0);
    bodyPivot.add(hip);
    addMesh(hip, geo.uLeg, trouserMat, 0, -0.44, 0, 0, 0, 0, 0.92, 1.0, 0.92);

    const knee = new THREE.Group();
    knee.position.set(0, -0.92, 0);
    hip.add(knee);
    addMesh(knee, geo.lLeg, trouserMat, 0, -0.42, 0, 0, 0, 0, 0.88, 0.98, 0.88);
    addMesh(knee, geo.foot, bootMat, 0, -1.04, 0.14, 0, 0, 0, 0.9, 0.98, 0.95);
    return { hip, knee };
  };

  const rightLeg = buildLeg(-1);
  const leftLeg = buildLeg(1);

  return {
    id: 'victor_day1',
    root,
    scaleFactor,
    bodyPivot,
    torso,
    neckPivot,
    headPivot,
    head,
    rShoulder: rightArm.sh,
    rElbow: rightArm.el,
    rHand: rightArm.hand,
    lShoulder: leftArm.sh,
    lElbow: leftArm.el,
    lHand: leftArm.hand,
    rHip: rightLeg.hip,
    rKnee: rightLeg.knee,
    lHip: leftLeg.hip,
    lKnee: leftLeg.knee,
    coatFlaps,
    silkSegs,
    face,
    robloxFace,
    chalkStub,
    pocketWatch,
    watchLidPivot,
    dispose: () => { robloxFace.dispose(); tracker.dispose(); },
  };
}

/**
 * Boris — Older Latverian Smith & Caretaker (Brand-new NpcRig, NOT a HeroId).
 * Bulkier, slightly stooped silhouette (~1.76 m tall at scaleFactor 0.39).
 */
export function buildBorisDay1Rig(geo: SharedGeometries): BorisDay1Rig {
  const tracker = makeTracker();
  const scaleFactor = 0.39;

  const coatMat = tracker.mat({ color: '#3b352d', roughness: 0.94, metalness: 0.02 });
  const coatDarkMat = tracker.mat({ color: '#2b2620', roughness: 0.95, metalness: 0.02 });
  const shearlingMat = tracker.mat({ color: '#9c9588', roughness: 0.97, metalness: 0.0 });
  const apronMat = tracker.mat({ color: '#2a1f18', roughness: 0.84, metalness: 0.04 });
  const gloveMat = tracker.mat({ color: '#251d17', roughness: 0.78, metalness: 0.04 });
  const bootMat = tracker.mat({ color: '#1b1511', roughness: 0.65, metalness: 0.05 });
  const brassMat = tracker.mat({ color: '#91743c', roughness: 0.44, metalness: 0.78 });
  const skinMat = tracker.mat({ color: '#cfa081', roughness: 0.78, metalness: 0.0 });
  const grayHairMat = tracker.mat({ color: '#787773', roughness: 0.9, metalness: 0.0 });
  const grayBeardMat = tracker.mat({ color: '#8d8c86', roughness: 0.92, metalness: 0.0 });

  const root = new THREE.Group();
  root.scale.setScalar(scaleFactor);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 2.2, 0);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.88, 0);
  bodyPivot.add(torso);

  // Heavy sheepskin greatcoat
  addMesh(torso, geo.uTorso, coatMat, 0, 0.6, 0, 0, 0, 0, 1.15, 1.02, 1.16);
  addMesh(torso, geo.lTorso, coatDarkMat, 0, -0.05, 0, 0, 0, 0, 1.14, 1.04, 1.14);

  // Thick shearling collar
  const shearGeo = tracker.trackGeo(new THREE.TorusGeometry(0.68, 0.22, 10, 20));
  addMesh(torso, shearGeo, shearlingMat, 0, 1.24, -0.04, Math.PI / 2 - 0.14, 0, 0, 1.16, 0.85, 0.8);

  // Blacksmith leather apron straps & belt
  const strapGeo = tracker.trackGeo(makeBeveledBox(0.24, 1.26, 0.08, 0.02, 0.01));
  addMesh(torso, strapGeo, apronMat, -0.45, 0.56, 0.58);
  addMesh(torso, strapGeo, apronMat, 0.45, 0.56, 0.58);
  addMesh(torso, geo.belt, apronMat, 0, -0.18, 0, 0, 0, 0, 1.12, 1.05, 1.14);
  addMesh(torso, geo.buckle, brassMat, 0, -0.18, 0.64, 0, 0, 0, 0.85, 0.85, 0.7);

  // Articulated heavy coat flaps
  const coatFlaps = buildCoatFlaps(torso, tracker, coatMat, coatDarkMat, 1.12, 1.38);

  // Neck & Head
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.2, 0.06);
  torso.add(neckPivot);
  const neckGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.33, 0.36, 14));
  addMesh(neckPivot, neckGeo, skinMat, 0, 0.14, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.24, 0.02);
  neckPivot.add(headPivot);

  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  headPivot.add(head);

  // Wider weathered face
  addMesh(head, geo.headCore, skinMat, 0, 0, 0, 0, 0, 0, 1.02, 0.98, 1.0);
  const earGeo = tracker.trackGeo(makeBeveledBox(0.11, 0.26, 0.16, 0.04, 0.015));
  addMesh(head, earGeo, skinMat, -0.55, -0.02, -0.02);
  addMesh(head, earGeo, skinMat, 0.55, -0.02, -0.02);

  // Receding weathered silver-gray smith hair (layered animeHair!)
  buildAnimeHair(head, tracker, 'boris', 1.02, 0.98, 1.0);

  const eyes = buildNaturalEyePair(head, tracker, '#4e554d', skinMat, 0.06, 0.51);
  const exposedBrow = new THREE.Group();
  exposedBrow.position.set(-0.21, 0.22, 0.54);
  head.add(exposedBrow);
  const otherBrow = new THREE.Group();
  otherBrow.position.set(0.21, 0.22, 0.54);
  head.add(otherBrow);
  const borisMouth = buildArticulatedMouth(head, tracker, '#7b5247', -0.26, 0.54, 0.26);
  eyes.rEye.visible = false; eyes.lEye.visible = false;
  eyes.rUpperLid.visible = false; eyes.lUpperLid.visible = false;
  eyes.rLowerLid.visible = false; eyes.lLowerLid.visible = false;
  borisMouth.upperLip.visible = false; borisMouth.lowerLip.visible = false; borisMouth.mouthCavity.visible = false;

  // Crisp 2D anime-Roblox face WITH neatly painted graying mustache & beard (ZERO lip clipping!)
  const robloxFace = createRobloxFace(head, {
    skin: '#d9b99c',
    irisTop: '#3e3d35',
    irisBottom: '#6f6c5a',
    eyeAccent: '#a9a28c',
    browColor: '#6d6b66',
    browThickness: 18,
    blushAlpha: 0.0,
    eyeShape: 'sharp',
    gritLine: 0.65,
    eyeScale: 0.9,
    lashThickness: 12,
    lipTint: '#59332b',
    noseStyle: 'dot',
    beardColor: '#767570',
    mustacheColor: '#8d8b85',
  }, 1.02, 0.96, 0.518, -0.02);

  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.26, 0.62);
  head.add(mouthAnchor);

  const face: FaceRig = {
    ...eyes,
    exposedBrow,
    otherBrow,
    ...borisMouth,
    mouthAnchor,
  };

  // Arms & gloved hands
  const buildArm = (side: 1 | -1) => {
    const sh = new THREE.Group();
    sh.position.set(side * 1.48, 0.96, 0);
    torso.add(sh);
    addMesh(sh, geo.uArm, coatMat, 0, -0.32, 0, 0, 0, 0, 1.06, 0.98, 1.06);
    addMesh(sh, geo.pauldron, coatDarkMat, 0, 0.08, 0, 0, 0, 0, 0.88, 0.36, 0.92);

    const el = new THREE.Group();
    el.position.set(0, -0.76, 0);
    sh.add(el);
    addMesh(el, geo.lArm, coatDarkMat, 0, -0.28, 0, 0, 0, 0, 0.98, 0.94, 0.98);

    const hand = buildArticulatedHand(el, tracker, gloveMat, side, 1.08);
    return { sh, el, hand };
  };

  const rightArm = buildArm(-1);
  const leftArm = buildArm(1);

  // Detachable prop carry anchors (world/parent switching in day1Animator)
  const mugHandAnchor = new THREE.Object3D();
  mugHandAnchor.position.set(0, -0.22, 0.26);
  rightArm.hand.pivot.add(mugHandAnchor);

  const bundleAnchor = new THREE.Object3D();
  bundleAnchor.position.set(-0.22, -0.18, 0.5);
  leftArm.el.add(bundleAnchor);

  // Legs
  const buildLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.54, 0.2, 0);
    bodyPivot.add(hip);
    addMesh(hip, geo.uLeg, coatDarkMat, 0, -0.44, 0, 0, 0, 0, 1.04, 0.96, 1.04);

    const knee = new THREE.Group();
    knee.position.set(0, -0.9, 0);
    hip.add(knee);
    addMesh(knee, geo.lLeg, coatDarkMat, 0, -0.42, 0, 0, 0, 0, 0.98, 0.96, 0.98);
    addMesh(knee, geo.foot, bootMat, 0, -1.02, 0.14, 0, 0, 0, 1.02, 1.0, 1.02);
    return { hip, knee };
  };

  const rightLeg = buildLeg(-1);
  const leftLeg = buildLeg(1);

  return {
    id: 'boris_day1',
    root,
    scaleFactor,
    bodyPivot,
    torso,
    neckPivot,
    headPivot,
    head,
    rShoulder: rightArm.sh,
    rElbow: rightArm.el,
    rHand: rightArm.hand,
    lShoulder: leftArm.sh,
    lElbow: leftArm.el,
    lHand: leftArm.hand,
    rHip: rightLeg.hip,
    rKnee: rightLeg.knee,
    lHip: leftLeg.hip,
    lKnee: leftLeg.knee,
    coatFlaps,
    face,
    robloxFace,
    mugHandAnchor,
    bundleAnchor,
    dispose: () => { robloxFace.dispose(); tracker.dispose(); },
  };
}
