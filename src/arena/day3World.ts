import * as THREE from 'three';
import { createSeededRng, type Day3Textures } from './day3Textures';

export const DAY3_YGG_FOG_COLOR = 0x101822;
export const DAY3_YGG_FOG_DENSITY = 0.022;
export const DAY3_PORCH_FOG_COLOR = 0x1e2c42;
export const DAY3_PORCH_FOG_DENSITY = 0.018;

export type Day3Location = 'yggdrasil' | 'porch';

export interface Day3WorldState {
  location: Day3Location;
  /** Convergence drift 0..1 of the key timeline strands overhead. */
  strandDrift?: number;
  /** Golden-amber TVA Time Door reveal 0..1 (subtle snow bounce hint). */
  portalOpen?: number;
  /** Multiplier for ordinary downward porch snowfall speed (default 1.0). */
  snowSpeed?: number;
}

export interface Day3WorldAnchors {
  throneSpot: THREE.Vector3;
  yggBalconySpot: THREE.Vector3;
  porchSpot: THREE.Vector3;
  porchStepsSpot: THREE.Vector3;
  windowSpot: THREE.Vector3;
  pineEdgeSpot: THREE.Vector3;
  doorwaySpot: THREE.Vector3;
  portalSpot: THREE.Vector3;
}

export interface Day3WorldLights {
  yggKey: THREE.DirectionalLight;
  yggBounce: THREE.HemisphereLight;
  yggRim: THREE.PointLight;
  porchBulb: THREE.PointLight;
  porchWindowGlow: THREE.PointLight;
  porchDuskFill: THREE.HemisphereLight;
  porchMoonKey: THREE.DirectionalLight;
}

export interface Day3World {
  group: THREE.Group;
  yggdrasilGroup: THREE.Group;
  porchGroup: THREE.Group;
  anchors: Day3WorldAnchors;
  lights: Day3WorldLights;
  update: (t: number, dt: number, state: Day3WorldState) => void;
  dispose: () => void;
}

/** Pure helper: 0 for Yggdrasil cathedral mist, 1 for Steve's dusk porch. */
export function computeLocationBlend(loc: Day3Location): number {
  return loc === 'porch' ? 1 : 0;
}

/** Pure helper: ordinary winter snow ALWAYS falls downward (negative Y velocity). */
export function computeOrdinarySnowFallSpeed(t: number, idxFactor = 0.5): number {
  const safeFactor = Math.min(Math.max(idxFactor, 0), 1);
  const gust = 0.14 * Math.sin(t * 0.65 + safeFactor * 5.2);
  return -(0.52 + safeFactor * 0.44 + Math.max(-0.08, gust));
}

/** Pure helper: calm tungsten breath on the practical porch bulb. */
export function computePorchLampFlicker(t: number): number {
  return 1.0 + 0.04 * Math.sin(t * 2.1) + 0.02 * Math.sin(t * 5.7 + 1.3);
}

/** Pure helper: quiet mythic breath on woven Yggdrasil timeline filaments. */
export function computeStrandPulse(t: number, phase = 0): number {
  return 0.85 + 0.15 * Math.sin(t * 0.85 + phase);
}

interface Disposable {
  dispose: () => void;
}

/** Height field for the snowy rural clearing; flattened cleanly around cabin & anchors. */
function porchTerrainHeight(x: number, z: number): number {
  const base = -0.58;
  // Flat clearing apron around cabin, porch, steps, pine edge, and portal spot
  const dx = Math.max(0, Math.abs(x) - 5.6);
  const dz = Math.max(0, Math.abs(z - 0.6) - 6.2);
  const distFromFlat = Math.hypot(dx, dz);
  const bankBlend = THREE.MathUtils.smoothstep(distFromFlat, 0.2, 12.0);

  const gentleDrift =
    0.45 * Math.sin(x * 0.19 + 0.8) * Math.cos(z * 0.17 - 0.4) +
    0.26 * Math.sin(x * 0.37 - z * 0.29);
  const ridge = Math.min(2.6, Math.max(0, distFromFlat - 1.5) * 0.11);
  return base + bankBlend * (0.28 + gentleDrift + ridge);
}

