import * as THREE from 'three';
import type { Day2Textures } from './day2Textures';
import type { Day2WorldAnchors } from './day2World';

export interface Day2PropsState {
  seamReveal: number;
  shadowAnomaly: number;
  drawerOpen: number;
  collapseAmt: number;
  radioActive: number;
}

export interface Day2PropsBundle {
  radioGroup: THREE.Group;
  radioDialMat: THREE.MeshStandardMaterial;
  blockTowerGroup: THREE.Group;
  blocks: THREE.Mesh[];
  drawerGroup: THREE.Group;
  drawerPivot: THREE.Object3D;
  collegePhotoMesh: THREE.Mesh;
  crayonDrawingMesh: THREE.Mesh;
  quiltMesh: THREE.Group;
  coffeeMugs: THREE.Group[];
  easelGroup: THREE.Group;
}

export interface Day2Props {
  group: THREE.Group;
  props: Day2PropsBundle;
  update: (t: number, dt: number, state?: Partial<Day2PropsState>) => void;
  dispose: () => void;
}

/**
 * Pure helper: faint carrier flicker on Earth-828's twin copper shortwave radio dial.
 */
export function computeRadioCarrierFlicker(t: number, radioActive: number): number {
  const active = THREE.MathUtils.clamp(radioActive, 0, 1);
  if (active <= 0.001) return 0.02;
  const flicker = 0.86 + 0.08 * Math.sin(t * 17.4) + 0.06 * Math.cos(t * 29.2);
  return active * 1.15 * flicker;
}

/**
 * Pure helper: slides the walnut desk drawer open cleanly up to 0.34m revealing the college photo.
 */
export function computeDrawerSlideOffset(drawerOpen: number): number {
  return THREE.MathUtils.clamp(drawerOpen, 0, 1) * 0.34;
}

