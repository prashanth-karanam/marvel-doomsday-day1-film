import * as THREE from 'three';
import { createSeededRng, type Day3Textures } from './day3Textures';
import type { Day3Location, Day3WorldAnchors } from './day3World';

export interface Day3PropsState {
  location?: Day3Location;
  /** Convergence drift 0..1 nudging Earth-828 and cold steel-iron strands closer together. */
  strandDrift: number;
  /** Golden-amber TVA Time Door open reveal 0..1. */
  portalOpen: number;
}

export interface Day3PropRefs {
  rootThrone: THREE.Group;
  earth828Strand: THREE.Mesh;
  doomIronStrand: THREE.Mesh;
  keycardMesh: THREE.Group;
  firewoodRack: THREE.Group;
  rockingChair: THREE.Group;
  scarfMesh: THREE.Mesh;
  mailbox: THREE.Group;
  porchLantern: THREE.Group;
  portalDoor: THREE.Group;
}

export interface Day3Props {
  group: THREE.Group;
  yggPropsGroup: THREE.Group;
  porchPropsGroup: THREE.Group;
  props: Day3PropRefs;
  update: (t: number, dt: number, state: Day3PropsState) => void;
  dispose: () => void;
}

/** Pure helper: horizontal separation between the two key strands shrinks monotonically as strandDrift goes 0 -> 1. */
export function computeStrandSeparation(strandDrift: number): number {
  const d = Math.min(Math.max(Number.isFinite(strandDrift) ? strandDrift : 0, 0), 1);
  return 0.58 - d * 0.52;
}

/** Pure helper: smooth scale and amber glow intensity for the golden-amber TVA Time Door. */
export function computePortalScale(portalOpen: number): {
  scaleX: number;
  scaleY: number;
  glow: number;
} {
  const p = Math.min(Math.max(Number.isFinite(portalOpen) ? portalOpen : 0, 0), 1);
  const eased = p * p * (3 - 2 * p);
  return {
    scaleX: 0.08 + eased * 0.92,
    scaleY: 0.01 + Math.min(1, p * 1.18) * 0.99,
    glow: eased,
  };
}

interface Disposable {
  dispose: () => void;
}