export function createDay3World(_maxAniso: number, tex: Day3Textures): Day3World {
  const group = new THREE.Group();
  group.name = 'day3_world_root';

  const yggdrasilGroup = new THREE.Group();
  yggdrasilGroup.name = 'day3_yggdrasil_group';

  const porchGroup = new THREE.Group();
  porchGroup.name = 'day3_porch_group';

  group.add(yggdrasilGroup);
  group.add(porchGroup);

  const disposables: Disposable[] = [];
  const track = <T extends Disposable>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared anchors aligned with day3Rigs.ts scale (~2.2m standing figures grounded at y=0)
  const anchors: Day3WorldAnchors = {
    throneSpot: new THREE.Vector3(0.0, 0.0, 1.35),
    yggBalconySpot: new THREE.Vector3(0.0, 0.0, -3.55),
    porchSpot: new THREE.Vector3(-0.35, 0.0, 0.72),
    porchStepsSpot: new THREE.Vector3(0.0, -0.32, 2.55),
    windowSpot: new THREE.Vector3(-2.05, 1.38, -1.24),
    pineEdgeSpot: new THREE.Vector3(1.95, -0.58, 3.65),
    doorwaySpot: new THREE.Vector3(0.65, 0.0, -1.16),
    portalSpot: new THREE.Vector3(3.35, -0.58, 4.95),
  };

  // =========================================================================
  // LIGHTING (cleanly partitioned between Yggdrasil & Rural Porch)
  // =========================================================================
  const yggKey = new THREE.DirectionalLight(0xd9a95b, 2.15);
  yggKey.position.set(5.5, 9.5, 4.8);
  yggKey.castShadow = true;
  yggKey.shadow.mapSize.set(1024, 1024);
  yggKey.shadow.camera.near = 1;
  yggKey.shadow.camera.far = 32;
  yggKey.shadow.camera.left = -9;
  yggKey.shadow.camera.right = 9;
  yggKey.shadow.camera.top = 9;
  yggKey.shadow.camera.bottom = -9;
  yggKey.shadow.bias = -0.0005;

  const yggBounce = new THREE.HemisphereLight(0x56687f, 0x27473f, 0.85);
  const yggRim = new THREE.PointLight(0xd9a95b, 1.9, 18, 1.5);
  yggRim.position.set(0.0, 2.9, -4.6);

  const porchBulb = new THREE.PointLight(0xffb45e, 3.4, 12.5, 1.6);
  porchBulb.position.set(0.15, 2.28, 0.82);

  const porchWindowGlow = new THREE.PointLight(0xffaa52, 1.85, 7.2, 1.7);
  porchWindowGlow.position.set(-2.05, 1.38, -0.45);

  const porchDuskFill = new THREE.HemisphereLight(0x7096cc, 0x2c374b, 0.92);

  const porchMoonKey = new THREE.DirectionalLight(0x88addf, 0.85);
  porchMoonKey.position.set(-6.5, 8.2, 6.2);
  porchMoonKey.castShadow = true;
  porchMoonKey.shadow.mapSize.set(1024, 1024);
  porchMoonKey.shadow.camera.near = 1;
  porchMoonKey.shadow.camera.far = 34;
  porchMoonKey.shadow.camera.left = -11;
  porchMoonKey.shadow.camera.right = 11;
  porchMoonKey.shadow.camera.top = 11;
  porchMoonKey.shadow.camera.bottom = -11;
  porchMoonKey.shadow.bias = -0.0005;

  yggdrasilGroup.add(yggKey, yggBounce, yggRim);
  porchGroup.add(porchBulb, porchWindowGlow, porchDuskFill, porchMoonKey);

  const lights: Day3WorldLights = {
    yggKey,
    yggBounce,
    yggRim,
    porchBulb,
    porchWindowGlow,
    porchDuskFill,
    porchMoonKey,
  };

  // =========================================================================
  // A. YGGDRASIL ROOT-THRONE CATHEDRAL
  // =========================================================================
  const barkMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.barkAncient,
      bumpMap: tex.barkAncientBump,
      bumpScale: 0.11,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const obsidianMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16171c,
      roughness: 0.34,
      metalness: 0.28,
    })
  );
  const basaltStepMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x202229,
      roughness: 0.56,
      metalness: 0.18,
    })
  );
  const brassInlayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb9924d,
      roughness: 0.32,
      metalness: 0.86,
      emissive: 0x3b2a10,
      emissiveIntensity: 0.28,
    })
  );

  // Circular dark obsidian dais (top surface flush at y = 0)
  const daisTop = new THREE.Mesh(
    track(new THREE.CylinderGeometry(4.45, 4.78, 0.38, 48)),
    obsidianMat
  );
  daisTop.position.set(0, -0.19, 0.2);
  daisTop.receiveShadow = true;
  yggdrasilGroup.add(daisTop);

  // Two carved stepped plinth rings beneath the dais
  const daisStep1 = new THREE.Mesh(
    track(new THREE.CylinderGeometry(5.15, 5.45, 0.44, 40)),
    basaltStepMat
  );
  daisStep1.position.set(0, -0.6, 0.2);
  daisStep1.receiveShadow = true;
  yggdrasilGroup.add(daisStep1);

  const daisBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(4.2, 2.35, 3.8, 28)),
    barkMat
  );
  daisBase.position.set(0, -2.7, 0.2);
  yggdrasilGroup.add(daisBase);

  // Inlaid brass compass rings on top of the obsidian dais
  for (const [innerR, outerR] of [
    [1.48, 1.54],
    [2.75, 2.83],
    [4.05, 4.14],
  ]) {
    const ring = new THREE.Mesh(
      track(new THREE.RingGeometry(innerR, outerR, 64)),
      brassInlayMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.006, 0.2);
    yggdrasilGroup.add(ring);
  }

  // Subtle brass radiating floor ticks around compass perimeter
  const tickGeo = track(new THREE.BoxGeometry(0.05, 0.012, 0.42));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, brassInlayMat);
    tick.position.set(Math.sin(a) * 3.4, 0.006, 0.2 + Math.cos(a) * 3.4);
    tick.rotation.y = a;
    yggdrasilGroup.add(tick);
  }

  // Weathered root-timber north balcony tongue leading out to yggBalconySpot (0, 0, -3.55)
  const balconyDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.9, 0.34, 2.25)),
    obsidianMat
  );
  balconyDeck.position.set(0, -0.17, -3.25);
  balconyDeck.receiveShadow = true;
  yggdrasilGroup.add(balconyDeck);

  // Curved brass balcony rim border & twisted root edge brackets
  const balconyTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.04, 0.12, 0.14)),
    brassInlayMat
  );
  balconyTrim.position.set(0, -0.02, -4.38);
  yggdrasilGroup.add(balconyTrim);

  // Low gnarled root-balustrade edging on left and right of balcony (leaving center sightline clear)
  const balSideCurve = (side: number) =>
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.48, 0.0, -2.1),
      new THREE.Vector3(side * 1.52, 0.56, -2.95),
      new THREE.Vector3(side * 1.44, 0.88, -3.72),
      new THREE.Vector3(side * 1.28, 0.72, -4.32),
    ]);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      track(new THREE.TubeGeometry(balSideCurve(side), 24, 0.11, 10, false)),
      barkMat
    );
    yggdrasilGroup.add(rail);

    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.16, 0.96, 10)),
      barkMat
    );
    post.position.set(side * 1.38, 0.45, -4.25);
    yggdrasilGroup.add(post);

    const finial = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.12, 0)),
      brassInlayMat
    );
    finial.position.set(side * 1.38, 1.02, -4.25);
    yggdrasilGroup.add(finial);
  }

  // Massive arching ancient oak roots rising overhead like gothic cathedral ribs
  const yggRng = createSeededRng(3407);
  const ribCount = 8;
  for (let i = 0; i < ribCount; i++) {
    const baseAngle = (i / ribCount) * Math.PI * 2 + 0.34;
    const radBase = 5.3 + (i % 2) * 0.9;
    const x0 = Math.cos(baseAngle) * radBase;
    const z0 = 0.2 + Math.sin(baseAngle) * radBase;
    const twist = (yggRng() - 0.5) * 1.2;
    const apexH = 9.4 + yggRng() * 2.4;

    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x0 * 1.22, -6.5, z0 * 1.22),
      new THREE.Vector3(x0, -0.4, z0),
      new THREE.Vector3(x0 * 0.88 + twist * 0.4, 4.4, z0 * 0.88 - twist * 0.3),
      new THREE.Vector3(x0 * 0.42 - twist * 0.5, 8.2, z0 * 0.42),
      new THREE.Vector3(Math.cos(baseAngle + 0.38) * 1.2, apexH, -0.6 + Math.sin(baseAngle + 0.38) * 1.2),
    ]);
    const ribRadius = 0.44 + yggRng() * 0.22;
    const rib = new THREE.Mesh(
      track(new THREE.TubeGeometry(archCurve, 34, ribRadius, 10, false)),
      barkMat
    );
    rib.castShadow = true;
    rib.receiveShadow = true;
    yggdrasilGroup.add(rib);

    // Secondary twisting buttress root plunging into the deep mist below
    const buttress = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x0 * 0.95, 1.4, z0 * 0.95),
      new THREE.Vector3(x0 * 1.32, -2.5, z0 * 1.32),
      new THREE.Vector3(x0 * 1.68, -8.5, z0 * 1.68),
    ]);
    const bMesh = new THREE.Mesh(
      track(new THREE.TubeGeometry(buttress, 20, 0.26 + yggRng() * 0.14, 8, false)),
      barkMat
    );
    yggdrasilGroup.add(bMesh);
  }

  // Towering distant background root piers framing northern mist vista
  for (let i = 0; i < 6; i++) {
    const px = -14 + i * 5.6 + (yggRng() - 0.5) * 1.8;
    const pz = -14 - yggRng() * 9;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px, -11, pz),
      new THREE.Vector3(px + (yggRng() - 0.5) * 2.2, 0.5, pz + (yggRng() - 0.5) * 1.4),
      new THREE.Vector3(px + (yggRng() - 0.5) * 4.0, 12 + yggRng() * 6, pz - 1.5),
    ]);
    const pier = new THREE.Mesh(
      track(new THREE.TubeGeometry(curve, 24, 0.95 + yggRng() * 0.55, 8, false)),
      barkMat
    );
    yggdrasilGroup.add(pier);
  }

  // Subtle woven golden-amber canopy timeline strands curving overhead into Loki's hands zone
  const strandBaseColors = [
    0xdfae5e, // mythic warm gold
    0xe6bf74, // pale sunlit amber
    0x88b4a0, // quiet muted sage-gold (no blinding neon green!)
    0x88b8df, // distant pale retro-blue Earth-828 echo
    0x9ba8b8, // distant cold steel-iron thread echo
  ];

  const yggCanopyStrands: { mat: THREE.MeshBasicMaterial; phase: number; baseOpacity: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const spread = (i - 6.5) * 0.72;
    const col = i === 3 ? strandBaseColors[3] : i === 10 ? strandBaseColors[4] : strandBaseColors[i % 3];
    const mat = track(
      new THREE.MeshBasicMaterial({
        map: tex.rootThread,
        color: col,
        transparent: true,
        opacity: i === 3 || i === 10 ? 0.44 : 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );

    // Route gracefully BEHIND and WIDE of Loki's seated throne (x=0, y=1.6, z=1.25) so ZERO stripes slash across his face!
    const wingSign = spread >= 0 ? 1 : -1;
    const outerSpread = Math.abs(spread) + 0.85;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spread * 2.1, 8.2 + (i % 3) * 0.85, -10.5),
      new THREE.Vector3(wingSign * outerSpread * 1.15, 4.4 + (i % 4) * 0.48, -4.6),
      new THREE.Vector3(wingSign * outerSpread * 0.92, 2.35 + (i % 3) * 0.55, 2.15),
      new THREE.Vector3(wingSign * outerSpread * 1.55, 4.6 + (i % 2) * 0.9, 6.2),
    ]);
    const tube = new THREE.Mesh(
      track(new THREE.TubeGeometry(curve, 36, i === 3 || i === 10 ? 0.04 : 0.026, 6, false)),
      mat
    );
    yggdrasilGroup.add(tube);
    yggCanopyStrands.push({
      mat,
      phase: i * 0.55,
      baseOpacity: mat.opacity,
    });
  }

  // Soft radial aurora backlit glow behind Loki's throne (zero flat sticker ring edge!)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 256; haloCanvas.height = 256;
  const hctx = haloCanvas.getContext('2d');
  if (hctx) {
    const hg = hctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    hg.addColorStop(0.0, 'rgba(232, 192, 108, 0.52)');
    hg.addColorStop(0.35, 'rgba(130, 175, 138, 0.26)');
    hg.addColorStop(0.7, 'rgba(46, 92, 76, 0.10)');
    hg.addColorStop(1.0, 'rgba(16, 24, 34, 0.0)');
    hctx.fillStyle = hg;
    hctx.fillRect(0, 0, 256, 256);
  }
  const haloTex = track(new THREE.CanvasTexture(haloCanvas));
  haloTex.colorSpace = THREE.SRGBColorSpace;
  const haloGlow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(7.2, 7.2)),
    track(new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }))
  );
  haloGlow.position.set(0, 1.95, 2.55);
  yggdrasilGroup.add(haloGlow);

  // Soft low cathedral mist veil beneath the dais (no blinding neon green!)
  const mistRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x24343b,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const mistRing = new THREE.Mesh(
    track(new THREE.RingGeometry(4.2, 34, 48)),
    mistRingMat
  );
  mistRing.rotation.x = -Math.PI / 2;
  mistRing.position.y = -3.6;
  yggdrasilGroup.add(mistRing);

  // Subtle floating cathedral golden dust motes (depthWrite: false)
  const moteCount = 120;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const r = 1.6 + yggRng() * 11.0;
    const a = yggRng() * Math.PI * 2;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = -0.8 + yggRng() * 8.2;
    motePositions[i * 3 + 2] = Math.sin(a) * r;
    motePhases[i] = yggRng() * Math.PI * 2;
  }
  const moteGeo = track(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = track(
    new THREE.PointsMaterial({
      map: tex.softSnow,
      color: 0xe6be74,
      size: 0.14,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const yggMotes = new THREE.Points(moteGeo, moteMat);
  yggdrasilGroup.add(yggMotes);

  // =========================================================================
  // B. STEVE & PEGGY'S WARM WINTER CABIN PORCH (Dusk)
  // =========================================================================
  const snowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce6f2,
      normalMap: tex.snowNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const logMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.cabinLog,
      bumpMap: tex.cabinLogBump,
      bumpScale: 0.09,
      roughness: 0.85,
      metalness: 0.03,
    })
  );
  const porchWoodMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.porchWood,
      bumpMap: tex.porchWoodBump,
      bumpScale: 0.06,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const darkCedarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b281c,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  const trimStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c5b59,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const brickMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6f3b2e,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const shutterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2f443d,
      roughness: 0.76,
      metalness: 0.04,
    })
  );
  const doorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2e3b46,
      roughness: 0.68,
      metalness: 0.08,
    })
  );
  const warmGlassMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.windowWarm,
      emissive: 0xffb354,
      emissiveMap: tex.windowWarm,
      emissiveIntensity: 1.25,
      roughness: 0.25,
      metalness: 0.08,
    })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8a055,
      roughness: 0.35,
      metalness: 0.82,
    })
  );

  // Contoured snowy yard terrain
  const terrainGeo = track(new THREE.PlaneGeometry(52, 52, 64, 64));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    tPos.setY(i, porchTerrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, snowMat);
  terrain.receiveShadow = true;
  porchGroup.add(terrain);

  // Stone cabin foundation skirt (y = -0.68..0.0)
  const foundation = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.95, 0.72, 5.75)),
    trimStoneMat
  );
  foundation.position.set(0, -0.36, -4.05);
  foundation.receiveShadow = true;
  porchGroup.add(foundation);

  // Horizontal timber log cabin body (front wall z = -1.2)
  const cabinBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.8, 3.05, 5.6)),
    logMat
  );
  cabinBody.position.set(0, 1.48, -4.0);
  cabinBody.castShadow = true;
  cabinBody.receiveShadow = true;
  porchGroup.add(cabinBody);

  // Interlocking notched log ends protruding on all four cabin corners
  const logEndGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 10));
  logEndGeo.rotateZ(Math.PI / 2);
  const logEndGeoZ = track(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 10));
  logEndGeoZ.rotateX(Math.PI / 2);
  for (let row = 0; row < 9; row++) {
    const ly = 0.22 + row * 0.32;
    for (const sx of [-1, 1]) {
      for (const cz of [-1.25, -6.75]) {
        const endX = new THREE.Mesh(logEndGeo, darkCedarMat);
        endX.position.set(sx * 4.55, ly, cz);
        porchGroup.add(endX);
      }
      const endZ = new THREE.Mesh(logEndGeoZ, darkCedarMat);
      endZ.position.set(sx * 4.35, ly + 0.14, -1.04);
      porchGroup.add(endZ);
    }
  }

  // Pitched cabin gable walls (west & east triangle peaks)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.85, 0);
  gableShape.lineTo(2.85, 0);
  gableShape.lineTo(0, 2.02);
  gableShape.closePath();
  const gableGeo = track(
    new THREE.ExtrudeGeometry(gableShape, { depth: 8.8, bevelEnabled: false })
  );
  gableGeo.rotateY(Math.PI / 2);
  const gableMesh = new THREE.Mesh(gableGeo, logMat);
  gableMesh.position.set(-4.4, 2.98, -4.0);
  gableMesh.castShadow = true;
  porchGroup.add(gableMesh);

  // Steep snow-draped cabin roof slopes
  const roofAngle = Math.atan2(2.05, 3.05);
  const roofSlopeLen = Math.hypot(2.05, 3.05) + 0.85;
  for (const side of [-1, 1]) {
    const slope = new THREE.Group();
    slope.position.set(0, 4.02, -4.0 + side * 1.65);
    slope.rotation.x = side * roofAngle;

    const timberDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.65, 0.16, roofSlopeLen)),
      darkCedarMat
    );
    timberDeck.castShadow = true;
    slope.add(timberDeck);

    const snowBlanket = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.72, 0.24, roofSlopeLen + 0.08)),
      snowMat
    );
    snowBlanket.position.y = 0.18;
    snowBlanket.receiveShadow = true;
    slope.add(snowBlanket);
    porchGroup.add(slope);
  }

  // Ridge snow cap bar
  const ridgeCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.24, 0.28, 9.75, 10)),
    snowMat
  );
  ridgeCap.rotation.z = Math.PI / 2;
  ridgeCap.position.set(0, 5.18, -4.0);
  porchGroup.add(ridgeCap);

  // Brick chimney on west side with stone cap & gentle curling smoke
  const chimney = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 6.2, 1.05)),
    brickMat
  );
  chimney.position.set(-4.65, 2.55, -3.8);
  chimney.castShadow = true;
  porchGroup.add(chimney);

  const chimneyCap = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.18, 0.16, 1.28)),
    trimStoneMat
  );
  chimneyCap.position.set(-4.65, 5.7, -3.8);
  porchGroup.add(chimneyCap);

  const chimneySnow = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.14, 0.12, 1.22)),
    snowMat
  );
  chimneySnow.position.set(-4.65, 5.83, -3.8);
  porchGroup.add(chimneySnow);

  const fluePipe = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.16, 0.18, 0.44, 12)),
    trimStoneMat
  );
  fluePipe.position.set(-4.65, 5.95, -3.8);
  porchGroup.add(fluePipe);

  // Gentle curling chimney smoke puffs
  const smokePuffs: { sprite: THREE.Sprite; offset: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const spMat = track(
      new THREE.SpriteMaterial({
        map: tex.smokePuff,
        color: 0xcbd5e2,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(spMat);
    sp.position.set(-4.65, 6.25 + i * 0.45, -3.8);
    porchGroup.add(sp);
    smokePuffs.push({ sprite: sp, offset: i / 8 });
  }

  // Wide weathered cedar front porch (top surface flush at y = 0)
  const porchDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.8, 0.24, 3.05)),
    porchWoodMat
  );
  porchDeck.position.set(0, -0.12, 0.28);
  porchDeck.receiveShadow = true;
  porchDeck.castShadow = true;
  porchGroup.add(porchDeck);

  // Porch skirting beam & corner stone pier footings
  const porchSkirt = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.7, 0.56, 2.95)),
    darkCedarMat
  );
  porchSkirt.position.set(0, -0.44, 0.26);
  porchGroup.add(porchSkirt);

  for (const px of [-4.15, -1.35, 1.35, 4.15]) {
    const pier = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.36, 0.42, 0.36)),
      trimStoneMat
    );
    pier.position.set(px, -0.42, 1.66);
    porchGroup.add(pier);
  }

  // Sloped porch roof overhang with snow blanket
  const porchRoof = new THREE.Group();
  porchRoof.position.set(0, 2.86, 0.42);
  porchRoof.rotation.x = 0.16;
  const prTimber = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.2, 0.14, 3.55)),
    darkCedarMat
  );
  prTimber.castShadow = true;
  porchRoof.add(prTimber);
  const prSnow = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.26, 0.18, 3.6)),
    snowMat
  );
  prSnow.position.y = 0.14;
  prSnow.receiveShadow = true;
  porchRoof.add(prSnow);
  porchGroup.add(porchRoof);

  // Porch header beam & 4 chamfered timber posts with diagonal knee braces
  const headerBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.85, 0.22, 0.22)),
    darkCedarMat
  );
  headerBeam.position.set(0, 2.52, 1.65);
  porchGroup.add(headerBeam);

  for (const px of [-4.12, -1.24, 1.24, 4.12]) {
    const post = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 2.54, 0.18)),
      porchWoodMat
    );
    post.position.set(px, 1.27, 1.65);
    post.castShadow = true;
    porchGroup.add(post);

    // Knee braces flanking post top
    for (const side of [-1, 1]) {
      if ((px < -3.9 && side < 0) || (px > 3.9 && side > 0)) continue;
      const brace = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.46, 0.1, 0.1)),
        darkCedarMat
      );
      brace.position.set(px + side * 0.22, 2.24, 1.65);
      brace.rotation.z = side * (Math.PI / 4);
      porchGroup.add(brace);
    }
  }

  // Classic wooden front porch railings & balusters (gap at x ∈ [-1.18, 1.18] for steps)
  const buildRailSpan = (xStart: number, xEnd: number, zPos: number) => {
    const len = Math.abs(xEnd - xStart);
    const cx = (xStart + xEnd) * 0.5;
    const topRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(len, 0.08, 0.12)),
      porchWoodMat
    );
    topRail.position.set(cx, 0.88, zPos);
    porchGroup.add(topRail);

    const railSnow = new THREE.Mesh(
      track(new THREE.BoxGeometry(len - 0.06, 0.05, 0.1)),
      snowMat
    );
    railSnow.position.set(cx, 0.94, zPos);
    porchGroup.add(railSnow);

    const botRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(len, 0.06, 0.08)),
      porchWoodMat
    );
    botRail.position.set(cx, 0.14, zPos);
    porchGroup.add(botRail);

    const count = Math.max(3, Math.floor(len / 0.24));
    const balGeo = track(new THREE.BoxGeometry(0.048, 0.72, 0.048));
    for (let i = 1; i < count; i++) {
      const bx = xStart + (len * i) / count;
      const bal = new THREE.Mesh(balGeo, porchWoodMat);
      bal.position.set(bx, 0.51, zPos);
      porchGroup.add(bal);
    }
  };
  buildRailSpan(-4.12, -1.24, 1.65);
  buildRailSpan(1.24, 4.12, 1.65);

  // Side railings along west and east porch ends
  for (const sx of [-4.12, 4.12]) {
    const topSide = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.12, 0.08, 2.82)),
      porchWoodMat
    );
    topSide.position.set(sx, 0.88, 0.24);
    porchGroup.add(topSide);
    const botSide = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.06, 2.82)),
      porchWoodMat
    );
    botSide.position.set(sx, 0.14, 0.24);
    porchGroup.add(botSide);
    for (let i = 1; i < 10; i++) {
      const bz = -1.16 + (2.82 * i) / 10;
      const bal = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.048, 0.72, 0.048)),
        porchWoodMat
      );
      bal.position.set(sx, 0.51, bz);
      porchGroup.add(bal);
    }
  }

  // 3 wide wooden front porch steps descending from y = 0 (z = 1.8) to yard y = -0.58 (z = 2.85)
  for (let s = 0; s < 3; s++) {
    const tread = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.38, 0.09, 0.38)),
      porchWoodMat
    );
    tread.position.set(0, -0.14 - s * 0.19, 1.98 + s * 0.36);
    tread.receiveShadow = true;
    porchGroup.add(tread);

    // Subtle snow dusting on outer step edges
    for (const side of [-1, 1]) {
      const edgeSnow = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.32, 0.04, 0.26)),
        snowMat
      );
      edgeSnow.position.set(side * 0.96, -0.08 - s * 0.19, 1.98 + s * 0.36);
      porchGroup.add(edgeSnow);
    }
  }

  // Sloped wooden handrails flanking porch steps
  for (const sx of [-1.24, 1.24]) {
    const lowerPost = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.96, 0.14)),
      porchWoodMat
    );
    lowerPost.position.set(sx, -0.12, 2.88);
    porchGroup.add(lowerPost);

    const railCurve = new THREE.LineCurve3(
      new THREE.Vector3(sx, 0.88, 1.65),
      new THREE.Vector3(sx, 0.32, 2.88)
    );
    const stairRail = new THREE.Mesh(
      track(new THREE.TubeGeometry(railCurve, 6, 0.048, 8, false)),
      porchWoodMat
    );
    porchGroup.add(stairRail);
  }

  // Warm glowing mullioned cabin window centered at windowSpot (-2.05, 1.38, -1.24)
  const buildCabinWindow = (wx: number, wy: number, w: number, h: number) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, wy, -1.16);

    const glass = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, h)),
      warmGlassMat
    );
    winGroup.add(glass);

    // Dark cedar outer window casing & projecting sill
    const topCasing = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.26, 0.12, 0.14)),
      darkCedarMat
    );
    topCasing.position.set(0, h * 0.5 + 0.05, 0.02);
    winGroup.add(topCasing);

    const sill = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.32, 0.1, 0.24)),
      darkCedarMat
    );
    sill.position.set(0, -h * 0.5 - 0.04, 0.06);
    winGroup.add(sill);

    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.11, h + 0.14, 0.12)),
        darkCedarMat
      );
      jamb.position.set(sx * (w * 0.5 + 0.05), 0, 0.01);
      winGroup.add(jamb);

      // Flanking muted green-slate painted wooden shutters
      const shutter = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.36, h + 0.04, 0.05)),
        shutterMat
      );
      shutter.position.set(sx * (w * 0.5 + 0.28), 0, 0.01);
      winGroup.add(shutter);
    }

    porchGroup.add(winGroup);
  };
  buildCabinWindow(-2.05, 1.38, 1.56, 1.32); // Peggy's warm reading window
  buildCabinWindow(2.58, 1.42, 1.18, 1.16);  // Balanced east cabin window

  // Recessed front doorway centered at doorwaySpot (0.65, 0.0, -1.16)
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0.65, 0.0, -1.15);

  const doorPanel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.98, 2.12, 0.09)),
    doorMat
  );
  doorPanel.position.set(0, 1.06, -0.02);
  doorGroup.add(doorPanel);

  // Small warm upper door glass window
  const doorWindow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.56, 0.72)),
    warmGlassMat
  );
  doorWindow.position.set(0, 1.54, 0.032);
  doorGroup.add(doorWindow);

  // Door outer timber casing
  for (const sx of [-1, 1]) {
    const casing = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 2.24, 0.14)),
      darkCedarMat
    );
    casing.position.set(sx * 0.55, 1.12, 0.02);
    doorGroup.add(casing);
  }
  const lintel = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.24, 0.12, 0.16)),
    darkCedarMat
  );
  lintel.position.set(0, 2.2, 0.02);
  doorGroup.add(lintel);

  // Slightly ajar framed outer screen door
  const screenPivot = new THREE.Group();
  screenPivot.position.set(-0.48, 0, 0.09);
  screenPivot.rotation.y = 0.24;
  const sFrameTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.96, 0.09, 0.04)),
    porchWoodMat
  );
  sFrameTop.position.set(0.48, 2.06, 0);
  const sFrameMid = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.96, 0.12, 0.04)),
    porchWoodMat
  );
  sFrameMid.position.set(0.48, 0.92, 0);
  const sFrameBot = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.96, 0.24, 0.04)),
    porchWoodMat
  );
  sFrameBot.position.set(0.48, 0.12, 0);
  const sFrameL = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 2.1, 0.04)),
    porchWoodMat
  );
  sFrameL.position.set(0.04, 1.05, 0);
  const sFrameR = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 2.1, 0.04)),
    porchWoodMat
  );
  sFrameR.position.set(0.92, 1.05, 0);
  const knob = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.036, 10, 8)),
    brassMat
  );
  knob.position.set(0.86, 1.02, 0.045);
  screenPivot.add(sFrameTop, sFrameMid, sFrameBot, sFrameL, sFrameR, knob);
  doorGroup.add(screenPivot);

  // Subtle woven doormat
  const matMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.94, 0.024, 0.56)),
    track(new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.95 }))
  );
  matMesh.position.set(0, 0.012, 0.44);
  doorGroup.add(matMesh);

  porchGroup.add(doorGroup);

  // Shoveled stone stepping path curving forward into the snowy yard
  const stepStoneMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6f737a, roughness: 0.88 })
  );
  const stonePath: [number, number, number][] = [
    [0.0, 3.25, 0.52],
    [0.14, 3.92, 0.46],
    [0.42, 4.65, 0.48],
    [0.86, 5.42, 0.44],
    [1.45, 6.22, 0.42],
  ];
  for (const [sx, sz, sr] of stonePath) {
    const stone = new THREE.Mesh(
      track(new THREE.CylinderGeometry(sr, sr * 1.08, 0.08, 9)),
      stepStoneMat
    );
    stone.position.set(sx, porchTerrainHeight(sx, sz) + 0.02, sz);
    stone.receiveShadow = true;
    porchGroup.add(stone);
  }

  // Rustic split-rail fence accent framing the west side of the snowy yard
  for (let i = 0; i < 4; i++) {
    const fx = -5.8 - i * 1.45;
    const fz = 3.2 + i * 0.45;
    const fy = porchTerrainHeight(fx, fz);
    const fPost = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.07, 0.08, 1.05, 7)),
      darkCedarMat
    );
    fPost.position.set(fx, fy + 0.48, fz);
    porchGroup.add(fPost);
    if (i < 3) {
      const nx = -5.8 - (i + 1) * 1.45;
      const nz = 3.2 + (i + 1) * 0.45;
      const ny = porchTerrainHeight(nx, nz);
      for (const ry of [0.35, 0.72]) {
        const railCurve = new THREE.LineCurve3(
          new THREE.Vector3(fx, fy + ry, fz),
          new THREE.Vector3(nx, ny + ry, nz)
        );
        const rail = new THREE.Mesh(
          track(new THREE.TubeGeometry(railCurve, 4, 0.042, 6, false)),
          porchWoodMat
        );
        porchGroup.add(rail);
      }
    }
  }

  // Multi-tier snow-dusted alpine pines framing the snowy clearing (open gap at portalSpot!)
  const pineNeedleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e382b,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const pineTrunkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b2a1e,
      roughness: 0.92,
    })
  );
  const pRng = createSeededRng(3491);

  const addAlpinePine = (px: number, pz: number, height: number, scaleXZ = 1) => {
    const tree = new THREE.Group();
    const gy = porchTerrainHeight(px, pz);
    tree.position.set(px, gy, pz);

    const trunkH = height * 0.28;
    const trunk = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11 * scaleXZ, 0.19 * scaleXZ, trunkH, 8)),
      pineTrunkMat
    );
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    tree.add(trunk);

    const tiers = height > 6 ? 5 : 4;
    for (let ti = 0; ti < tiers; ti++) {
      const f = ti / (tiers - 1);
      const r = (1.58 - f * 0.98) * scaleXZ * (0.94 + pRng() * 0.14);
      const h = (height * 0.36) * (1 - f * 0.28);
      const ty = trunkH * 0.8 + ti * (height * 0.155);

      const bough = new THREE.Mesh(
        track(new THREE.ConeGeometry(r, h, 9)),
        pineNeedleMat
      );
      bough.position.y = ty + h * 0.42;
      bough.rotation.y = pRng() * Math.PI * 2;
      bough.castShadow = true;
      tree.add(bough);

      // Subtle snow blanket cap on each layered pine tier
      const cap = new THREE.Mesh(
        track(new THREE.ConeGeometry(r * 0.84, h * 0.34, 9)),
        snowMat
      );
      cap.position.y = ty + h * 0.72;
      cap.rotation.y = bough.rotation.y;
      tree.add(cap);
    }

    porchGroup.add(tree);
  };

  // Placed deliberately around clearing while keeping clear opening around portalSpot (3.35, -0.58, 4.95)
  const pinePlacements: [number, number, number, number][] = [
    // Two hero pines framing the TVA Time Door opening at (3.35, 4.95)
    [1.85, 6.4, 5.8, 0.95],
    [5.15, 4.15, 6.6, 1.05],
    // Right/east woodland framing pineEdgeSpot (1.95, 3.65)
    [6.35, 1.25, 6.4, 1.0],
    [6.85, -1.8, 7.2, 1.12],
    [5.95, -5.2, 7.8, 1.18],
    [7.55, 6.6, 7.4, 1.15],
    // Left/west woodland edge
    [-6.25, -0.8, 6.8, 1.06],
    [-6.95, -4.4, 7.6, 1.15],
    [-7.1, 2.8, 6.0, 0.96],
    [-5.35, 6.4, 5.9, 0.94],
    [-8.6, 5.9, 7.2, 1.1],
    // Back forest ridge behind cabin
    [-3.2, -9.8, 8.1, 1.2],
    [0.6, -10.5, 8.6, 1.28],
    [3.8, -9.6, 7.8, 1.18],
    [-6.8, -8.8, 7.5, 1.14],
    [7.2, -8.4, 7.9, 1.16],
    // Distant south perimeter ridge (keeps camera orbit scenic)
    [-2.4, 9.8, 6.2, 1.0],
    [0.8, 11.2, 6.9, 1.08],
    [4.4, 10.4, 6.6, 1.02],
    [-9.8, -2.5, 7.4, 1.12],
    [9.6, -3.2, 7.6, 1.14],
    [8.9, 3.2, 6.9, 1.05],
  ];
  for (const [px, pz, h, s] of pinePlacements) {
    addAlpinePine(px, pz, h, s);
  }

  // Ordinary downward-falling winter snow (contrast to Day 1's upward snow!)
  const snowCount = 260;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (pRng() - 0.5) * 20;
    snowPositions[i * 3 + 1] = -0.4 + pRng() * 9.5;
    snowPositions[i * 3 + 2] = -7.0 + pRng() * 17.5;
    snowSeeds[i] = pRng();
  }
  const snowGeo = track(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPointsMat = track(
    new THREE.PointsMaterial({
      map: tex.softSnow,
      color: 0xeef5fc,
      size: 0.13,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  const snowParticles = new THREE.Points(snowGeo, snowPointsMat);
  porchGroup.add(snowParticles);

  // Subtle golden-amber ground reflection pool near portalSpot (driven by state.portalOpen)
  const portalGroundGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf4ae4e,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const portalGroundGlow = new THREE.Mesh(
    track(new THREE.CircleGeometry(2.6, 28)),
    portalGroundGlowMat
  );
  portalGroundGlow.rotation.x = -Math.PI / 2;
  portalGroundGlow.position.set(
    anchors.portalSpot.x,
    anchors.portalSpot.y + 0.03,
    anchors.portalSpot.z
  );
  porchGroup.add(portalGroundGlow);

  return {
    group,
    yggdrasilGroup,
    porchGroup,
    anchors,
    lights,
    update: (t: number, dt: number, state: Day3WorldState) => {
      const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
      const isPorch = state.location === 'porch';
      yggdrasilGroup.visible = !isPorch;
      porchGroup.visible = isPorch;

      const drift = THREE.MathUtils.clamp(state.strandDrift ?? 0, 0, 1);
      const portalOpen = THREE.MathUtils.clamp(state.portalOpen ?? 0, 0, 1);

      if (!isPorch) {
        // Gentle cathedral pulse on woven overhead timeline strands
        for (const s of yggCanopyStrands) {
          const pulse = computeStrandPulse(t, s.phase);
          s.mat.opacity = s.baseOpacity * (pulse + drift * 0.22);
        }
        yggRim.intensity = 1.85 + 0.25 * Math.sin(t * 0.65) + drift * 0.35;

        // Calm upward/lateral drift on Yggdrasil golden dust motes
        const mp = moteGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < moteCount; i++) {
          let y = mp.getY(i) + safeDt * (0.08 + (motePhases[i] % 0.06));
          if (y > 7.4) y = -0.8;
          const x = mp.getX(i) + Math.sin(t * 0.35 + motePhases[i]) * safeDt * 0.06;
          mp.setY(i, y);
          mp.setX(i, x);
        }
        mp.needsUpdate = true;
      } else {
        // Warm practical tungsten porch bulb breath
        porchBulb.intensity = 3.4 * computePorchLampFlicker(t);
        porchWindowGlow.intensity = 1.85 * (0.97 + 0.03 * Math.sin(t * 1.4 + 0.6));
        portalGroundGlowMat.opacity = portalOpen * 0.24;

        // Curling chimney smoke rising smoothly in winter dusk
        for (const puff of smokePuffs) {
          const life = (t * 0.14 + puff.offset) % 1;
          puff.sprite.position.set(
            -4.65 + life * 1.35 + Math.sin(life * 5.0 + t * 0.5) * 0.18,
            6.15 + life * 3.8,
            -3.8 + life * 0.45
          );
          const sc = 0.55 + life * 1.65;
          puff.sprite.scale.set(sc, sc, 1);
          const sMat = puff.sprite.material as THREE.SpriteMaterial;
          sMat.opacity = Math.sin(life * Math.PI) * 0.32;
        }

        // Ordinary downward-falling winter snow
        const speedMult = Math.max(0.1, state.snowSpeed ?? 1.0);
        const sp = snowGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          const vy = computeOrdinarySnowFallSpeed(t, snowSeeds[i]) * speedMult;
          let y = sp.getY(i) + vy * safeDt;
          let x = sp.getX(i) + Math.sin(t * 0.8 + snowSeeds[i] * 12) * 0.12 * safeDt;
          if (y < -0.58) {
            y = 8.9;
            x = (snowSeeds[i] - 0.5) * 20;
          }
          sp.setX(i, x);
          sp.setY(i, y);
        }
        sp.needsUpdate = true;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
