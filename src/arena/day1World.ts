import * as THREE from 'three';
import type { Day1Textures } from './day1Textures';
import { createSeededRng } from './day1Textures';

export const DAY1_FOG_COLOR = '#0e1726';
export const DAY1_FOG_DENSITY = 0.0155;

export interface Day1WorldState {
  seamReveal: number;
  snowInvert: number;
  doorOpen: number;
  radioActive: number;
  windFactor: number;
}

export interface Day1WorldAnchors {
  workbenchTop: THREE.Vector3;
  mugSpot: THREE.Vector3;
  hearthKindlingSpot: THREE.Vector3;
  maskRackSpot: THREE.Vector3;
  radioSpot: THREE.Vector3;
  leftDoorPivot: THREE.Object3D;
  rightDoorPivot: THREE.Object3D;
  windowFocus: THREE.Vector3;
  balconySpot: THREE.Vector3;
  bellPivot: THREE.Object3D;
}

export interface Day1WorldLights {
  hemi: THREE.HemisphereLight;
  moonKey: THREE.DirectionalLight;
  workshopAmber: THREE.PointLight;
  forgeBounce: THREE.PointLight;
  radioGlow: THREE.PointLight;
}

export interface Day1World {
  group: THREE.Group;
  anchors: Day1WorldAnchors;
  lights: Day1WorldLights;
  update: (t: number, dt: number, state?: Partial<Day1WorldState>) => void;
  dispose: () => void;
}

/**
 * Pure helper: ramps snow vertical velocity from normal fall (-1.15) -> eerie stall (0) -> upward drift (+0.95).
 */
export function computeSnowVelocity(snowInvert: number): number {
  const s = THREE.MathUtils.clamp(snowInvert, 0, 1);
  if (s <= 0.5) {
    return THREE.MathUtils.lerp(-1.15, 0.0, s * 2);
  }
  return THREE.MathUtils.lerp(0.0, 0.95, (s - 0.5) * 2);
}

/**
 * Pure helper: computes outward double-door hinge swing angle (radians) from 0..1 open factor.
 */
export function computeDoorAngle(doorOpen: number): number {
  return THREE.MathUtils.clamp(doorOpen, 0, 1) * 1.48;
}

interface SmokePuffData {
  sprite: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
  maxRise: number;
  driftSign: number;
}

function makeArchedOpeningShape(
  halfW: number,
  sillY: number,
  springY: number,
  archH: number
): THREE.Path {
  const hole = new THREE.Path();
  hole.moveTo(-halfW, sillY);
  hole.lineTo(halfW, sillY);
  hole.lineTo(halfW, springY);
  const segs = 16;
  for (let i = 1; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    hole.lineTo(Math.cos(a) * halfW, springY + Math.sin(a) * archH);
  }
  hole.lineTo(-halfW, sillY);
  hole.closePath();
  return hole;
}

