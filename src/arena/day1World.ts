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
  // 3. LATVERIAN VALLEY, CURVING COBBLE STREET, ALPINE VILLAGE & CHURCH TOWER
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

  // Shallow snow-banked icy brook crossing snugly beneath the stone arch bridge near z ~ -35.5
  const brookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-22, -14.03, -39.2),
    new THREE.Vector3(-8.5, -14.03, -37.2),
    new THREE.Vector3(1.8, -14.03, -35.6),
    new THREE.Vector3(12.5, -14.03, -33.2),
    new THREE.Vector3(24.0, -14.03, -30.5),
  ]);
  const brookGeo = trackGeo(buildCurvedStreetGeometry(brookCurve, 1.85, 36));
  const iceBrookMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x2f4b68,
    roughness: 0.28,
    metalness: 0.28,
  }));
  const brookMesh = new THREE.Mesh(brookGeo, iceBrookMat);
  brookMesh.receiveShadow = true;
  village.add(brookMesh);

  // Curving damp cobblestone street (offset above terrain y = -13.94 so zero Z-fighting)
  const streetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-12, -13.91, -16),
    new THREE.Vector3(-3.5, -13.91, -22),
    new THREE.Vector3(2.8, -13.91, -30),
    new THREE.Vector3(1.2, -13.91, -39),
    new THREE.Vector3(-4.2, -13.91, -49),
  ]);
  const streetGeo = trackGeo(buildCurvedStreetGeometry(streetCurve, 4.9, 48));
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

  // Subtle cobbled curb ribbon lining both edges of the street
  const buildStoneCurbRibbon = (sideSign: number, startU: number, endU: number, segs: number) => {
    const wallPts: THREE.Vector3[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const pt = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const u = THREE.MathUtils.lerp(startU, endU, i / segs);
      streetCurve.getPointAt(u, pt);
      streetCurve.getTangentAt(u, tangent);
      tangent.y = 0;
      if (tangent.lengthSq() < 1e-6) tangent.set(0, 0, -1);
      tangent.normalize();
      side.crossVectors(tangent, up).normalize();
      const hw = 2.65 + (0.92 + Math.sin(u * Math.PI) * 0.16 - 1.0) * 2.2;
      wallPts.push(new THREE.Vector3(pt.x + side.x * hw * sideSign, -13.68, pt.z + side.z * hw * sideSign));
    }
    const wallCurve = new THREE.CatmullRomCurve3(wallPts);
    const segLen = wallPts.length - 1;
    for (let i = 0; i < segLen; i++) {
      const a = wallPts[i];
      const b = wallPts[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) + 0.08;
      const ang = Math.atan2(dx, dz);
      const midX = (a.x + b.x) * 0.5;
      const midZ = (a.z + b.z) * 0.5;
      const wallSeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.72, len)), stoneMat);
      wallSeg.position.set(midX, -13.68, midZ);
      wallSeg.rotation.y = ang;
      wallSeg.receiveShadow = true;
      wallSeg.castShadow = true;
      village.add(wallSeg);

      const capSeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.14, len + 0.02)), trimStoneMat);
      capSeg.position.set(midX, -13.28, midZ);
      capSeg.rotation.y = ang;
      village.add(capSeg);

      const snowCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.08, len + 0.02)), snowMat);
      snowCap.position.set(midX, -13.18, midZ);
      snowCap.rotation.y = ang;
      village.add(snowCap);
    }
    // Anchoring stone end piers
    for (const endP of [wallCurve.getPointAt(0), wallCurve.getPointAt(1)]) {
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 1.05, 0.68)), stoneMat);
      pier.position.set(endP.x, -13.52, endP.z);
      village.add(pier);
      const pierCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.46, 0.28, 4)), trimStoneMat);
      pierCap.rotation.y = Math.PI * 0.25;
      pierCap.position.set(endP.x, -12.88, endP.z);
      village.add(pierCap);
      const pierSnow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.36, 0.14, 4)), snowMat);
      pierSnow.rotation.y = Math.PI * 0.25;
      pierSnow.position.set(endP.x, -12.74, endP.z);
      village.add(pierSnow);
    }
  };
  buildStoneCurbRibbon(-1, 0.08, 0.48, 8);
  buildStoneCurbRibbon(1, 0.16, 0.56, 8);
  buildStoneCurbRibbon(-1, 0.72, 0.94, 5);
  buildStoneCurbRibbon(1, 0.74, 0.95, 5);

  // Stone Arched Footbridge / Culvert Bridge spanning the icy brook along the street curve
  {
    const bridgePt = streetCurve.getPointAt(0.605);
    const bridgeTan = streetCurve.getTangentAt(0.605);
    bridgeTan.y = 0;
    bridgeTan.normalize();
    const bridgeYaw = Math.atan2(bridgeTan.x, bridgeTan.z);
    const bridge = new THREE.Group();
    bridge.name = 'village_stone_footbridge';
    bridge.position.set(bridgePt.x, -14.0, bridgePt.z);
    bridge.rotation.y = bridgeYaw;

    // Slight hump deck profile matching arched span across brook
    const archSpan = 4.6;
    const bridgeW = 5.4;
    const archShape = new THREE.Shape();
    archShape.moveTo(-archSpan * 0.5, 0);
    archShape.lineTo(-archSpan * 0.5, 0.95);
    archShape.quadraticCurveTo(0, 1.55, archSpan * 0.5, 0.95);
    archShape.lineTo(archSpan * 0.5, 0);
    archShape.lineTo(archSpan * 0.34, 0);
    archShape.absarc(0, 0.05, archSpan * 0.34, 0, Math.PI, false);
    archShape.closePath();

    const archDeckGeo = trackGeo(new THREE.ExtrudeGeometry(archShape, {
      depth: bridgeW,
      bevelEnabled: false,
      curveSegments: 16,
    }));
    archDeckGeo.translate(0, 0, -bridgeW * 0.5);
    // Rotate so span runs along street tangent (Z axis in bridge local space)
    archDeckGeo.rotateY(Math.PI * 0.5);
    const archDeck = new THREE.Mesh(archDeckGeo, stoneMat);
    archDeck.receiveShadow = true;
    archDeck.castShadow = true;
    bridge.add(archDeck);

    // Cobbled crown roadway strip across bridge top so wet cobbles flow continuously over the arch
    const roadPos: number[] = [];
    const roadUvs: number[] = [];
    const roadIdx: number[] = [];
    const rSegs = 12;
    const roadHW = bridgeW * 0.5 - 0.44;
    for (let i = 0; i <= rSegs; i++) {
      const u = i / rSegs;
      const zOff = (u - 0.5) * archSpan;
      const yOff = 0.96 + Math.sin(u * Math.PI) * 0.34;
      roadPos.push(-roadHW, yOff, zOff, roadHW, yOff, zOff);
      roadUvs.push(0, u * 1.4, 1, u * 1.4);
      if (i < rSegs) {
        const b = i * 2;
        roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const roadGeo = trackGeo(new THREE.BufferGeometry());
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIdx);
    roadGeo.computeVertexNormals();
    const roadDeck = new THREE.Mesh(roadGeo, streetMat);
    roadDeck.receiveShadow = true;
    bridge.add(roadDeck);

    // Cobbled humped bridge parapet walls + snow caps + stone voussoir ribs on both sides
    for (const side of [-1, 1]) {
      const px = side * (bridgeW * 0.5 - 0.24);
      const paraShape = new THREE.Shape();
      paraShape.moveTo(-archSpan * 0.52, 0.72);
      paraShape.quadraticCurveTo(0, 1.38, archSpan * 0.52, 0.72);
      paraShape.lineTo(archSpan * 0.52, 1.32);
      paraShape.quadraticCurveTo(0, 2.02, -archSpan * 0.52, 1.32);
      paraShape.closePath();
      const paraGeo = trackGeo(new THREE.ExtrudeGeometry(paraShape, { depth: 0.42, bevelEnabled: false, curveSegments: 14 }));
      paraGeo.translate(0, 0, -0.21);
      paraGeo.rotateY(Math.PI * 0.5);
      const para = new THREE.Mesh(paraGeo, stoneMat);
      para.position.x = px;
      para.castShadow = true;
      bridge.add(para);

      // Curved snow coping ribbon along top of parapet
      const copePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const zOff = (u - 0.5) * archSpan * 1.04;
        const yOff = 1.38 + Math.sin(u * Math.PI) * 0.34;
        copePts.push(new THREE.Vector3(px, yOff, zOff));
      }
      const copeGeo = trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(copePts), 14, 0.19, 6, false));
      const copeSnow = new THREE.Mesh(copeGeo, snowMat);
      bridge.add(copeSnow);

      // Arch stone voussoir trim ring on each bridge face
      const vRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(archSpan * 0.35, 0.14, 6, 18, Math.PI)), trimStoneMat);
      vRing.rotation.y = Math.PI * 0.5;
      vRing.position.set(side * (bridgeW * 0.5 - 0.02), 0.08, 0);
      bridge.add(vRing);

      // Four corner bollard posts framing bridge approaches
      for (const bz of [-archSpan * 0.5, archSpan * 0.5]) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 1.48, 0.62)), stoneMat);
        post.position.set(px, 0.74, bz);
        bridge.add(post);
        const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 0.28, 4)), trimStoneMat);
        cap.rotation.y = Math.PI * 0.25;
        cap.position.set(px, 1.62, bz);
        bridge.add(cap);
        const pSnow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.12, 4)), snowMat);
        pSnow.rotation.y = Math.PI * 0.25;
        pSnow.position.set(px, 1.72, bz);
        bridge.add(pSnow);
      }
    }
    village.add(bridge);
  }

  // Shared procedural radial amber light pool texture for village streetlamps
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d')!;
  const grad = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 190, 96, 0.85)');
  grad.addColorStop(0.32, 'rgba(240, 146, 48, 0.42)');
  grad.addColorStop(0.7, 'rgba(180, 92, 24, 0.12)');
  grad.addColorStop(1.0, 'rgba(120, 56, 12, 0.0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  const lampPoolTex = new THREE.CanvasTexture(glowCanvas);
  lampPoolTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(lampPoolTex);

  const lampPoolMat = trackMat(new THREE.MeshBasicMaterial({
    map: lampPoolTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }));
  const lampGlassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffe0a8,
    emissive: 0xffa638,
    emissiveIntensity: 2.1,
    roughness: 0.28,
    metalness: 0.0,
  }));

  // 6 Wrought-Iron Village Streetlamps lining the curving cobblestone square
  const streetLampSpecs: { u: number; side: number; withLight?: boolean }[] = [
    { u: 0.16, side: 1 },
    { u: 0.30, side: -1, withLight: true },
    { u: 0.44, side: 1, withLight: true },
    { u: 0.56, side: -1 },
    { u: 0.72, side: 1 },
    { u: 0.86, side: -1 },
  ];
  const lampUp = new THREE.Vector3(0, 1, 0);
  const lampTan = new THREE.Vector3();
  const lampSide = new THREE.Vector3();
  const lampPt = new THREE.Vector3();
  const lampPoolGeo = trackGeo(new THREE.PlaneGeometry(7.2, 7.2));

  for (const spec of streetLampSpecs) {
    streetCurve.getPointAt(spec.u, lampPt);
    streetCurve.getTangentAt(spec.u, lampTan);
    lampTan.y = 0;
    lampTan.normalize();
    lampSide.crossVectors(lampTan, lampUp).normalize();
    const offsetDist = 2.68;
    const lx = lampPt.x + lampSide.x * offsetDist * spec.side;
    const lz = lampPt.z + lampSide.z * offsetDist * spec.side;
    const faceStreetYaw = Math.atan2(-lampSide.x * spec.side, -lampSide.z * spec.side);

    const lamp = new THREE.Group();
    lamp.position.set(lx, -13.95, lz);
    lamp.rotation.y = faceStreetYaw;

    // Octagonal stone base plinth + cast-iron collar
    const lPlinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.46, 8)), trimStoneMat);
    lPlinth.position.y = 0.23;
    lamp.add(lPlinth);
    const lBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.19, 0.72, 8)), ironMat);
    lBase.position.y = 0.82;
    lamp.add(lBase);
    // Tapered wrought-iron pole + mid decorative collar ring
    const lPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.088, 3.2, 8)), ironMat);
    lPole.position.y = 2.7;
    lPole.castShadow = true;
    lamp.add(lPole);
    const lCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.025, 6, 10)), ironMat);
    lCollar.rotation.x = Math.PI * 0.5;
    lCollar.position.y = 2.15;
    lamp.add(lCollar);
    // Ladder rest cross-bar
    const lCross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.045, 0.045)), ironMat);
    lCross.position.y = 3.85;
    lamp.add(lCross);

    // Gooseneck curved iron bracket extending over cobbles
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 4.18, 0),
      new THREE.Vector3(0, 4.58, 0.18),
      new THREE.Vector3(0, 4.62, 0.52),
      new THREE.Vector3(0, 4.38, 0.62),
    ]);
    const hook = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(hookCurve, 12, 0.036, 6, false)), ironMat);
    lamp.add(hook);

    // Hexagonal glowing lantern housing
    const lanternHead = new THREE.Group();
    lanternHead.position.set(0, 4.08, 0.62);
    const hCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.28, 6)), ironMat);
    hCap.position.y = 0.3;
    lanternHead.add(hCap);
    const hFinial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 6, 6)), ironMat);
    hFinial.position.y = 0.48;
    lanternHead.add(hFinial);
    const hGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.14, 0.38, 6)), lampGlassMat);
    lanternHead.add(hGlass);
    const hBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.08, 0.12, 6)), ironMat);
    hBase.position.y = -0.24;
    lanternHead.add(hBase);
    lamp.add(lanternHead);

    // Soft warm amber light pool projected on the damp cobbles & snow edge
    const pool = new THREE.Mesh(lampPoolGeo, lampPoolMat);
    pool.rotation.x = -Math.PI * 0.5;
    pool.position.set(0, 0.08, 1.05);
    lamp.add(pool);

    if (spec.withLight) {
      const pLight = new THREE.PointLight('#ffaa4a', 14.0, 12.5, 2);
      pLight.position.set(0, 3.85, 0.85);
      lamp.add(pLight);
    }

    village.add(lamp);
  }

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
  const rWin = createSeededRng(4139);

  // Shared cottage palette materials (weathered shutters, leaded glass, warm amber panes, dark oak)
  const darkWinMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x162230,
    roughness: 0.24,
    metalness: 0.28,
  }));
  const warmWinBrightMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffd592,
    emissive: 0xe88b26,
    emissiveIntensity: 1.38,
    roughness: 0.34,
  }));
  const warmWinSoftMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf4bd74,
    emissive: 0xc9701c,
    emissiveIntensity: 0.82,
    roughness: 0.38,
  }));
  const shutterSlateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f4352, roughness: 0.82, metalness: 0.05 }));
  const shutterPineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e3b30, roughness: 0.84, metalness: 0.04 }));
  const shutterUmberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c2d24, roughness: 0.84, metalness: 0.04 }));
  const shutterMats = [shutterSlateMat, shutterPineMat, shutterUmberMat];
  const warmPlasterTintMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xb2a594,
    map: tex.plasterWall,
    bumpMap: tex.plasterWallBump,
    bumpScale: 0.045,
    roughness: 0.92,
  }));
  const coolPlasterTintMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x98958f,
    map: tex.plasterWall,
    bumpMap: tex.plasterWallBump,
    bumpScale: 0.045,
    roughness: 0.92,
  }));
  const terracottaPotMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b3e2e, roughness: 0.85 }));

  // Helper: authentic leaded cottage window with frame, muntins, shutters, sill & snow dusting
  const addLeadedWindow = (
    parent: THREE.Object3D,
    wx: number,
    wy: number,
    wz: number,
    rotY: number,
    winW: number,
    winH: number,
    shutterMat: THREE.Material,
    forceLit?: boolean
  ) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;

    // 45% of village window panes glow cozy warm amber against pre-dawn snow
    const roll = rWin();
    const isLit = forceLit ?? roll < 0.46;
    const paneMat = isLit ? (roll < 0.24 ? warmWinBrightMat : warmWinSoftMat) : darkWinMat;

    // Recessed dark timber outer surround frame
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.14, winH + 0.14, 0.09)), timberMat);
    wg.add(frame);

    // Glass pane
    const glass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(winW, winH)), paneMat);
    glass.position.z = 0.049;
    wg.add(glass);

    // Cross leaded muntins (4–6 cozy panes)
    const vMuntin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, winH, 0.04)), ironMat);
    vMuntin.position.z = 0.058;
    wg.add(vMuntin);
    const hMuntin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW, 0.04, 0.04)), ironMat);
    hMuntin.position.set(0, winH * 0.1, 0.058);
    wg.add(hMuntin);
    if (winH > 0.82) {
      const hMuntin2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW, 0.036, 0.04)), ironMat);
      hMuntin2.position.set(0, -winH * 0.24, 0.058);
      wg.add(hMuntin2);
    }

    // Hinged angled wooden shutters
    const shW = winW * 0.44;
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(shW, winH + 0.04, 0.05)), shutterMat);
      sh.position.set(side * (winW * 0.5 + shW * 0.5 + 0.05), 0, 0.045);
      sh.rotation.y = -side * 0.22;
      wg.add(sh);
    }

    // Projecting stone/timber sill + subtle dusting of snow
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.24, 0.1, 0.22)), trimStoneMat);
    sill.position.set(0, -winH * 0.5 - 0.07, 0.06);
    wg.add(sill);
    const sSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.18, 0.045, 0.14)), snowMat);
    sSnow.position.set(0, -winH * 0.5 - 0.005, 0.1);
    wg.add(sSnow);

    parent.add(wg);
  };

  // Helper: pitched dormer window projecting cleanly from a cottage roof slope
  const addDormer = (
    parent: THREE.Object3D,
    side: number,
    zPos: number,
    eaveY: number,
    roofH: number,
    halfW: number,
    shutterMat: THREE.Material,
    forceLit?: boolean
  ) => {
    const dg = new THREE.Group();
    const frac = 0.42;
    const dx = side * halfW * (1 - frac);
    const dy = eaveY + roofH * frac - 0.25;
    dg.position.set(dx, dy, zPos);
    dg.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

    const dw = 1.15;
    const dh = 1.18;
    const dd = 1.38;
    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(dw, dh, dd)), plasterMat);
    box.position.set(0, dh * 0.5, -dd * 0.36);
    dg.add(box);
    for (const sx of [-dw * 0.5, dw * 0.5]) {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, dh, 0.11)), timberMat);
      post.position.set(sx, dh * 0.5, dd * 0.14);
      dg.add(post);
    }

    // Mini pitched gable roof + snow cap
    const dRoofShape = new THREE.Shape();
    dRoofShape.moveTo(-dw * 0.72, 0);
    dRoofShape.lineTo(dw * 0.72, 0);
    dRoofShape.lineTo(0, 0.78);
    dRoofShape.closePath();
    const dRoofGeo = trackGeo(new THREE.ExtrudeGeometry(dRoofShape, { depth: dd + 0.35, bevelEnabled: false }));
    dRoofGeo.translate(0, 0, -(dd + 0.35) * 0.5 - dd * 0.32);
    const dRoof = new THREE.Mesh(dRoofGeo, slateRoofMat);
    dRoof.position.y = dh;
    dg.add(dRoof);

    const dSlope = Math.hypot(dw * 0.72, 0.78) + 0.1;
    const dAng = Math.atan2(0.78, dw * 0.72);
    for (const s of [-1, 1]) {
      const ds = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(dSlope, 0.12, dd + 0.42)), snowMat);
      ds.position.set(s * dw * 0.36, dh + 0.44, -dd * 0.32);
      ds.rotation.z = -s * dAng;
      dg.add(ds);
    }

    addLeadedWindow(dg, 0, dh * 0.52, dd * 0.15, 0, 0.68, 0.72, shutterMat, forceLit);
    parent.add(dg);
  };

  // Multi-part European Alpine Half-Timber Cottages
  interface CottageOpts {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    rotY: number;
    shutterIdx: number;
    hasLitFront?: boolean;
    hasDormers?: number;
    plasterVariant?: number;
    smokeCount?: number;
  }
  const buildHouse = (opts: CottageOpts) => {
    const {
      x, z, w, h, d, rotY, shutterIdx,
      hasLitFront = true,
      hasDormers = 1,
      plasterVariant = 0,
      smokeCount = 5,
    } = opts;
    const hg = new THREE.Group();
    hg.position.set(x, -14.0, z);
    hg.rotation.y = rotY;

    const wallMat = plasterVariant === 1 ? warmPlasterTintMat : plasterVariant === 2 ? coolPlasterTintMat : plasterMat;
    const shMat = shutterMats[shutterIdx % shutterMats.length];

    // 1. Recessed stone foundation plinth + cap molding + corner stone quoins
    const baseH = 1.18;
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.18, baseH, d + 0.18)), stoneMat);
    base.position.y = baseH * 0.5 - 0.1;
    base.receiveShadow = true;
    base.castShadow = true;
    hg.add(base);
    const baseCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.3, 0.14, d + 0.3)), trimStoneMat);
    baseCap.position.y = baseH - 0.04;
    hg.add(baseCap);

    // 2. Ground floor (stone-trimmed slightly inset) + Jettied overhanging upper floor!
    const gH = h * 0.48;
    const uH = h * 0.52;
    const groundBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.06, gH, d - 0.06)), wallMat);
    groundBody.position.y = baseH + gH * 0.5;
    groundBody.castShadow = true;
    groundBody.receiveShadow = true;
    hg.add(groundBody);

    // Corner quoins on ground floor
    for (const qx of [-1, 1]) {
      for (const qz of [-1, 1]) {
        for (let qi = 0; qi < 3; qi++) {
          const qw = qi % 2 === 0 ? 0.42 : 0.28;
          const qd = qi % 2 === 0 ? 0.28 : 0.42;
          const quoin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(qw, 0.34, qd)), trimStoneMat);
          quoin.position.set(qx * (w * 0.5 - 0.12), baseH + 0.3 + qi * 0.56, qz * (d * 0.5 - 0.12));
          hg.add(quoin);
        }
      }
    }

    // Jettied upper story (overhangs by 0.28m on front/back/sides on carved oak corbel brackets!)
    const uW = w + 0.46;
    const uD = d + 0.42;
    const upperY0 = baseH + gH;
    const upperBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(uW, uH, uD)), wallMat);
    upperBody.position.y = upperY0 + uH * 0.5;
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    hg.add(upperBody);

    // Carved oak jetty bressummer beams & corbel brackets supporting the overhang
    const bressummer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(uW + 0.12, 0.2, uD + 0.12)), timberMat);
    bressummer.position.y = upperY0;
    hg.add(bressummer);
    const eavesBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(uW + 0.12, 0.18, uD + 0.12)), timberMat);
    eavesBand.position.y = upperY0 + uH - 0.08;
    hg.add(eavesBand);
    for (const bx of [-w * 0.44, -w * 0.15, w * 0.15, w * 0.44]) {
      for (const bz of [-1, 1]) {
        const corbel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.32, 0.34)), timberMat);
        corbel.position.set(bx, upperY0 - 0.16, bz * (d * 0.5 + 0.06));
        corbel.rotation.x = bz * 0.22;
        hg.add(corbel);
      }
    }

    // Authentic dark oak half-timber posts & diagonal chevron braces on upper floor
    const postXs = [-uW * 0.495, -uW * 0.22, uW * 0.22, uW * 0.495];
    for (const sx of postXs) {
      for (const sz of [-uD * 0.495, uD * 0.495]) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, uH, 0.15)), timberMat);
        post.position.set(sx, upperY0 + uH * 0.5, sz);
        hg.add(post);
      }
    }
    for (const sz of [-uD * 0.495, uD * 0.495]) {
      // Corner diagonal struts framing upper story facade
      for (const sx of [-1, 1]) {
        const brace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, uH * 0.92, 0.11)), timberMat);
        brace.position.set(sx * uW * 0.36, upperY0 + uH * 0.5, sz);
        brace.rotation.z = sx * 0.56;
        hg.add(brace);
      }
      const midRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(uW, 0.11, 0.11)), timberMat);
      midRail.position.set(0, upperY0 + uH * 0.46, sz);
      hg.add(midRail);
    }
    // Side wall vertical studs & X-braces
    for (const sx of [-uW * 0.495, uW * 0.495]) {
      for (const sz of [-uD * 0.18, uD * 0.18]) {
        const sPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, uH, 0.14)), timberMat);
        sPost.position.set(sx, upperY0 + uH * 0.5, sz);
        hg.add(sPost);
      }
      const sDiag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, uH * 0.88, 0.1)), timberMat);
      sDiag.position.set(sx, upperY0 + uH * 0.5, -uD * 0.33);
      sDiag.rotation.x = 0.52;
      hg.add(sDiag);
      const sDiag2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, uH * 0.88, 0.1)), timberMat);
      sDiag2.position.set(sx, upperY0 + uH * 0.5, uD * 0.33);
      sDiag2.rotation.x = -0.52;
      hg.add(sDiag2);
    }

    // 3. Steep overhanging gabled slate roof + triangular timbered gable end infill + thick snow blanket
    const eaveY = upperY0 + uH;
    const roofOverX = 0.62;
    const roofOverZ = 0.56;
    const roofHalfW = uW * 0.5 + roofOverX;
    const roofH = Math.max(2.9, uW * 0.62);

    // Plaster triangular gable ends beneath roof overhang
    const gableWallShape = new THREE.Shape();
    gableWallShape.moveTo(-uW * 0.5, 0);
    gableWallShape.lineTo(uW * 0.5, 0);
    gableWallShape.lineTo(0, roofH - 0.18);
    gableWallShape.closePath();
    const gableWallGeo = trackGeo(new THREE.ExtrudeGeometry(gableWallShape, { depth: uD, bevelEnabled: false }));
    gableWallGeo.translate(0, 0, -uD * 0.5);
    const gableWall = new THREE.Mesh(gableWallGeo, wallMat);
    gableWall.position.y = eaveY;
    hg.add(gableWall);

    // Sloped slate roof decks overhanging past walls & gable ends
    const slopeLen = Math.hypot(roofHalfW, roofH) + 0.18;
    const pitchAng = Math.atan2(roofH, roofHalfW);
    for (const side of [-1, 1]) {
      const deck = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(slopeLen, 0.18, uD + roofOverZ * 2)),
        slateRoofMat
      );
      deck.position.set(side * roofHalfW * 0.5, eaveY + roofH * 0.5, 0);
      deck.rotation.z = -side * pitchAng;
      deck.castShadow = true;
      deck.receiveShadow = true;
      hg.add(deck);

      // Thick snow drift draped over slope + rounded overhanging snow eave lip
      const snowSlab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(slopeLen + 0.12, 0.24, uD + roofOverZ * 2 + 0.08)),
        snowMat
      );
      snowSlab.position.set(side * roofHalfW * 0.5, eaveY + roofH * 0.5 + 0.18, 0);
      snowSlab.rotation.z = -side * pitchAng;
      snowSlab.receiveShadow = true;
      hg.add(snowSlab);

      const eaveLip = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.16, 0.14, uD + roofOverZ * 2 + 0.1, 7)),
        snowMat
      );
      eaveLip.rotation.x = Math.PI * 0.5;
      eaveLip.position.set(side * (roofHalfW + 0.04), eaveY + 0.08, 0);
      hg.add(eaveLip);

      // Exposed bargeboard timber trim along front and back gable rakes
      for (const gz of [-(uD * 0.5 + roofOverZ - 0.06), uD * 0.5 + roofOverZ - 0.06]) {
        const barge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(slopeLen + 0.1, 0.24, 0.12)), timberMat);
        barge.position.set(side * roofHalfW * 0.5, eaveY + roofH * 0.5 - 0.04, gz);
        barge.rotation.z = -side * pitchAng;
        hg.add(barge);
      }
    }
    // Roof ridge beam & snow crest
    const ridgeCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.24, uD + roofOverZ * 2 + 0.18)), trimStoneMat);
    ridgeCap.position.set(0, eaveY + roofH + 0.06, 0);
    hg.add(ridgeCap);
    const ridgeSnow = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.21, uD + roofOverZ * 2 + 0.16, 7)), snowMat);
    ridgeSnow.rotation.x = Math.PI * 0.5;
    ridgeSnow.position.set(0, eaveY + roofH + 0.22, 0);
    hg.add(ridgeSnow);

    // Gable peak king-post timber accent & cozy attic window
    const atticPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, roofH * 0.85, 0.14)), timberMat);
    atticPost.position.set(0, eaveY + roofH * 0.42, uD * 0.5 + 0.01);
    hg.add(atticPost);
    addLeadedWindow(hg, 0, eaveY + roofH * 0.38, uD * 0.5 + 0.04, 0, 0.58, 0.68, shMat, rWin() < 0.45);

    // Pitched dormer windows projecting from roof slopes
    if (hasDormers >= 1) {
      addDormer(hg, 1, uD * 0.14, eaveY, roofH, roofHalfW, shMat, rWin() < 0.5);
    }
    if (hasDormers >= 2) {
      addDormer(hg, -1, -uD * 0.12, eaveY, roofH, roofHalfW, shMat, rWin() < 0.48);
    }

    // 4. Front Entry Stoop, Heavy Oak Plank Door, Snow-Dusted Porch Awning & Warm Sconce
    const doorX = -w * 0.14;
    const doorZ = d * 0.5;
    const stoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.34, 0.92)), stoneMat);
    stoop.position.set(doorX, 0.17, doorZ + 0.44);
    hg.add(stoop);
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 0.18, 0.44)), trimStoneMat);
    step.position.set(doorX, 0.09, doorZ + 1.02);
    hg.add(step);

    const doorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 1.98, 0.16)), trimStoneMat);
    doorFrame.position.set(doorX, 1.24, doorZ + 0.03);
    hg.add(doorFrame);
    const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 1.82, 0.1)), timberMat);
    doorLeaf.position.set(doorX, 1.18, doorZ + 0.08);
    hg.add(doorLeaf);
    for (const sy of [0.85, 1.55]) {
      const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.06, 0.04)), ironMat);
      strap.position.set(doorX - 0.15, sy, doorZ + 0.14);
      hg.add(strap);
    }
    // Pitched snow-dusted porch awning over entry door
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.12, 0.96)), slateRoofMat);
    awning.position.set(doorX, 2.38, doorZ + 0.42);
    awning.rotation.x = 0.42;
    hg.add(awning);
    const awningSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.1, 0.94)), snowMat);
    awningSnow.position.set(doorX, 2.48, doorZ + 0.46);
    awningSnow.rotation.x = 0.42;
    hg.add(awningSnow);
    for (const side of [-1, 1]) {
      const knee = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.68, 0.09)), timberMat);
      knee.position.set(doorX + side * 0.68, 2.08, doorZ + 0.3);
      knee.rotation.x = 0.68;
      hg.add(knee);
    }
    // Tiny warm iron lantern sconce beside the doorway
    if (hasLitFront) {
      const sconceGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.22, 0.14)), lampGlassMat);
      sconceGlass.position.set(doorX + 0.72, 1.88, doorZ + 0.22);
      hg.add(sconceGlass);
      const sconceCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.12, 4)), ironMat);
      sconceCap.rotation.y = Math.PI * 0.25;
      sconceCap.position.set(doorX + 0.72, 2.04, doorZ + 0.22);
      hg.add(sconceCap);
    }

    // 5. Leaded Mullion Windows with Shutters across front, back, and sides (~46% warm glowing amber)
    addLeadedWindow(hg, w * 0.22, baseH + gH * 0.55, d * 0.5 + 0.01, 0, 0.78, 0.94, shMat, hasLitFront);
    addLeadedWindow(hg, -uW * 0.28, upperY0 + uH * 0.54, uD * 0.5 + 0.03, 0, 0.76, 0.94, shMat, hasLitFront ? rWin() < 0.55 : false);
    addLeadedWindow(hg, uW * 0.28, upperY0 + uH * 0.54, uD * 0.5 + 0.03, 0, 0.76, 0.94, shMat);

    // Side & rear windows so orbiting / angled balcony shots stay alive
    addLeadedWindow(hg, uW * 0.5 + 0.02, upperY0 + uH * 0.54, -uD * 0.18, Math.PI * 0.5, 0.72, 0.88, shMat);
    addLeadedWindow(hg, uW * 0.5 + 0.02, upperY0 + uH * 0.54, uD * 0.2, Math.PI * 0.5, 0.72, 0.88, shMat);
    addLeadedWindow(hg, -uW * 0.5 - 0.02, upperY0 + uH * 0.54, 0, -Math.PI * 0.5, 0.76, 0.88, shMat);
    addLeadedWindow(hg, -uW * 0.22, upperY0 + uH * 0.54, -uD * 0.5 - 0.02, Math.PI, 0.74, 0.88, shMat);
    addLeadedWindow(hg, uW * 0.22, upperY0 + uH * 0.54, -uD * 0.5 - 0.02, Math.PI, 0.74, 0.88, shMat);

    // 6. Protruding Stone Chimney with stepped shoulder, corbeled cap plate & flue pots
    const chimX = uW * 0.26;
    const chimZ = -uD * 0.2;
    const chimH = roofH + 1.55;
    const chimShaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, chimH, 0.84)), stoneMat);
    chimShaft.position.set(chimX, eaveY + chimH * 0.38, chimZ);
    chimShaft.castShadow = true;
    hg.add(chimShaft);
    const chimCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.22, 1.12)), trimStoneMat);
    chimCap.position.set(chimX, eaveY + chimH * 0.88, chimZ);
    hg.add(chimCap);
    const chimSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.04, 0.09, 1.04)), snowMat);
    chimSnow.position.set(chimX, eaveY + chimH * 0.88 + 0.14, chimZ);
    hg.add(chimSnow);
    for (const px of [-0.22, 0.22]) {
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.42, 8)), terracottaPotMat);
      pot.position.set(chimX + px, eaveY + chimH * 0.88 + 0.28, chimZ);
      hg.add(pot);
    }

    const worldChim = new THREE.Vector3(chimX, eaveY + chimH * 0.94, chimZ);
    worldChim.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    worldChim.add(hg.position);

    for (let p = 0; p < smokeCount; p++) {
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
        maxRise: 7.2 + rSmoke() * 2.4,
        driftSign: rSmoke() > 0.5 ? 1 : -1,
      });
    }

    village.add(hg);
  };

  buildHouse({ x: -9.4, z: -23.5, w: 4.8, h: 4.0, d: 5.8, rotY: 0.48, shutterIdx: 0, hasLitFront: true, hasDormers: 2, plasterVariant: 0, smokeCount: 5 });
  buildHouse({ x: 8.2, z: -24.6, w: 5.3, h: 4.4, d: 5.6, rotY: -0.38, shutterIdx: 2, hasLitFront: true, hasDormers: 2, plasterVariant: 1, smokeCount: 5 });
  buildHouse({ x: 8.6, z: -33.6, w: 4.9, h: 3.9, d: 5.4, rotY: -0.22, shutterIdx: 1, hasLitFront: true, hasDormers: 1, plasterVariant: 2, smokeCount: 5 });
  buildHouse({ x: -1.4, z: -42.4, w: 4.6, h: 3.7, d: 5.0, rotY: 0.24, shutterIdx: 0, hasLitFront: false, hasDormers: 1, plasterVariant: 1, smokeCount: 4 });
  // Additional flanking village cottages deepening the square silhouette
  buildHouse({ x: -13.6, z: -31.8, w: 4.2, h: 3.5, d: 4.8, rotY: 0.72, shutterIdx: 1, hasLitFront: true, hasDormers: 1, plasterVariant: 2, smokeCount: 3 });
  buildHouse({ x: 13.4, z: -41.5, w: 4.4, h: 3.6, d: 4.9, rotY: -0.58, shutterIdx: 2, hasLitFront: true, hasDormers: 1, plasterVariant: 0, smokeCount: 3 });

  // Church Bell Tower with Verdigris Copper Spire & Lathed Bronze Bell (bellPivot exposed at exact coords!)
  const church = new THREE.Group();
  church.name = 'church_bell_tower';
  church.position.set(-7.2, -14.0, -34.0);
  village.add(church);

  const nave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 6.2, 9.2)), stoneMat);
  nave.position.set(-3.2, 3.1, -0.6);
  nave.castShadow = true;
  nave.receiveShadow = true;
  church.add(nave);
  const naveRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.6, 4.2, 4)), slateRoofMat);
  naveRoof.rotation.y = Math.PI * 0.25;
  naveRoof.scale.set(0.92, 1, 1.48);
  naveRoof.position.set(-3.2, 8.2, -0.6);
  church.add(naveRoof);
  // Subtle snow ridge blanket on church nave roof
  const naveSnow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.2, 3.8, 4)), snowMat);
  naveSnow.rotation.y = Math.PI * 0.25;
  naveSnow.scale.set(0.88, 0.94, 1.44);
  naveSnow.position.set(-3.2, 8.48, -0.6);
  church.add(naveSnow);
  // Recessed warm amber leaded lancet windows along church nave wall facing the street
  for (const nz of [-3.2, -0.6, 2.0]) {
    const lFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.38, 0.96)), trimStoneMat);
    lFrame.position.set(-0.34, 3.4, nz);
    church.add(lFrame);
    const lancet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 2.15, 0.72)), warmWinSoftMat);
    lancet.position.set(-0.31, 3.36, nz);
    church.add(lancet);
    const lArch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 12)), warmWinSoftMat);
    lArch.rotation.z = Math.PI * 0.5;
    lArch.position.set(-0.31, 4.42, nz);
    church.add(lArch);
    // Iron lead muntin bars across church lancet pane
    const lVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.4, 0.055)), ironMat);
    lVert.position.set(-0.30, 3.56, nz);
    church.add(lVert);
    for (const my of [2.9, 3.6, 4.28]) {
      const lHor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.05, 0.72)), ironMat);
      lHor.position.set(-0.30, my, nz);
      church.add(lHor);
    }
  }

  // Lower stone tower shaft
  const towerBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.1, 12.6, 4.1)), stoneMat);
  towerBase.position.set(0, 6.3, 0);
  towerBase.castShadow = true;
  church.add(towerBase);

  // Narrow amber lancet slit windows on bell tower shaft
  for (const side of [
    { x: 0, z: 2.08, ry: 0 },
    { x: 2.08, z: 0, ry: Math.PI * 0.5 },
  ]) {
    const slit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 1.65, 0.08)), warmWinSoftMat);
    slit.position.set(side.x, 9.6, side.z);
    slit.rotation.y = side.ry;
    church.add(slit);
  }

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

  // Layered Snow-Dusted Alpine Pine Trees (multi-tier scalloped boughs + snow mantles — NOT bare cones!)
  const createScallopedBoughGeo = (radius: number, height: number, lobes: number, droop: number): THREE.BufferGeometry => {
    const ringSegs = lobes * 2;
    const positions: number[] = [];
    const indices: number[] = [];
    // Apex vertex index 0
    positions.push(0, height, 0);
    // Outer scalloped ring (1..ringSegs)
    for (let i = 0; i < ringSegs; i++) {
      const a = (i / ringSegs) * Math.PI * 2;
      const isTip = i % 2 === 0;
      const r = isTip ? radius : radius * 0.62;
      const y = isTip ? -droop : height * 0.08;
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
    // Bottom center vertex for clean underside
    const centerBotIdx = ringSegs + 1;
    positions.push(0, 0.14, 0);

    for (let i = 0; i < ringSegs; i++) {
      const cur = 1 + i;
      const next = 1 + ((i + 1) % ringSegs);
      indices.push(0, next, cur);
      indices.push(centerBotIdx, cur, next);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.24, 2.8, 7));
  const pineBoughGeo = trackGeo(createScallopedBoughGeo(1.75, 2.15, 7, 0.28));
  const pineSnowCapGeo = trackGeo(createScallopedBoughGeo(1.62, 1.55, 7, 0.16));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x162624, roughness: 0.92, metalness: 0.02 }));
  const pineSnowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa6bcd4, roughness: 0.9, metalness: 0.0 }));

  const pineCoords: [number, number, number][] = [
    [-14.5, -13.9, -20.5], [-16.2, -13.5, -26.5], [-13.4, -13.9, -29.0],
    [-17.8, -12.9, -35.0], [-14.2, -13.7, -39.5], [-11.8, -13.9, -45.5],
    [-19.5, -12.2, -45.0], [-22.4, -11.4, -39.0], [-21.0, -11.8, -50.5],
    [13.6, -13.9, -19.8], [15.4, -13.4, -27.5], [13.0, -13.9, -29.5],
    [16.8, -13.0, -35.5], [12.5, -13.9, -36.5], [11.2, -13.9, -46.5],
    [19.2, -12.4, -44.0], [21.5, -11.8, -37.5], [17.8, -12.6, -51.0],
    [-13.8, -13.9, -19.2], [-3.8, -13.9, -47.5], [4.8, -13.9, -47.8],
    [-1.2, -13.9, -51.2], [7.2, -13.9, -50.0], [-10.0, -13.9, -51.6],
    [16.4, -13.1, -22.2], [-17.5, -13.1, -22.0], [18.8, -12.5, -31.0],
  ];

  const tierCount = 5;
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, timberMat, pineCoords.length);
  const pineCanopies = new THREE.InstancedMesh(pineBoughGeo, pineMat, pineCoords.length * tierCount);
  const pineSnowCaps = new THREE.InstancedMesh(pineSnowCapGeo, pineSnowMat, pineCoords.length * tierCount);
  const rPine = createSeededRng(8803);
  pineCoords.forEach(([px, py, pz], i) => {
    const s = 0.78 + rPine() * 0.56;
    const baseLeanX = (rPine() - 0.5) * 0.08;
    const baseLeanZ = (rPine() - 0.5) * 0.08;
    const baseRotY = rPine() * Math.PI * 2;

    dummy.position.set(px, py + 1.2 * s, pz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(baseLeanX, baseRotY, baseLeanZ);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);

    for (let t = 0; t < tierCount; t++) {
      const f = t / (tierCount - 1);
      const tierScaleXZ = s * (1.12 - f * 0.72);
      const tierScaleY = s * (0.95 - f * 0.22);
      const tierY = py + (1.45 + t * 1.18) * s;
      const tierRot = baseRotY + t * 0.62 + (rPine() - 0.5) * 0.2;

      dummy.position.set(px, tierY, pz);
      dummy.scale.set(tierScaleXZ, tierScaleY, tierScaleXZ);
      dummy.rotation.set(baseLeanX * 0.6, tierRot, baseLeanZ * 0.6);
      dummy.updateMatrix();
      pineCanopies.setMatrixAt(i * tierCount + t, dummy.matrix);

      // Snow mantle rests snugly on the upper surface of every bough tier
      dummy.position.set(px, tierY + 0.52 * tierScaleY, pz);
      dummy.scale.set(tierScaleXZ * 0.94, tierScaleY * 0.88, tierScaleXZ * 0.94);
      dummy.rotation.set(baseLeanX * 0.6, tierRot, baseLeanZ * 0.6);
      dummy.updateMatrix();
      pineSnowCaps.setMatrixAt(i * tierCount + t, dummy.matrix);
    }
  });
  pineTrunks.instanceMatrix.needsUpdate = true;
  pineCanopies.instanceMatrix.needsUpdate = true;
  pineSnowCaps.instanceMatrix.needsUpdate = true;
  pineTrunks.computeBoundingSphere();
  pineCanopies.computeBoundingSphere();
  pineSnowCaps.computeBoundingSphere();
  village.add(pineTrunks, pineCanopies, pineSnowCaps);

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
