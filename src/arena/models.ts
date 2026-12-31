import * as THREE from 'three';
import type { HeroId, GearKey } from './roster';
import type { SharedGeometries } from './geometries';
import type { TextureBundle } from './textures';
import type { HeroPose } from './animator';

export interface HeroRig {
  id: HeroId;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  rShoulder: THREE.Group;
  rElbow: THREE.Group;
  rHand: THREE.Group;
  lShoulder: THREE.Group;
  lElbow: THREE.Group;
  lHand: THREE.Group;
  rHip: THREE.Group;
  rKnee: THREE.Group;
  lHip: THREE.Group;
  lKnee: THREE.Group;
  capePivot: THREE.Group;
  waldoLegs: THREE.Group[];
  rForeMesh?: THREE.Object3D;
  lForeMesh?: THREE.Object3D;
  stormbreaker?: THREE.Group;
  thorHelmet?: THREE.Group;
  capShield?: THREE.Group;
  capMjolnir?: THREE.Group;
  wolverineClaws: THREE.Group[];
  lokiDagger?: THREE.Group;
  orbitProps: THREE.Group[];
  translucentMats: THREE.MeshStandardMaterial[];
  emissiveMats: THREE.MeshStandardMaterial[];
  eyeGlowMats: THREE.MeshStandardMaterial[];
  applyPose: (pose: HeroPose, t: number, skill: number, st: number, gear: Record<GearKey, boolean>) => void;
  dispose: () => void;
}