export interface BlockPose {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

const BLOCK_SPECS: { w: number; h: number; d: number; sx: number; sy: number; sz: number; tx: number; tz: number; tr: number; col: string }[] = [
  { w: 0.14, h: 0.09, d: 0.14, sx: -0.075, sy: 0.045, sz: 0.0, tx: -0.22, tz: -0.08, tr: 0.45, col: '#b85042' },
  { w: 0.14, h: 0.09, d: 0.14, sx: 0.075, sy: 0.045, sz: 0.0, tx: 0.19, tz: 0.11, tr: -0.52, col: '#4a769a' },
  { w: 0.24, h: 0.075, d: 0.12, sx: 0.0, sy: 0.1275, sz: 0.0, tx: -0.04, tz: 0.22, tr: 0.28, col: '#c99746' },
  { w: 0.12, h: 0.10, d: 0.12, sx: -0.055, sy: 0.215, sz: 0.0, tx: -0.28, tz: 0.16, tr: 1.12, col: '#698571' },
  { w: 0.12, h: 0.10, d: 0.12, sx: 0.06, sy: 0.215, sz: 0.01, tx: 0.29, tz: -0.14, tr: -0.95, col: '#ddd3bf' },
  { w: 0.22, h: 0.07, d: 0.11, sx: 0.0, sy: 0.30, sz: 0.005, tx: 0.06, tz: -0.25, tr: 0.84, col: '#b85042' },
  { w: 0.10, h: 0.09, d: 0.10, sx: -0.01, sy: 0.38, sz: 0.0, tx: -0.14, tz: -0.22, tr: -1.35, col: '#4a769a' },
  { w: 0.09, h: 0.085, d: 0.09, sx: 0.0, sy: 0.4675, sz: 0.0, tx: 0.12, tz: 0.29, tr: 1.52, col: '#c99746' },
];

/**
 * Pure helper: computes each block's grounded stacked->toppled pose from collapseAmt (0..1).
 */
export function computeBlockCollapsePose(index: number, collapseAmt: number): BlockPose {
  const spec = BLOCK_SPECS[Math.max(0, Math.min(BLOCK_SPECS.length - 1, index))];
  const c = THREE.MathUtils.clamp(collapseAmt, 0, 1);
  // Ease out with gravity-like acceleration
  const fall = Math.min(1, c * c * 1.15);
  const restY = Math.max(spec.h * 0.5, spec.sy * (1 - fall) + spec.h * 0.5 * fall);
  return {
    x: THREE.MathUtils.lerp(spec.sx, spec.tx, fall),
    y: restY,
    z: THREE.MathUtils.lerp(spec.sz, spec.tz, fall),
    rx: fall * spec.tr * 0.55,
    ry: fall * spec.tr,
    rz: fall * (index % 2 === 0 ? 1 : -1) * Math.min(Math.PI * 0.5, Math.abs(spec.tr) * 0.9),
  };
}

export function createDay2Props(
  maxAniso: number,
  tex: Day2Textures,
  anchors: Day2WorldAnchors
): Day2Props {
  void maxAniso;
  const group = new THREE.Group();
  group.name = 'day2_props';

  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const walnutMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.walnutWood,
    bumpMap: tex.walnutBump,
    bumpScale: 0.02,
    roughness: 0.44,
    metalness: 0.05,
  }));
  const bakeliteMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x1a1615,
    roughness: 0.34,
    metalness: 0.08,
  }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xc8a35a,
    roughness: 0.28,
    metalness: 0.88,
  }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x8e98a4,
    roughness: 0.36,
    metalness: 0.82,
  }));

  // ---------------------------------------------------------------------------
  // 1. TWIN SHORTWAVE RADIO (exact match to Day 1's walnut/copper receiver)
  // ---------------------------------------------------------------------------
  const radioGroup = new THREE.Group();
  radioGroup.name = 'twin_shortwave_radio_828';
  radioGroup.position.copy(anchors.twinRadioSpot);
  radioGroup.rotation.y = Math.PI * 0.5;
  group.add(radioGroup);

  const cabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.40, 0.36)), walnutMat);
  cabinet.position.y = 0.20;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  radioGroup.add(cabinet);

  const frontFace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.60, 0.32, 0.04)), bakeliteMat);
  frontFace.position.set(0, 0.20, 0.175);
  radioGroup.add(frontFace);

  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.017, 0.018)), walnutMat);
    slat.position.set(-0.15, 0.095 + i * 0.04, 0.198);
    radioGroup.add(slat);
  }

  const radioDialMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.radioDial828,
    emissive: 0xff8a3d,
    emissiveMap: tex.radioDial828,
    emissiveIntensity: 1.05,
    roughness: 0.32,
    metalness: 0.1,
  }));
  const dialFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.26, 0.11)), radioDialMat);
  dialFace.position.set(0.13, 0.26, 0.20);
  radioGroup.add(dialFace);

  const dialBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.285, 0.13, 0.016)), brassMat);
  dialBezel.position.set(0.13, 0.26, 0.191);
  radioGroup.add(dialBezel);

  for (const kx of [0.055, 0.13, 0.205]) {
    const knob = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.03, 0.042, 16)), bakeliteMat);
    knob.rotation.x = Math.PI * 0.5;
    knob.position.set(kx, 0.125, 0.21);
    radioGroup.add(knob);
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.046, 12)), brassMat);
    cap.rotation.x = Math.PI * 0.5;
    cap.position.set(kx, 0.125, 0.212);
    radioGroup.add(cap);
  }

  const antBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.42, 8)), brassMat);
  antBase.position.set(0.26, 0.58, -0.09);
  antBase.rotation.z = -0.11;
  radioGroup.add(antBase);
  const antTip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.005, 0.008, 0.44, 6)), steelMat);
  antTip.position.set(0.305, 0.99, -0.09);
  antTip.rotation.z = -0.11;
  radioGroup.add(antTip);

  // ---------------------------------------------------------------------------
  // 2. WOODEN BLOCK TOWER (8 tactile painted wood blocks at rugBlocksSpot)
  // ---------------------------------------------------------------------------
  const blockTowerGroup = new THREE.Group();
  blockTowerGroup.name = 'wooden_block_tower';
  blockTowerGroup.position.copy(anchors.rugBlocksSpot);
  group.add(blockTowerGroup);

  const blocks: THREE.Mesh[] = BLOCK_SPECS.map((spec, idx) => {
    const mat = trackMat(new THREE.MeshStandardMaterial({
      color: spec.col,
      roughness: 0.72,
      metalness: 0.0,
    }));
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spec.w, spec.h, spec.d)), mat);
    mesh.name = `wood_block_${idx}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const p = computeBlockCollapsePose(idx, 0);
    mesh.position.set(p.x, p.y, p.z);
    blockTowerGroup.add(mesh);
    return mesh;
  });

  // ---------------------------------------------------------------------------
  // 3. SLIDING WALNUT DRAWER + FADED COLLEGE PHOTO
  // ---------------------------------------------------------------------------
  const drawerGroup = new THREE.Group();
  drawerGroup.name = 'sliding_walnut_drawer';
  drawerGroup.position.copy(anchors.drawerSpot);
  group.add(drawerGroup);

  const drawerPivot = new THREE.Object3D();
  drawerPivot.name = 'drawer_slide_pivot';
  drawerGroup.add(drawerPivot);

  // Drawer tray walls & bottom
  const trayW = 0.54;
  const trayH = 0.12;
  const trayD = 0.44;
  const trayFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(trayW, 0.02, trayD)), walnutMat);
  trayFloor.position.set(0, -0.05, -trayD * 0.5 + 0.04);
  drawerPivot.add(trayFloor);

  for (const sx of [-trayW * 0.5 + 0.015, trayW * 0.5 - 0.015]) {
    const side = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, trayH, trayD)), walnutMat);
    side.position.set(sx, 0, -trayD * 0.5 + 0.04);
    drawerPivot.add(side);
  }
  const drawerFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(trayW + 0.04, trayH + 0.02, 0.03)), walnutMat);
  drawerFront.position.set(0, 0, 0.055);
  drawerFront.castShadow = true;
  drawerPivot.add(drawerFront);
  const drawerPull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.02, 0.03)), brassMat);
  drawerPull.position.set(0, 0, 0.085);
  drawerPivot.add(drawerPull);

  // Faded sepia college photo resting inside the sliding drawer!
  const photoMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.collegePhoto,
    roughness: 0.58,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }));
  const collegePhotoMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.32, 0.24)), photoMat);
  collegePhotoMesh.name = 'college_photo_snapshot';
  collegePhotoMesh.rotation.x = -Math.PI * 0.5;
  collegePhotoMesh.rotation.z = 0.08;
  collegePhotoMesh.position.set(-0.02, -0.036, -0.14);
  drawerPivot.add(collegePhotoMesh);

  // ---------------------------------------------------------------------------
  // 4. FRANKLIN'S CRAYON DRAWING (two houses hanging roof-to-roof in clouds)
  // ---------------------------------------------------------------------------
  const drawingMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.crayonDrawing,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }));
  const drawGeo = trackGeo(new THREE.PlaneGeometry(0.36, 0.27, 6, 4));
  drawGeo.rotateX(-Math.PI * 0.5);
  const dPos = drawGeo.attributes.position;
  for (let i = 0; i < dPos.count; i++) {
    const px = dPos.getX(i);
    dPos.setY(i, Math.pow(Math.abs(px) / 0.18, 2.0) * 0.008);
  }
  drawGeo.computeVertexNormals();
  const crayonDrawingMesh = new THREE.Mesh(drawGeo, drawingMat);
  crayonDrawingMesh.name = 'franklin_crayon_drawing';
  crayonDrawingMesh.position.set(anchors.franklinBedSpot.x - 0.08, anchors.franklinBedSpot.y + 0.006, anchors.franklinBedSpot.z + 0.06);
  crayonDrawingMesh.rotation.y = 0.26;
  group.add(crayonDrawingMesh);

  // Two tiny wax crayons resting beside drawing
  const crayonCols = ['#5390c7', '#b84232'];
  crayonCols.forEach((cc, i) => {
    const cr = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.085, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: cc, roughness: 0.65 }))
    );
    cr.rotation.z = Math.PI * 0.5;
    cr.rotation.y = 0.4 + i * 0.5;
    cr.position.set(anchors.franklinBedSpot.x + 0.16, anchors.franklinBedSpot.y + 0.008, anchors.franklinBedSpot.z + 0.12 + i * 0.035);
    group.add(cr);
  });

  // ---------------------------------------------------------------------------
  // 5. FOLDED QUILT BLANKET (layered rounded folds draped cleanly on sofa arm)
  // ---------------------------------------------------------------------------
  const quiltMesh = new THREE.Group();
  quiltMesh.name = 'folded_quilt_blanket';
  quiltMesh.position.set(-0.98, 0.53, 0.88);
  quiltMesh.rotation.y = 0.18;
  const quiltBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x62829e, roughness: 0.94 }));
  const quiltCream = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2d8c4, roughness: 0.94 }));
  for (let i = 0; i < 3; i++) {
    const fold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46 - i * 0.02, 0.045, 0.34)), i === 1 ? quiltCream : quiltBlue);
    fold.position.y = i * 0.042;
    fold.castShadow = true;
    quiltMesh.add(fold);
  }
  group.add(quiltMesh);

  // ---------------------------------------------------------------------------
  // 6. TWO COLD COFFEE MUGS (credenza + Reed's desk)
  // ---------------------------------------------------------------------------
  const buildMug = (pos: THREE.Vector3, colorHex: number): THREE.Group => {
    const mg = new THREE.Group();
    mg.position.copy(pos);
    const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.24, metalness: 0.04 }));
    const profile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.044, 0),
      new THREE.Vector2(0.046, 0.098),
      new THREE.Vector2(0.041, 0.098),
      new THREE.Vector2(0.039, 0.015),
      new THREE.Vector2(0, 0.015),
    ];
    const body = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(profile, 18)), bodyMat);
    body.castShadow = true;
    mg.add(body);
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.044, 0.08, 0),
      new THREE.Vector3(0.078, 0.072, 0),
      new THREE.Vector3(0.078, 0.026, 0),
      new THREE.Vector3(0.044, 0.022, 0),
    ]);
    mg.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(handleCurve, 10, 0.008, 6, false)), bodyMat));
    const coffee = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.04, 14)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x2a180d, roughness: 0.14 }))
    );
    coffee.rotation.x = -Math.PI * 0.5;
    coffee.position.y = 0.076;
    mg.add(coffee);
    return mg;
  };

  const mug1 = buildMug(new THREE.Vector3(anchors.reedDeskSpot.x - 0.36, anchors.reedDeskSpot.y, anchors.reedDeskSpot.z + 0.22), 0xe6dfd0);
  const mug2 = buildMug(new THREE.Vector3(anchors.twinRadioSpot.x + 0.04, anchors.twinRadioSpot.y, anchors.twinRadioSpot.z + 0.62), 0x8ea39a);
  group.add(mug1, mug2);
  const coffeeMugs = [mug1, mug2];

  // ---------------------------------------------------------------------------
  // 7. CHALKBOARD EASEL (chalkboard828 mounted inside Reed's study)
  // ---------------------------------------------------------------------------
  const easelGroup = new THREE.Group();
  easelGroup.name = 'chalkboard_easel_828';
  easelGroup.position.set(5.45, 0, -1.72);
  easelGroup.rotation.y = -0.68;
  group.add(easelGroup);

  for (const sx of [-0.58, 0.58]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 2.05, 0.06)), walnutMat);
    leg.position.set(sx, 0.98, 0.16);
    leg.rotation.x = -0.14;
    leg.castShadow = true;
    easelGroup.add(leg);
  }
  const backLeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.98, 0.06)), walnutMat);
  backLeg.position.set(0, 0.94, -0.34);
  backLeg.rotation.x = 0.28;
  easelGroup.add(backLeg);

  const boardFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 1.08, 0.07)), walnutMat);
  boardFrame.position.set(0, 1.38, 0.06);
  boardFrame.rotation.x = -0.14;
  boardFrame.castShadow = true;
  easelGroup.add(boardFrame);

  const boardMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.chalkboard828,
    roughness: 0.94,
    metalness: 0.0,
  }));
  const boardFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.42, 0.94)), boardMat);
  boardFace.position.set(0, 1.38, 0.098);
  boardFace.rotation.x = -0.14;
  easelGroup.add(boardFace);

  const chalkTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 0.04, 0.12)), walnutMat);
  chalkTray.position.set(0, 0.88, 0.18);
  easelGroup.add(chalkTray);

  let smoothDrawer = 0;
  let smoothCollapse = 0;

  return {
    group,
    props: {
      radioGroup,
      radioDialMat,
      blockTowerGroup,
      blocks,
      drawerGroup,
      drawerPivot,
      collegePhotoMesh,
      crayonDrawingMesh,
      quiltMesh,
      coffeeMugs,
      easelGroup,
    },
    update: (t: number, dt: number, state?: Partial<Day2PropsState>) => {
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      const radioActive = state?.radioActive ?? 0.5;
      const targetDrawer = state?.drawerOpen ?? 0;
      const targetCollapse = state?.collapseAmt ?? 0;

      // Twin shortwave radio faint copper carrier flicker
      radioDialMat.emissiveIntensity = computeRadioCarrierFlicker(t, radioActive);

      // Sliding walnut drawer smooth reveal
      smoothDrawer = THREE.MathUtils.damp(smoothDrawer, THREE.MathUtils.clamp(targetDrawer, 0, 1), 6.0, safeDt);
      drawerPivot.position.z = computeDrawerSlideOffset(smoothDrawer);

      // Smoothly topple wooden block tower when Franklin laughs
      smoothCollapse = THREE.MathUtils.damp(smoothCollapse, THREE.MathUtils.clamp(targetCollapse, 0, 1), 7.5, safeDt);
      for (let i = 0; i < blocks.length; i++) {
        const pose = computeBlockCollapsePose(i, smoothCollapse);
        blocks[i].position.set(pose.x, pose.y, pose.z);
        blocks[i].rotation.set(pose.rx, pose.ry, pose.rz);
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
