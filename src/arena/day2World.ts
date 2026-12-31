import * as THREE from 'three';
import type { Day2Textures } from './day2Textures';
import { createSeededRng } from './day2Textures';

export const DAY2_FOG_COLOR = '#c2dbf0';
export const DAY2_FOG_DENSITY = 0.0068;

export interface Day2WorldState {
  seamReveal: number;
  shadowAnomaly: number;
  drawerOpen: number;
  collapseAmt: number;
  radioActive: number;
}

export interface Day2WorldAnchors {
  reedDeskSpot: THREE.Vector3;
  twinRadioSpot: THREE.Vector3;
  drawerSpot: THREE.Vector3;
  rugBlocksSpot: THREE.Vector3;
  sueWindowSpot: THREE.Vector3;
  franklinBedSpot: THREE.Vector3;
  kitchenDoorSpot: THREE.Vector3;
  windowShadowPivot: THREE.Object3D;
  shadowPlane: THREE.Mesh;
}

export interface Day2WorldLights {
  hemi: THREE.HemisphereLight;
  sunKey: THREE.DirectionalLight;
  deskLamp: THREE.PointLight;
  bedLamp: THREE.PointLight;
  radioGlow: THREE.PointLight;
}

export interface Day2World {
  group: THREE.Group;
  anchors: Day2WorldAnchors;
  lights: Day2WorldLights;
  update: (t: number, dt: number, state?: Partial<Day2WorldState>) => void;
  dispose: () => void;
}

/**
 * Pure helper: bends the sunlit north window floor shadow quietly backward (~2-4 inches)
 * for the Rajamouli dramatic-irony anomaly beat.
 */
export function computeShadowAnomalyAngle(shadowAnomaly: number): number {
  const a = THREE.MathUtils.clamp(shadowAnomaly, 0, 1);
  return a === 0 ? 0 : -a * 0.088;
}

/**
 * Pure helper: returns the subtle lateral floor shift (meters) paired with the shadow bend.
 */
export function computeShadowAnomalyShift(shadowAnomaly: number): number {
  const a = THREE.MathUtils.clamp(shadowAnomaly, 0, 1);
  return a === 0 ? 0 : -a * 0.085;
}

/**
 * Pure helper: smoothly glides the retro-blue elevated monorail car across the skyline vista.
 */
export function computeMonorailPosition(t: number): number {
  const span = 128;
  const speed = 7.4;
  return (((t * speed) % span) + span) % span - span * 0.5;
}