export function createDay3Props(
  maxAniso: number,
  tex: Day3Textures,
  anchors: Day3WorldAnchors
): Day3Props {
  const _safeAniso = Math.min(Math.max(maxAniso || 4, 1), 8);
  void _safeAniso;

  const group = new THREE.Group();
  group.name = 'day3_props_root';

  const yggPropsGroup = new THREE.Group();
  yggPropsGroup.name = 'day3_ygg_props';

  const porchPropsGroup = new THREE.Group();
  porchPropsGroup.name = 'day3_porch_props';

  group.add(yggPropsGroup);
  group.add(porchPropsGroup);

  const disposables: Disposable[] = [];
  const track = <T extends Disposable>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared materials
  const barkMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.barkAncient,
      bumpMap: tex.barkAncientBump,
      bumpScale: 0.1,
      roughness: 0.86,
      metalness: 0.06,
    })
  );
  const basaltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b1d23,
      roughness: 0.42,
      metalness: 0.28,
    })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8a156,
      roughness: 0.28,
      metalness: 0.88,
    })
  );
  const cedarMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.porchWood,
      bumpMap: tex.porchWoodBump,
      bumpScale: 0.05,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const darkWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b281c,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262a30,
      roughness: 0.48,
      metalness: 0.76,
    })
  );
  const snowCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce6f2,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  // =========================================================================
  // 1. YGGDRASIL ROOT-THRONE SEAT (facing north toward balcony)
  // =========================================================================
  const rootThrone = new THREE.Group();
  rootThrone.name = 'day3_root_throne';
  rootThrone.position.copy(anchors.throneSpot);

  const plinth = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.92, 1.06, 0.22, 12)),
    basaltMat
  );
  plinth.position.y = 0.11;
  plinth.receiveShadow = true;
  rootThrone.add(plinth);

  const plinthRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.94, 0.028, 8, 24)),
    brassMat
  );
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = 0.22;
  rootThrone.add(plinthRing);

  const seatBlock = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 0.42, 0.74)),
    basaltMat
  );
  seatBlock.position.set(0, 0.42, 0.02);
  seatBlock.castShadow = true;
  seatBlock.receiveShadow = true;
  rootThrone.add(seatBlock);

  const seatTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.86, 0.045, 0.04)),
    brassMat
  );
  seatTrim.position.set(0, 0.62, -0.35);
  rootThrone.add(seatTrim);

  // Carved dark stone inner backrest slab
  const backSlab = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.74, 1.62, 0.16)),
    basaltMat
  );
  backSlab.position.set(0, 1.38, 0.34);
  backSlab.rotation.x = 0.08;
  backSlab.castShadow = true;
  rootThrone.add(backSlab);

  // Intertwined gnarled oak roots sweeping upward to crown the throne backrest
  for (const side of [-1, 1]) {
    const outerRoot = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.68, 0.12, 0.44),
      new THREE.Vector3(side * 0.56, 0.92, 0.42),
      new THREE.Vector3(side * 0.48, 1.88, 0.48),
      new THREE.Vector3(side * 0.18, 2.52, 0.54),
      new THREE.Vector3(side * -0.06, 2.74, 0.52),
    ]);
    const outerMesh = new THREE.Mesh(
      track(new THREE.TubeGeometry(outerRoot, 28, 0.11, 9, false)),
      barkMat
    );
    outerMesh.castShadow = true;
    rootThrone.add(outerMesh);

    const innerRoot = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.42, 0.55, 0.36),
      new THREE.Vector3(side * 0.36, 1.35, 0.4),
      new THREE.Vector3(side * 0.24, 2.15, 0.46),
      new THREE.Vector3(0, 2.55, 0.48),
    ]);
    const innerMesh = new THREE.Mesh(
      track(new THREE.TubeGeometry(innerRoot, 22, 0.072, 8, false)),
      barkMat
    );
    rootThrone.add(innerMesh);

    // Curved twisted root armrest + aged-brass finial
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.48, 0.62, 0.32),
      new THREE.Vector3(side * 0.54, 0.88, 0.06),
      new THREE.Vector3(side * 0.52, 0.86, -0.34),
      new THREE.Vector3(side * 0.48, 0.24, -0.38),
    ]);
    const armMesh = new THREE.Mesh(
      track(new THREE.TubeGeometry(armCurve, 18, 0.072, 8, false)),
      barkMat
    );
    armMesh.castShadow = true;
    rootThrone.add(armMesh);

    const armCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.065, 10, 8)),
      brassMat
    );
    armCap.position.set(side * 0.52, 0.86, -0.34);
    rootThrone.add(armCap);
  }
  yggPropsGroup.add(rootThrone);

  // =========================================================================
  // 2. BRAIDED TIMELINE STRANDS (Earth-828 pale retro-blue + cold steel-iron)
  // =========================================================================
  const earth828Mat = track(
    new THREE.MeshBasicMaterial({
      map: tex.rootThread,
      color: 0x82bdef, // pale optimistic retro-blue
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const doomIronMat = track(
    new THREE.MeshBasicMaterial({
      map: tex.rootThread,
      color: 0x9faab8, // cold steel-iron
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );

  const strandCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, 3.45, -7.8),
    new THREE.Vector3(-0.34, 1.88, -4.65),
    new THREE.Vector3(-1.05, 1.15, -1.65),
    new THREE.Vector3(-1.35, 1.55, 1.45),
    new THREE.Vector3(-1.65, 2.85, 4.25),
  ]);
  const earth828Strand = new THREE.Mesh(
    track(new THREE.TubeGeometry(strandCurveL, 38, 0.044, 8, false)),
    earth828Mat
  );
  earth828Strand.name = 'day3_earth828_strand';
  earth828Strand.position.x = -computeStrandSeparation(0) * 0.5;
  yggPropsGroup.add(earth828Strand);

  const strandCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.48, 3.52, -7.8),
    new THREE.Vector3(0.34, 1.9, -4.65),
    new THREE.Vector3(1.05, 1.18, -1.65),
    new THREE.Vector3(1.35, 1.58, 1.45),
    new THREE.Vector3(1.65, 2.88, 4.25),
  ]);
  const doomIronStrand = new THREE.Mesh(
    track(new THREE.TubeGeometry(strandCurveR, 38, 0.044, 8, false)),
    doomIronMat
  );
  doomIronStrand.name = 'day3_doom_iron_strand';
  doomIronStrand.position.x = computeStrandSeparation(0) * 0.5;
  yggPropsGroup.add(doomIronStrand);

  // =========================================================================
  // 3. BRASS TVA KEYCARD (attachable or standalone resting on dais pedestal)
  // =========================================================================
  const keycardMesh = new THREE.Group();
  keycardMesh.name = 'day3_tva_keycard';
  const cardBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 0.1, 0.01)),
    brassMat
  );
  keycardMesh.add(cardBody);
  const cardFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.tvaKeycardTex,
      roughness: 0.34,
      metalness: 0.68,
    })
  );
  const cardFront = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.152, 0.092)),
    cardFaceMat
  );
  cardFront.position.z = 0.006;
  const cardBack = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.152, 0.092)),
    cardFaceMat
  );
  cardBack.rotation.y = Math.PI;
  cardBack.position.z = -0.006;
  keycardMesh.add(cardFront, cardBack);
  // Subtle resting position beside right armrest when standalone
  keycardMesh.position.set(
    anchors.throneSpot.x + 0.58,
    anchors.throneSpot.y + 0.96,
    anchors.throneSpot.z - 0.32
  );
  keycardMesh.rotation.set(-0.28, -0.35, 0.12);
  yggPropsGroup.add(keycardMesh);

  // =========================================================================
  // 4. FIREWOOD RACK (Porch right wall, neatly stacked split logs + shelter)
  // =========================================================================
  const firewoodRack = new THREE.Group();
  firewoodRack.name = 'day3_firewood_rack';
  firewoodRack.position.set(2.85, 0.0, -0.68);

  for (const sx of [-0.62, 0.62]) {
    for (const sz of [-0.22, 0.22]) {
      const post = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.06, 0.96, 0.06)),
        darkWoodMat
      );
      post.position.set(sx, 0.48, sz);
      post.castShadow = true;
      firewoodRack.add(post);
    }
  }
  const rackBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.3, 0.05, 0.5)),
    darkWoodMat
  );
  rackBase.position.y = 0.08;
  firewoodRack.add(rackBase);

  const rackRoof = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.42, 0.06, 0.66)),
    darkWoodMat
  );
  rackRoof.position.y = 0.98;
  rackRoof.rotation.x = 0.14;
  firewoodRack.add(rackRoof);

  const rackSnow = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.36, 0.05, 0.6)),
    snowCapMat
  );
  rackSnow.position.set(0, 1.03, 0);
  rackSnow.rotation.x = 0.14;
  firewoodRack.add(rackSnow);

  const cutEndMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc29b6e, roughness: 0.85 })
  );
  const logBarkGeo = track(new THREE.CylinderGeometry(0.072, 0.078, 0.44, 8));
  logBarkGeo.rotateX(Math.PI / 2);
  const fRng = createSeededRng(3613);
  for (let row = 0; row < 4; row++) {
    const count = 7 - (row % 2);
    for (let col = 0; col < count; col++) {
      const lx = -0.46 + col * 0.155 + (row % 2) * 0.075;
      const ly = 0.17 + row * 0.135;
      const log = new THREE.Mesh(logBarkGeo, darkWoodMat);
      log.position.set(lx, ly, (fRng() - 0.5) * 0.03);
      log.scale.set(0.88 + fRng() * 0.2, 0.88 + fRng() * 0.2, 1);
      log.castShadow = true;
      firewoodRack.add(log);

      const endCap = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.062, 8)),
        cutEndMat
      );
      endCap.position.set(lx, ly, 0.224 + (fRng() - 0.5) * 0.015);
      firewoodRack.add(endCap);
    }
  }
  porchPropsGroup.add(firewoodRack);

  // =========================================================================
  // 5. WOODEN ROCKING CHAIR (warm window side, gentle dusk rock)
  // =========================================================================
  const rockingChair = new THREE.Group();
  rockingChair.name = 'day3_rocking_chair';
  rockingChair.position.set(-2.45, 0.0, 0.58);
  rockingChair.rotation.y = 0.52;

  for (const sx of [-0.28, 0.28]) {
    // Curved rocker runner
    const rockerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.08, -0.44),
      new THREE.Vector3(sx, 0.025, -0.15),
      new THREE.Vector3(sx, 0.025, 0.15),
      new THREE.Vector3(sx, 0.09, 0.44),
    ]);
    const rocker = new THREE.Mesh(
      track(new THREE.TubeGeometry(rockerCurve, 16, 0.024, 6, false)),
      cedarMat
    );
    rockingChair.add(rocker);

    // Front & back legs
    const frontLeg = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.024, 0.028, 0.44, 7)),
      cedarMat
    );
    frontLeg.position.set(sx, 0.24, 0.2);
    rockingChair.add(frontLeg);

    const backLeg = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.024, 0.028, 0.96, 7)),
      cedarMat
    );
    backLeg.position.set(sx, 0.5, -0.24);
    backLeg.rotation.x = -0.12;
    rockingChair.add(backLeg);

    // Armrest
    const arm = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.075, 0.032, 0.52)),
      cedarMat
    );
    arm.position.set(sx, 0.64, -0.02);
    rockingChair.add(arm);
    const armPost = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.02, 0.022, 0.22, 6)),
      cedarMat
    );
    armPost.position.set(sx, 0.53, 0.2);
    rockingChair.add(armPost);
  }

  const chairSeat = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.62, 0.048, 0.52)),
    cedarMat
  );
  chairSeat.position.set(0, 0.43, -0.01);
  chairSeat.castShadow = true;
  rockingChair.add(chairSeat);

  // Backrest slats & top crest rail
  const crest = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.64, 0.11, 0.04)),
    cedarMat
  );
  crest.position.set(0, 0.94, -0.3);
  crest.rotation.x = -0.12;
  rockingChair.add(crest);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.045, 0.48, 0.024)),
      cedarMat
    );
    slat.position.set(i * 0.1, 0.68, -0.26);
    slat.rotation.x = -0.12;
    rockingChair.add(slat);
  }
  porchPropsGroup.add(rockingChair);

  // =========================================================================
  // 6. DRAPED KNITTED SCARF (resting across the west front porch railing)
  // =========================================================================
  const scarfMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7a2f32, // muted winter burgundy wool
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const scarfCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.65, 0.52, 1.54),
    new THREE.Vector3(-2.62, 0.86, 1.56),
    new THREE.Vector3(-2.55, 0.94, 1.65),
    new THREE.Vector3(-2.48, 0.84, 1.74),
    new THREE.Vector3(-2.44, 0.46, 1.76),
  ]);
  const scarfMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(scarfCurve, 22, 0.055, 8, false)),
    scarfMat
  );
  scarfMesh.name = 'day3_knitted_scarf';
  scarfMesh.scale.set(1.65, 1, 0.52);
  porchPropsGroup.add(scarfMesh);

  // =========================================================================
  // 7. CAST-IRON RURAL MAILBOX (snow-dusted post near front stepping stones)
  // =========================================================================
  const mailbox = new THREE.Group();
  mailbox.name = 'day3_mailbox';
  mailbox.position.set(-1.68, -0.58, 4.65);
  mailbox.rotation.y = 0.25;

  const mbPost = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.11, 1.24, 0.11)),
    darkWoodMat
  );
  mbPost.position.y = 0.62;
  mbPost.castShadow = true;
  mailbox.add(mbPost);

  const mbArm = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.1, 0.09, 0.48)),
    darkWoodMat
  );
  mbArm.position.set(0, 1.12, 0.18);
  mailbox.add(mbArm);

  // Curved cast-iron box body
  const mbBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.16, 0.48)),
    ironMat
  );
  mbBody.position.set(0, 1.24, 0.24);
  mailbox.add(mbBody);
  const mbVault = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.12, 0.12, 0.48, 12, 1, false, 0, Math.PI)),
    ironMat
  );
  mbVault.rotation.z = Math.PI / 2;
  mbVault.rotation.y = Math.PI / 2;
  mbVault.position.set(0, 1.32, 0.24);
  mailbox.add(mbVault);

  const mbSnow = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.2, 0.036, 0.42)),
    snowCapMat
  );
  mbSnow.position.set(0, 1.44, 0.24);
  mailbox.add(mbSnow);

  // Small classic red flag
  const flagMat = track(
    new THREE.MeshStandardMaterial({ color: 0xa43832, roughness: 0.55 })
  );
  const flagArm = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.016, 0.16, 0.02)),
    flagMat
  );
  flagArm.position.set(0.132, 1.32, 0.36);
  const flagHead = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.016, 0.07, 0.09)),
    flagMat
  );
  flagHead.position.set(0.132, 1.38, 0.33);
  mailbox.add(flagArm, flagHead);
  porchPropsGroup.add(mailbox);

  // =========================================================================
  // 8. HANGING WARM PORCH BULB LANTERN
  // =========================================================================
  const porchLantern = new THREE.Group();
  porchLantern.name = 'day3_porch_lantern';
  porchLantern.position.set(0.15, 2.58, 0.82);

  const chain = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6)),
    ironMat
  );
  chain.position.y = -0.11;
  porchLantern.add(chain);

  const cap = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.18, 0.1, 8)),
    ironMat
  );
  cap.position.y = -0.24;
  porchLantern.add(cap);

  const bulbMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd284,
    })
  );
  const bulb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.068, 12, 10)),
    bulbMat
  );
  bulb.position.y = -0.33;
  porchLantern.add(bulb);

  const glassCage = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.105, 0.088, 0.19, 8, 1, true)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xffbe6b,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    )
  );
  glassCage.position.y = -0.34;
  porchLantern.add(glassCage);

  const baseRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.09, 0.012, 6, 12)),
    ironMat
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = -0.43;
  porchLantern.add(baseRing);
  porchPropsGroup.add(porchLantern);

  // =========================================================================
  // 9. GOLDEN-AMBER TVA TIME DOOR (ordinary tall glowing amber doorway, zero vortex)
  // =========================================================================
  const portalDoor = new THREE.Group();
  portalDoor.name = 'day3_portal_door';
  portalDoor.position.set(
    anchors.portalSpot.x,
    anchors.portalSpot.y,
    anchors.portalSpot.z
  );
  portalDoor.rotation.y = -0.46; // angled slightly toward porch & camera

  const portalFrameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffbe5e,
      transparent: true,
      opacity: 0.92,
    })
  );
  const portalCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf4a438,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  const portalInnerMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe4ad,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );

  // Tall clean doorway frame anchored on the snow at y = 0 (local)
  const doorW = 1.38;
  const doorH = 2.42;
  const frameThickness = 0.068;

  const corePlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(doorW - 0.04, doorH - 0.04)),
    portalCoreMat
  );
  corePlane.position.y = doorH * 0.5;
  portalDoor.add(corePlane);

  const innerPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(doorW * 0.78, doorH * 0.88)),
    portalInnerMat
  );
  innerPlane.position.set(0, doorH * 0.5, 0.008);
  portalDoor.add(innerPlane);

  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(
      track(new THREE.BoxGeometry(frameThickness, doorH, frameThickness)),
      portalFrameMat
    );
    jamb.position.set(sx * (doorW * 0.5), doorH * 0.5, 0);
    portalDoor.add(jamb);
  }
  const topBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(doorW + frameThickness, frameThickness, frameThickness)),
    portalFrameMat
  );
  topBar.position.y = doorH;
  const botBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(doorW + frameThickness, frameThickness * 0.7, frameThickness)),
    portalFrameMat
  );
  botBar.position.y = frameThickness * 0.35;
  portalDoor.add(topBar, botBar);

  // Start closed until state.portalOpen ramps up
  portalDoor.visible = false;
  portalDoor.scale.set(0.08, 0.01, 1);
  porchPropsGroup.add(portalDoor);

  const props: Day3PropRefs = {
    rootThrone,
    earth828Strand,
    doomIronStrand,
    keycardMesh,
    firewoodRack,
    rockingChair,
    scarfMesh,
    mailbox,
    porchLantern,
    portalDoor,
  };

  return {
    group,
    yggPropsGroup,
    porchPropsGroup,
    props,
    update: (t: number, _dt: number, state: Day3PropsState) => {
      const loc = state.location ?? 'yggdrasil';
      const isPorch = loc === 'porch';
      yggPropsGroup.visible = !isPorch;
      porchPropsGroup.visible = isPorch;

      const drift = THREE.MathUtils.clamp(state.strandDrift ?? 0, 0, 1);
      const sep = computeStrandSeparation(drift);

      if (!isPorch) {
        // Two key strands visibly nudge closer as strandDrift approaches 1
        earth828Strand.position.x = -sep * 0.5;
        doomIronStrand.position.x = sep * 0.5;
        earth828Strand.position.y = Math.sin(t * 0.7) * 0.025;
        doomIronStrand.position.y = Math.sin(t * 0.7 + 1.8) * 0.025;
        earth828Mat.opacity = 0.72 + drift * 0.2;
        doomIronMat.opacity = 0.7 + drift * 0.22;
      } else {
        // Subtle peaceful dusk motion on porch rocking chair & hanging lantern
        rockingChair.rotation.x = Math.sin(t * 0.65) * 0.018;
        porchLantern.rotation.z = Math.sin(t * 0.9) * 0.018;

        // Golden-amber TVA Time Door cleanly scales 0..1 at portalSpot
        const ps = computePortalScale(state.portalOpen ?? 0);
        portalDoor.visible = (state.portalOpen ?? 0) > 0.01;
        portalDoor.scale.set(ps.scaleX, ps.scaleY, 1);
        const flicker = 0.96 + 0.04 * Math.sin(t * 3.4);
        portalCoreMat.opacity = ps.glow * 0.58 * flicker;
        portalInnerMat.opacity = ps.glow * 0.36 * flicker;
        portalFrameMat.opacity = Math.min(1, ps.glow * 1.15);
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