function buildCurvedStreetGeometry(curve: THREE.CatmullRomCurve3, width: number, segs: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const pt = new THREE.Vector3();
  let dist = 0;
  const prev = curve.getPointAt(0);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tangent);
    tangent.y = 0;
    if (tangent.lengthSq() < 1e-6) tangent.set(0, 0, -1);
    tangent.normalize();
    side.crossVectors(tangent, up).normalize();
    if (i > 0) dist += pt.distanceTo(prev);
    prev.copy(pt);

    const wScale = 0.92 + Math.sin(t * Math.PI) * 0.16;
    const hw = width * 0.5 * wScale;
    positions.push(
      pt.x - side.x * hw, pt.y, pt.z - side.z * hw,
      pt.x + side.x * hw, pt.y, pt.z + side.z * hw
    );
    uvs.push(0, dist * 0.08, 1, dist * 0.08);

    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createDay1World(maxAniso: number, tex: Day1Textures): Day1World {
  void maxAniso;
  const group = new THREE.Group();
  group.name = 'day1_world';

  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Shared materials calibrated for warm/cold PBR contrast (zero neon green!)
  const oakFloorMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodPlank,
    bumpMap: tex.woodPlankBump,
    bumpScale: 0.035,
    roughness: 0.72,
    metalness: 0.04,
  }));

  const plasterMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xa49b8d,
    map: tex.plasterWall,
    bumpMap: tex.plasterWallBump,
    bumpScale: 0.045,
    roughness: 0.92,
    metalness: 0.01,
  }));

  const plasterBackMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x9b9284,
    map: tex.plasterWall,
    bumpMap: tex.plasterWallBump,
    bumpScale: 0.03,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.FrontSide,
  }));

  const timberMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.timberBeam,
    roughness: 0.84,
    metalness: 0.04,
  }));

  const stoneMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x8d939c,
    map: tex.dressedStone,
    bumpMap: tex.dressedStoneBump,
    bumpScale: 0.06,
    roughness: 0.84,
    metalness: 0.04,
  }));

  const trimStoneMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x5c626c,
    roughness: 0.86,
    metalness: 0.06,
  }));

  const sootMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.sootStone,
    bumpMap: tex.dressedStoneBump,
    bumpScale: 0.05,
    roughness: 0.95,
    metalness: 0.02,
  }));

  const slateRoofMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    map: tex.slateRoof,
    bumpMap: tex.slateRoofBump,
    bumpScale: 0.07,
    roughness: 0.68,
    metalness: 0.12,
  }));

  const castleBasaltMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x626b78,
    map: tex.castleSlate,
    bumpMap: tex.castleSlateBump,
    bumpScale: 0.14,
    roughness: 0.90,
    metalness: 0.06,
  }));

  const snowMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x9cb0c8,
    roughness: 0.93,
    metalness: 0.0,
  }));

  const ironMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.56,
    metalness: 0.78,
  }));

  const copperMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.verdigrisCopper,
    roughness: 0.58,
    metalness: 0.62,
  }));

  const bronzeMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.agedBronze,
    roughness: 0.44,
    metalness: 0.82,
  }));

  const frostedDoorGlassMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xaec8e6,
    roughness: 0.48,
    metalness: 0.02,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));

  // ---------------------------------------------------------------------------
  // 1. WORKSHOP INTERIOR (x in [-6, 6], z in [-5, 5], floor y = 0)
  // ---------------------------------------------------------------------------
  const workshop = new THREE.Group();
  workshop.name = 'workshop_interior';
  group.add(workshop);

  // Floor slab (top surface strictly at y = 0)
  const floorGeo = trackGeo(new THREE.BoxGeometry(12.8, 0.36, 10.6));
  const floorMesh = new THREE.Mesh(floorGeo, oakFloorMat);
  floorMesh.position.set(0, -0.18, 0.1);
  floorMesh.receiveShadow = true;
  workshop.add(floorMesh);

  // Lower stone foundation skirt beneath workshop so balcony view below feels anchored to cliff
  const subPlinthGeo = trackGeo(new THREE.BoxGeometry(13.6, 15.0, 11.4));
  const subPlinth = new THREE.Mesh(subPlinthGeo, castleBasaltMat);
  subPlinth.position.set(0, -7.85, 0.1);
  subPlinth.receiveShadow = true;
  workshop.add(subPlinth);

  // North wall (z = -5) extruded with central tall double balcony door arch + twin arched side windows
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-6.2, 0);
  wallShape.lineTo(6.2, 0);
  wallShape.lineTo(6.2, 5.75);
  wallShape.lineTo(0, 7.25);
  wallShape.lineTo(-6.2, 5.75);
  wallShape.closePath();

  // Central double balcony door opening (x in [-1.35, 1.35], y in [0, 3.05], arch apex 4.4)
  wallShape.holes.push(makeArchedOpeningShape(1.35, 0.0, 3.05, 1.35));
  // Left arched bay window (center x = -3.35, width 2.2, sill 1.0, arch apex 4.05)
  const leftWinHole = new THREE.Path();
  leftWinHole.moveTo(-4.45, 1.0);
  leftWinHole.lineTo(-2.25, 1.0);
  leftWinHole.lineTo(-2.25, 2.95);
  for (let i = 1; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    leftWinHole.lineTo(-3.35 + Math.cos(a) * 1.1, 2.95 + Math.sin(a) * 1.1);
  }
  leftWinHole.closePath();
  wallShape.holes.push(leftWinHole);
  // Right arched bay window (center x = 3.35 — holds chalk equations from day1Props.ts!)
  const rightWinHole = new THREE.Path();
  rightWinHole.moveTo(2.25, 1.0);
  rightWinHole.lineTo(4.45, 1.0);
  rightWinHole.lineTo(4.45, 2.95);
  for (let i = 1; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    rightWinHole.lineTo(3.35 + Math.cos(a) * 1.1, 2.95 + Math.sin(a) * 1.1);
  }
  rightWinHole.closePath();
  wallShape.holes.push(rightWinHole);

  const northWallGeo = trackGeo(new THREE.ExtrudeGeometry(wallShape, {
    depth: 0.42,
    bevelEnabled: false,
    curveSegments: 16,
  }));
  northWallGeo.translate(0, 0, -5.21);
  const northWall = new THREE.Mesh(northWallGeo, plasterMat);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  workshop.add(northWall);

  // Dressed stone arch surrounds, jambs, and window sills on north wall
  const jambGeo = trackGeo(new THREE.BoxGeometry(0.28, 3.12, 0.56));
  for (const sx of [-1.46, 1.46]) {
    const jamb = new THREE.Mesh(jambGeo, trimStoneMat);
    jamb.position.set(sx, 1.56, -5.0);
    jamb.castShadow = true;
    jamb.receiveShadow = true;
    workshop.add(jamb);
  }
  const doorArchGeo = trackGeo(new THREE.TorusGeometry(1.42, 0.14, 10, 28, Math.PI));
  const doorArch = new THREE.Mesh(doorArchGeo, trimStoneMat);
  doorArch.position.set(0, 3.05, -4.98);
  doorArch.castShadow = true;
  workshop.add(doorArch);

  // Transom beam across doorway separating swinging double doors from arched fanlight
  const transomGeo = trackGeo(new THREE.BoxGeometry(2.86, 0.14, 0.48));
  const transom = new THREE.Mesh(transomGeo, timberMat);
  transom.position.set(0, 3.06, -5.0);
  workshop.add(transom);

  // Arched frosted glass fanlight above doors
  const fanShape = new THREE.Shape();
  fanShape.absarc(0, 0, 1.35, 0, Math.PI, false);
  fanShape.closePath();
  const fanGeo = trackGeo(new THREE.ShapeGeometry(fanShape, 24));
  const fanGlass = new THREE.Mesh(fanGeo, frostedDoorGlassMat);
  fanGlass.position.set(0, 3.08, -5.02);
  workshop.add(fanGlass);

  // Fanlight iron muntins
  for (const ang of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.045, 1.34, 0.05));
    const spoke = new THREE.Mesh(spokeGeo, ironMat);
    spoke.position.set(Math.cos(ang) * 0.67, 3.08 + Math.sin(ang) * 0.67, -5.0);
    spoke.rotation.z = ang - Math.PI * 0.5;
    workshop.add(spoke);
  }

  // Twin side window stone sills, jambs, arches, and left frosted glass
  const winSillGeo = trackGeo(new THREE.BoxGeometry(2.58, 0.18, 0.62));
  const winArchGeo = trackGeo(new THREE.TorusGeometry(1.16, 0.11, 8, 24, Math.PI));
  const winJambGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.02, 0.52));
  for (const wx of [-3.35, 3.35]) {
    const sill = new THREE.Mesh(winSillGeo, trimStoneMat);
    sill.position.set(wx, 0.96, -4.96);
    sill.receiveShadow = true;
    workshop.add(sill);

    const arch = new THREE.Mesh(winArchGeo, trimStoneMat);
    arch.position.set(wx, 2.95, -4.98);
    workshop.add(arch);

    for (const side of [-1.16, 1.16]) {
      const wj = new THREE.Mesh(winJambGeo, trimStoneMat);
      wj.position.set(wx + side, 1.98, -5.0);
      workshop.add(wj);
    }

    // Wooden cross mullions
    const vBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 3.0, 0.06)), timberMat);
    vBar.position.set(wx, 2.52, -5.01);
    workshop.add(vBar);
    const hBar1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.055, 0.06)), timberMat);
    hBar1.position.set(wx, 2.02, -5.01);
    workshop.add(hBar1);
    const hBar2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.055, 0.06)), timberMat);
    hBar2.position.set(wx, 2.95, -5.01);
    workshop.add(hBar2);
  }

  // Left frosted window glass (right bay glass + chalkEquations overlay owned by day1Props.ts)
  const leftGlassShape = new THREE.Shape();
  leftGlassShape.moveTo(-1.1, 0);
  leftGlassShape.lineTo(1.1, 0);
  leftGlassShape.lineTo(1.1, 1.95);
  leftGlassShape.absarc(0, 1.95, 1.1, 0, Math.PI, false);
  leftGlassShape.closePath();
  const leftWinGlass = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(leftGlassShape, 20)), frostedDoorGlassMat);
  leftWinGlass.position.set(-3.35, 1.0, -5.02);
  workshop.add(leftWinGlass);

  // Double hinged balcony doors (leftDoorPivot & rightDoorPivot exposed in anchors!)
  const makeDoorLeaf = (isLeft: boolean): THREE.Object3D => {
    const pivot = new THREE.Object3D();
    pivot.name = isLeft ? 'left_door_pivot' : 'right_door_pivot';
    const xDir = isLeft ? 1 : -1;
    pivot.position.set(isLeft ? -1.35 : 1.35, 0, -5.0);

    const leafW = 1.32;
    const leafH = 3.0;
    const cx = xDir * (leafW * 0.5);

    // Lower solid oak panel
    const lowerPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, 1.18, 0.09)), timberMat);
    lowerPanel.position.set(cx, 0.61, 0);
    lowerPanel.castShadow = true;
    lowerPanel.receiveShadow = true;
    pivot.add(lowerPanel);

    // Raised bevel inner panel detail
    const trimBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW - 0.28, 0.82, 0.12)), stoneMat);
    trimBox.material = trackMat(new THREE.MeshStandardMaterial({ color: 0x3a2a1d, roughness: 0.82, metalness: 0.05 }));
    trimBox.position.set(cx, 0.61, 0);
    pivot.add(trimBox);

    // Left/right stiles framing upper frosted glass panes
    for (const sx of [0.1, leafW - 0.1]) {
      const stile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 1.82, 0.09)), timberMat);
      stile.position.set(xDir * sx, 2.09, 0);
      stile.castShadow = true;
      pivot.add(stile);
    }
    const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, 0.18, 0.09)), timberMat);
    topRail.position.set(cx, 2.91, 0);
    pivot.add(topRail);

    // Glass muntin cross
    const mVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 1.72, 0.06)), timberMat);
    mVert.position.set(cx, 2.06, 0);
    pivot.add(mVert);
    const mHor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW - 0.2, 0.05, 0.06)), timberMat);
    mHor.position.set(cx, 2.06, 0);
    pivot.add(mHor);

    // Upper frosted glass pane
    const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(leafW - 0.24, 1.66)), frostedDoorGlassMat);
    pane.position.set(cx, 2.06, 0);
    pivot.add(pane);

    // Forged iron door handle & hinge straps
    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.22, 0.16)), ironMat);
    handle.position.set(xDir * (leafW - 0.14), 1.08, 0.03);
    pivot.add(handle);
    for (const hy of [0.42, 2.55]) {
      const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.06, 0.13)), ironMat);
      strap.position.set(xDir * 0.23, hy, 0);
      pivot.add(strap);
    }

    return pivot;
  };

  const leftDoorPivot = makeDoorLeaf(true);
  const rightDoorPivot = makeDoorLeaf(false);
  workshop.add(leftDoorPivot, rightDoorPivot);

  // Side walls (West x = -6, East x = +6)
  const sideWallGeo = trackGeo(new THREE.BoxGeometry(0.38, 5.75, 10.6));
  const westWall = new THREE.Mesh(sideWallGeo, plasterMat);
  westWall.position.set(-6.19, 2.875, 0.1);
  westWall.receiveShadow = true;
  workshop.add(westWall);

  const eastWall = new THREE.Mesh(sideWallGeo, plasterMat);
  eastWall.position.set(6.19, 2.875, 0.1);
  eastWall.receiveShadow = true;
  workshop.add(eastWall);

  // Inward-facing south wall so orbiting outside/behind never occludes view
  const southWallGeo = trackGeo(new THREE.PlaneGeometry(12.4, 5.75));
  const southWall = new THREE.Mesh(southWallGeo, plasterBackMat);
  southWall.position.set(0, 2.875, 5.2);
  southWall.rotation.y = Math.PI;
  workshop.add(southWall);

  // Stone wainscoting along interior walls
  const wainscotNorthL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.65, 0.92, 0.14)), stoneMat);
  wainscotNorthL.position.set(-3.68, 0.46, -4.74);
  wainscotNorthL.receiveShadow = true;
  workshop.add(wainscotNorthL);
  const wainscotNorthR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.65, 0.92, 0.14)), stoneMat);
  wainscotNorthR.position.set(3.68, 0.46, -4.74);
  wainscotNorthR.receiveShadow = true;
  workshop.add(wainscotNorthR);
  const wainscotEast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.92, 10.2)), stoneMat);
  wainscotEast.position.set(5.94, 0.46, 0.1);
  workshop.add(wainscotEast);

  // Left wall Stone Hearth / Forge Alcove (centered x = -5.6, z = -0.2)
  const hearth = new THREE.Group();
  hearth.name = 'hearth_alcove';
  hearth.position.set(-5.6, 0, -0.2);
  workshop.add(hearth);

  // Hearth apron slab on floor (flush y = 0..0.08)
  const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.08, 3.6)), stoneMat);
  apron.position.set(0.75, 0.04, 0);
  apron.receiveShadow = true;
  hearth.add(apron);

  // Side cheek piers framing soot firebox
  const cheekGeo = trackGeo(new THREE.BoxGeometry(1.18, 2.65, 0.56));
  for (const sz of [-1.22, 1.22]) {
    const cheek = new THREE.Mesh(cheekGeo, stoneMat);
    cheek.position.set(0.15, 1.325, sz);
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    hearth.add(cheek);
  }
  // Firebox floor plinth & soot back wall
  const fireboxBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.36, 1.9)), sootMat);
  fireboxBase.position.set(0.1, 0.18, 0);
  fireboxBase.receiveShadow = true;
  hearth.add(fireboxBase);

  const sootBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 2.65, 1.98)), sootMat);
  sootBack.position.set(-0.34, 1.325, 0);
  hearth.add(sootBack);

  // Massive stone lintel mantel & tapered chimney breast rising into vaulted roof
  const mantel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.32, 3.24)), stoneMat);
  mantel.position.set(0.22, 2.74, 0);
  mantel.castShadow = true;
  hearth.add(mantel);

  const hood = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.76, 1.48, 3.3, 4)), stoneMat);
  hood.rotation.y = Math.PI * 0.25;
  hood.position.set(-0.02, 4.5, 0);
  hood.scale.set(0.75, 1, 1.32);
  hood.castShadow = true;
  hearth.add(hood);

  // Vaulted timber ceiling & 4 hammer-beam roof trusses
  const roofSlopeW = 6.9;
  const roofSlopeGeo = trackGeo(new THREE.BoxGeometry(roofSlopeW, 0.24, 10.9));
  const roofLeft = new THREE.Mesh(roofSlopeGeo, timberMat);
  roofLeft.position.set(-3.12, 6.42, 0.1);
  roofLeft.rotation.z = 0.245;
  workshop.add(roofLeft);
  const roofRight = new THREE.Mesh(roofSlopeGeo, timberMat);
  roofRight.position.set(3.12, 6.42, 0.1);
  roofRight.rotation.z = -0.245;
  workshop.add(roofRight);

  const ridgeBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.38, 10.9)), timberMat);
  ridgeBeam.position.set(0, 7.12, 0.1);
  workshop.add(ridgeBeam);

  for (const bz of [-3.6, -1.2, 1.2, 3.6]) {
    const tie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.26, 0.28)), timberMat);
    tie.position.set(0, 5.25, bz);
    workshop.add(tie);
    const kingPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.82, 0.24)), timberMat);
    kingPost.position.set(0, 6.18, bz);
    workshop.add(kingPost);
    for (const side of [-1, 1]) {
      const brace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 2.2, 0.22)), timberMat);
      brace.position.set(side * 5.2, 4.45, bz);
      brace.rotation.z = side * 0.62;
      workshop.add(brace);
      const wallPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 5.4, 0.26)), timberMat);
      wallPost.position.set(side * 5.9, 2.7, bz);
      workshop.add(wallPost);
    }
    const ironTie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.3, 0.32)), ironMat);
    ironTie.position.set(0, 5.25, bz);
    workshop.add(ironTie);
  }

  // Heavy Oak Workbench under right chalk-equation window (top strictly at y = 0.92)
  const workbench = new THREE.Group();
  workbench.name = 'oak_workbench';
  workbench.position.set(3.15, 0, -3.85);
  workshop.add(workbench);

  const benchTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.55, 0.12, 1.16)), timberMat);
  benchTop.position.set(0, 0.86, 0);
  benchTop.castShadow = true;
  benchTop.receiveShadow = true;
  workbench.add(benchTop);

  for (const lx of [-1.52, 1.52]) {
    for (const lz of [-0.42, 0.42]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.8, 0.14)), timberMat);
      leg.position.set(lx, 0.4, lz);
      leg.castShadow = true;
      workbench.add(leg);
    }
    const cross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.1, 0.86)), timberMat);
    cross.position.set(lx, 0.26, 0);
    workbench.add(cross);
  }
  const stretcher = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.04, 0.1, 0.1)), timberMat);
  stretcher.position.set(0, 0.26, 0);
  workbench.add(stretcher);
  const lowerShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.96, 0.05, 0.68)), oakFloorMat);
  lowerShelf.position.set(0, 0.31, 0);
  workbench.add(lowerShelf);

  // Subtle corner storage shelf / stacked timber stool for grounded richness
  const stool = new THREE.Group();
  stool.position.set(2.4, 0, -2.55);
  const stoolSeat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.07, 16)), timberMat);
  stoolSeat.position.y = 0.56;
  stoolSeat.castShadow = true;
  stool.add(stoolSeat);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.028, 0.58, 8)), timberMat);
    leg.position.set(Math.cos(a) * 0.14, 0.28, Math.sin(a) * 0.14);
    leg.rotation.z = Math.cos(a) * -0.14;
    leg.rotation.x = Math.sin(a) * 0.14;
    stool.add(leg);
  }
  workshop.add(stool);

  // Hanging Wrought-Iron Amber Workshop Lantern (multi-part fixture matching warm PointLight!)
  const lantern = new THREE.Group();
  lantern.name = 'amber_workshop_lantern';
  lantern.position.set(1.85, 3.25, -2.6);
  const chain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 2.0, 6)), ironMat);
  chain.position.y = 1.08;
  lantern.add(chain);
  const shade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 0.24, 10)), ironMat);
  shade.position.y = 0.18;
  lantern.add(shade);
  const bulbGlassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffd59c,
    emissive: 0xffa644,
    emissiveIntensity: 2.2,
    roughness: 0.32,
  }));
  const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 14, 10)), bulbGlassMat);
  bulb.position.y = -0.02;
  lantern.add(bulb);
  const cageRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.015, 6, 12)), ironMat);
  cageRing.rotation.x = Math.PI * 0.5;
  cageRing.position.y = -0.04;
  lantern.add(cageRing);
  workshop.add(lantern);

  // ---------------------------------------------------------------------------
  // 2. EXTERIOR STONE BALCONY (z in [-9, -5], x in [-5.4, 5.4])
  // ---------------------------------------------------------------------------
  const balcony = new THREE.Group();
  balcony.name = 'stone_balcony';
  group.add(balcony);

  const balDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.42, 4.0)), stoneMat);
  balDeck.position.set(0, -0.25, -7.0);
  balDeck.receiveShadow = true;
  balDeck.castShadow = true;
  balcony.add(balDeck);

  // Supporting stone corbels underneath deck
  for (let i = -4; i <= 4; i += 2) {
    const corbel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 1.35, 3.6)), stoneMat);
    corbel.position.set(i * 1.15, -1.05, -6.8);
    balcony.add(corbel);
  }

  // Thin snow dusting patches across balcony floor (offset +0.018 to avoid Z-fighting)
  const balSnowL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.036, 3.4)), snowMat);
  balSnowL.position.set(-3.0, -0.022, -7.1);
  balSnowL.receiveShadow = true;
  balcony.add(balSnowL);
  const balSnowR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.036, 3.4)), snowMat);
  balSnowR.position.set(3.0, -0.022, -7.1);
  balSnowR.receiveShadow = true;
  balcony.add(balSnowR);
  const balSnowRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.4, 0.032, 1.05)), snowMat);
  balSnowRim.position.set(0, -0.024, -8.38);
  balcony.add(balSnowRim);

  // Gothic parapet piers, railing cap, snow cap, and LatheGeometry stone balusters
  const railCapFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.14, 0.36)), trimStoneMat);
  railCapFront.position.set(0, 1.02, -8.84);
  railCapFront.castShadow = true;
  balcony.add(railCapFront);
  const railSnowFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.055, 0.28)), snowMat);
  railSnowFront.position.set(0, 1.11, -8.84);
  balcony.add(railSnowFront);

  for (const sx of [-5.22, 5.22]) {
    const sideRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.14, 3.9)), trimStoneMat);
    sideRail.position.set(sx, 1.02, -6.95);
    balcony.add(sideRail);
    const sideSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.055, 3.7)), snowMat);
    sideSnow.position.set(sx, 1.11, -6.95);
    balcony.add(sideSnow);
  }

  for (const px of [-5.22, -1.8, 1.8, 5.22]) {
    const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 1.32, 0.56)), stoneMat);
    pier.position.set(px, 0.62, -8.84);
    pier.castShadow = true;
    balcony.add(pier);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.36, 0.34, 4)), trimStoneMat);
    cap.rotation.y = Math.PI * 0.25;
    cap.position.set(px, 1.44, -8.84);
    balcony.add(cap);
  }

  // Instanced LatheGeometry gothic balusters along front and side parapets
  const balusterProfile = [
    new THREE.Vector2(0.085, 0),
    new THREE.Vector2(0.085, 0.12),
    new THREE.Vector2(0.055, 0.24),
    new THREE.Vector2(0.095, 0.44),
    new THREE.Vector2(0.048, 0.68),
    new THREE.Vector2(0.072, 0.84),
    new THREE.Vector2(0.085, 0.96),
  ];
  const balusterGeo = trackGeo(new THREE.LatheGeometry(balusterProfile, 10));
  const balusterCoords: [number, number][] = [];
  for (let x = -4.6; x <= 4.61; x += 0.44) {
    if (Math.abs(x - -1.8) < 0.36 || Math.abs(x - 1.8) < 0.36) continue;
    balusterCoords.push([x, -8.84]);
  }
  for (const sx of [-5.22, 5.22]) {
    for (let z = -8.2; z <= -5.5; z += 0.48) {
      balusterCoords.push([sx, z]);
    }
  }
  const balusters = new THREE.InstancedMesh(balusterGeo, trimStoneMat, balusterCoords.length);
  const dummy = new THREE.Object3D();
  balusterCoords.forEach(([bx, bz], idx) => {
    dummy.position.set(bx, -0.04, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    balusters.setMatrixAt(idx, dummy.matrix);
  });
  balusters.instanceMatrix.needsUpdate = true;
  balusters.computeBoundingSphere();
  balcony.add(balusters);

  // ---------------------------------------------------------------------------
  // 3. LATVERIAN VALLEY, CURVING COBBLE STREET, 4 HOUSES & CHURCH BELL TOWER
  // ---------------------------------------------------------------------------
  const village = new THREE.Group();
  village.name = 'latveria_village';
  group.add(village);

  // Snow-covered contoured valley extending far into fog
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(180, 155, 42, 38));
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i) - 62;
    let y = -14.0;
    // Gentle valley flanks rising slightly away from street corridor
    const corridor = Math.max(0, Math.abs(x + Math.sin(z * 0.06) * 4.5) - 9.0);
    y += Math.pow(corridor, 1.32) * 0.14;
    if (z < -56) {
      y += Math.min(22.0, Math.pow((-56 - z) * 0.25, 1.32));
    }
    tPos.setZ(i, z);
    tPos.setY(i, y);
  }
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, snowMat);
  terrainMesh.receiveShadow = true;
  village.add(terrainMesh);

  // Curving damp cobblestone street (offset above terrain y = -13.94 so zero Z-fighting)
  const streetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-12, -13.92, -16),
    new THREE.Vector3(-3.5, -13.92, -22),
    new THREE.Vector3(2.8, -13.92, -30),
    new THREE.Vector3(1.2, -13.92, -39),
    new THREE.Vector3(-4.2, -13.92, -49),
  ]);
  const streetGeo = trackGeo(buildCurvedStreetGeometry(streetCurve, 4.8, 48));
  const streetMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.cobbleAlbedo,
    bumpMap: tex.cobbleBump,
    bumpScale: 0.08,
    roughnessMap: tex.cobbleRoughness,
    roughness: 1.0, // roughnessMap drives 0.36-0.49 damp cobbles vs 0.91 matte snow
    metalness: 0.06,
  }));
  const streetMesh = new THREE.Mesh(streetGeo, streetMat);
  streetMesh.receiveShadow = true;
  village.add(streetMesh);

  // Smoke puffs registry tied to state.windFactor
  const smokePuffs: SmokePuffData[] = [];
  const smokeMat = trackMat(new THREE.MeshBasicMaterial({
    map: tex.smokePuff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    color: 0xb4c4d8,
    side: THREE.DoubleSide,
  }));
  const smokeGeo = trackGeo(new THREE.PlaneGeometry(1.9, 1.9));
  const rSmoke = createSeededRng(7717);

  // 4 Modular Gabled Half-Timber European Houses
  const buildHouse = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    litWindow: boolean
  ) => {
    const hg = new THREE.Group();
    hg.position.set(x, -14.0, z);
    hg.rotation.y = rotY;

    // Grounded stone plinth foundation
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.3, 1.15, d + 0.3)), stoneMat);
    base.position.y = 0.52;
    hg.add(base);

    // Plaster main body
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), plasterMat);
    body.position.y = 1.05 + h * 0.5;
    hg.add(body);

    // Dark timber half-timber framing posts & crossbeams
    for (const sx of [-w * 0.5, 0, w * 0.5]) {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, h, d + 0.14)), timberMat);
      post.position.set(sx, 1.05 + h * 0.5, 0);
      hg.add(post);
    }
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.16, 0.2, d + 0.16)), timberMat);
    band.position.y = 1.05 + h * 0.52;
    hg.add(band);

    // Gabled roof prism + steep slate pitch + thick matte snow cap
    const roofH = Math.max(2.6, w * 0.56);
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-w * 0.58, 0);
    roofShape.lineTo(w * 0.58, 0);
    roofShape.lineTo(0, roofH);
    roofShape.closePath();
    const gableGeo = trackGeo(new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.7, bevelEnabled: false }));
    gableGeo.translate(0, 0, -(d + 0.7) * 0.5);
    const gableMesh = new THREE.Mesh(gableGeo, slateRoofMat);
    gableMesh.position.y = 1.02 + h;
    hg.add(gableMesh);

    // Thick matte snow blanket along each roof pitch
    const slopeLen = Math.hypot(w * 0.58, roofH) + 0.15;
    const pitchAng = Math.atan2(roofH, w * 0.58);
    for (const side of [-1, 1]) {
      const snowSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(slopeLen, 0.22, d + 0.65)), snowMat);
      snowSlab.position.set(side * w * 0.29, 1.02 + h + roofH * 0.5 + 0.12, 0);
      snowSlab.rotation.z = -side * pitchAng;
      hg.add(snowSlab);
    }

    // Small mullion windows (mostly dark cold pre-dawn, rare tiny warm candlelit pane)
    const darkWinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16202e, roughness: 0.28, metalness: 0.2 }));
    const warmWinMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xffd08a,
      emissive: 0xd98028,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }));
    for (let wi = 0; wi < 2; wi++) {
      const wx = wi === 0 ? -w * 0.24 : w * 0.24;
      const pane = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.72, 0.96)),
        litWindow && wi === 0 ? warmWinMat : darkWinMat
      );
      pane.position.set(wx, 1.05 + h * 0.64, d * 0.5 + 0.04);
      hg.add(pane);
    }

    // Stone chimney + cool smoke plume sprites
    const chimX = w * 0.28;
    const chimH = roofH + 1.4;
    const chim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, chimH, 0.68)), stoneMat);
    chim.position.set(chimX, 1.0 + h + chimH * 0.36, -d * 0.18);
    hg.add(chim);

    const worldChim = new THREE.Vector3(chimX, 1.0 + h + chimH * 0.86, -d * 0.18);
    worldChim.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    worldChim.add(hg.position);

    for (let p = 0; p < 5; p++) {
      const sp = new THREE.Mesh(smokeGeo, smokeMat.clone());
      trackMat(sp.material);
      sp.position.copy(worldChim);
      village.add(sp);
      smokePuffs.push({
        sprite: sp,
        baseX: worldChim.x,
        baseY: worldChim.y,
        baseZ: worldChim.z,
        phase: rSmoke(),
        speed: 0.14 + rSmoke() * 0.07,
        maxRise: 7.5 + rSmoke() * 2.5,
        driftSign: rSmoke() > 0.5 ? 1 : -1,
      });
    }

    village.add(hg);
  };

  buildHouse(-9.2, -23.5, 4.6, 3.8, 5.6, 0.42, true);
  buildHouse(7.8, -24.8, 5.1, 4.2, 5.4, -0.34, false);
  buildHouse(8.4, -33.2, 4.8, 3.6, 5.2, -0.18, true);
  buildHouse(-1.4, -40.8, 4.4, 3.5, 4.8, 0.22, false);

  // Church Bell Tower with Verdigris Copper Spire & Lathed Bronze Bell (bellPivot exposed!)
  const church = new THREE.Group();
  church.name = 'church_bell_tower';
  church.position.set(-7.2, -14.0, -34.0);
  village.add(church);

  const nave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 6.2, 9.2)), stoneMat);
  nave.position.set(-3.2, 3.1, -0.6);
  church.add(nave);
  const naveRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.6, 4.2, 4)), slateRoofMat);
  naveRoof.rotation.y = Math.PI * 0.25;
  naveRoof.scale.set(0.92, 1, 1.48);
  naveRoof.position.set(-3.2, 8.2, -0.6);
  church.add(naveRoof);

  // Lower stone tower shaft
  const towerBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.1, 12.6, 4.1)), stoneMat);
  towerBase.position.set(0, 6.3, 0);
  church.add(towerBase);

  // Corner stone buttresses
  for (const bx of [-2.05, 2.05]) {
    for (const bz of [-2.05, 2.05]) {
      const but = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 9.4, 0.68)), stoneMat);
      but.position.set(bx, 4.7, bz);
      church.add(but);
    }
  }

  // Open belfry corner stone pillars (y = 12.6 .. 16.4)
  for (const bx of [-1.55, 1.55]) {
    for (const bz of [-1.55, 1.55]) {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 3.8, 0.62)), stoneMat);
      col.position.set(bx, 14.5, bz);
      church.add(col);
    }
  }
  // Belfry top cornice + verdigris copper steeple spire
  const belfryCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.3, 0.65, 4.3)), stoneMat);
  belfryCap.position.set(0, 16.6, 0);
  church.add(belfryCap);
  const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.35, 9.8, 8)), copperMat);
  spire.position.set(0, 21.8, 0);
  church.add(spire);
  const finial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 1.6, 6)), ironMat);
  finial.position.set(0, 27.3, 0);
  church.add(finial);
  const crossBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.08, 0.08)), ironMat);
  crossBar.position.set(0, 27.6, 0);
  church.add(crossBar);

  // Bell Yoke & Lathed Bronze Bell + Clapper (pivot in world coords at (-7.2, 1.6, -34.0))
  const bellPivot = new THREE.Object3D();
  bellPivot.name = 'church_bell_pivot';
  bellPivot.position.set(0, 15.6, 0);
  church.add(bellPivot);

  const yoke = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.24, 0.28)), timberMat);
  bellPivot.add(yoke);
  const bellProfile = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.32, -0.06),
    new THREE.Vector2(0.46, -0.35),
    new THREE.Vector2(0.56, -0.82),
    new THREE.Vector2(0.84, -1.28),
    new THREE.Vector2(0.92, -1.36),
    new THREE.Vector2(0.78, -1.36),
    new THREE.Vector2(0.48, -0.82),
    new THREE.Vector2(0.28, -0.14),
    new THREE.Vector2(0.02, -0.1),
  ];
  const bellMesh = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(bellProfile, 24)), bronzeMat);
  bellMesh.position.y = -0.05;
  bellPivot.add(bellMesh);
  const clapper = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), ironMat);
  clapper.position.y = -1.38;
  bellPivot.add(clapper);

  // ---------------------------------------------------------------------------
  // 4. CASTLE DOOM CRAGGY DARK BASALT RIDGE (z < -45)
  // ---------------------------------------------------------------------------
  const ridge = new THREE.Group();
  ridge.name = 'castle_doom_ridge';
  group.add(ridge);

  // Hash displacement by quantized 3D position so ConeGeometry UV-seam vertices move identically (ZERO vertical slits!)
  const vertexDisp = (x: number, y: number, z: number, seed: number): [number, number] => {
    const qx = Math.round(x * 10);
    const qy = Math.round(y * 10);
    const qz = Math.round(z * 10);
    const h1 = Math.sin(qx * 12.9898 + qy * 78.233 + qz * 37.719 + seed * 4.1) * 43758.5453;
    const h2 = Math.sin(qx * 93.9898 + qy * 67.345 + qz * 19.123 + seed * 9.7) * 28412.7123;
    const f1 = h1 - Math.floor(h1);
    const f2 = h2 - Math.floor(h2);
    return [(f1 - 0.5) * 4.6, (f2 - 0.5) * 4.2];
  };

  const peakSpecs: [number, number, number, number, number, number][] = [
    [-46, -15, -72, 26, 20, 1],
    [-25, -15, -66, 22, 23, 2],
    [-4, -15, -70, 25, 26, 3],
    [18, -15, -64, 22, 21, 4],
    [39, -15, -72, 25, 19, 5],
    [58, -15, -76, 24, 17, 6],
  ];
  for (const [px, py, pz, radius, height, seed] of peakSpecs) {
    const cragGeo = trackGeo(new THREE.ConeGeometry(radius, height, 8, 3));
    const cp = cragGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const vx = cp.getX(i);
      const vy = cp.getY(i);
      const vz = cp.getZ(i);
      if (vy < height * 0.42 && vy > -height * 0.48) {
        const [dx, dz] = vertexDisp(vx, vy, vz, seed);
        cp.setX(i, vx + dx);
        cp.setZ(i, vz + dz);
      }
    }
    cragGeo.computeVertexNormals();
    const crag = new THREE.Mesh(cragGeo, castleBasaltMat);
    crag.position.set(px, py + height * 0.5, pz);
    ridge.add(crag);
  }

  // Broad saddle massif anchoring Castle Doom firmly into the central mountain summit
  const massifGeo = trackGeo(new THREE.CylinderGeometry(7.2, 16.5, 18.0, 9));
  const massif = new THREE.Mesh(massifGeo, castleBasaltMat);
  massif.position.set(-4, -5.0, -69);
  ridge.add(massif);

  // Brooding dark Castle Doom silhouette embedded flush into the central peak summit
  const citadel = new THREE.Group();
  citadel.position.set(-4, 2.5, -69);
  ridge.add(citadel);
  const keepWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.8, 6.8, 6.0)), castleBasaltMat);
  keepWall.position.y = 3.4;
  citadel.add(keepWall);
  const towers: [number, number, number, number][] = [
    [-5.8, 1.0, 2.0, 10.2],
    [0.0, -0.6, 2.5, 13.0],
    [5.4, 0.8, 1.9, 9.4],
  ];
  for (const [tx, tz, tr, th] of towers) {
    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(tr * 0.88, tr, th, 8)), castleBasaltMat);
    shaft.position.set(tx, th * 0.5, tz);
    citadel.add(shaft);
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(tr * 1.18, 4.4, 8)), slateRoofMat);
    roof.position.set(tx, th + 2.1, tz);
    citadel.add(roof);
  }

  // Bare winter pine silhouettes scattered sparingly along valley edges (InstancedMesh)
  const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 2.0, 6));
  const pineTierGeo = trackGeo(new THREE.ConeGeometry(1.5, 4.4, 6));
  const pineCoords: [number, number, number][] = [
    [-14.5, -14, -22], [-15.8, -14, -28], [-13.2, -14, -36],
    [13.4, -14, -20], [14.8, -14, -29], [12.8, -14, -38],
    [-11.5, -14, -44], [10.8, -14, -45], [4.5, -14, -48],
    [-18.2, -13, -34], [17.4, -13, -35], [-21.0, -12, -46],
    [20.2, -12, -44], [-5.8, -14, -24],
  ];
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x162229, roughness: 0.92 }));
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, timberMat, pineCoords.length);
  const pineCanopies = new THREE.InstancedMesh(pineTierGeo, pineMat, pineCoords.length * 2);
  const rPine = createSeededRng(8803);
  pineCoords.forEach(([px, py, pz], i) => {
    const s = 0.85 + rPine() * 0.35;
    dummy.position.set(px, py + s, pz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, rPine() * 6, 0);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, py + 3.4 * s, pz);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineCanopies.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(px, py + 5.6 * s, pz);
    dummy.scale.set(s * 0.72, s * 0.78, s * 0.72);
    dummy.updateMatrix();
    pineCanopies.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  pineTrunks.computeBoundingSphere();
  pineCanopies.computeBoundingSphere();
  village.add(pineTrunks, pineCanopies);

  // ---------------------------------------------------------------------------
  // 5. DUAL THREE.POINTS SYSTEMS (depthWrite: false)
  // ---------------------------------------------------------------------------
  // A. 650 upward-drifting pale-blue exterior snowflakes
  const snowCount = 650;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowPhases = new Float32Array(snowCount);
  const snowSpeeds = new Float32Array(snowCount);
  const rSnow = createSeededRng(9911);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (rSnow() - 0.5) * 34;
    snowPositions[i * 3 + 1] = -15 + rSnow() * 27;
    snowPositions[i * 3 + 2] = -5.5 - rSnow() * 34;
    snowPhases[i] = rSnow() * Math.PI * 2;
    snowSpeeds[i] = 0.7 + rSnow() * 0.6;
  }
  const snowGeo = trackGeo(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPointsMat = trackMat(new THREE.PointsMaterial({
    map: tex.softSnow,
    color: 0xc2daf4,
    size: 0.24,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    sizeAttenuation: true,
  }));
  const snowPoints = new THREE.Points(snowGeo, snowPointsMat);
  snowPoints.name = 'latveria_snow_points';
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // B. 220 warm golden suspended interior dust motes inside amber lamp cone
  const dustCount = 220;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBase = new Float32Array(dustCount * 3);
  const dustPhases = new Float32Array(dustCount);
  const rDust = createSeededRng(5521);
  for (let i = 0; i < dustCount; i++) {
    const bx = 1.65 + (rDust() - 0.5) * 6.8;
    const by = 0.45 + rDust() * 3.4;
    const bz = -2.2 + (rDust() - 0.5) * 5.6;
    dustBase[i * 3] = bx;
    dustBase[i * 3 + 1] = by;
    dustBase[i * 3 + 2] = bz;
    dustPositions[i * 3] = bx;
    dustPositions[i * 3 + 1] = by;
    dustPositions[i * 3 + 2] = bz;
    dustPhases[i] = rDust() * Math.PI * 2;
  }
  const dustGeo = trackGeo(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustPointsMat = trackMat(new THREE.PointsMaterial({
    map: tex.softSnow,
    color: 0xffc87a,
    size: 0.085,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  }));
  const dustPoints = new THREE.Points(dustGeo, dustPointsMat);
  dustPoints.name = 'workshop_dust_motes';
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  // ---------------------------------------------------------------------------
  // 6. LIGHTING (5600K Cold Blue Exterior vs 2900K Warm Amber Interior)
  // ---------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight('#8fb6e8', '#141c26', 0.56);
  group.add(hemi);

  const moonKey = new THREE.DirectionalLight('#cfe2ff', 1.35);
  moonKey.position.set(-14, 18, -28);
  moonKey.shadow.mapSize.set(1024, 1024);
  moonKey.shadow.camera.near = 2;
  moonKey.shadow.camera.far = 90;
  moonKey.shadow.camera.left = -18;
  moonKey.shadow.camera.right = 18;
  moonKey.shadow.camera.top = 18;
  moonKey.shadow.camera.bottom = -18;
  moonKey.shadow.bias = -0.0005;
  moonKey.shadow.normalBias = 0.02;
  group.add(moonKey);

  const workshopAmber = new THREE.PointLight('#ffaa4a', 26.0, 14.5, 2);
  workshopAmber.position.set(1.85, 3.05, -2.6);
  group.add(workshopAmber);

  const forgeBounce = new THREE.PointLight('#8a260c', 3.6, 6.8, 2);
  forgeBounce.position.set(-4.85, 0.95, -0.2);
  group.add(forgeBounce);

  const radioGlow = new THREE.PointLight('#ff8338', 1.65, 3.6, 2);
  radioGlow.position.set(3.92, 1.18, -3.72);
  group.add(radioGlow);

  // ---------------------------------------------------------------------------
  // 7. EXPOSED ANCHORS FOR RIGS & PROPS
  // ---------------------------------------------------------------------------
  const anchors: Day1WorldAnchors = {
    workbenchTop: new THREE.Vector3(3.15, 0.92, -3.85),
    mugSpot: new THREE.Vector3(2.26, 0.92, -3.56),
    hearthKindlingSpot: new THREE.Vector3(-4.68, 0.08, 1.02),
    maskRackSpot: new THREE.Vector3(-2.45, 1.48, -3.88),
    radioSpot: new THREE.Vector3(4.02, 0.92, -3.96),
    leftDoorPivot,
    rightDoorPivot,
    windowFocus: new THREE.Vector3(3.35, 2.52, -4.92),
    balconySpot: new THREE.Vector3(0.0, -0.04, -7.2),
    bellPivot,
  };

  let smoothDoorOpen = 0;

  return {
    group,
    anchors,
    lights: {
      hemi,
      moonKey,
      workshopAmber,
      forgeBounce,
      radioGlow,
    },
    update: (t: number, dt: number, state?: Partial<Day1WorldState>) => {
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      const snowInvert = state?.snowInvert ?? 0.65;
      const targetDoor = state?.doorOpen ?? 0;
      const radioActive = state?.radioActive ?? 0.85;
      const windFactor = state?.windFactor ?? 0.12;

      // Smooth hinged double balcony doors opening outward
      smoothDoorOpen = THREE.MathUtils.damp(smoothDoorOpen, targetDoor, 4.5, safeDt);
      const doorAng = computeDoorAngle(smoothDoorOpen);
      leftDoorPivot.rotation.y = doorAng;
      rightDoorPivot.rotation.y = -doorAng;

      // Subtle eerie church bell pendulum sway as air stills
      bellPivot.rotation.z = Math.sin(t * 0.7) * 0.025 * (0.4 + windFactor * 0.6);

      // Update exterior 650 snowflakes (fall -> stall -> upward drift)
      const vyBase = computeSnowVelocity(snowInvert);
      const sAttr = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        const idx = i * 3;
        const spd = snowSpeeds[i];
        const ph = snowPhases[i];
        let x = snowPositions[idx] + Math.sin(t * 0.55 + ph) * (0.14 + windFactor * 0.6) * safeDt;
        let y = snowPositions[idx + 1] + vyBase * spd * safeDt;
        const z = snowPositions[idx + 2];

        if (y > 12) y = -15;
        if (y < -15) y = 12;
        if (x > 17) x = -17;
        if (x < -17) x = 17;

        snowPositions[idx] = x;
        snowPositions[idx + 1] = y;
        snowPositions[idx + 2] = z;
      }
      sAttr.needsUpdate = true;

      // Update interior 220 warm golden dust motes
      const dAttr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const idx = i * 3;
        const ph = dustPhases[i];
        dustPositions[idx] = dustBase[idx] + Math.sin(t * 0.34 + ph) * 0.16;
        dustPositions[idx + 1] = dustBase[idx + 1] + Math.cos(t * 0.28 + ph * 1.3) * 0.14;
        dustPositions[idx + 2] = dustBase[idx + 2] + Math.sin(t * 0.24 + ph * 0.7) * 0.12;
      }
      dAttr.needsUpdate = true;

      // Chimney smoke plumes rise straight up as windFactor drops 1 -> 0
      for (const puff of smokePuffs) {
        const prog = (puff.phase + t * puff.speed) % 1;
        const rise = prog * puff.maxRise;
        const windDrift = windFactor * prog * 4.2;
        puff.sprite.position.set(
          puff.baseX + windDrift + Math.sin(t * 0.4 + puff.phase * 6.28) * (0.15 + windFactor * 0.5) * puff.driftSign,
          puff.baseY + rise,
          puff.baseZ + windFactor * prog * 0.9
        );
        const scale = 0.7 + prog * 2.2;
        puff.sprite.scale.set(scale, scale, 1);
        const mat = puff.sprite.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(prog * Math.PI) * 0.38;
      }

      // Subtle living micro-breaths on workshop practicals
      workshopAmber.intensity = 25.0 + Math.sin(t * 2.3) * 0.65 + Math.sin(t * 7.1) * 0.25;
      forgeBounce.intensity = 3.2 + Math.sin(t * 1.15) * 0.45 + Math.sin(t * 3.7) * 0.2;
      const flicker = 0.92 + 0.08 * Math.sin(t * 23.0) * Math.cos(t * 11.7);
      radioGlow.intensity = THREE.MathUtils.clamp(radioActive, 0, 1) * 1.7 * flicker;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
