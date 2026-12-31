import * as THREE from 'three';
import { makeDoomMask } from './geometries';
import type { Day1Textures } from './day1Textures';
import { createSeededRng } from './day1Textures';
import type { Day1WorldAnchors } from './day1World';

export interface Day1PropsState {
  seamReveal: number;
  snowInvert: number;
  doorOpen: number;
  radioActive: number;
  windFactor: number;
  watchOpen?: number;
}

export interface Day1PropsBundle {
  mugMesh: THREE.Group;
  kindlingMesh: THREE.Group;
  watchGroup: THREE.Group;
  lidPivot: THREE.Object3D;
  maskMesh: THREE.Group;
  astrolabeGroup: THREE.Group;
  radioGroup: THREE.Group;
  radioDialMat: THREE.MeshStandardMaterial;
  emberPoints: THREE.Points;
}

export interface Day1Props {
  group: THREE.Group;
  props: Day1PropsBundle;
  update: (t: number, dt: number, state?: Partial<Day1PropsState>) => void;
  dispose: () => void;
}

/**
 * Pure helper: computes radio copper dial emissive flicker tied to active flag (0..1).
 */
export function computeRadioEmissive(t: number, radioActive: number): number {
  const active = THREE.MathUtils.clamp(radioActive, 0, 1);
  if (active <= 0.001) return 0.02;
  const microFlicker = 0.88 + 0.07 * Math.sin(t * 19.3) + 0.05 * Math.cos(t * 31.7);
  return active * 1.45 * microFlicker;
}

