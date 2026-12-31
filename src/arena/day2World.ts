import * as THREE from 'three';
import type { Day2Textures } from './day2Textures';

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

  // Broad bright city terrace apron beneath towers so vista reads grounded
  const cityBase = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(240, 140)), limestoneMat);
  cityBase.rotation.x = -Math.PI * 0.5;
  cityBase.position.set(0, -18.5, -58);
  skyline.add(cityBase);

  const towerSpecs: [number, number, number, number, number][] = [
    [-42, -48, 12, 34, 10],
    [-26, -34, 9.5, 26, 8.5],
    [-12, -44, 11, 38, 9.5],
    [4, -36, 10, 29, 8.5],
    [19, -46, 12.5, 42, 11],
    [35, -38, 10.5, 28, 9],
    [50, -52, 13, 35, 11],
    [-33, -64, 14, 48, 12],
    [8, -68, 15, 52, 12],
    [28, -62, 13, 44, 10],
  ];
  for (const [tx, tz, tw, th, td] of towerSpecs) {
    const tg = new THREE.Group();
    tg.position.set(tx, -18.5, tz);
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tw, th, td)), cityMat);
    body.position.y = th * 0.5;
    tg.add(body);
    // Mid-century setback crown + slender spire
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tw * 0.64, th * 0.16, td * 0.64)), limestoneMat);
    crown.position.y = th + th * 0.08;
    tg.add(crown);
    const fin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.42, 6.2, 8)), aluminumMat);
    fin.position.y = th + th * 0.16 + 3.0;
    tg.add(fin);
    skyline.add(tg);
  }

  // Slender elevated retro-blue monorail guideway track + smoothly gliding monorail car
  const trackBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(148, 0.65, 1.35)), limestoneMat);
  trackBeam.position.set(0, -3.9, -24.5);
  skyline.add(trackBeam);
  for (let px = -56; px <= 56; px += 18) {
    const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 15.0, 1.1)), limestoneMat);
    pylon.position.set(px, -11.4, -24.5);
    skyline.add(pylon);
  }

  const monorailCar = new THREE.Group();
  monorailCar.name = 'retro_monorail_car';
  monorailCar.position.set(0, -3.02, -24.5);
  const carBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b78ab, roughness: 0.28, metalness: 0.35 }));
  const carCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf0eadb, roughness: 0.34, metalness: 0.18 }));
  const carWindowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa4d2eb, roughness: 0.18, metalness: 0.45 }));

  const carBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 1.12, 1.48)), carCreamMat);
  monorailCar.add(carBody);
  const carStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.7, 0.32, 1.52)), carBlueMat);
  carStripe.position.y = -0.28;
  monorailCar.add(carStripe);
  const carWinBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 0.38, 1.52)), carWindowMat);
  carWinBand.position.y = 0.22;
  monorailCar.add(carWinBand);
  for (const sx of [-4.8, 4.8]) {
    const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.72, 14, 10)), carCreamMat);
    nose.scale.set(1.15, 0.78, 1.0);
    nose.position.x = sx;
    monorailCar.add(nose);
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