export function buildHeroRig(
  id: HeroId,
  geo: SharedGeometries,
  tex: TextureBundle
): HeroRig {
  const localMats: THREE.Material[] = [];
  const translucentMats: THREE.MeshStandardMaterial[] = [];
  const emissiveMats: THREE.MeshStandardMaterial[] = [];
  const eyeGlowMats: THREE.MeshStandardMaterial[] = [];

  const mkMat = (opts: THREE.MeshStandardMaterialParameters & { trackOpacity?: boolean; trackEmissive?: boolean; isEye?: boolean }) => {
    const { trackOpacity, trackEmissive, isEye, ...rest } = opts;
    const m = new THREE.MeshStandardMaterial({
      roughness: rest.roughness ?? 0.55,
      metalness: rest.metalness ?? 0.1,
      ...rest,
    });
    if (rest.map && rest.color === undefined) m.color.set(0xffffff);
    if (trackOpacity || id === 'sue') {
      m.transparent = true;
      translucentMats.push(m);
    }
    if (trackEmissive) emissiveMats.push(m);
    if (isEye) eyeGlowMats.push(m);
    localMats.push(m);
    return m;
  };

  const mkPhys = (
    opts: THREE.MeshPhysicalMaterialParameters & {
      trackOpacity?: boolean;
      trackEmissive?: boolean;
      isEye?: boolean;
    }
  ) => {
    const { trackOpacity, trackEmissive, isEye, ...rest } = opts;
    const m = new THREE.MeshPhysicalMaterial(rest);
    if (rest.map && rest.color === undefined) m.color.set(0xffffff);
    if (trackOpacity || id === 'sue') {
      m.transparent = true;
      translucentMats.push(m);
    }
    if (trackEmissive) emissiveMats.push(m);
    if (isEye) eyeGlowMats.push(m);
    localMats.push(m);
    return m;
  };

  const addMesh = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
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
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.set(0, 0.9, 0);
  bodyPivot.add(torso);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0);
  torso.add(headPivot);

  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  headPivot.add(head);

  const rShoulder = new THREE.Group();
  rShoulder.position.set(-1.38, 0.42, 0);
  torso.add(rShoulder);
  const rElbow = new THREE.Group();
  rElbow.position.set(0, -0.78, 0);
  rShoulder.add(rElbow);
  const rHand = new THREE.Group();
  rHand.position.set(0, -0.94, 0);
  rElbow.add(rHand);

  const lShoulder = new THREE.Group();
  lShoulder.position.set(1.38, 0.42, 0);
  torso.add(lShoulder);
  const lElbow = new THREE.Group();
  lElbow.position.set(0, -0.78, 0);
  lShoulder.add(lElbow);
  const lHand = new THREE.Group();
  lHand.position.set(0, -0.94, 0);
  lElbow.add(lHand);

  const rHip = new THREE.Group();
  rHip.position.set(-0.48, -0.26, 0);
  bodyPivot.add(rHip);
  const rKnee = new THREE.Group();
  rKnee.position.set(0, -0.88, 0);
  rHip.add(rKnee);

  const lHip = new THREE.Group();
  lHip.position.set(0.48, -0.26, 0);
  bodyPivot.add(lHip);
  const lKnee = new THREE.Group();
  lKnee.position.set(0, -0.88, 0);
  lHip.add(lKnee);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.56, -0.52);
  torso.add(capePivot);

  const waldoLegs: THREE.Group[] = [];
  const wolverineClaws: THREE.Group[] = [];
  const orbitProps: THREE.Group[] = [];

  let stormbreaker: THREE.Group | undefined;
  let thorHelmet: THREE.Group | undefined;
  let capShield: THREE.Group | undefined;
  let capMjolnir: THREE.Group | undefined;
  let lokiDagger: THREE.Group | undefined;
  let rForeMesh: THREE.Object3D | undefined;
  let lForeMesh: THREE.Object3D | undefined;

  // Common shared palettes
  const darkMetal = mkMat({ color: '#1e242c', roughness: 0.32, metalness: 0.85 });
  const silverMetal = mkMat({ color: '#d4dde8', roughness: 0.2, metalness: 0.94, bumpMap: tex.steelBump, bumpScale: 0.025 });
  const goldMetal = mkMat({ color: '#eab308', roughness: 0.24, metalness: 0.92 });
  const leatherDark = mkMat({ color: '#2b1d14', roughness: 0.78, metalness: 0.05 });
  const skinTone = mkMat({ color: '#e6bfa0', roughness: 0.68, metalness: 0.0 });
  const darkVoid = mkMat({ color: '#050709', roughness: 0.9, metalness: 0.0 });

  // Helper to build standard R15 limbs quickly with hero-specific materials
  const buildLimbs = (opts: {
    uArmMat: THREE.Material;
    lArmMat: THREE.Material;
    handMat: THREE.Material;
    uLegMat: THREE.Material;
    lLegMat: THREE.Material;
    footMat: THREE.Material;
    pauldronMat?: THREE.Material;
    kneeMat?: THREE.Material;
    bulk?: number;
  }) => {
    const bk = opts.bulk ?? 1;
    rShoulder.position.x = -1.36 * Math.max(0.95, bk * 0.95);
    lShoulder.position.x = 1.36 * Math.max(0.95, bk * 0.95);
    rHip.position.x = -0.48 * Math.max(0.95, bk * 0.94);
    lHip.position.x = 0.48 * Math.max(0.95, bk * 0.94);

    if (opts.pauldronMat) {
      addMesh(rShoulder, geo.pauldron, opts.pauldronMat, -0.06, 0.16, 0, 0, 0, 0.12, bk, 1, bk);
      addMesh(lShoulder, geo.pauldron, opts.pauldronMat, 0.06, 0.16, 0, 0, 0, -0.12, bk, 1, bk);
    }
    addMesh(rShoulder, geo.uArm, opts.uArmMat, 0, -0.34, 0, 0, 0, 0, bk, 1, bk);
    addMesh(lShoulder, geo.uArm, opts.uArmMat, 0, -0.34, 0, 0, 0, 0, bk, 1, bk);
    rForeMesh = addMesh(rElbow, geo.lArm, opts.lArmMat, 0, -0.42, 0, 0, 0, 0, bk, 1, bk);
    lForeMesh = addMesh(lElbow, geo.lArm, opts.lArmMat, 0, -0.42, 0, 0, 0, 0, bk, 1, bk);
    addMesh(rHand, geo.hand, opts.handMat, 0, 0, 0, 0, 0, 0, bk * 1.02, 1, bk * 1.02);
    addMesh(lHand, geo.hand, opts.handMat, 0, 0, 0, 0, 0, 0, bk * 1.02, 1, bk * 1.02);

    addMesh(rHip, geo.uLeg, opts.uLegMat, 0, -0.44, 0, 0, 0, 0, bk, 1, bk);
    addMesh(lHip, geo.uLeg, opts.uLegMat, 0, -0.44, 0, 0, 0, 0, bk, 1, bk);
    if (opts.kneeMat) {
      addMesh(rKnee, geo.knee, opts.kneeMat, 0, 0.02, 0.42 * bk, 0, 0, 0, bk, 1, 1);
      addMesh(lKnee, geo.knee, opts.kneeMat, 0, 0.02, 0.42 * bk, 0, 0, 0, bk, 1, 1);
    }
    addMesh(rKnee, geo.lLeg, opts.lLegMat, 0, -0.44, 0, 0, 0, 0, bk, 1, bk);
    addMesh(lKnee, geo.lLeg, opts.lLegMat, 0, -0.44, 0, 0, 0, 0, bk, 1, bk);
    addMesh(rKnee, geo.foot, opts.footMat, 0, -0.96, 0.12, 0, 0, 0, bk, 1, bk);
    addMesh(lKnee, geo.foot, opts.footMat, 0, -0.96, 0.12, 0, 0, 0, bk, 1, bk);
  };

  // =====================================================================
  // 1. DOCTOR DOOM — Lord of Latveria (Restored Original Design!)
  // =====================================================================
  if (id === 'doom') {
    const clothDark = mkMat({ color: '#0f301e', map: tex.doomCloth, roughness: 0.85, metalness: 0.04, side: THREE.DoubleSide });
    const clothMain = mkMat({ color: '#1b5033', map: tex.doomCloth, roughness: 0.82, metalness: 0.05, side: THREE.DoubleSide });
    const armorMid = mkMat({ color: '#9aa6b5', map: tex.doomSteel, bumpMap: tex.steelBump, bumpScale: 0.03, roughness: 0.26, metalness: 0.88 });
    const armorHi = mkMat({ color: '#cbd5e1', map: tex.doomSteel, bumpMap: tex.steelBump, bumpScale: 0.025, roughness: 0.2, metalness: 0.94 });
    const silverTrim = mkMat({ color: '#dce4ec', roughness: 0.18, metalness: 0.95 });
    const chainMat = mkMat({ color: '#8f9aa8', roughness: 0.28, metalness: 0.92 });
    const beltMat = mkMat({ color: '#221812', roughness: 0.82, metalness: 0.04 });
    const headDark = mkMat({ color: '#090c0f', roughness: 0.92, metalness: 0.0 });
    const eyeVoidMat = mkMat({ color: '#040608', roughness: 0.95, metalness: 0.0 });
    const ventMat = mkMat({ color: '#242c35', roughness: 0.45, metalness: 0.72 });
    const armbandWhite = mkMat({ color: '#ece8df', roughness: 0.72, metalness: 0.02 });
    const eyeGreen = mkMat({ color: '#5effae', emissive: '#14ff86', emissiveIntensity: 3.1, roughness: 0.18, isEye: true, trackEmissive: true });

    addMesh(bodyPivot, geo.lTorso, clothDark);
    addMesh(bodyPivot, geo.belt, beltMat, 0, 0.18, 0);
    addMesh(bodyPivot, geo.buckle, silverTrim, 0, 0.18, 0.56);
    addMesh(bodyPivot, geo.tabard, clothMain, 0, -0.48, 0.52, -0.08);
    addMesh(bodyPivot, geo.tabard, clothDark, 0, -0.48, -0.52, 0.08);
    addMesh(torso, geo.uTorso, armorMid);
    addMesh(torso, geo.chestPlate, armorHi, 0, 0.14, 0.44);
    addMesh(torso, geo.mantle, clothMain, 0, 0.54, 0);
    // Original silver clasps (NOT gold!)
    addMesh(torso, geo.clasp, silverTrim, -0.62, 0.44, 0.55, Math.PI / 2);
    addMesh(torso, geo.clasp, silverTrim, 0.62, 0.44, 0.55, Math.PI / 2);
    for (let i = -3; i <= 3; i++) {
      addMesh(torso, geo.disc, chainMat, i * 0.14, 0.36 - Math.cos(i * 0.42) * 0.08, 0.56, Math.PI / 2, i * 0.15, 0, 0.35, 0.4, 0.35);
    }
    addMesh(capePivot, geo.cape, clothMain, 0, 0.0, -0.02);

    // Original sharp faceted Doom mask & cowl hood!
    addMesh(head, geo.headCore, headDark);
    addMesh(head, geo.doomMask, armorHi, 0, 0.02, 0.02);
    addMesh(head, geo.eyeBar, eyeVoidMat, 0, 0.12, 0.53, 0, 0, 0, 3.6, 2.2, 1.1);
    addMesh(head, geo.eyeBar, eyeGreen, -0.20, 0.12, 0.58, 0, 0, -0.10, 1.05, 1.25, 1.0);
    addMesh(head, geo.eyeBar, eyeGreen, 0.20, 0.12, 0.58, 0, 0, 0.10, 1.05, 1.25, 1.0);
    for (const vx of [-0.21, -0.07, 0.07, 0.21]) {
      addMesh(head, geo.eyeBar, ventMat, vx, -0.28, 0.52, 0, 0, 0, 0.26, 2.5, 0.8);
    }
    addMesh(head, geo.doomHood, clothMain, 0, -0.01, 0.08, 0.03, 0, 0, 1.04, 1.05, 1.1);

    buildLimbs({
      uArmMat: clothMain,
      lArmMat: armorMid,
      handMat: armorHi,
      uLegMat: clothDark,
      lLegMat: armorMid,
      footMat: ventMat,
      pauldronMat: armorMid,
      kneeMat: silverTrim,
    });
    // Signature original white cloth armband on left upper arm (side === 1)!
    addMesh(lShoulder, geo.armband, armbandWhite, 0, -0.52, 0);
  }

  // =====================================================================
  // 2. THOR — REDO (Avengers: Doomsday Nordic Plate + Winged Helm + Stormbreaker!)
  // =====================================================================
  else if (id === 'thor') {
    const plate = mkMat({ map: tex.thorArmor, bumpMap: tex.steelBump, bumpScale: 0.025, roughness: 0.32, metalness: 0.76 });
    const chain = mkMat({ map: tex.thorChain, roughness: 0.35, metalness: 0.88 });
    const capeRed = mkMat({ color: '#7f1d1d', roughness: 0.84, metalness: 0.05 });
    const blonde = mkMat({ color: '#c89b54', roughness: 0.74, metalness: 0.08 });
    const beardMat = mkMat({ color: '#a87d3e', roughness: 0.82, metalness: 0.05 });
    const furTrim = mkMat({ color: '#2e221b', roughness: 0.92, metalness: 0.0 });
    const eyeLightning = mkMat({ color: '#e0f2fe', emissive: '#38bdf8', emissiveIntensity: 2.8, isEye: true, trackEmissive: true });
    const odinDiscGlow = mkMat({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 1.5, trackEmissive: true });
    const goldRune = mkMat({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.92, trackEmissive: true });

    // Lower torso + leather war skirt with engraved plates
    addMesh(bodyPivot, geo.lTorso, plate, 0, 0, 0, 0, 0, 0, 1.06, 1, 1.04);
    addMesh(bodyPivot, geo.belt, leatherDark, 0, 0.18, 0, 0, 0, 0, 1.05, 1.15, 1.05);
    addMesh(bodyPivot, geo.buckle, goldMetal, 0, 0.18, 0.59, 0, 0, 0, 1.15, 1.1, 1.1);
    for (const sx of [-0.55, 0, 0.55]) {
      addMesh(bodyPivot, geo.tabard, plate, sx, -0.34, 0.52, -0.05, 0, 0, 0.58, 0.52, 1.1);
    }

    // Heroic broad upper armor with etched chevron plate
    addMesh(torso, geo.uTorso, plate, 0, 0, 0, 0, 0, 0, 1.08, 1.04, 1.08);
    addMesh(torso, geo.chestPlate, darkMetal, 0, 0.12, 0.48, 0, 0, 0, 1.04, 0.95, 1.0);

    // 4 primary + 2 lower iconic circular glowing Odinforce chest discs!
    for (const [dx, dy, sc] of [
      [-0.52, 0.34, 1.18],
      [0.52, 0.34, 1.18],
      [-0.42, -0.08, 1.02],
      [0.42, -0.08, 1.02],
      [-0.34, -0.44, 0.85],
      [0.34, -0.44, 0.85],
    ]) {
      addMesh(torso, geo.disc, odinDiscGlow, dx, dy, 0.56, Math.PI / 2, 0, 0, sc * 1.12, 0.8, sc * 1.12);
      addMesh(torso, geo.disc, goldRune, dx, dy, 0.6, Math.PI / 2, 0, 0, sc * 0.92, 0.9, sc * 0.92);
      addMesh(torso, geo.disc, silverMetal, dx, dy, 0.62, Math.PI / 2, 0, 0, sc * 0.65, 1.0, sc * 0.65);
    }
    // Crossed golden harness straps connecting upper discs
    addMesh(torso, geo.eyeBar, goldMetal, 0, 0.34, 0.58, 0, 0, 0, 4.4, 0.9, 0.8);
    addMesh(torso, geo.eyeBar, leatherDark, 0, 0.12, 0.56, 0, 0, 0.72, 4.2, 0.95, 0.6);
    addMesh(torso, geo.eyeBar, leatherDark, 0, 0.12, 0.56, 0, 0, -0.72, 4.2, 0.95, 0.6);

    // Crimson fur-lined Nordic mantle & sweeping cape
    addMesh(torso, geo.mantle, furTrim, 0, 0.58, -0.04, 0, 0, 0, 1.08, 1.15, 1.1);
    addMesh(capePivot, geo.cape, capeRed, 0, 0, 0, 0, 0, 0, 1.12, 1.08, 1);

    // Sculpted head + flowing golden hair + Nordic beard
    addMesh(head, geo.headCore, skinTone);
    addMesh(head, geo.hairCap, blonde, 0, 0.3, -0.06, 0, 0, 0, 1.06, 0.72, 1.06);
    addMesh(head, geo.hairFlow, blonde, 0, 0.38, -0.48, 0.12, 0, 0, 1.14, 1.18, 1.0);
    // Trimmed beard + mustache framing jaw
    addMesh(head, geo.chestPlate, beardMat, 0, -0.34, 0.34, 0.18, 0, 0, 0.62, 0.42, 1.65);
    addMesh(head, geo.eyeBar, beardMat, 0, -0.14, 0.55, 0, 0, 0, 1.8, 0.9, 0.9);
    // Glowing Odinforce lightning eyes!
    addMesh(head, geo.eyeBar, eyeLightning, -0.2, 0.1, 0.56, 0, 0, -0.06, 1.1, 1.2, 1.0);
    addMesh(head, geo.eyeBar, eyeLightning, 0.2, 0.1, 0.56, 0, 0, 0.06, 1.1, 1.2, 1.0);

    // Toggleable Open-Face Winged Nordic Battle Helmet (leaves blazing eyes & beard clear!)
    thorHelmet = new THREE.Group();
    addMesh(thorHelmet, geo.hairCap, silverMetal, 0, 0.36, -0.03, -0.08, 0, 0, 1.08, 0.66, 1.08);
    addMesh(thorHelmet, geo.eyeBar, goldMetal, 0, 0.28, 0.52, 0, 0, 0, 4.4, 0.9, 1.2);
    addMesh(thorHelmet, geo.tiaraPeak, goldMetal, 0, 0.54, 0.52, -0.2, 0, 0, 0.72, 0.72, 0.42);
    addMesh(thorHelmet, geo.eyeBar, silverMetal, -0.5, 0.02, 0.3, 0, 0.45, 0, 0.55, 3.8, 1.6);
    addMesh(thorHelmet, geo.eyeBar, silverMetal, 0.5, 0.02, 0.3, 0, -0.45, 0, 0.55, 3.8, 1.6);
    addMesh(thorHelmet, geo.wingFin, silverMetal, -0.66, 0.42, -0.04, 0.15, 0.25, 0.32, 1.45, 1.5, 1.3);
    addMesh(thorHelmet, geo.wingFin, silverMetal, 0.66, 0.42, -0.04, 0.15, -0.25, -0.32, -1.45, 1.5, 1.3);
    head.add(thorHelmet);

    buildLimbs({
      uArmMat: chain,
      lArmMat: plate,
      handMat: leatherDark,
      uLegMat: plate,
      lLegMat: chain,
      footMat: goldMetal,
      pauldronMat: silverMetal,
      kneeMat: goldMetal,
      bulk: 1.08,
    });

    // Carved Stormbreaker!
    stormbreaker = new THREE.Group();
    stormbreaker.position.set(-0.08, -0.02, 0.26);
    stormbreaker.rotation.set(1.12, 0.0, 0.22);
    const wood = mkMat({ color: '#5c3c22', roughness: 0.88, metalness: 0.04 });
    const uruMetal = mkMat({ color: '#b4c2d1', roughness: 0.22, metalness: 0.94, bumpMap: tex.steelBump, bumpScale: 0.03 });
    addMesh(stormbreaker, geo.axeHandle, wood, 0, 0, 0);
    addMesh(stormbreaker, geo.axeHead, uruMetal, 0, 2.25, 0, 0, 0, 0, 1.15, 1.15, 1.35);
    addMesh(stormbreaker, geo.axeBlade, uruMetal, 0, 2.25, 0.56, 0, 0, 0, 1.1, 1.25, 1.2);
    // Glowing blue sharpened edge
    addMesh(stormbreaker, geo.eyeBar, eyeLightning, 0, 2.25, 1.02, 0, 0, 0, 0.3, 14.0, 1.2);
    // Hammer back counterweight
    addMesh(stormbreaker, geo.mjHead, uruMetal, 0, 2.25, -0.48, 0, 0, 0, 0.9, 0.85, 0.65);
    rHand.add(stormbreaker);
  }

  // =====================================================================
  // 3. CAPTAIN AMERICA — REDO (Endgame Scale-Mail + 3D Star + Winged Helm + Shield + Mjolnir!)
  // =====================================================================
  else if (id === 'cap') {
    const scaleMail = mkMat({
      map: tex.capScale,
      bumpMap: tex.capScaleBump,
      bumpScale: 0.04,
      roughness: 0.36,
      metalness: 0.62,
    });
    const capNavy = mkMat({ color: '#142f61', roughness: 0.68, metalness: 0.14 });
    const capRed = mkMat({ color: '#a81c28', roughness: 0.62, metalness: 0.1 });
    const capWhite = mkMat({ color: '#eef2f6', roughness: 0.52, metalness: 0.15 });
    const strapBrown = mkMat({ color: '#4d311d', roughness: 0.78, metalness: 0.08 });
    const shieldMat = mkPhys({ map: tex.capShield, roughness: 0.18, metalness: 0.88, clearcoat: 0.9, clearcoatRoughness: 0.12 });

    // Lower torso with iconic vertical Red/White tactical stripes!
    addMesh(bodyPivot, geo.lTorso, capNavy);
    for (let i = -2; i <= 2; i++) {
      const m = Math.abs(i) % 2 === 0 ? capRed : capWhite;
      addMesh(bodyPivot, geo.eyeBar, m, i * 0.31, -0.02, 0.49, 0, 0, 0, 1.32, 6.4, 1.0);
      addMesh(bodyPivot, geo.eyeBar, m, i * 0.31, -0.02, -0.49, 0, 0, 0, 1.32, 6.4, 1.0);
    }
    // Tactical utility belt + 6 sculpted pouches + silver buckle
    addMesh(bodyPivot, geo.belt, strapBrown, 0, 0.18, 0, 0, 0, 0, 1.04, 1.15, 1.04);
    addMesh(bodyPivot, geo.buckle, silverMetal, 0, 0.18, 0.57, 0, 0, 0, 0.95, 0.95, 1.0);
    for (const px of [-0.88, -0.52, 0.52, 0.88]) {
      addMesh(bodyPivot, geo.pouch, strapBrown, px, 0.16, 0.55);
    }
    addMesh(bodyPivot, geo.pouch, strapBrown, -0.5, 0.16, -0.55);
    addMesh(bodyPivot, geo.pouch, strapBrown, 0.5, 0.16, -0.55);

    // Interlocking Scale-Mail Chest + Harness Straps + 3D Extruded Star!
    addMesh(torso, geo.uTorso, scaleMail, 0, 0, 0, 0, 0, 0, 1.02, 1.02, 1.02);
    addMesh(torso, geo.chestPlate, scaleMail, 0, 0.1, 0.46, 0, 0, 0, 0.98, 0.92, 0.95);
    addMesh(torso, geo.star3D, capWhite, 0, 0.14, 0.57, 0, 0, 0, 1.02, 1.02, 1.1);
    // Back star too!
    addMesh(torso, geo.star3D, capWhite, 0, 0.14, -0.53, 0, Math.PI, 0, 0.85, 0.85, 0.9);
    // Brown leather shoulder harness straps
    addMesh(torso, geo.eyeBar, strapBrown, -0.56, 0.12, 0.52, 0, 0, 0.12, 0.72, 13.0, 1.2);
    addMesh(torso, geo.eyeBar, strapBrown, 0.56, 0.12, 0.52, 0, 0, -0.12, 0.72, 13.0, 1.2);
    addMesh(torso, geo.eyeBar, strapBrown, -0.56, 0.12, -0.49, 0, 0, -0.12, 0.72, 13.0, 1.2);
    addMesh(torso, geo.eyeBar, strapBrown, 0.56, 0.12, -0.49, 0, 0, 0.12, 0.72, 13.0, 1.2);
    // Red shoulder trim chevrons
    addMesh(torso, geo.mantle, capRed, 0, 0.54, 0, 0, 0, 0, 0.88, 0.45, 0.88);

    // Crisp Flat-Top Chamfered Tactical Combat Helmet (NOT round!) with 3D "A" & Ear Wings!
    addMesh(head, geo.headCore, skinTone, 0, -0.04, 0.02, 0, 0, 0, 0.94, 0.94, 0.94);
    addMesh(head, geo.capHelmet, capNavy, 0, 0.06, -0.01, 0, 0, 0, 1.01, 1.0, 1.01);
    // Crisp flat sculpted "A" emblem mounted flush on the sloped forehead plate
    addMesh(head, geo.letterA, capWhite, 0, 0.37, 0.505, -0.34, 0, 0, 0.92, 0.92, 0.95);
    // Subtle raised navy brow trim
    addMesh(head, geo.eyeBar, capNavy, 0, 0.20, 0.54, 0, 0, 0, 4.1, 0.85, 0.9);
    // Chin strap framing crisp square jawline
    addMesh(head, geo.eyeBar, strapBrown, -0.45, -0.25, 0.34, 0, 0.38, -0.14, 0.44, 4.7, 1.15);
    addMesh(head, geo.eyeBar, strapBrown, 0.45, -0.25, 0.34, 0, -0.38, 0.14, 0.44, 4.7, 1.15);
    addMesh(head, geo.eyeBar, strapBrown, 0, -0.47, 0.45, 0.18, 0, 0, 3.0, 0.95, 1.1);
    // Crisp sculpted 3D dimensional ear wings mounted flush to flat helmet sides!
    addMesh(head, geo.wingFin, capWhite, -0.60, 0.16, 0.02, 0.06, 0.18, 0.16, 1.1, 1.08, 1.02);
    addMesh(head, geo.wingFin, capWhite, 0.60, 0.16, 0.02, 0.06, -0.18, -0.16, -1.1, 1.08, 1.02);
    // Determined crisp glowing eyes clearly visible below sharp brow edge
    const capEye = mkMat({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 1.45, isEye: true, trackEmissive: true });
    addMesh(head, geo.eyeBar, capEye, -0.19, 0.03, 0.525, 0, 0, -0.05, 1.0, 1.1, 0.85);
    addMesh(head, geo.eyeBar, capEye, 0.19, 0.03, 0.525, 0, 0, 0.05, 1.0, 1.1, 0.85);

    buildLimbs({
      uArmMat: scaleMail,
      lArmMat: capRed,
      handMat: strapBrown,
      uLegMat: capNavy,
      lLegMat: capRed,
      footMat: strapBrown,
      pauldronMat: capNavy,
      kneeMat: darkMetal,
      bulk: 1.02,
    });
    // White arm cuffs & leather straps on gauntlets
    addMesh(rElbow, geo.belt, strapBrown, 0, -0.06, 0, 0, 0, 0, 0.48, 0.65, 0.88);
    addMesh(lElbow, geo.belt, strapBrown, 0, -0.06, 0, 0, 0, 0, 0.48, 0.65, 0.88);

    // Toggleable Vibranium Shield!
    capShield = new THREE.Group();
    capShield.position.set(0.32, 0.24, 0.26);
    capShield.rotation.set(0.18, Math.PI / 2, 0.0);
    addMesh(capShield, geo.shieldDisc, shieldMat);
    // Rear leather arm straps
    addMesh(capShield, geo.eyeBar, strapBrown, -0.25, 0, -0.12, 0, 0, 0, 0.7, 9.0, 0.7);
    addMesh(capShield, geo.eyeBar, strapBrown, 0.25, 0, -0.12, 0, 0, 0, 0.7, 9.0, 0.7);
    lHand.add(capShield);

    // Toggleable Mjolnir!
    capMjolnir = new THREE.Group();
    capMjolnir.position.set(0, -0.08, 0.16);
    capMjolnir.rotation.set(-1.35, 0, 0);
    addMesh(capMjolnir, geo.mjHandle, leatherDark, 0, 0.18, 0);
    addMesh(capMjolnir, geo.mjHead, silverMetal, 0, 0.84, 0, 0, 0, 0, 1.15, 1.15, 1.18);
    addMesh(capMjolnir, geo.disc, silverMetal, 0, -0.36, 0, 0, 0, 0, 0.48, 0.8, 0.48);
    rHand.add(capMjolnir);
  }

  // =====================================================================
  // 4. SPIDER-MAN — REDO (Advanced Suit 2.0 + Expressive Lenses + 4 Iron-Spider Waldo Legs!)
  // =====================================================================
  else if (id === 'spidey') {
    const chestMat = mkMat({ map: tex.spideyTorso, roughness: 0.34, metalness: 0.18 });
    const backMat = mkMat({ map: tex.spideyBack, roughness: 0.34, metalness: 0.18 });
    const webMat = mkMat({ map: tex.spideyWeb, roughness: 0.42, metalness: 0.12 });
    const headWebMat = mkMat({ map: tex.spideyHead, roughness: 0.36, metalness: 0.15 });
    const cobaltMat = mkMat({ color: '#0d265e', roughness: 0.42, metalness: 0.18 });
    const carbonWhite = mkMat({ color: '#f8fafc', roughness: 0.3, metalness: 0.24 });
    const lensMat = mkPhys({ color: '#f8fafc', emissive: '#e0f2fe', emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.1, clearcoat: 1.0 });
    const waldoRed = mkPhys({ color: '#b91c1c', roughness: 0.22, metalness: 0.88, clearcoat: 0.8 });
    const waldoGold = mkPhys({ color: '#eab308', roughness: 0.18, metalness: 0.94, clearcoat: 0.9 });
    const waldoGlow = mkMat({ color: '#7dd3fc', emissive: '#38bdf8', emissiveIntensity: 2.0, trackEmissive: true });

    // Sleek athletic lower torso + red belt accent
    addMesh(bodyPivot, geo.lTorso, cobaltMat, 0, 0, 0, 0, 0, 0, 0.9, 0.96, 0.9);
    addMesh(bodyPivot, geo.belt, webMat, 0, 0.18, 0, 0, 0, 0, 0.92, 0.75, 0.92);

    // Tapered athletic torso with Giant Insomniac White Spider (FRONT & BACK!)
    addMesh(torso, geo.uTorso, cobaltMat, 0, 0, 0, 0, 0, 0, 0.94, 1.0, 0.92);
    addMesh(torso, geo.chestPlate, chestMat, 0, 0.02, 0.44, 0, 0, 0, 1.08, 1.38, 0.9);
    addMesh(torso, geo.chestPlate, backMat, 0, 0.02, -0.44, 0, Math.PI, 0, 1.08, 1.38, 0.9);

    // Sleek dorsal Spider-Pod housing the 4 Iron-Spider waldo legs
    addMesh(torso, geo.disc, waldoGold, 0, 0.15, -0.58, Math.PI / 2, 0, 0, 1.8, 1.4, 1.8);
    addMesh(torso, geo.disc, waldoRed, 0, 0.15, -0.62, Math.PI / 2, 0, 0, 1.35, 1.6, 1.35);

    // Sculpted athletic rounded Spider-Man head + crisp triangular expressive lenses!
    addMesh(head, geo.headRound, headWebMat, 0, 0.06, 0, 0, 0, 0, 0.96, 1.06, 1.02);
    for (const s of [-1, 1]) {
      // Sharp black outer bezel frame
      addMesh(head, geo.eyeTri, darkVoid, s * 0.21, 0.12, 0.5, 0.06, s * 0.28, s * 0.34, 1.18, 1.24, 0.95);
      // Expressive pearlescent white shutter lens
      addMesh(head, geo.eyeTri, lensMat, s * 0.21, 0.12, 0.53, 0.06, s * 0.28, s * 0.34, 0.88, 0.92, 0.95);
    }

    buildLimbs({
      uArmMat: webMat,
      lArmMat: cobaltMat,
      handMat: webMat,
      uLegMat: cobaltMat,
      lLegMat: webMat,
      footMat: webMat,
      bulk: 0.88,
    });
    // Advanced Suit 2.0 white knuckle patches & wrist web-shooters
    addMesh(rHand, geo.eyeBar, carbonWhite, 0, 0.08, 0.36, 0, 0, 0, 1.5, 1.4, 1.1);
    addMesh(lHand, geo.eyeBar, carbonWhite, 0, 0.08, 0.36, 0, 0, 0, 1.5, 1.4, 1.1);
    addMesh(rElbow, geo.disc, darkMetal, 0, -0.78, 0.28, Math.PI / 2, 0, 0, 0.68, 0.9, 0.68);
    addMesh(lElbow, geo.disc, darkMetal, 0, -0.78, 0.28, Math.PI / 2, 0, 0, 0.68, 0.9, 0.68);

    // 4 Articulated Gold-Crimson Iron-Spider Mechanical Waldo Legs!
    const configs = [
      { x: -0.34, y: 0.38, rz: 0.72, rx: -0.45 },
      { x: 0.34, y: 0.38, rz: -0.72, rx: -0.45 },
      { x: -0.36, y: 0.04, rz: 1.25, rx: -0.25 },
      { x: 0.36, y: 0.04, rz: -1.25, rx: -0.25 },
    ];
    configs.forEach((cfg) => {
      const leg = new THREE.Group();
      leg.position.set(cfg.x, cfg.y, -0.62);
      leg.userData = { baseRx: cfg.rx, baseRz: cfg.rz };

      addMesh(leg, geo.waldoJoint, waldoGold);
      const seg1 = new THREE.Group();
      seg1.position.set(0, 0, -0.05);
      seg1.rotation.set(-0.55, 0, 0);
      addMesh(seg1, geo.waldoSeg, waldoGold, 0, 0.72, 0);
      addMesh(seg1, geo.waldoJoint, waldoRed, 0, 1.48, 0, 0, 0, 0, 1.1, 1.1, 1.1);

      const seg2 = new THREE.Group();
      seg2.position.set(0, 1.48, 0);
      seg2.rotation.set(1.18, 0, 0);
      addMesh(seg2, geo.waldoSeg, waldoRed, 0, 0.7, 0, 0, 0, 0, 0.85, 1.08, 0.85);
      addMesh(seg2, geo.waldoJoint, waldoGold, 0, 1.45, 0, 0, 0, 0, 0.88, 0.88, 0.88);
      addMesh(seg2, geo.waldoTip, waldoGold, 0, 1.85, 0);
      addMesh(seg2, geo.waldoTip, waldoGlow, 0, 2.0, 0, 0, 0, 0, 0.45, 0.55, 0.45);

      seg1.add(seg2);
      leg.add(seg1);
      torso.add(leg);
      waldoLegs.push(leg);
    });
  }

  // =====================================================================
  // 5. LOKI — God of Stories
  // =====================================================================
  else if (id === 'loki') {
    const coat = mkMat({ map: tex.lokiCoat, roughness: 0.68, metalness: 0.14 });
    const hairBlk = mkMat({ color: '#111418', roughness: 0.7, metalness: 0.08 });
    const emeraldGlow = mkMat({ color: '#34d399', emissive: '#10b981', emissiveIntensity: 2.2, isEye: true, trackEmissive: true });

    addMesh(bodyPivot, geo.lTorso, coat, 0, 0, 0, 0, 0, 0, 0.94, 1, 0.94);
    addMesh(bodyPivot, geo.tabard, coat, 0, -0.56, 0.48, -0.08, 0, 0, 0.92, 1.05, 1);
    addMesh(bodyPivot, geo.tabard, coat, 0, -0.56, -0.48, 0.08, 0, 0, 0.96, 1.1, 1);
    addMesh(bodyPivot, geo.belt, goldMetal, 0, 0.18, 0, 0, 0, 0, 0.96, 1, 0.96);
    addMesh(bodyPivot, geo.buckle, emeraldGlow, 0, 0.18, 0.55, 0, 0, 0, 0.85, 0.85, 1);

    addMesh(torso, geo.uTorso, coat, 0, 0, 0, 0, 0, 0, 0.95, 1.02, 0.94);
    addMesh(torso, geo.chestPlate, goldMetal, 0, 0.2, 0.45, 0, 0, 0, 0.88, 0.56, 1);
    addMesh(torso, geo.mantle, goldMetal, 0, 0.56, 0, 0, 0, 0, 0.95, 0.92, 0.95);
    addMesh(torso, geo.clasp, goldMetal, -0.64, 0.44, 0.54, Math.PI / 2);
    addMesh(torso, geo.clasp, goldMetal, 0.64, 0.44, 0.54, Math.PI / 2);
    addMesh(capePivot, geo.cape, coat, 0, 0, 0, 0, 0, 0, 0.98, 1.08, 1);

    addMesh(head, geo.headCore, skinTone, 0, 0, 0, 0, 0, 0, 0.96, 1, 0.96);
    addMesh(head, geo.hairCap, hairBlk, 0, 0.35, -0.14, 0, 0, 0, 1.02, 0.68, 0.96);
    addMesh(head, geo.hairFlow, hairBlk, 0, 0.36, -0.52, 0.12, 0, 0, 1.0, 1.14, 1);
    // Crown tiara + soaring curved horns (clean forehead clearance — zero clipping!)
    addMesh(head, geo.mantle, goldMetal, 0, 0.36, 0.02, 0, 0, 0, 0.52, 0.34, 0.5);
    addMesh(head, geo.tiaraPeak, goldMetal, 0, 0.62, 0.54);
    addMesh(head, geo.horn, goldMetal, -0.34, 0.44, 0.40, 0, 0, 0, -1, 1, 1);
    addMesh(head, geo.horn, goldMetal, 0.34, 0.44, 0.40, 0, 0, 0, 1, 1, 1);
    addMesh(head, geo.eyeBar, emeraldGlow, -0.19, 0.1, 0.53);
    addMesh(head, geo.eyeBar, emeraldGlow, 0.19, 0.1, 0.53);

    buildLimbs({
      uArmMat: coat,
      lArmMat: coat,
      handMat: darkMetal,
      uLegMat: coat,
      lLegMat: darkMetal,
      footMat: darkMetal,
      pauldronMat: goldMetal,
      bulk: 0.94,
    });

    lokiDagger = new THREE.Group();
    lokiDagger.position.set(0, -0.06, 0.42);
    lokiDagger.rotation.set(-1.5, 0, 0);
    addMesh(lokiDagger, geo.dagger, emeraldGlow);
    addMesh(lokiDagger, geo.eyeBar, goldMetal, 0, -0.58, 0, 0, 0, 0, 1.6, 0.8, 1.2);
    rHand.add(lokiDagger);
  }

  // =====================================================================
  // 6. ANT-MAN — Cleanly Carved Pym Tech Suit + Glowing Visor + Canisters!
  // =====================================================================
  else if (id === 'antman') {
    const pymSuit = mkMat({ map: tex.antmanSuit, roughness: 0.48, metalness: 0.25 });
    const antRed = mkPhys({ color: '#b91c1c', roughness: 0.28, metalness: 0.42, clearcoat: 0.65 });
    const helmetSilver = mkPhys({ color: '#d4d8df', roughness: 0.18, metalness: 0.92, clearcoat: 0.8 });
    const visorRed = mkPhys({
      color: '#ff2e4c',
      emissive: '#ef4444',
      emissiveIntensity: 1.65,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
      isEye: true,
      trackEmissive: true,
    });
    const pymBlue = mkMat({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.4, trackEmissive: true });

    addMesh(bodyPivot, geo.lTorso, pymSuit, 0, 0, 0, 0, 0, 0, 0.96, 1, 0.96);
    addMesh(bodyPivot, geo.belt, antRed, 0, 0.18, 0, 0, 0, 0, 0.98, 1.15, 0.98);
    // Iconic dual waist Pym Particle canisters (Red shrink + Blue grow!)
    addMesh(bodyPivot, geo.disc, antRed, -0.78, 0.18, 0.56, 0, 0, Math.PI / 2, 0.68, 2.2, 0.68);
    addMesh(bodyPivot, geo.disc, pymBlue, 0.78, 0.18, 0.56, 0, 0, Math.PI / 2, 0.68, 2.2, 0.68);
    addMesh(bodyPivot, geo.buckle, silverMetal, 0, 0.18, 0.58, 0, 0, 0, 1.0, 0.95, 1.0);

    addMesh(torso, geo.uTorso, pymSuit, 0, 0, 0, 0, 0, 0, 0.98, 1.0, 0.96);
    // Glowing chest Pym Regulator Disc
    addMesh(torso, geo.disc, darkMetal, 0, 0.14, 0.5, Math.PI / 2, 0, 0, 1.25, 1.0, 1.25);
    addMesh(torso, geo.disc, visorRed, 0, 0.14, 0.54, Math.PI / 2, 0, 0, 0.82, 1.0, 0.82);
    // Dorsal backpack regulator unit
    addMesh(torso, geo.chestPlate, helmetSilver, 0, 0.08, -0.5, 0, 0, 0, 0.52, 0.85, 1.45);
    addMesh(torso, geo.disc, visorRed, -0.22, 0.25, -0.62, Math.PI / 2, 0, 0, 0.65, 1.0, 0.65);
    addMesh(torso, geo.disc, pymBlue, 0.22, 0.25, -0.62, Math.PI / 2, 0, 0, 0.65, 1.0, 0.65);

    // ICONIC Carved Silver/Crimson Ant-Man Helmet!
    addMesh(head, geo.headRound, helmetSilver, 0, 0.06, -0.02, 0, 0, 0, 1.0, 1.06, 1.06);
    // Top crimson racing crest ridge
    addMesh(head, geo.eyeBar, antRed, 0, 0.58, 0.06, 0.15, 0, 0, 1.25, 1.8, 10.5);
    // Sculpted side ear-antenna pods
    addMesh(head, geo.disc, darkMetal, -0.58, 0.06, 0.0, 0, 0, Math.PI / 2, 1.05, 1.2, 1.05);
    addMesh(head, geo.disc, darkMetal, 0.58, 0.06, 0.0, 0, 0, Math.PI / 2, 1.05, 1.2, 1.05);
    addMesh(head, geo.eyeBar, helmetSilver, -0.64, 0.12, 0.18, -0.3, 0, 0, 0.25, 0.45, 5.2);
    addMesh(head, geo.eyeBar, helmetSilver, 0.64, 0.12, 0.18, -0.3, 0, 0, 0.25, 0.45, 5.2);
    // Giant glowing red rounded visor lenses with dark bezel frames!
    addMesh(head, geo.eyeTri, darkVoid, -0.22, 0.12, 0.52, 0.06, 0.24, 0.12, 1.56, 1.72, 1.05);
    addMesh(head, geo.eyeTri, darkVoid, 0.22, 0.12, 0.52, 0.06, -0.24, -0.12, 1.56, 1.72, 1.05);
    addMesh(head, geo.eyeTri, visorRed, -0.22, 0.12, 0.56, 0.06, 0.24, 0.12, 1.32, 1.46, 1.05);
    addMesh(head, geo.eyeTri, visorRed, 0.22, 0.12, 0.56, 0.06, -0.24, -0.12, 1.32, 1.46, 1.05);
    // Lower chin respirator mandible guard
    addMesh(head, geo.chestPlate, darkMetal, 0, -0.24, 0.48, 0.22, 0, 0, 0.42, 0.34, 1.5);
    addMesh(head, geo.eyeBar, helmetSilver, -0.16, -0.22, 0.6, 0.22, 0.25, 0.2, 0.32, 1.8, 0.8);
    addMesh(head, geo.eyeBar, helmetSilver, 0.16, -0.22, 0.6, 0.22, -0.25, -0.2, 0.32, 1.8, 0.8);

    buildLimbs({
      uArmMat: pymSuit,
      lArmMat: antRed,
      handMat: darkMetal,
      uLegMat: pymSuit,
      lLegMat: antRed,
      footMat: darkMetal,
      kneeMat: helmetSilver,
      bulk: 0.94,
    });
    // Sleek snug shoulder caps (not oversized boxy blocks)
    addMesh(rShoulder, geo.pauldron, antRed, -0.04, 0.14, 0, 0, 0, 0.14, 0.82, 0.68, 0.84);
    addMesh(lShoulder, geo.pauldron, antRed, 0.04, 0.14, 0, 0, 0, -0.14, 0.82, 0.68, 0.84);
    // Wrist Pym Disc launchers!
    addMesh(rElbow, geo.disc, visorRed, -0.24, -0.78, 0.24, Math.PI / 2, 0, 0, 0.72, 1.1, 0.72);
    addMesh(lElbow, geo.disc, pymBlue, 0.24, -0.78, 0.24, Math.PI / 2, 0, 0, 0.72, 1.1, 0.72);
  }

  // =====================================================================
  // 7. MISTER FANTASTIC (Reed Richards) — F4
  // =====================================================================
  else if (id === 'reed') {
    const suit = mkMat({ map: tex.f4Suit, roughness: 0.42, metalness: 0.18 });
    const navy = mkMat({ color: '#14387a', roughness: 0.48, metalness: 0.16 });
    const whiteTrim = mkMat({ color: '#f1f5f9', roughness: 0.4, metalness: 0.18 });
    const darkHair = mkMat({ color: '#27272a', roughness: 0.78 });
    const silverHair = mkMat({ color: '#e2e8f0', roughness: 0.62 });
    const eyeGlow = mkMat({ color: '#93c5fd', emissive: '#3b82f6', emissiveIntensity: 1.4, isEye: true, trackEmissive: true });

    addMesh(bodyPivot, geo.lTorso, navy, 0, 0, 0, 0, 0, 0, 0.92, 1, 0.92);
    addMesh(bodyPivot, geo.belt, whiteTrim, 0, 0.18, 0, 0, 0, 0, 0.95, 0.9, 0.95);
    addMesh(bodyPivot, geo.buckle, eyeGlow, 0, 0.18, 0.54, 0, 0, 0, 0.75, 0.75, 0.9);
    addMesh(torso, geo.uTorso, suit, 0, 0, 0, 0, 0, 0, 0.94, 1.02, 0.92);
    addMesh(torso, geo.mantle, whiteTrim, 0, 0.56, 0, 0, 0, 0, 0.9, 0.62, 0.9);

    addMesh(head, geo.headCore, skinTone, 0, 0, 0, 0, 0, 0, 0.94, 1.02, 0.96);
    addMesh(head, geo.hairCap, darkHair, 0, 0.42, -0.05, -0.06, 0, 0, 0.98, 0.56, 1.02);
    // Iconic silver temple streaks!
    addMesh(head, geo.eyeBar, silverHair, -0.51, 0.2, 0.12, 0, Math.PI / 2, 0, 2.2, 1.8, 1.1);
    addMesh(head, geo.eyeBar, silverHair, 0.51, 0.2, 0.12, 0, Math.PI / 2, 0, 2.2, 1.8, 1.1);
    addMesh(head, geo.eyeBar, darkHair, -0.2, 0.2, 0.52, 0, 0, -0.08, 1.15, 0.4, 0.8);
    addMesh(head, geo.eyeBar, darkHair, 0.2, 0.2, 0.52, 0, 0, 0.08, 1.15, 0.4, 0.8);
    addMesh(head, geo.eyeBar, eyeGlow, -0.2, 0.06, 0.54, 0, 0, 0, 1.05, 1.15, 0.9);
    addMesh(head, geo.eyeBar, eyeGlow, 0.2, 0.06, 0.54, 0, 0, 0, 1.05, 1.15, 0.9);

    buildLimbs({
      uArmMat: navy,
      lArmMat: whiteTrim,
      handMat: whiteTrim,
      uLegMat: navy,
      lLegMat: whiteTrim,
      footMat: navy,
      bulk: 0.9,
    });
  }

  // =====================================================================
  // 8. INVISIBLE WOMAN (Sue Storm) — F4
  // =====================================================================
  else if (id === 'sue') {
    const suit = mkMat({ map: tex.f4Suit, roughness: 0.38, metalness: 0.2, trackOpacity: true });
    const navy = mkMat({ color: '#14387a', roughness: 0.44, metalness: 0.18, trackOpacity: true });
    const whiteTrim = mkMat({ color: '#f8fafc', roughness: 0.35, metalness: 0.2, trackOpacity: true });
    const blonde = mkMat({ color: '#f3d078', roughness: 0.62, metalness: 0.08, trackOpacity: true });
    const skin = mkMat({ color: '#f0cdb0', roughness: 0.64, trackOpacity: true });
    const psionicGlow = mkMat({ color: '#e0f2fe', emissive: '#7dd3fc', emissiveIntensity: 2.0, isEye: true, trackEmissive: true, trackOpacity: true });

    addMesh(bodyPivot, geo.lTorso, navy, 0, 0, 0, 0, 0, 0, 0.84, 1, 0.86);
    addMesh(bodyPivot, geo.belt, whiteTrim, 0, 0.18, 0, 0, 0, 0, 0.87, 0.82, 0.88);
    addMesh(bodyPivot, geo.buckle, psionicGlow, 0, 0.18, 0.5, 0, 0, 0, 0.72, 0.72, 0.8);
    addMesh(torso, geo.uTorso, suit, 0, 0, 0, 0, 0, 0, 0.86, 1.0, 0.86);
    addMesh(torso, geo.mantle, whiteTrim, 0, 0.54, 0, 0, 0, 0, 0.82, 0.54, 0.82);

    addMesh(head, geo.headRound, skin, 0, 0.04, 0, 0, 0, 0, 0.9, 0.98, 0.92);
    addMesh(head, geo.hairCap, blonde, 0, 0.22, -0.06, 0, 0, 0, 0.98, 0.8, 1.0);
    addMesh(head, geo.hairFlow, blonde, 0, 0.34, -0.44, 0.08, 0, 0, 1.08, 1.24, 1.0);
    addMesh(head, geo.eyeBar, psionicGlow, -0.18, 0.1, 0.49, 0, 0, 0, 0.82, 0.9, 0.8);
    addMesh(head, geo.eyeBar, psionicGlow, 0.18, 0.1, 0.49, 0, 0, 0, 0.82, 0.9, 0.8);

    buildLimbs({
      uArmMat: navy,
      lArmMat: whiteTrim,
      handMat: whiteTrim,
      uLegMat: navy,
      lLegMat: whiteTrim,
      footMat: navy,
      bulk: 0.82,
    });
    // Orbiting psionic hex discs around wrists!
    const d1 = new THREE.Group();
    addMesh(d1, geo.ring, psionicGlow, 0, 0, 0, Math.PI / 2, 0, 0, 0.65, 0.65, 0.65);
    d1.position.set(0, -0.6, 0);
    lElbow.add(d1);
    orbitProps.push(d1);
    const d2 = new THREE.Group();
    addMesh(d2, geo.ring, psionicGlow, 0, 0, 0, Math.PI / 2, 0, 0, 0.65, 0.65, 0.65);
    d2.position.set(0, -0.6, 0);
    rElbow.add(d2);
    orbitProps.push(d2);
  }

  // =====================================================================
  // 9. HUMAN TORCH (Johnny Storm) — F4
  // =====================================================================
  else if (id === 'torch') {
    const suit = mkMat({ map: tex.f4TorchSuit, emissive: '#ff5500', emissiveMap: tex.f4TorchSuit, emissiveIntensity: 0.65, roughness: 0.28, metalness: 0.15 });
    const flameCore = mkMat({ color: '#fff7aa', emissive: '#ff9d00', emissiveIntensity: 2.2, roughness: 0.15, trackEmissive: true });
    const flameEdge = mkMat({ color: '#ff4500', emissive: '#ea580c', emissiveIntensity: 1.6, roughness: 0.25, trackEmissive: true });
    const eyeWhite = mkMat({ color: '#fffde7', emissive: '#fef08a', emissiveIntensity: 3.0, isEye: true, trackEmissive: true });

    const limbFlame = mkMat({ color: '#ff6a00', emissive: '#ea580c', emissiveIntensity: 1.0, roughness: 0.3, metalness: 0.1 });
    addMesh(bodyPivot, geo.lTorso, limbFlame, 0, 0, 0, 0, 0, 0, 0.94, 1, 0.94);
    addMesh(bodyPivot, geo.belt, flameCore, 0, 0.18, 0, 0, 0, 0, 0.96, 0.78, 0.96);
    addMesh(torso, geo.uTorso, suit, 0, 0, 0, 0, 0, 0, 0.96, 1.0, 0.94);

    // Flaming sculpted head crest spikes!
    addMesh(head, geo.headCore, flameEdge, 0, 0, 0, 0, 0, 0, 0.94, 1.02, 0.94);
    for (let i = -2; i <= 2; i++) {
      addMesh(head, geo.tiaraPeak, i % 2 === 0 ? flameCore : flameEdge, i * 0.18, 0.72 - Math.abs(i) * 0.06, -0.06 - Math.abs(i) * 0.08, -0.25, 0, -i * 0.18, 0.95, 1.35 - Math.abs(i) * 0.15, 0.95);
    }
    addMesh(head, geo.eyeBar, eyeWhite, -0.19, 0.12, 0.52, 0, 0, -0.08, 0.95, 1.1, 1.0);
    addMesh(head, geo.eyeBar, eyeWhite, 0.19, 0.12, 0.52, 0, 0, 0.08, 0.95, 1.1, 1.0);

    buildLimbs({
      uArmMat: limbFlame,
      lArmMat: flameEdge,
      handMat: flameCore,
      uLegMat: limbFlame,
      lLegMat: flameEdge,
      footMat: flameCore,
      bulk: 0.94,
    });
    // Flaring flame fins on back shoulders
    addMesh(torso, geo.wingFin, flameCore, -0.95, 0.58, -0.45, -0.35, 0.4, 0.35, 1.4, 1.8, 1.0);
    addMesh(torso, geo.wingFin, flameCore, 0.95, 0.58, -0.45, -0.35, -0.4, -0.35, -1.4, 1.8, 1.0);
  }

  // =====================================================================
  // 10. THE THING (Ben Grimm) — Massive Carved Rock Titan! F4
  // =====================================================================
  else if (id === 'thing') {
    const rock = mkMat({
      map: tex.thingRock,
      bumpMap: tex.thingRockBump,
      bumpScale: 0.09,
      roughness: 0.88,
      metalness: 0.05,
    });
    const rockDark = mkMat({ color: '#9a4d1c', bumpMap: tex.thingRockBump, bumpScale: 0.08, roughness: 0.92, metalness: 0.04 });
    const shortsNavy = mkMat({ color: '#14387a', roughness: 0.72, metalness: 0.08 });
    const beltWhite = mkMat({ color: '#e2e8f0', roughness: 0.52, metalness: 0.12 });
    const eyeBlue = mkMat({ color: '#7dd3fc', emissive: '#38bdf8', emissiveIntensity: 1.5, isEye: true, trackEmissive: true });

    // Classic blue trunks + white belt
    addMesh(bodyPivot, geo.lTorso, shortsNavy, 0, -0.02, 0, 0, 0, 0, 1.18, 1.08, 1.15);
    addMesh(bodyPivot, geo.belt, beltWhite, 0, 0.24, 0, 0, 0, 0, 1.2, 1.2, 1.18);
    addMesh(bodyPivot, geo.buckle, darkMetal, 0, 0.24, 0.66, 0, 0, 0, 1.1, 1.05, 1.0);

    // Massive rugged rocky upper torso + carved individual chest slabs!
    addMesh(torso, geo.uTorso, rock, 0, 0.04, 0, 0, 0, 0, 1.26, 1.12, 1.24);
    addMesh(torso, geo.chestPlate, rockDark, -0.48, 0.2, 0.62, 0, 0.12, -0.05, 0.58, 0.58, 1.4);
    addMesh(torso, geo.chestPlate, rockDark, 0.48, 0.2, 0.62, 0, -0.12, 0.05, 0.58, 0.58, 1.4);
    addMesh(torso, geo.rockChunk, rock, -0.82, 0.48, -0.4, 0.2, 0.5, 0.1, 1.2, 0.9, 1.0);
    addMesh(torso, geo.rockChunk, rock, 0.82, 0.48, -0.4, -0.2, -0.4, 0.2, 1.2, 0.9, 1.0);
    addMesh(torso, geo.rockChunk, rockDark, 0, 0.56, -0.48, 0.3, 0.2, 0.4, 1.1, 0.85, 0.9);

    // Heavyweight rocky head with protruding craggy brow ridge & jaw!
    addMesh(head, geo.headCore, rock, 0, -0.02, 0, 0, 0, 0, 1.08, 0.96, 1.08);
    addMesh(head, geo.chestPlate, rockDark, 0, 0.28, 0.48, -0.18, 0, 0, 0.72, 0.28, 1.4); // Iconic heavy brow!
    addMesh(head, geo.chestPlate, rockDark, 0, -0.32, 0.46, 0.16, 0, 0, 0.66, 0.3, 1.35); // Heavy chin
    addMesh(head, geo.eyeBar, eyeBlue, -0.22, 0.08, 0.58, 0, 0, -0.1, 0.88, 0.9, 0.9);
    addMesh(head, geo.eyeBar, eyeBlue, 0.22, 0.08, 0.58, 0, 0, 0.1, 0.88, 0.9, 0.9);

    buildLimbs({
      uArmMat: rock,
      lArmMat: rockDark,
      handMat: rock,
      uLegMat: rock,
      lLegMat: rockDark,
      footMat: rockDark,
      pauldronMat: rockDark,
      kneeMat: rock,
      bulk: 1.24,
    });
    // Extra carved shoulder boulders tucked snugly on deltoids
    addMesh(rShoulder, geo.rockChunk, rock, -0.24, 0.24, 0.06, 0.3, 0.4, 0.2, 1.15, 0.95, 1.05);
    addMesh(lShoulder, geo.rockChunk, rock, 0.24, 0.24, 0.06, 0.2, -0.4, -0.2, 1.15, 0.95, 1.05);
  }

  // =====================================================================
  // 11. WOLVERINE — Yellow/Blue/Black Tiger Stripes + Winged Cowl + 6 Adamantium Claws!
  // =====================================================================
  else if (id === 'wolverine') {
    const suit = mkMat({ map: tex.wolverineSuit, roughness: 0.52, metalness: 0.12 });
    const wolvBlue = mkMat({ color: '#1d4ed8', roughness: 0.48, metalness: 0.18 });
    const wolvYellow = mkMat({ color: '#facc15', roughness: 0.48, metalness: 0.12 });
    const cowlBlack = mkMat({ color: '#0b0f14', roughness: 0.42, metalness: 0.25 });
    const adamantium = mkPhys({ color: '#e5edf7', roughness: 0.1, metalness: 0.98, clearcoat: 1.0, emissive: '#94a3b8', emissiveIntensity: 0.16 });
    const eyeSharp = mkMat({ color: '#ffffff', emissive: '#fef08a', emissiveIntensity: 1.2, isEye: true, trackEmissive: true });
    const beltRed = mkMat({ color: '#dc2626', roughness: 0.45, metalness: 0.2 });

    addMesh(bodyPivot, geo.lTorso, wolvBlue, 0, 0, 0, 0, 0, 0, 1.02, 1, 1.0);
    addMesh(bodyPivot, geo.belt, beltRed, 0, 0.18, 0, 0, 0, 0, 1.04, 1.1, 1.04);
    addMesh(bodyPivot, geo.buckle, wolvYellow, 0, 0.18, 0.56, 0, 0, 0, 0.9, 0.95, 1.0);
    addMesh(bodyPivot, geo.eyeBar, cowlBlack, 0, 0.18, 0.64, 0, 0, 0.78, 1.1, 0.5, 0.6);
    addMesh(bodyPivot, geo.eyeBar, cowlBlack, 0, 0.18, 0.64, 0, 0, -0.78, 1.1, 0.5, 0.6);

    addMesh(torso, geo.uTorso, suit, 0, 0, 0, 0, 0, 0, 1.06, 0.98, 1.04);
    // Snug angled blue X-Men shoulder armor caps flush on deltoids
    addMesh(rShoulder, geo.pauldron, wolvBlue, -0.05, 0.18, 0, 0, 0, 0.22, 0.88, 0.56, 0.92);
    addMesh(lShoulder, geo.pauldron, wolvBlue, 0.05, 0.18, 0, 0, 0, -0.22, 0.88, 0.56, 0.92);

    // Sculpted Wolverine Mask + Soaring Black Wing-Ear Fins!
    addMesh(head, geo.headCore, wolvYellow, 0, 0, 0, 0, 0, 0, 1.0, 0.96, 1.0);
    // Open lower chin showing grit face
    addMesh(head, geo.chestPlate, skinTone, 0, -0.32, 0.48, 0, 0, 0, 0.44, 0.34, 0.85);
    // Bold black swept mask cowls anchored flush at temples soaring past crown
    addMesh(head, geo.wingFin, cowlBlack, -0.54, 0.34, 0.06, 0.18, 0.18, 0.35, 1.75, 2.0, 1.4);
    addMesh(head, geo.wingFin, cowlBlack, 0.54, 0.34, 0.06, 0.18, -0.18, -0.35, -1.75, 2.0, 1.4);
    // Fierce angled black eye frames + crisp white triangular eye lenses
    addMesh(head, geo.eyeTri, cowlBlack, -0.22, 0.12, 0.54, 0, 0.14, 0.24, 1.35, 1.08, 0.95);
    addMesh(head, geo.eyeTri, cowlBlack, 0.22, 0.12, 0.54, 0, -0.14, -0.24, 1.35, 1.08, 0.95);
    addMesh(head, geo.eyeTri, eyeSharp, -0.22, 0.12, 0.58, 0, 0.14, 0.24, 1.02, 0.72, 0.95);
    addMesh(head, geo.eyeTri, eyeSharp, 0.22, 0.12, 0.58, 0, -0.14, -0.24, 1.02, 0.72, 0.95);

    buildLimbs({
      uArmMat: skinTone, // bare muscular arms!
      lArmMat: wolvBlue,
      handMat: wolvBlue,
      uLegMat: wolvYellow,
      lLegMat: wolvBlue,
      footMat: wolvBlue,
      bulk: 1.05,
    });

    // 6 Toggleable Gleaming Curved Adamantium Claws (3 per knuckle!)
    for (const [hand, side] of [
      [rHand, -1],
      [lHand, 1],
    ] as const) {
      const clawGrp = new THREE.Group();
      clawGrp.position.set(0, -0.02, 0.36);
      for (const ox of [-0.22, 0, 0.22]) {
        addMesh(clawGrp, geo.claw, adamantium, ox, 0, 0, 0.06, 0, side * 0.02);
        // Silver knuckle housing socket
        addMesh(clawGrp, geo.disc, silverMetal, ox, 0, 0, Math.PI / 2, 0, 0, 0.35, 0.85, 0.35);
      }
      hand.add(clawGrp);
      wolverineClaws.push(clawGrp);
    }
  }

  // =====================================================================
  // 12. CYCLOPS (Scott Summers) — Classic Blue/Gold + Ruby-Quartz Visor!
  // =====================================================================
  else if (id === 'cyclops') {
    const suit = mkMat({ map: tex.cyclopsSuit, roughness: 0.48, metalness: 0.16 });
    const cycBlue = mkMat({ color: '#173678', roughness: 0.5, metalness: 0.16 });
    const cycGold = mkMat({ color: '#facc15', roughness: 0.34, metalness: 0.48 });
    const hairBrown = mkMat({ color: '#5c3317', roughness: 0.78 });
    const rubyVisor = mkPhys({
      color: '#ff1744',
      emissive: '#ef4444',
      emissiveIntensity: 2.5,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      isEye: true,
      trackEmissive: true,
    });

    addMesh(bodyPivot, geo.lTorso, cycGold, 0, 0, 0, 0, 0, 0, 0.96, 1, 0.96);
    addMesh(bodyPivot, geo.belt, cycGold, 0, 0.18, 0, 0, 0, 0, 1.02, 1.12, 1.02);
    addMesh(bodyPivot, geo.buckle, mkMat({ color: '#dc2626', roughness: 0.35 }), 0, 0.18, 0.56, 0, 0, 0, 0.9, 0.9, 0.9);
    addMesh(bodyPivot, geo.pouch, cycGold, -0.68, 0.18, 0.5);
    addMesh(bodyPivot, geo.pouch, cycGold, 0.68, 0.18, 0.5);

    addMesh(torso, geo.uTorso, suit, 0, 0, 0, 0, 0, 0, 0.98, 1.02, 0.96);

    addMesh(head, geo.headCore, cycBlue, 0, 0, 0, 0, 0, 0, 0.95, 1.0, 0.96);
    addMesh(head, geo.chestPlate, skinTone, 0, -0.26, 0.44, 0, 0, 0, 0.46, 0.42, 0.85);
    addMesh(head, geo.hairCap, hairBrown, 0, 0.38, -0.04, 0, 0, 0, 0.98, 0.62, 1.02);
    // Iconic wrap-around metallic gold visor + blazing ruby-quartz slit!
    addMesh(head, geo.eyeBar, cycGold, 0, 0.1, 0.51, 0, 0, 0, 4.6, 2.8, 1.5);
    addMesh(head, geo.eyeBar, rubyVisor, 0, 0.1, 0.56, 0, 0, 0, 3.8, 1.25, 1.1);
    addMesh(head, geo.disc, silverMetal, -0.54, 0.1, 0.16, 0, 0, Math.PI / 2, 0.85, 0.9, 0.85);
    addMesh(head, geo.disc, silverMetal, 0.54, 0.1, 0.16, 0, 0, Math.PI / 2, 0.85, 0.9, 0.85);

    buildLimbs({
      uArmMat: cycBlue,
      lArmMat: cycGold,
      handMat: cycGold,
      uLegMat: cycBlue,
      lLegMat: cycGold,
      footMat: cycGold,
      bulk: 0.96,
    });
  }

  // =====================================================================
  // 13. STORM (Ororo Munroe) — Regal Black/Gold + White Mane + Split Wing Cape!
  // =====================================================================
  else if (id === 'storm') {
    const suit = mkMat({ map: tex.stormSuit, roughness: 0.4, metalness: 0.35 });
    const blackMatte = mkMat({ color: '#0e131b', roughness: 0.62, metalness: 0.18 });
    const whiteMane = mkMat({ color: '#f1f5f9', roughness: 0.58, metalness: 0.08 });
    const ororoSkin = mkMat({ color: '#6b4226', roughness: 0.65, metalness: 0.04 });
    const stormEye = mkMat({ color: '#ffffff', emissive: '#e0f2fe', emissiveIntensity: 3.0, isEye: true, trackEmissive: true });
    const wingCapeMat = mkMat({ color: '#111827', roughness: 0.72, metalness: 0.25, side: THREE.DoubleSide });

    addMesh(bodyPivot, geo.lTorso, suit, 0, 0, 0, 0, 0, 0, 0.86, 1, 0.86);
    addMesh(bodyPivot, geo.belt, goldMetal, 0, 0.18, 0, 0, 0, 0, 0.88, 0.78, 0.88);
    addMesh(bodyPivot, geo.buckle, silverMetal, 0, 0.18, 0.5, 0, 0, 0, 0.82, 0.82, 0.8);
    addMesh(torso, geo.uTorso, suit, 0, 0, 0, 0, 0, 0, 0.88, 1.0, 0.88);
    addMesh(torso, geo.mantle, goldMetal, 0, 0.52, 0, 0, 0, 0, 0.88, 0.45, 0.88);
    addMesh(torso, geo.clasp, goldMetal, -0.68, 0.46, 0.48, Math.PI / 2);
    addMesh(torso, geo.clasp, goldMetal, 0.68, 0.46, 0.48, Math.PI / 2);
    // Iconic Split-Wing Cape!
    addMesh(capePivot, geo.wingCape, wingCapeMat, 0, -0.85, -0.1, 0, 0, 0, 1.05, 1.05, 1);

    addMesh(head, geo.headRound, ororoSkin, 0, 0.04, 0, 0, 0, 0, 0.9, 0.98, 0.92);
    addMesh(head, geo.hairCap, whiteMane, 0, 0.38, -0.06, -0.08, 0, 0, 1.04, 0.62, 1.08);
    addMesh(head, geo.hairFlow, whiteMane, 0, 0.36, -0.44, 0.12, 0, 0, 1.2, 1.42, 1.08);
    addMesh(head, geo.tiaraPeak, goldMetal, 0, 0.38, 0.5, -0.18, 0, 0, 0.72, 0.72, 0.4);
    addMesh(head, geo.eyeBar, stormEye, -0.19, 0.08, 0.53, 0, 0, -0.06, 1.08, 1.2, 0.9);
    addMesh(head, geo.eyeBar, stormEye, 0.19, 0.08, 0.53, 0, 0, 0.06, 1.08, 1.2, 0.9);

    buildLimbs({
      uArmMat: blackMatte,
      lArmMat: blackMatte,
      handMat: goldMetal,
      uLegMat: blackMatte,
      lLegMat: silverMetal,
      footMat: blackMatte,
      bulk: 0.86,
    });
  }

  // =====================================================================
  // 14. MAGNETO (Erik Lehnsherr) — Crimson/Purple + Iconic Helmet + Orbiting Steel!
  // =====================================================================
  else {
    const armor = mkMat({ map: tex.magnetoArmor, roughness: 0.34, metalness: 0.62 });
    const magPurple = mkMat({ color: '#581c87', roughness: 0.56, metalness: 0.25 });
    const magCrimson = mkPhys({ color: '#991b1b', roughness: 0.26, metalness: 0.72, clearcoat: 0.7 });
    const eyeMag = mkMat({ color: '#f5d0fe', emissive: '#c084fc', emissiveIntensity: 2.2, isEye: true, trackEmissive: true });

    addMesh(bodyPivot, geo.lTorso, magCrimson, 0, 0, 0, 0, 0, 0, 1.0, 1, 1.0);
    addMesh(bodyPivot, geo.belt, magPurple, 0, 0.18, 0, 0, 0, 0, 1.02, 1.15, 1.02);
    addMesh(bodyPivot, geo.buckle, silverMetal, 0, 0.18, 0.56, 0, 0, 0, 0.9, 0.9, 0.9);
    addMesh(torso, geo.uTorso, armor, 0, 0, 0, 0, 0, 0, 1.04, 1.04, 1.04);
    addMesh(torso, geo.mantle, magPurple, 0, 0.56, 0, 0, 0, 0, 1.06, 1.0, 1.05);
    addMesh(torso, geo.clasp, silverMetal, -0.66, 0.46, 0.56, Math.PI / 2);
    addMesh(torso, geo.clasp, silverMetal, 0.66, 0.46, 0.56, Math.PI / 2);
    addMesh(capePivot, geo.cape, magPurple, 0, 0, 0, 0, 0, 0, 1.12, 1.12, 1);

    // Sculpted iconic Magneto Helmet with wide cheek-wings & brow notch!
    addMesh(head, geo.headCore, darkVoid, 0, 0, 0, 0, 0, 0, 0.94, 0.98, 0.94);
    addMesh(head, geo.chestPlate, skinTone, 0, -0.26, 0.45, 0, 0, 0, 0.46, 0.36, 0.8);
    addMesh(head, geo.doomHood, magCrimson, 0, 0.08, 0.02, 0.1, 0, 0, 1.0, 0.96, 1.02);
    addMesh(head, geo.eyeBar, magPurple, 0, 0.38, 0.46, 0, 0, 0, 3.8, 1.35, 1.1);
    addMesh(head, geo.tiaraPeak, magCrimson, 0, 0.42, 0.54, Math.PI, 0, 0, 0.72, 0.68, 0.4);
    addMesh(head, geo.wingFin, magCrimson, -0.52, -0.02, 0.28, 0.1, 0.55, -0.2, 1.1, 1.45, 1.5);
    addMesh(head, geo.wingFin, magCrimson, 0.52, -0.02, 0.28, 0.1, -0.55, 0.2, -1.1, 1.45, 1.5);
    addMesh(head, geo.eyeBar, eyeMag, -0.19, 0.1, 0.53, 0, 0, -0.1);
    addMesh(head, geo.eyeBar, eyeMag, 0.19, 0.1, 0.53, 0, 0, 0.1);

    buildLimbs({
      uArmMat: magCrimson,
      lArmMat: magPurple,
      handMat: magPurple,
      uLegMat: magCrimson,
      lLegMat: magPurple,
      footMat: magPurple,
      pauldronMat: magPurple,
      kneeMat: silverMetal,
      bulk: 1.02,
    });

    // Always-on orbiting metallic chrome spheres!
    for (let i = 0; i < 3; i++) {
      const orb = new THREE.Group();
      addMesh(orb, geo.sphere, silverMetal, 0, 0, 0, 0, 0, 0, 0.24, 0.24, 0.24);
      root.add(orb);
      orbitProps.push(orb);
    }
  }

  // Apply pose every frame with zero allocations
  const applyPose = (pose: HeroPose, t: number, skill: number, st: number, gear: Record<GearKey, boolean>) => {
    root.scale.setScalar(pose.sizeMult);
    bodyPivot.position.set(0, 2.24 + pose.y, pose.z);
    bodyPivot.rotation.set(pose.leanX, pose.bodyY, pose.leanZ);

    headPivot.rotation.set(pose.headX, pose.headY, 0);

    rShoulder.rotation.set(pose.rArmX, 0, pose.rArmZ);
    rElbow.rotation.set(pose.rElbowX, 0, 0);
    lShoulder.rotation.set(pose.lArmX, 0, pose.lArmZ);
    lElbow.rotation.set(pose.lElbowX, 0, 0);

    rHip.rotation.set(pose.rLegX, 0, 0);
    rKnee.rotation.set(pose.rKneeX, 0, 0);
    lHip.rotation.set(pose.lLegX, 0, 0);
    lKnee.rotation.set(pose.lKneeX, 0, 0);

    capePivot.rotation.set(pose.capeX, 0, 0);

    // Spider-Man articulated waldo legs
    for (let i = 0; i < waldoLegs.length; i++) {
      const leg = waldoLegs[i];
      const side = i % 2 === 0 ? -1 : 1;
      const baseRx = leg.userData.baseRx as number;
      const baseRz = leg.userData.baseRz as number;
      leg.rotation.set(
        baseRx + Math.sin(t * 3.2 + i) * 0.14 - pose.waldoOpen * 0.28,
        0,
        baseRz + side * (pose.waldoOpen * 0.42 + Math.cos(t * 2.6 + i) * 0.08)
      );
    }

    // Mister Fantastic elastic arm extension!
    if (id === 'reed' && rForeMesh && lForeMesh) {
      rForeMesh.scale.set(0.9, pose.armStretch, 0.9);
      rForeMesh.position.y = -0.42 * pose.armStretch;
      rHand.position.y = -0.94 * pose.armStretch;
      const lStretch = skill === 4 ? pose.armStretch : 1;
      lForeMesh.scale.set(0.9, lStretch, 0.9);
      lForeMesh.position.y = -0.42 * lStretch;
      lHand.position.y = -0.94 * lStretch;
    }

    // Invisible Woman genuine translucency phase cloak!
    if (id === 'sue') {
      const op = THREE.MathUtils.clamp(pose.visibility, 0.18, 1.0);
      for (const m of translucentMats) {
        m.opacity = op;
      }
    }

    // Emissive intensity boost during powers
    for (const m of eyeGlowMats) {
      m.emissiveIntensity = 1.6 + pose.auraIntensity * 1.4;
    }

    // Toggleable Gear visibility
    if (stormbreaker) {
      const thrown = (skill === 4 && st > 0.35 && st < 2.2) || (skill === 2 && st > 0.2 && st < 2.8);
      stormbreaker.visible = gear.stormbreaker && !thrown;
    }
    if (thorHelmet) {
      thorHelmet.visible = gear.wingHelmet;
    }
    if (capShield) {
      const thrown = skill === 1 && st > 0.36 && st < 1.85;
      capShield.visible = gear.shield && !thrown;
    }
    if (capMjolnir) {
      capMjolnir.visible = gear.mjolnir || skill === 6;
    }
    for (const cg of wolverineClaws) {
      cg.visible = gear.claws;
    }
    if (lokiDagger) {
      lokiDagger.visible = skill === 1;
    }

    // Always-on hero ambient props (Magneto floating steel orbs, Sue wrist rings)
    if (id === 'magneto') {
      orbitProps.forEach((orb, i) => {
        const ang = t * 1.6 + (i * Math.PI * 2) / 3;
        const rad = 2.6 + (skill >= 4 ? 1.4 : 0);
        orb.position.set(Math.cos(ang) * rad, 3.0 + Math.sin(t * 2.2 + i * 2) * 0.65, Math.sin(ang) * rad);
      });
    } else if (id === 'sue') {
      orbitProps.forEach((ring, i) => {
        ring.rotation.z = t * (i === 0 ? 2.4 : -2.4);
      });
    }
  };

  return {
    id,
    root,
    bodyPivot,
    torso,
    head,
    rShoulder,
    rElbow,
    rHand,
    lShoulder,
    lElbow,
    lHand,
    rHip,
    rKnee,
    lHip,
    lKnee,
    capePivot,
    waldoLegs,
    rForeMesh,
    lForeMesh,
    stormbreaker,
    thorHelmet,
    capShield,
    capMjolnir,
    wolverineClaws,
    lokiDagger,
    orbitProps,
    translucentMats,
    emissiveMats,
    eyeGlowMats,
    applyPose,
    dispose: () => {
      for (const m of localMats) m.dispose();
    },
  };
}