export function createDay1Props(
  maxAniso: number,
  tex: Day1Textures,
  worldAnchors: Day1WorldAnchors
): Day1Props {
  void maxAniso;
  const group = new THREE.Group();
  group.name = 'day1_props';

  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Shared prop materials
  const walnutMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.timberBeam,
    roughness: 0.48,
    metalness: 0.06,
  }));
  const bakeliteMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x1a1615,
    roughness: 0.34,
    metalness: 0.08,
  }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xc29e5a,
    map: tex.agedBronze,
    roughness: 0.28,
    metalness: 0.88,
  }));
  const darkIronMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.62,
    metalness: 0.78,
  }));
  // Unpolished cast-iron faceplate mask (#6a7078, metalness 0.72, roughness 0.52, ZERO green glow!)
  const rawIronMaskMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x6a7078,
    roughness: 0.52,
    metalness: 0.72,
    side: THREE.DoubleSide,
  }));
  const eyeVoidMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x050608,
    roughness: 0.96,
    metalness: 0.0,
  }));

  // ---------------------------------------------------------------------------
  // 1. ARCHED FROSTED WINDOW PANE + ALPHA-BLENDED CHALK EQUATIONS AT z = -5
  // ---------------------------------------------------------------------------
  const archWinShape = new THREE.Shape();
  archWinShape.moveTo(-1.1, 0);
  archWinShape.lineTo(1.1, 0);
  archWinShape.lineTo(1.1, 1.95);
  archWinShape.absarc(0, 1.95, 1.1, 0, Math.PI, false);
  archWinShape.closePath();

  const winPaneGeo = trackGeo(new THREE.ShapeGeometry(archWinShape, 24));
  const frostedPaneMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xaac4e2,
    roughness: 0.52,
    metalness: 0.02,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const winPane = new THREE.Mesh(winPaneGeo, frostedPaneMat);
  winPane.name = 'frosted_chalk_window_pane';
  winPane.position.set(worldAnchors.windowFocus.x, 1.0, -5.02);
  group.add(winPane);

  const chalkShapeGeo = trackGeo(new THREE.ShapeGeometry(archWinShape, 24));
  // Normalize ShapeGeometry UVs to [0..1] across the arched window bounds
  const cPos = chalkShapeGeo.attributes.position;
  const cUv = chalkShapeGeo.attributes.uv;
  for (let i = 0; i < cPos.count; i++) {
    cUv.setXY(i, (cPos.getX(i) + 1.1) / 2.2, cPos.getY(i) / 3.05);
  }
  cUv.needsUpdate = true;

  const chalkMat = trackMat(new THREE.MeshBasicMaterial({
    map: tex.chalkEquations,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  }));
  const chalkOverlay = new THREE.Mesh(chalkShapeGeo, chalkMat);
  chalkOverlay.name = 'chalk_equations_overlay';
  chalkOverlay.position.set(worldAnchors.windowFocus.x, 1.0, -4.97);
  group.add(chalkOverlay);

  // ---------------------------------------------------------------------------
  // 2. COOLING FORGE & UNLIT IRON GRATE + DYING DULL-RED EMBER FLECKS
  // ---------------------------------------------------------------------------
  const forgeGroup = new THREE.Group();
  forgeGroup.name = 'cooling_forge';
  forgeGroup.position.set(-5.45, 0.36, -0.2);
  group.add(forgeGroup);

  // Sculpted ash & dead coal mound
  const ashMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.ashBed,
    roughness: 0.96,
    metalness: 0.04,
  }));
  const ashGeo = trackGeo(new THREE.SphereGeometry(0.68, 16, 10));
  ashGeo.scale(0.85, 0.24, 1.15);
  const ashMound = new THREE.Mesh(ashGeo, ashMat);
  ashMound.position.set(0.0, 0.06, 0);
  forgeGroup.add(ashMound);

  // Scattered unlit coal chunks
  const coalGeo = trackGeo(new THREE.DodecahedronGeometry(0.08, 0));
  const coalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x161517, roughness: 0.94 }));
  const rCoal = createSeededRng(2311);
  for (let i = 0; i < 16; i++) {
    const chunk = new THREE.Mesh(coalGeo, coalMat);
    const s = 0.65 + rCoal() * 0.9;
    chunk.scale.set(s * 1.1, s * 0.65, s);
    chunk.position.set((rCoal() - 0.5) * 0.72, 0.14 + rCoal() * 0.07, (rCoal() - 0.5) * 1.12);
    chunk.rotation.set(rCoal() * 3, rCoal() * 3, rCoal() * 3);
    forgeGroup.add(chunk);
  }

  // Wrought-iron unlit grate bars (basket cradle)
  const grate = new THREE.Group();
  grate.position.set(0.14, 0.06, 0);
  for (let z = -0.64; z <= 0.65; z += 0.21) {
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.035, 0.035)), darkIronMat);
    bar.position.set(0, 0.06, z);
    grate.add(bar);
    const frontTip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.24, 0.035)), darkIronMat);
    frontTip.position.set(0.28, 0.16, z);
    grate.add(frontTip);
  }
  for (const ry of [0.1, 0.24]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.04, 1.42)), darkIronMat);
    rail.position.set(0.28, ry, 0);
    grate.add(rail);
  }
  forgeGroup.add(grate);

  // Subtle dying dull-red ember flecks (#3b0d06 -> #9a2408), NO roaring fire
  const emberCount = 56;
  const emberPos = new Float32Array(emberCount * 3);
  const emberCols = new Float32Array(emberCount * 3);
  const emberPhases = new Float32Array(emberCount);
  const cDark = new THREE.Color('#3b0d06');
  const cWarm = new THREE.Color('#9a2408');
  const cTmp = new THREE.Color();
  const rEmb = createSeededRng(4111);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (rEmb() - 0.5) * 0.62;
    emberPos[i * 3 + 1] = 0.12 + rEmb() * 0.14;
    emberPos[i * 3 + 2] = (rEmb() - 0.5) * 1.04;
    emberPhases[i] = rEmb() * Math.PI * 2;
    cTmp.lerpColors(cDark, cWarm, rEmb());
    emberCols[i * 3] = cTmp.r;
    emberCols[i * 3 + 1] = cTmp.g;
    emberCols[i * 3 + 2] = cTmp.b;
  }
  const emberGeo = trackGeo(new THREE.BufferGeometry());
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCols, 3));
  const emberMat = trackMat(new THREE.PointsMaterial({
    map: tex.softSnow,
    size: 0.075,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.name = 'forge_dying_embers';
  forgeGroup.add(emberPoints);

  // Hearth iron poker leaning cleanly against stone cheek
  const poker = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.018, 1.08, 6)), darkIronMat);
  poker.position.set(0.68, 0.14, -1.04);
  poker.rotation.x = 0.22;
  poker.rotation.z = -0.18;
  forgeGroup.add(poker);

  // ---------------------------------------------------------------------------
  // 3. UNPOLISHED CAST-IRON FACEPLATE MASK ON OAK/IRON RACK
  // ---------------------------------------------------------------------------
  const maskRack = new THREE.Group();
  maskRack.name = 'mask_rack_stand';
  maskRack.position.set(worldAnchors.maskRackSpot.x, 0, worldAnchors.maskRackSpot.z);
  maskRack.rotation.y = 0.42; // Angled slightly toward workshop center & camera
  group.add(maskRack);

  const standBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.12, 16)), darkIronMat);
  standBase.position.y = 0.06;
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  maskRack.add(standBase);

  const standPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.38, 10)), walnutMat);
  standPost.position.y = 0.79;
  standPost.castShadow = true;
  maskRack.add(standPost);

  const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.072, 0.018, 8, 16)), darkIronMat);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.y = 1.24;
  maskRack.add(collar);

  const cradleArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.045, 0.06)), darkIronMat);
  cradleArm.position.y = 1.36;
  maskRack.add(cradleArm);

  const maskMesh = new THREE.Group();
  maskMesh.name = 'unpolished_iron_mask';
  maskMesh.position.set(0, worldAnchors.maskRackSpot.y, 0.04);
  maskRack.add(maskMesh);

  // Reuse faceted Doom mask geometry scaled cleanly to realistic human faceplate scale.
  // Flip triangle winding & invert normals so the outer +Z face points strictly outward toward the viewer.
  const doomMaskGeo = trackGeo(makeDoomMask());
  const dPos = doomMaskGeo.attributes.position;
  const dNorm = doomMaskGeo.attributes.normal;
  for (let i = 0; i < dPos.count; i += 3) {
    const x1 = dPos.getX(i + 1), y1 = dPos.getY(i + 1), z1 = dPos.getZ(i + 1);
    const x2 = dPos.getX(i + 2), y2 = dPos.getY(i + 2), z2 = dPos.getZ(i + 2);
    dPos.setXYZ(i + 1, x2, y2, z2);
    dPos.setXYZ(i + 2, x1, y1, z1);
  }
  for (let i = 0; i < dNorm.count; i++) {
    dNorm.setXYZ(i, -dNorm.getX(i), -dNorm.getY(i), -dNorm.getZ(i));
  }
  dPos.needsUpdate = true;
  dNorm.needsUpdate = true;

  const ironFace = new THREE.Mesh(doomMaskGeo, rawIronMaskMat);
  ironFace.scale.setScalar(0.56);
  ironFace.castShadow = true;
  ironFace.receiveShadow = true;
  maskMesh.add(ironFace);

  // Dark inner recess shell tucked cleanly BEHIND the eye brow band (ZERO glow!)
  const backingCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.08)), eyeVoidMat);
  backingCore.position.set(0, 0.04, 0.14);
  maskMesh.add(backingCore);

  // Dark recessed eye cutouts sitting flush across upper brow band (NO green glow!)
  for (const sx of [-0.115, 0.115]) {
    const voidSlot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.115, 0.042, 0.035)), eyeVoidMat);
    voidSlot.position.set(sx, 0.082, 0.305);
    voidSlot.rotation.z = sx < 0 ? 0.09 : -0.09;
    maskMesh.add(voidSlot);
  }

  // ---------------------------------------------------------------------------
  // 4. BRASS ASTROLABE (stepped base + 3 nested tilted armillary rings + sphere)
  // ---------------------------------------------------------------------------
  const astrolabeGroup = new THREE.Group();
  astrolabeGroup.name = 'brass_astrolabe';
  astrolabeGroup.position.set(worldAnchors.workbenchTop.x - 1.24, worldAnchors.workbenchTop.y, worldAnchors.workbenchTop.z - 0.14);
  group.add(astrolabeGroup);

  const astroBasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.17, 0.04),
    new THREE.Vector2(0.11, 0.07),
    new THREE.Vector2(0.05, 0.12),
    new THREE.Vector2(0.03, 0.24),
    new THREE.Vector2(0.05, 0.26),
    new THREE.Vector2(0.025, 0.30),
  ];
  const astroBase = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(astroBasePts, 24)), brassMat);
  astroBase.castShadow = true;
  astrolabeGroup.add(astroBase);

  const ringPivot = new THREE.Group();
  ringPivot.position.y = 0.56;
  astrolabeGroup.add(ringPivot);

  const outerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.016, 10, 40)), brassMat);
  outerRing.castShadow = true;
  ringPivot.add(outerRing);

  const midRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.225, 0.013, 10, 36)), brassMat);
  midRing.rotation.set(0.72, 0.45, 0.0);
  ringPivot.add(midRing);

  const innerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.165, 0.011, 8, 32)), brassMat);
  innerRing.rotation.set(-0.55, 0.92, 0.38);
  ringPivot.add(innerRing);

  const planetSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.058, 18, 14)), darkIronMat);
  ringPivot.add(planetSphere);
  const axisPin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6)), brassMat);
  axisPin.rotation.z = 0.41;
  ringPivot.add(axisPin);

  // ---------------------------------------------------------------------------
  // 5. SHORTWAVE RADIO (walnut/bakelite, slatted grille, dials, antenna, copper glow)
  // ---------------------------------------------------------------------------
  const radioGroup = new THREE.Group();
  radioGroup.name = 'shortwave_radio';
  radioGroup.position.copy(worldAnchors.radioSpot);
  radioGroup.rotation.y = -0.34;
  group.add(radioGroup);

  const cabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.42, 0.38)), walnutMat);
  cabinet.position.y = 0.21;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  radioGroup.add(cabinet);

  // Slightly inset dark bakelite front face
  const frontFace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.34, 0.04)), bakeliteMat);
  frontFace.position.set(0, 0.21, 0.185);
  radioGroup.add(frontFace);

  // Slatted speaker grille on left side of front face
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.018, 0.02)), walnutMat);
    slat.position.set(-0.16, 0.10 + i * 0.042, 0.208);
    radioGroup.add(slat);
  }

  // Warm humming copper tuning dial backlight (#ff8a3d)
  const radioDialMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.radioDial,
    emissive: 0xff8a3d,
    emissiveMap: tex.radioDial,
    emissiveIntensity: 1.4,
    roughness: 0.32,
    metalness: 0.1,
  }));
  const dialFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.28, 0.115)), radioDialMat);
  dialFace.position.set(0.14, 0.275, 0.21);
  radioGroup.add(dialFace);

  // Brass bezel frame around dial
  const dialFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.305, 0.135, 0.016)), brassMat);
  dialFrame.position.set(0.14, 0.275, 0.201);
  radioGroup.add(dialFrame);

  // Knurled tuning knobs & toggle switches
  for (const kx of [0.06, 0.14, 0.22]) {
    const knob = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.045, 16)), bakeliteMat);
    knob.rotation.x = Math.PI * 0.5;
    knob.position.set(kx, 0.13, 0.22);
    radioGroup.add(knob);
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 12)), brassMat);
    cap.rotation.x = Math.PI * 0.5;
    cap.position.set(kx, 0.13, 0.222);
    radioGroup.add(cap);
  }

  // Telescoping whip antenna
  const antBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.018, 0.45, 8)), brassMat);
  antBase.position.set(0.28, 0.62, -0.1);
  antBase.rotation.z = -0.12;
  radioGroup.add(antBase);
  const antTip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.005, 0.009, 0.48, 6)), rawIronMaskMat);
  antTip.position.set(0.33, 1.06, -0.1);
  antTip.rotation.z = -0.12;
  radioGroup.add(antTip);

  // ---------------------------------------------------------------------------
  // 6. FOLDED STAR-CHARTS (creased parchment planes on workbench)
  // ---------------------------------------------------------------------------
  const chartMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.starChart,
    roughness: 0.90,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }));

  const makeCreasedChart = (w: number, d: number, curl: number): THREE.BufferGeometry => {
    const g = trackGeo(new THREE.PlaneGeometry(w, d, 8, 6));
    g.rotateX(-Math.PI * 0.5);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i);
      const pz = p.getZ(i);
      const crease = Math.abs(px) < 0.08 ? 0.008 : 0;
      const edgeCurl = Math.pow(Math.abs(pz) / (d * 0.5), 2.2) * curl;
      p.setY(i, crease + edgeCurl);
    }
    g.computeVertexNormals();
    return g;
  };

  const chart1 = new THREE.Mesh(makeCreasedChart(0.92, 0.68, 0.022), chartMat);
  chart1.position.set(worldAnchors.workbenchTop.x - 0.12, worldAnchors.workbenchTop.y + 0.008, worldAnchors.workbenchTop.z + 0.06);
  chart1.rotation.y = 0.14;
  chart1.receiveShadow = true;
  group.add(chart1);

  const chart2 = new THREE.Mesh(makeCreasedChart(0.58, 0.44, 0.016), chartMat);
  chart2.position.set(worldAnchors.workbenchTop.x + 0.18, worldAnchors.workbenchTop.y + 0.024, worldAnchors.workbenchTop.z + 0.16);
  chart2.rotation.y = -0.28;
  group.add(chart2);

  // Brass paperweight resting on chart corner
  const paperweight = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.046, 0.055, 16)), brassMat);
  paperweight.position.set(worldAnchors.workbenchTop.x - 0.44, worldAnchors.workbenchTop.y + 0.042, worldAnchors.workbenchTop.z + 0.24);
  paperweight.castShadow = true;
  group.add(paperweight);

  // ---------------------------------------------------------------------------
  // 7. DETACHABLE / STANDALONE PROPS (mugMesh, kindlingMesh, watchGroup + lidPivot)
  // ---------------------------------------------------------------------------
  // A. Porcelain/enamel tea mug (mugMesh)
  const mugMesh = new THREE.Group();
  mugMesh.name = 'tea_mug';
  mugMesh.position.copy(worldAnchors.mugSpot);
  group.add(mugMesh);

  const mugProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.062, 0.0),
    new THREE.Vector2(0.066, 0.015),
    new THREE.Vector2(0.068, 0.145),
    new THREE.Vector2(0.074, 0.158),
    new THREE.Vector2(0.062, 0.158),
    new THREE.Vector2(0.058, 0.02),
    new THREE.Vector2(0.0, 0.02),
  ];
  const enamelMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd0d4d8,
    roughness: 0.26,
    metalness: 0.08,
  }));
  const mugBody = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(mugProfile, 20)), enamelMat);
  mugBody.castShadow = true;
  mugMesh.add(mugBody);
  const mugRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.068, 0.006, 6, 20)), darkIronMat);
  mugRim.rotation.x = Math.PI * 0.5;
  mugRim.position.y = 0.156;
  mugMesh.add(mugRim);
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.064, 0.128, 0),
    new THREE.Vector3(0.118, 0.118, 0),
    new THREE.Vector3(0.118, 0.044, 0),
    new THREE.Vector3(0.064, 0.036, 0),
  ]);
  const mugHandle = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(handleCurve, 12, 0.011, 8, false)), enamelMat);
  mugMesh.add(mugHandle);
  const teaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b1f10, roughness: 0.16, metalness: 0.05 }));
  const teaLiquid = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.058, 16)), teaMat);
  teaLiquid.rotation.x = -Math.PI * 0.5;
  teaLiquid.position.y = 0.125;
  mugMesh.add(teaLiquid);

  // B. Tied kindling bundle (kindlingMesh)
  const kindlingMesh = new THREE.Group();
  kindlingMesh.name = 'kindling_bundle';
  kindlingMesh.position.copy(worldAnchors.hearthKindlingSpot);
  kindlingMesh.rotation.y = 0.65;
  group.add(kindlingMesh);

  const logGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.062, 0.72, 7));
  logGeo.rotateZ(Math.PI * 0.5);
  const logOffsets: [number, number][] = [
    [0.055, -0.10], [0.055, 0.0], [0.055, 0.10],
    [0.145, -0.055], [0.145, 0.055],
    [0.225, 0.0],
  ];
  const barkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3522, roughness: 0.92 }));
  logOffsets.forEach(([ly, lz], idx) => {
    const log = new THREE.Mesh(logGeo, barkMat);
    log.position.set(0, ly, lz);
    log.rotation.x = idx * 0.7;
    log.castShadow = true;
    kindlingMesh.add(log);
  });
  const twineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f7752, roughness: 0.95 }));
  for (const tx of [-0.18, 0.18]) {
    const rope = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.145, 0.012, 6, 16)), twineMat);
    rope.rotation.y = Math.PI * 0.5;
    rope.position.set(tx, 0.125, 0);
    kindlingMesh.add(rope);
  }

  // C. Brass pocket watch with Roman dial, hairline crack & hinged lidPivot
  const watchGroup = new THREE.Group();
  watchGroup.name = 'brass_pocket_watch';
  watchGroup.position.set(
    worldAnchors.workbenchTop.x - 0.52,
    worldAnchors.workbenchTop.y + 0.022,
    worldAnchors.workbenchTop.z + 0.38
  );
  watchGroup.rotation.y = 0.38;
  group.add(watchGroup);

  const watchRadius = 0.095;
  const watchCase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(watchRadius, watchRadius * 0.96, 0.036, 28)), brassMat);
  watchCase.castShadow = true;
  watchGroup.add(watchCase);

  const dialMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd0c6b2,
    map: tex.watchDial,
    roughness: 0.42,
    metalness: 0.04,
  }));
  const watchFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(watchRadius * 0.86, 24)), dialMat);
  watchFace.rotation.x = -Math.PI * 0.5;
  watchFace.position.y = 0.02;
  watchGroup.add(watchFace);

  const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.036, 12)), brassMat);
  crown.rotation.x = Math.PI * 0.5;
  crown.position.set(0, 0, -watchRadius - 0.016);
  watchGroup.add(crown);

  const bow = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.028, 0.005, 6, 16)), brassMat);
  bow.rotation.x = Math.PI * 0.5;
  bow.position.set(0, 0, -watchRadius - 0.042);
  watchGroup.add(bow);

  // Hinged cover lidPivot positioned at the rim edge
  const lidPivot = new THREE.Object3D();
  lidPivot.name = 'pocket_watch_lid_pivot';
  lidPivot.position.set(-watchRadius, 0.018, 0);
  watchGroup.add(lidPivot);

  const lidDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(watchRadius * 0.98, watchRadius * 0.98, 0.012, 24)), brassMat);
  lidDisc.position.set(watchRadius, 0.006, 0);
  lidPivot.add(lidDisc);

  let smoothWatchOpen = 0.82; // Open by default so dial & hairline crack catch amber lamp

  return {
    group,
    props: {
      mugMesh,
      kindlingMesh,
      watchGroup,
      lidPivot,
      maskMesh,
      astrolabeGroup,
      radioGroup,
      radioDialMat,
      emberPoints,
    },
    update: (t: number, dt: number, state?: Partial<Day1PropsState>) => {
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      const radioActive = state?.radioActive ?? 0.85;
      const targetWatchOpen = state?.watchOpen ?? 0.82;

      // Subtle slow armillary ring rotation (almost suspended pre-dawn stillness)
      midRing.rotation.y = 0.45 + Math.sin(t * 0.18) * 0.08;
      innerRing.rotation.x = -0.55 + Math.cos(t * 0.22) * 0.09;

      // Shortwave radio warm copper dial hum + analog micro flicker
      radioDialMat.emissiveIntensity = computeRadioEmissive(t, radioActive);

      // Dying dull-red embers gentle pulse inside cooling forge (no flame!)
      const colAttr = emberGeo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        const pulse = 0.18 + 0.52 * Math.pow(Math.max(0.5 + 0.5 * Math.sin(t * (0.9 + (i % 5) * 0.22) + emberPhases[i]), 0), 2.2);
        cTmp.lerpColors(cDark, cWarm, pulse);
        colAttr.setXYZ(i, cTmp.r, cTmp.g, cTmp.b);
      }
      colAttr.needsUpdate = true;
      emberMat.opacity = 0.56 + 0.16 * Math.sin(t * 1.1);

      // Hinged pocket watch lid damping
      smoothWatchOpen = THREE.MathUtils.damp(smoothWatchOpen, THREE.MathUtils.clamp(targetWatchOpen, 0, 1), 6.0, safeDt);
      lidPivot.rotation.z = smoothWatchOpen * 2.05;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