export function createDay2World(maxAniso: number, tex: Day2Textures): Day2World {
  void maxAniso;
  const group = new THREE.Group();
  group.name = 'day2_world';

  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Shared mid-century Baxter Building materials (warm, sunlit, optimistic — zero neon green!)
  const terrazzoMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.terrazzoFloor,
    bumpMap: tex.terrazzoBump,
    bumpScale: 0.018,
    roughness: 0.34,
    metalness: 0.04,
  }));

  const plasterMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.plasterCream,
    bumpMap: tex.plasterCreamBump,
    bumpScale: 0.014,
    roughness: 0.88,
    metalness: 0.0,
  }));

  const plasterBackMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf4eee0,
    map: tex.plasterCream,
    roughness: 0.90,
    metalness: 0.0,
    side: THREE.FrontSide,
  }));

  const walnutMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.walnutWood,
    bumpMap: tex.walnutBump,
    bumpScale: 0.025,
    roughness: 0.42,
    metalness: 0.05,
  }));

  const rugMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.rugWeave,
    roughness: 0.95,
    metalness: 0.0,
  }));

  const sageFabricMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x6f8578,
    roughness: 0.92,
    metalness: 0.0,
  }));

  const ochrePillowMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xc29248,
    roughness: 0.90,
    metalness: 0.0,
  }));

  const creamFabricMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xe6decb,
    roughness: 0.90,
    metalness: 0.0,
  }));

  const sheerCurtainMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xf6f0e2,
    roughness: 0.78,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));

  const aluminumMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xbac3cc,
    roughness: 0.28,
    metalness: 0.84,
  }));

  const brassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xc8a35a,
    roughness: 0.28,
    metalness: 0.88,
  }));

  const baxterGlassMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.baxterGlass,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));

  const cityMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.cityFacade,
    roughness: 0.56,
    metalness: 0.14,
  }));

  const limestoneMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd8d2c4,
    roughness: 0.74,
    metalness: 0.04,
  }));

  // ---------------------------------------------------------------------------
  // 1. BAXTER BUILDING FLOOR & EXTERIOR SHELL (floor top strictly at y = 0)
  // ---------------------------------------------------------------------------
  const residence = new THREE.Group();
  residence.name = 'baxter_residence';
  group.add(residence);

  const floorSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.6, 0.32, 9.6)), terrazzoMat);
  floorSlab.position.set(0.35, -0.16, 0.0);
  floorSlab.receiveShadow = true;
  residence.add(floorSlab);

  // Subtle recessed ceiling plane (FrontSide facing -Y so exterior camera looking down isn't blocked)
  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12.6, 9.6)), plasterBackMat);
  ceiling.position.set(0.35, 4.15, 0.0);
  ceiling.rotation.x = Math.PI * 0.5;
  residence.add(ceiling);

  // Slender walnut ceiling architectural soffit beam running north-south along study partition
  const soffit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.24, 9.5)), walnutMat);
  soffit.position.set(1.65, 4.03, 0.0);
  residence.add(soffit);

  // Tall floor-to-ceiling sunlit north window wall (z = -4.5)
  const northSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.38, 0.26)), limestoneMat);
  northSill.position.set(0.35, 0.19, -4.55);
  northSill.receiveShadow = true;
  residence.add(northSill);

  const northHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.32, 0.28)), limestoneMat);
  northHeader.position.set(0.35, 4.0, -4.55);
  residence.add(northHeader);

  const northGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.8, 3.55)), baxterGlassMat);
  northGlass.position.set(0.35, 2.15, -4.55);
  residence.add(northGlass);

  // Crisp mid-century anodized aluminum window mullions
  const mullionXs = [-5.45, -3.55, -1.65, 0.15, 1.65, 3.65, 5.45, 6.25];
  for (const mx of mullionXs) {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 3.7, 0.14)), aluminumMat);
    post.position.set(mx, 2.12, -4.55);
    post.castShadow = true;
    residence.add(post);
  }
  const transom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.9, 0.075, 0.12)), aluminumMat);
  transom.position.set(0.35, 3.12, -4.55);
  residence.add(transom);

  // West wall (x = -5.65)
  const westWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 4.15, 9.6)), plasterMat);
  westWall.position.set(-5.79, 2.075, 0.0);
  westWall.receiveShadow = true;
  residence.add(westWall);

  // East wall (x = 6.35)
  const eastWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 4.15, 9.6)), plasterMat);
  eastWall.position.set(6.49, 2.075, 0.0);
  eastWall.receiveShadow = true;
  residence.add(eastWall);

  // South wall (inward FrontSide so orbiting from outside/behind stays open)
  const southWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12.2, 4.15)), plasterBackMat);
  southWall.position.set(0.35, 2.075, 4.65);
  southWall.rotation.y = Math.PI;
  residence.add(southWall);

  // Sleek walnut baseboards along west & east interior walls
  const baseWest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.14, 9.2)), walnutMat);
  baseWest.position.set(-5.62, 0.07, 0.0);
  residence.add(baseWest);
  const baseEast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.14, 9.2)), walnutMat);
  baseEast.position.set(6.32, 0.07, 0.0);
  residence.add(baseEast);

  // ---------------------------------------------------------------------------
  // 2. LIVING ROOM (x in [-5.5, 1.5], z in [-4.5, 3.5])
  // ---------------------------------------------------------------------------
  const living = new THREE.Group();
  living.name = 'living_room';
  group.add(living);

  // Warm geometric woven rug (offset +0.018 above floor so zero Z-fighting)
  const rug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.024, 3.2)), rugMat);
  rug.position.set(-2.0, 0.012, -1.25);
  rug.receiveShadow = true;
  living.add(rug);

  // Low mid-century walnut sofa with tapered legs & muted sage/ochre cushions
  const sofa = new THREE.Group();
  sofa.name = 'mid_century_sofa';
  sofa.position.set(-2.0, 0, 0.92);
  living.add(sofa);

  // Tapered walnut legs
  for (const lx of [-1.24, 1.24]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.022, 0.24, 8)), walnutMat);
      leg.position.set(lx, 0.12, lz);
      leg.castShadow = true;
      sofa.add(leg);
    }
  }
  const sofaDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.76, 0.12, 0.92)), walnutMat);
  sofaDeck.position.set(0, 0.28, 0);
  sofaDeck.castShadow = true;
  sofaDeck.receiveShadow = true;
  sofa.add(sofaDeck);

  const sofaBackFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.76, 0.56, 0.14)), walnutMat);
  sofaBackFrame.position.set(0, 0.62, 0.39);
  sofaBackFrame.castShadow = true;
  sofa.add(sofaBackFrame);

  for (const cx of [-0.84, 0, 0.84]) {
    const seatCush = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.18, 0.78)), sageFabricMat);
    seatCush.position.set(cx, 0.43, -0.04);
    seatCush.castShadow = true;
    seatCush.receiveShadow = true;
    sofa.add(seatCush);

    const backCush = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.80, 0.42, 0.16)), sageFabricMat);
    backCush.position.set(cx, 0.68, 0.24);
    backCush.rotation.x = -0.14;
    backCush.castShadow = true;
    sofa.add(backCush);
  }
  for (const ax of [-1.32, 1.32]) {
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.32, 0.88)), walnutMat);
    arm.position.set(ax, 0.48, 0);
    sofa.add(arm);
  }
  // Two muted ochre throw pillows
  const pillowL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.34, 0.11)), ochrePillowMat);
  pillowL.position.set(-1.04, 0.66, 0.08);
  pillowL.rotation.set(-0.22, 0.35, 0.14);
  sofa.add(pillowL);
  const pillowR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.34, 0.11)), creamFabricMat);
  pillowR.position.set(1.02, 0.66, 0.08);
  pillowR.rotation.set(-0.22, -0.32, -0.12);
  sofa.add(pillowR);

  // Low sleek walnut credenza along west wall (top strictly at y = 0.72 -> holds Twin Shortwave Radio!)
  const credenza = new THREE.Group();
  credenza.name = 'walnut_credenza';
  credenza.position.set(-5.02, 0, -1.65);
  credenza.rotation.y = Math.PI * 0.5;
  living.add(credenza);

  for (const lx of [-0.92, 0.92]) {
    for (const lz of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.018, 0.24, 8)), walnutMat);
      leg.position.set(lx, 0.12, lz);
      credenza.add(leg);
    }
  }
  const credBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.48, 0.58)), walnutMat);
  credBody.position.set(0, 0.48, 0);
  credBody.castShadow = true;
  credBody.receiveShadow = true;
  credenza.add(credBody);
  for (const sx of [-0.52, 0.52]) {
    const pull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.025, 0.03)), brassMat);
    pull.position.set(sx, 0.52, 0.305);
    credenza.add(pull);
  }

  // Open kitchen doorway frame on east/south edge (x = 1.65, z = 2.65)
  const kitchenFrame = new THREE.Group();
  kitchenFrame.position.set(1.65, 0, 2.65);
  living.add(kitchenFrame);
  for (const lz of [-0.88, 0.88]) {
    const kJamb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 2.65, 0.18)), walnutMat);
    kJamb.position.set(0, 1.325, lz);
    kitchenFrame.add(kJamb);
  }
  const kHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.24, 1.94)), walnutMat);
  kHeader.position.set(0, 2.75, 0);
  kitchenFrame.add(kHeader);
  // Subtle cream wing wall connecting doorway frame to south wall
  const eastSouthWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 4.15, 1.25)), plasterMat);
  eastSouthWall.position.set(1.65, 2.075, 4.05);
  living.add(eastSouthWall);

  // ---------------------------------------------------------------------------
  // 3. REED'S STUDY (x in [1.8, 6.2], z in [-4.5, 0.8])
  // ---------------------------------------------------------------------------
  const study = new THREE.Group();
  study.name = 'reeds_study';
  group.add(study);

  // Glass-and-walnut mid-century partition wall along x = 1.65 with open passage
  const partKnee = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.85, 3.0)), walnutMat);
  partKnee.position.set(1.65, 0.425, -2.95);
  partKnee.castShadow = true;
  study.add(partKnee);
  const partGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.9, 2.8)), baxterGlassMat);
  partGlass.rotation.y = Math.PI * 0.5;
  partGlass.position.set(1.65, 2.25, -2.95);
  study.add(partGlass);
  const partPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 4.0, 0.16)), walnutMat);
  partPost.position.set(1.65, 2.0, -1.42);
  study.add(partPost);

  // Sleek mid-century walnut desk (top strictly at y = 0.76 -> reedDeskSpot)
  const desk = new THREE.Group();
  desk.name = 'reeds_desk';
  desk.position.set(3.95, 0, -2.95);
  study.add(desk);

  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 0.08, 1.05)), walnutMat);
  deskTop.position.set(0, 0.72, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  desk.add(deskTop);

  for (const lx of [-0.98, 0.98]) {
    for (const lz of [-0.4, 0.4]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.02, 0.68, 8)), walnutMat);
      leg.position.set(lx, 0.34, lz);
      leg.castShadow = true;
      desk.add(leg);
    }
  }
  // Right-side drawer pedestal casing
  const deskPedestal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.44, 0.86)), walnutMat);
  deskPedestal.position.set(0.66, 0.46, 0);
  deskPedestal.castShadow = true;
  desk.add(deskPedestal);

  // Warm brass practical desk lamp on left corner of Reed's desk
  const deskLampGroup = new THREE.Group();
  deskLampGroup.position.set(3.18, 0.76, -3.22);
  const dlBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.04, 16)), brassMat);
  dlBase.position.y = 0.02;
  deskLampGroup.add(dlBase);
  const dlStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.018, 0.42, 8)), brassMat);
  dlStem.position.set(0, 0.23, 0);
  dlStem.rotation.z = -0.18;
  deskLampGroup.add(dlStem);
  const dlShade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.14, 16, 1, true)), brassMat);
  dlShade.position.set(0.08, 0.42, 0.02);
  dlShade.rotation.z = -0.45;
  deskLampGroup.add(dlShade);
  const dlBulbMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    emissive: 0xffc66d,
    emissiveIntensity: 1.8,
    roughness: 0.3,
  }));
  const dlBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 10, 8)), dlBulbMat);
  dlBulb.position.set(0.10, 0.37, 0.02);
  deskLampGroup.add(dlBulb);
  study.add(deskLampGroup);

  // Study back chalk wall panel accent along east wall
  const studyWallPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.2, 3.6)), walnutMat);
  studyWallPanel.position.set(6.28, 2.1, -2.1);
  study.add(studyWallPanel);

  // ---------------------------------------------------------------------------
  // 4. FRANKLIN'S BEDROOM NOOK (x in [-5.5, -1.5], z in [0.8, 4.5])
  // ---------------------------------------------------------------------------
  const nook = new THREE.Group();
  nook.name = 'franklins_nook';
  group.add(nook);

  // Sheer sunlit curtains flanking the nook opening along z = 1.65
  for (const cx of [-5.1, -1.9]) {
    const cur = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 3.6, 6, 4)), sheerCurtainMat);
    const cp = cur.geometry.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      cp.setZ(i, Math.sin(cp.getX(i) * 9.0) * 0.045);
    }
    cur.geometry.computeVertexNormals();
    cur.position.set(cx, 1.8, 1.72);
    nook.add(cur);
  }
  const curtainRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 4.1, 8)), brassMat);
  curtainRod.rotation.z = Math.PI * 0.5;
  curtainRod.position.set(-3.55, 3.64, 1.72);
  nook.add(curtainRod);

  // Wooden mid-century bed edge tucked into southwest corner
  const bed = new THREE.Group();
  bed.name = 'franklin_bed';
  bed.position.set(-4.18, 0, 3.22);
  nook.add(bed);

  const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.24, 1.48)), walnutMat);
  bedFrame.position.y = 0.22;
  bedFrame.castShadow = true;
  bed.add(bedFrame);
  const headboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.96, 1.54)), walnutMat);
  headboard.position.set(-1.05, 0.56, 0);
  bed.add(headboard);
  const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.22, 1.38)), creamFabricMat);
  mattress.position.y = 0.44;
  mattress.receiveShadow = true;
  bed.add(mattress);
  const bedBlanket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.24, 1.40)), trackMat(new THREE.MeshStandardMaterial({
    color: 0x6f95b8,
    roughness: 0.92,
  })));
  bedBlanket.position.set(0.38, 0.45, 0);
  bed.add(bedBlanket);
  const bedPillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.72)), creamFabricMat);
  bedPillow.position.set(-0.74, 0.61, 0);
  bed.add(bedPillow);

  // Bedside nightstand (top strictly at y = 0.54 -> franklinBedSpot for crayon drawing!)
  const nightstand = new THREE.Group();
  nightstand.name = 'bedside_table';
  nightstand.position.set(-2.55, 0, 3.65);
  nook.add(nightstand);
  const nsBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.42, 0.62)), walnutMat);
  nsBody.position.y = 0.33;
  nsBody.castShadow = true;
  nsBody.receiveShadow = true;
  nightstand.add(nsBody);
  for (const lx of [-0.3, 0.3]) {
    for (const lz of [-0.24, 0.24]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.016, 0.14, 6)), walnutMat);
      leg.position.set(lx, 0.07, lz);
      nightstand.add(leg);
    }
  }
  // Warm bedside fabric drum lamp
  const bsBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 0.22, 12)), creamFabricMat);
  bsBase.position.set(0.24, 0.65, -0.18);
  nightstand.add(bsBase);
  const bsShade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.15, 0.2, 16)), trackMat(new THREE.MeshStandardMaterial({
    color: 0xf6ebd4,
    emissive: 0xffc878,
    emissiveIntensity: 0.75,
    roughness: 0.85,
  })));
  bsShade.position.set(0.24, 0.86, -0.18);
  nightstand.add(bsShade);

  // ---------------------------------------------------------------------------
  // 5. EXTERIOR RETRO-BLUE CITY SKYLINE & ELEVATED MONORAIL (z < -16)
  // ---------------------------------------------------------------------------
  const skyline = new THREE.Group();
  skyline.name = 'earth828_skyline';
  group.add(skyline);

  const safeAniso = Math.min(Math.max(maxAniso || 4, 1), 8);
  const rCity = createSeededRng(82844);

  // Build varied deterministic mid-century retro-futurist facade textures (crisp multi-story density, zero neon green!)
  const makeFacadeTex = (
    variant: 'skyblue' | 'creamRibbon' | 'aquaCurtain' | 'warmDeco',
    repeatX = 1,
    repeatY = 1
  ): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    const rng = createSeededRng(variant === 'skyblue' ? 11 : variant === 'creamRibbon' ? 23 : variant === 'aquaCurtain' ? 37 : 53);

    if (variant === 'skyblue') {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#85b8de');
      grad.addColorStop(0.55, '#629cc8');
      grad.addColorStop(1, '#4c82ad');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
      // Soft reflected sunlit cloud bands
      for (let i = 0; i < 8; i++) {
        const y = rng() * 480;
        ctx.fillStyle = `rgba(232, 246, 255, ${(0.07 + rng() * 0.11).toFixed(3)})`;
        ctx.fillRect(0, y, 512, 12 + rng() * 24);
      }
      // Fine architectural spandrels & silver aluminum mullions
      for (let y = 0; y < 512; y += 16) {
        ctx.fillStyle = y % 64 === 0 ? '#dde5ec' : '#96b9d1';
        ctx.fillRect(0, y, 512, y % 64 === 0 ? 4 : 2);
        for (let x = 0; x < 512; x += 16) {
          if (rng() > 0.72) {
            ctx.fillStyle = rng() > 0.4 ? 'rgba(255, 244, 214, 0.32)' : 'rgba(44, 78, 110, 0.28)';
            ctx.fillRect(x + 2, y + 3, 12, 11);
          }
        }
      }
      ctx.fillStyle = '#c8d6e2';
      for (let x = 0; x < 512; x += 16) {
        ctx.fillRect(x, 0, x % 64 === 0 ? 3 : 1.5, 512);
      }
    } else if (variant === 'creamRibbon') {
      ctx.fillStyle = '#e7e0d2';
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 6; y < 512; y += 20) {
        ctx.fillStyle = '#487394';
        ctx.fillRect(6, y, 500, 9);
        ctx.fillStyle = 'rgba(176, 216, 242, 0.42)';
        ctx.fillRect(6, y, 500, 4);
        for (let x = 8; x < 504; x += 18) {
          if (rng() > 0.66) {
            ctx.fillStyle = 'rgba(255, 236, 192, 0.4)';
            ctx.fillRect(x, y + 1, 14, 7);
          }
          ctx.fillStyle = '#dcd4c5';
          ctx.fillRect(x + 15, y - 1, 2.5, 11);
        }
        ctx.fillStyle = '#f2ede2';
        ctx.fillRect(0, y + 9, 512, 2);
      }
      ctx.fillStyle = '#cfc6b3';
      ctx.fillRect(0, 0, 10, 512);
      ctx.fillRect(502, 0, 10, 512);
    } else if (variant === 'aquaCurtain') {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#72afc7');
      grad.addColorStop(1, '#4b809b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
      // Fine champagne spandrel bands + delicate mullion grid
      for (let y = 0; y < 512; y += 18) {
        ctx.fillStyle = y % 72 === 0 ? '#e3d7c0' : '#a8c7d4';
        ctx.fillRect(0, y, 512, y % 72 === 0 ? 4 : 2);
        for (let x = 0; x < 512; x += 16) {
          if (rng() > 0.68) {
            ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 238, 200, 0.34)' : 'rgba(36, 70, 90, 0.28)';
            ctx.fillRect(x + 2, y + 3, 12, 12);
          }
        }
      }
      ctx.fillStyle = '#c8d6dc';
      for (let x = 0; x < 512; x += 16) {
        ctx.fillRect(x, 0, x % 64 === 0 ? 2.5 : 1.5, 512);
      }
    } else {
      ctx.fillStyle = '#d9cbb6';
      ctx.fillRect(0, 0, 512, 512);
      for (let x = 10; x < 502; x += 22) {
        ctx.fillStyle = '#486278';
        ctx.fillRect(x, 0, 9, 512);
        for (let y = 6; y < 512; y += 18) {
          ctx.fillStyle = rng() > 0.55 ? 'rgba(255, 224, 174, 0.44)' : 'rgba(138, 178, 206, 0.3)';
          ctx.fillRect(x + 1, y, 7, 10);
          ctx.fillStyle = '#c7b8a0';
          ctx.fillRect(x - 1, y + 11, 11, 3);
        }
      }
      ctx.fillStyle = '#ede4d4';
      for (let x = 4; x < 512; x += 22) {
        ctx.fillRect(x, 0, 4, 512);
      }
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = safeAniso;
    disposables.push(t);
    return t;
  };

  // Satin roughness avoids harsh plastic specular stripes on curved towers
  const skyGlassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeFacadeTex('skyblue', 1, 1),
    roughness: 0.44,
    metalness: 0.16,
  }));
  const skyGlassCylMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeFacadeTex('skyblue', 2.2, 1.0),
    roughness: 0.46,
    metalness: 0.14,
  }));
  const creamRibbonMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeFacadeTex('creamRibbon', 1, 1),
    roughness: 0.62,
    metalness: 0.08,
  }));
  const aquaCurtainMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeFacadeTex('aquaCurtain', 1, 1),
    roughness: 0.45,
    metalness: 0.16,
  }));
  const aquaCurtainCylMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeFacadeTex('aquaCurtain', 2.0, 1.0),
    roughness: 0.48,
    metalness: 0.14,
  }));
  const warmDecoMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeFacadeTex('warmDeco', 1, 1),
    roughness: 0.64,
    metalness: 0.06,
  }));
  const crownGlassMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0x8cc6e8,
    roughness: 0.24,
    metalness: 0.22,
    transparent: true,
    opacity: 0.84,
  }));
  const warmCrownBandMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffe9c2,
    emissive: 0xffd088,
    emissiveIntensity: 0.42,
    roughness: 0.36,
  }));
  const rooftopGreenMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x5c8064,
    roughness: 0.9,
    metalness: 0.0,
  }));
  const rooftopGreenLightMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x73966e,
    roughness: 0.88,
    metalness: 0.0,
  }));
  const trimStoneBrightMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xe6e0d2,
    roughness: 0.68,
    metalness: 0.04,
  }));
  const hazeSilhouetteNearMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xa4c0d8,
    roughness: 0.84,
    metalness: 0.02,
  }));
  const hazeSilhouetteFarMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xb7cde2,
    roughness: 0.88,
    metalness: 0.01,
  }));
  const skybridgeGlassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x8fc6e4,
    roughness: 0.32,
    metalness: 0.24,
    transparent: true,
    opacity: 0.82,
  }));
  const accentBlueMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x3b78ab,
    roughness: 0.36,
    metalness: 0.22,
  }));

  // Broad sunlit city avenue terrace beneath towers + faint mid-century park plaza strip
  const cityBase = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(260, 160)), limestoneMat);
  cityBase.rotation.x = -Math.PI * 0.5;
  cityBase.position.set(0, -18.5, -62);
  skyline.add(cityBase);

  const plazaStrip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(180, 14)), rooftopGreenMat);
  plazaStrip.rotation.x = -Math.PI * 0.5;
  plazaStrip.position.set(0, -18.42, -24.5);
  skyline.add(plazaStrip);

  const avenueBand = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(190, 6.2)), trackMat(new THREE.MeshStandardMaterial({
    color: 0x8d97a3,
    roughness: 0.85,
  })));
  avenueBand.rotation.x = -Math.PI * 0.5;
  avenueBand.position.set(0, -18.4, -32.2);
  skyline.add(avenueBand);

  // Helper: scatter tiny sculpted rooftop/plaza greenery trees
  const addRooftopTrees = (parent: THREE.Object3D, y: number, w: number, d: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const tx = (rCity() - 0.5) * w * 0.72;
      const tz = (rCity() - 0.5) * d * 0.72;
      const r = 0.42 + rCity() * 0.38;
      const tree = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(r, 8, 6)),
        i % 2 === 0 ? rooftopGreenMat : rooftopGreenLightMat
      );
      tree.position.set(tx, y + r * 0.68, tz);
      tree.scale.set(1.0, 0.78, 1.0);
      parent.add(tree);
    }
  };

  // Archetype 1: Stepped Art-Deco Setback Spire Tower
  const buildArtDecoSpireTower = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mainMat: THREE.Material,
    rotY = 0,
    withGarden = true
  ) => {
    const tg = new THREE.Group();
    tg.position.set(x, -18.5, z);
    tg.rotation.y = rotY;

    const podH = Math.max(4.0, h * 0.17);
    const pod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 1.24, podH, d * 1.22)), trimStoneBrightMat);
    pod.position.y = podH * 0.5;
    tg.add(pod);
    const podTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 1.3, 0.45, d * 1.28)), accentBlueMat);
    podTrim.position.y = podH;
    tg.add(podTrim);

    const shaftH = h * 0.56;
    const shaftY = podH + shaftH * 0.5;
    const shaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, shaftH, d)), mainMat);
    shaft.position.y = shaftY;
    tg.add(shaft);

    const finCount = 3;
    for (let i = 0; i < finCount; i++) {
      const fx = -w * 0.34 + (i / (finCount - 1)) * w * 0.68;
      const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, shaftH * 1.02, d + 0.46)), trimStoneBrightMat);
      fin.position.set(fx, shaftY, 0);
      tg.add(fin);
    }
    for (const sx of [-w * 0.5, w * 0.5]) {
      for (const sz of [-d * 0.5, d * 0.5]) {
        const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, shaftH + 1.0, 0.75)), trimStoneBrightMat);
        pier.position.set(sx, podH + (shaftH + 1.0) * 0.5, sz);
        tg.add(pier);
      }
    }

    const s1W = w * 0.74;
    const s1D = d * 0.74;
    const s1H = h * 0.16;
    const s1Y = podH + shaftH;
    const s1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(s1W, s1H, s1D)), mainMat);
    s1.position.y = s1Y + s1H * 0.5;
    tg.add(s1);
    const s1Rim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(s1W + 0.42, 0.42, s1D + 0.42)), trimStoneBrightMat);
    s1Rim.position.y = s1Y + s1H;
    tg.add(s1Rim);

    if (withGarden) {
      addRooftopTrees(tg, podH + 0.22, w * 1.12, d * 1.08, 3);
      addRooftopTrees(tg, s1Y + 0.05, w * 0.9, d * 0.9, 3);
    }

    const s2W = w * 0.46;
    const s2D = d * 0.46;
    const s2H = h * 0.12;
    const s2Y = s1Y + s1H;
    const s2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(s2W, s2H, s2D)), trimStoneBrightMat);
    s2.position.y = s2Y + s2H * 0.5;
    tg.add(s2);
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(s2W + 0.28, 0.36, s2D + 0.28)), warmCrownBandMat);
    band.position.y = s2Y + s2H * 0.72;
    tg.add(band);

    const pinH = h * 0.11 + 2.4;
    const pin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, s2W * 0.44, pinH, 8)),
      aluminumMat
    );
    pin.position.y = s2Y + s2H + pinH * 0.5;
    tg.add(pin);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(s2W * 0.26, 0.14, 6, 16)), brassMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = s2Y + s2H + pinH * 0.38;
    tg.add(ring);
    const antenna = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.15, 4.2, 8)), aluminumMat);
    antenna.position.y = s2Y + s2H + pinH + 2.0;
    tg.add(antenna);

    skyline.add(tg);
  };

  // Archetype 2: Rounded Googie / Cylindrical Curtain-Wall Tower + Tomorrowland Saucer Dome!
  const buildGoogieDomeTower = (
    x: number,
    z: number,
    radius: number,
    h: number,
    mainMat: THREE.Material,
    domeScale = 1.0
  ) => {
    const tg = new THREE.Group();
    tg.position.set(x, -18.5, z);

    const pod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius * 1.24, radius * 1.4, 3.8, 22)), trimStoneBrightMat);
    pod.position.y = 1.9;
    tg.add(pod);

    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius * 0.9, radius, h, 28)), mainMat);
    shaft.position.y = 3.8 + h * 0.5;
    tg.add(shaft);

    const ringSteps = Math.max(4, Math.floor(h / 4.2));
    for (let i = 1; i <= ringSteps; i++) {
      const f = i / (ringSteps + 1);
      const ry = 3.8 + h * f;
      const rRad = THREE.MathUtils.lerp(radius, radius * 0.9, f) + 0.42;
      const disc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rRad, rRad - 0.12, 0.34, 28)), trimStoneBrightMat);
      disc.position.y = ry;
      tg.add(disc);
    }

    const topY = 3.8 + h;
    const saucerR = radius * 1.45 * domeScale;
    const saucerProfile = [
      new THREE.Vector2(radius * 0.52, -1.3),
      new THREE.Vector2(saucerR * 0.88, -0.45),
      new THREE.Vector2(saucerR, 0.0),
      new THREE.Vector2(saucerR * 0.96, 0.55),
      new THREE.Vector2(saucerR * 0.72, 0.92),
      new THREE.Vector2(0.1, 0.92),
    ];
    const saucer = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(saucerProfile, 28)), trimStoneBrightMat);
    saucer.position.y = topY + 0.7;
    tg.add(saucer);

    const saucerBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(saucerR * 0.98, 0.18, 8, 28)), accentBlueMat);
    saucerBand.rotation.x = Math.PI * 0.5;
    saucerBand.position.y = topY + 0.92;
    tg.add(saucerBand);

    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(saucerR * 0.68, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      crownGlassMat
    );
    dome.position.y = topY + 1.42;
    tg.add(dome);

    const needle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.18, 5.2, 8)), aluminumMat);
    needle.position.y = topY + 1.42 + saucerR * 0.68 + 2.4;
    tg.add(needle);

    const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 10, 8)), brassMat);
    orb.position.y = topY + 1.42 + saucerR * 0.68 + 0.85;
    tg.add(orb);

    skyline.add(tg);
  };

  // Archetype 3: Twin Buttressed Retro-Futurist Arch Tower with Sky-Garden Pergola
  const buildArchButtressTower = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mainMat: THREE.Material,
    rotY = 0
  ) => {
    const tg = new THREE.Group();
    tg.position.set(x, -18.5, z);
    tg.rotation.y = rotY;

    const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mainMat);
    core.position.y = h * 0.5;
    tg.add(core);

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(w * 0.28, 0);
    finShape.quadraticCurveTo(w * 0.18, h * 0.55, 0, h * 1.05);
    finShape.lineTo(-0.65, h * 1.05);
    finShape.quadraticCurveTo(-0.65, h * 0.5, -0.65, 0);
    finShape.closePath();
    const finGeo = trackGeo(new THREE.ExtrudeGeometry(finShape, { depth: 0.72, bevelEnabled: false, curveSegments: 16 }));
    finGeo.translate(0, 0, -0.36);
    for (const side of [-1, 1]) {
      const f = new THREE.Mesh(finGeo, trimStoneBrightMat);
      f.position.set(side * (w * 0.5 + 0.08), 0, 0);
      f.scale.x = side;
      tg.add(f);
    }

    const ph = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.72, 2.5, d * 0.62)), trimStoneBrightMat);
    ph.position.set(0, h + 1.25, -d * 0.12);
    tg.add(ph);
    const roofSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.96, 0.36, d * 0.88)), trimStoneBrightMat);
    roofSlab.position.set(0, h + 2.55, 0);
    tg.add(roofSlab);
    addRooftopTrees(tg, h + 0.04, w * 0.82, d * 0.78, 4);

    const crownArch = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(w * 0.42, 0.22, 8, 20, Math.PI)), accentBlueMat);
    crownArch.position.set(0, h + 2.6, 0);
    tg.add(crownArch);

    skyline.add(tg);
  };

  // Archetype 4: Low-Rise Foreground Avenue Podiums (strictly below monorail beam y = -3.9!)
  const buildForegroundPodium = (x: number, z: number, w: number, h: number, d: number, mainMat: THREE.Material) => {
    const pg = new THREE.Group();
    pg.position.set(x, -18.5, z);
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mainMat);
    body.position.y = h * 0.5;
    pg.add(body);
    const roofPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.8, 0.4, d + 0.8)), trimStoneBrightMat);
    roofPad.position.y = h + 0.2;
    pg.add(roofPad);
    const overhang = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(w * 0.44, w * 0.36, 0.45, 16)), accentBlueMat);
    overhang.position.set(0, h * 0.42, d * 0.44);
    overhang.scale.set(1.05, 1.0, 0.42);
    pg.add(overhang);
    addRooftopTrees(pg, h + 0.42, w, d, 4);
    skyline.add(pg);
  };

  // --- Foreground Avenue Layer (z in [-30, -34], roofs stay below monorail track!) ---
  buildForegroundPodium(-30, -32.0, 10.5, 7.6, 6.6, creamRibbonMat);
  buildForegroundPodium(-14, -33.2, 9.6, 6.8, 6.2, aquaCurtainMat);
  buildForegroundPodium(11, -32.5, 10.8, 7.8, 6.8, cityMat);
  buildForegroundPodium(28, -31.8, 10.0, 7.2, 6.4, skyGlassMat);
  for (let tx = -48; tx <= 48; tx += 9.5) {
    const treeR = 0.95 + rCity() * 0.45;
    const tMesh = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(treeR, 8, 6)),
      Math.round(tx) % 2 === 0 ? rooftopGreenMat : rooftopGreenLightMat
    );
    tMesh.position.set(tx + (rCity() - 0.5) * 1.2, -17.4, -24.5 + (rCity() > 0.5 ? 4.4 : -4.4));
    tMesh.scale.set(1.1, 0.85, 1.1);
    skyline.add(tMesh);
  }

  // --- Mid-Ground Iconic Retro-Futurist Skyline Layer (composed so crowns/domes/spires frame inside camera shot!) ---
  buildArtDecoSpireTower(-40, -52, 10.2, 23, 9.0, warmDecoMat, 0.05);
  buildGoogieDomeTower(-22.5, -48, 4.1, 16.5, aquaCurtainCylMat, 1.02);
  buildArchButtressTower(-9.5, -52, 8.6, 21.5, 8.0, creamRibbonMat, 0.0);
  buildGoogieDomeTower(4.0, -49, 4.6, 18.8, skyGlassCylMat, 1.15);
  buildArtDecoSpireTower(18.5, -54, 9.6, 24.5, 8.8, skyGlassMat, 0.0);
  buildArchButtressTower(33.5, -48, 8.4, 19.0, 7.8, aquaCurtainMat, 0.0);
  buildArtDecoSpireTower(48, -56, 10.2, 24.0, 9.2, warmDecoMat, -0.04);
  // Secondary slightly taller back-mid towers giving rich layered skyline steps
  buildGoogieDomeTower(-50, -64, 4.8, 22, skyGlassCylMat, 0.96);
  buildArtDecoSpireTower(-2.5, -66, 9.2, 27.5, 8.4, creamRibbonMat, 0.0, false);
  buildArtDecoSpireTower(26, -65, 9.4, 26.5, 8.6, creamRibbonMat, 0.0, false);

  // --- Taut Structurally Anchored Curved Glass & Limestone Skybridges ---
  const buildCurvedSkybridge = (p0: THREE.Vector3, p1: THREE.Vector3, archLift: number, pierDrop: number) => {
    const mid = p0.clone().lerp(p1, 0.5);
    const deckCurve = new THREE.CatmullRomCurve3([
      p0,
      p0.clone().lerp(mid, 0.55).add(new THREE.Vector3(0, archLift * 0.72, 0)),
      mid.clone().add(new THREE.Vector3(0, archLift, 0)),
      p1.clone().lerp(mid, 0.55).add(new THREE.Vector3(0, archLift * 0.72, 0)),
      p1,
    ]);
    const deckTube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(deckCurve, 24, 0.58, 12, false)), skybridgeGlassMat);
    skyline.add(deckTube);

    // Sleek concrete parabolic under-arch springing directly out of both tower faces
    const chordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(p0.x, p0.y - pierDrop, p0.z),
      new THREE.Vector3(
        THREE.MathUtils.lerp(p0.x, mid.x, 0.55),
        THREE.MathUtils.lerp(p0.y - pierDrop * 0.4, mid.y + archLift - 0.65, 0.65),
        THREE.MathUtils.lerp(p0.z, mid.z, 0.55)
      ),
      new THREE.Vector3(mid.x, mid.y + archLift - 0.62, mid.z),
      new THREE.Vector3(
        THREE.MathUtils.lerp(p1.x, mid.x, 0.55),
        THREE.MathUtils.lerp(p1.y - pierDrop * 0.4, mid.y + archLift - 0.65, 0.65),
        THREE.MathUtils.lerp(p1.z, mid.z, 0.55)
      ),
      new THREE.Vector3(p1.x, p1.y - pierDrop, p1.z),
    ]);
    const chord = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(chordCurve, 24, 0.28, 8, false)), trimStoneBrightMat);
    skyline.add(chord);

    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(p0.x, p0.y + 0.62, p0.z),
      new THREE.Vector3(mid.x, mid.y + archLift + 0.62, mid.z),
      new THREE.Vector3(p1.x, p1.y + 0.62, p1.z),
    ]);
    const rail = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(railCurve, 20, 0.12, 6, false)), aluminumMat);
    skyline.add(rail);
  };
  // Each endpoint reaches ~1.8m inside both connecting tower shafts so ZERO floating ends!
  buildCurvedSkybridge(
    new THREE.Vector3(-20.2, -3.5, -48.2),
    new THREE.Vector3(-11.8, -3.0, -51.4),
    0.72,
    1.8
  );
  buildCurvedSkybridge(
    new THREE.Vector3(-7.0, -1.8, -51.5),
    new THREE.Vector3(1.8, -1.4, -49.5),
    0.68,
    1.7
  );
  buildCurvedSkybridge(
    new THREE.Vector3(6.2, -2.8, -49.6),
    new THREE.Vector3(15.6, -2.2, -53.2),
    0.75,
    1.9
  );
  buildCurvedSkybridge(
    new THREE.Vector3(21.4, -4.6, -53.2),
    new THREE.Vector3(31.2, -4.2, -48.5),
    0.65,
    1.6
  );

  // --- Distant Atmospheric Pale-Blue Haze Silhouettes (z in [-74, -104]) ---
  const distantSpecs: { x: number; z: number; w: number; h: number; d: number; kind: 'spire' | 'dome' | 'step' }[] = [
    { x: -64, z: -82, w: 13, h: 30, d: 11, kind: 'step' },
    { x: -46, z: -90, w: 14, h: 36, d: 12, kind: 'spire' },
    { x: -28, z: -78, w: 12, h: 33, d: 11, kind: 'dome' },
    { x: -13, z: -94, w: 15, h: 40, d: 12, kind: 'spire' },
    { x: 10, z: -84, w: 15, h: 38, d: 12, kind: 'dome' },
    { x: 28, z: -92, w: 14, h: 35, d: 11, kind: 'step' },
    { x: 46, z: -80, w: 13, h: 32, d: 11, kind: 'spire' },
    { x: 66, z: -88, w: 14, h: 31, d: 12, kind: 'step' },
    { x: 0, z: -102, w: 16, h: 44, d: 13, kind: 'spire' },
  ];
  for (const ds of distantSpecs) {
    const mat = ds.z < -85 ? hazeSilhouetteFarMat : hazeSilhouetteNearMat;
    const dg = new THREE.Group();
    dg.position.set(ds.x, -18.5, ds.z);
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ds.w, ds.h, ds.d)), mat);
    body.position.y = ds.h * 0.5;
    dg.add(body);
    if (ds.kind === 'spire') {
      const c1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ds.w * 0.65, ds.h * 0.2, ds.d * 0.65)), mat);
      c1.position.y = ds.h + ds.h * 0.1;
      dg.add(c1);
      const sp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, ds.w * 0.2, 10, 8)), mat);
      sp.position.y = ds.h + ds.h * 0.2 + 5;
      dg.add(sp);
    } else if (ds.kind === 'dome') {
      const dCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(ds.w * 0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), mat);
      dCap.position.y = ds.h;
      dg.add(dCap);
      const needle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.24, 8, 6)), mat);
      needle.position.y = ds.h + ds.w * 0.42 + 3.8;
      dg.add(needle);
    } else {
      const c1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ds.w * 0.72, ds.h * 0.15, ds.d * 0.72)), mat);
      c1.position.y = ds.h + ds.h * 0.075;
      dg.add(c1);
    }
    skyline.add(dg);
  }

  // Slender elevated retro-blue monorail guideway track + sculptural flared Y-pylons!
  const trackBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(156, 0.68, 1.38)), trimStoneBrightMat);
  trackBeam.position.set(0, -3.9, -24.5);
  skyline.add(trackBeam);
  const trackStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(156, 0.18, 1.46)), accentBlueMat);
  trackStripe.position.set(0, -3.95, -24.5);
  skyline.add(trackStripe);

  // Sculptural curved parabolic concrete pylon profile (ExtrudeGeometry)
  const pylonShape = new THREE.Shape();
  pylonShape.moveTo(-1.05, 0);
  pylonShape.lineTo(1.05, 0);
  pylonShape.quadraticCurveTo(0.46, 7.2, 0.72, 13.8);
  pylonShape.lineTo(1.45, 14.55);
  pylonShape.lineTo(-1.45, 14.55);
  pylonShape.lineTo(-0.72, 13.8);
  pylonShape.quadraticCurveTo(-0.46, 7.2, -1.05, 0);
  pylonShape.closePath();
  const pylonGeo = trackGeo(new THREE.ExtrudeGeometry(pylonShape, { depth: 0.92, bevelEnabled: false, curveSegments: 14 }));
  pylonGeo.translate(0, 0, -0.46);
  pylonGeo.rotateY(Math.PI * 0.5);

  for (let px = -56; px <= 56; px += 18) {
    const pylon = new THREE.Mesh(pylonGeo, trimStoneBrightMat);
    pylon.position.set(px, -18.5, -24.5);
    skyline.add(pylon);
    const collar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.28, 1.65)), aluminumMat);
    collar.position.set(px, -4.3, -24.5);
    skyline.add(collar);
  }

  const monorailCar = new THREE.Group();
  monorailCar.name = 'retro_monorail_car';
  monorailCar.position.set(0, -3.02, -24.5);
  const carBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b78ab, roughness: 0.26, metalness: 0.36 }));
  const carCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.32, metalness: 0.18 }));
  const carWindowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa6d6f0, roughness: 0.16, metalness: 0.48 }));
  const carHeadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffd788, emissiveIntensity: 1.2 }));

  const carBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.2, 1.14, 1.5)), carCreamMat);
  monorailCar.add(carBody);
  const carStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.3, 0.34, 1.54)), carBlueMat);
  carStripe.position.y = -0.28;
  monorailCar.add(carStripe);
  const carWinBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.4, 1.54)), carWindowMat);
  carWinBand.position.y = 0.22;
  monorailCar.add(carWinBand);
  // Subtle aerodynamic roof vent pods
  for (const vx of [-2.4, 0, 2.4]) {
    const pod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.18, 0.72)), aluminumMat);
    pod.position.set(vx, 0.64, 0);
    monorailCar.add(pod);
  }
  for (const sx of [-5.1, 5.1]) {
    const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.74, 14, 10)), carCreamMat);
    nose.scale.set(1.22, 0.78, 1.0);
    nose.position.x = sx;
    monorailCar.add(nose);
    const hl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 6)), carHeadMat);
    hl.position.set(sx + Math.sign(sx) * 0.84, -0.08, 0);
    monorailCar.add(hl);
  }
  skyline.add(monorailCar);

  // ---------------------------------------------------------------------------
  // 6. RAJAMOULI DRAMATIC-IRONY HOOK: BACKWARD-BENDING WINDOW FLOOR SHADOW
  // ---------------------------------------------------------------------------
  const windowShadowPivot = new THREE.Object3D();
  windowShadowPivot.name = 'window_shadow_pivot';
  windowShadowPivot.position.set(-1.95, 0.028, -4.42);
  group.add(windowShadowPivot);

  const shadowMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0x202b38,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  }));
  const shadowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 5.2)), shadowMat);
  shadowPlane.name = 'window_shadow_plane';
  shadowPlane.rotation.x = -Math.PI * 0.5;
  shadowPlane.position.set(0, 0, 2.6);
  // Crisp thin sunlit window mullion bar overlay bars for unmistakable bend read
  const mullionBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.008, 5.2)), shadowMat);
  mullionBar.position.set(-0.65, 0.002, 2.6);
  windowShadowPivot.add(shadowPlane, mullionBar);

  // ---------------------------------------------------------------------------
  // 7. LIGHTING (Warm Sunlit Retro-Blue Daylight -> Gently Cooler as Seam Opens)
  // ---------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight('#a6cef5', '#7d6a54', 1.15);
  group.add(hemi);

  const sunKey = new THREE.DirectionalLight('#fff0d4', 2.45);
  sunKey.position.set(-9, 14, -18);
  sunKey.shadow.mapSize.set(1024, 1024);
  sunKey.shadow.camera.near = 2;
  sunKey.shadow.camera.far = 65;
  sunKey.shadow.camera.left = -12;
  sunKey.shadow.camera.right = 12;
  sunKey.shadow.camera.top = 12;
  sunKey.shadow.camera.bottom = -12;
  sunKey.shadow.bias = -0.0005;
  sunKey.shadow.normalBias = 0.02;
  group.add(sunKey);

  const deskLamp = new THREE.PointLight('#ffca7a', 5.2, 6.2, 2);
  deskLamp.position.set(3.28, 1.15, -3.20);
  group.add(deskLamp);

  const bedLamp = new THREE.PointLight('#ffd290', 4.0, 5.2, 2);
  bedLamp.position.set(-2.32, 0.88, 3.48);
  group.add(bedLamp);

  const radioGlow = new THREE.PointLight('#ff8f44', 0.8, 2.4, 2);
  radioGlow.position.set(-4.72, 0.96, -1.65);
  group.add(radioGlow);

  const anchors: Day2WorldAnchors = {
    reedDeskSpot: new THREE.Vector3(3.95, 0.76, -2.95),
    twinRadioSpot: new THREE.Vector3(-4.95, 0.72, -1.65),
    drawerSpot: new THREE.Vector3(4.61, 0.62, -2.51),
    rugBlocksSpot: new THREE.Vector3(-2.1, 0.024, -1.25),
    sueWindowSpot: new THREE.Vector3(-1.1, 0.0, -3.65),
    franklinBedSpot: new THREE.Vector3(-2.55, 0.54, 3.65),
    kitchenDoorSpot: new THREE.Vector3(1.65, 0.0, 2.65),
    windowShadowPivot,
    shadowPlane,
  };

  // Pre-allocated colors for zero-GC updates
  const cSunWarm = new THREE.Color('#fff0d4');
  const cSunCool = new THREE.Color('#d2e4f4');
  const cHemiWarmSky = new THREE.Color('#a6cef5');
  const cHemiCoolSky = new THREE.Color('#8cb2d9');

  let smoothShadow = 0;

  return {
    group,
    anchors,
    lights: {
      hemi,
      sunKey,
      deskLamp,
      bedLamp,
      radioGlow,
    },
    update: (t: number, dt: number, state?: Partial<Day2WorldState>) => {
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      const seamReveal = THREE.MathUtils.clamp(state?.seamReveal ?? 0, 0, 1);
      const targetShadow = THREE.MathUtils.clamp(state?.shadowAnomaly ?? 0, 0, 1);
      const radioActive = THREE.MathUtils.clamp(state?.radioActive ?? 0.5, 0, 1);

      // Smoothly glide elevated retro-blue monorail across exterior city skyline
      monorailCar.position.x = computeMonorailPosition(t);

      // Rajamouli dramatic-irony hook: bend north window shadow 2–4 inches backward across floor
      smoothShadow = THREE.MathUtils.damp(smoothShadow, targetShadow, 5.5, safeDt);
      windowShadowPivot.rotation.y = computeShadowAnomalyAngle(smoothShadow);
      windowShadowPivot.position.x = -1.95 + computeShadowAnomalyShift(smoothShadow);

      // Daylight gently cools and pales as seamReveal widens (still quiet midday, zero storm drama)
      sunKey.color.lerpColors(cSunWarm, cSunCool, seamReveal * 0.65);
      sunKey.intensity = THREE.MathUtils.lerp(2.45, 1.92, seamReveal);
      hemi.color.lerpColors(cHemiWarmSky, cHemiCoolSky, seamReveal * 0.5);

      const flicker = 0.90 + 0.10 * Math.sin(t * 21.3) * Math.cos(t * 13.1);
      radioGlow.intensity = radioActive * 0.95 * flicker;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
