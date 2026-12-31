import { clamp, lerp, smooth } from './animator';
import type { BorisDay1Rig, VictorDay1Rig } from './day1Rigs';

export interface Day1BeatState {
  /** Normalized progress through the Day 1 sequence (0..1) */
  progress: number;
  /** Elapsed time in seconds (0..DAY1_DURATION) */
  time: number;
  /** Active acting beat label (for subtle director mood plate) */
  beatLabel: string;
  /** Speaker & subtitle line (empty during quiet visual holds) */
  speaker: string;
  subtitle: string;
  /** Exterior wind strength: 1.0 normal breeze -> 0.0 dead calm */
  windFactor: number;
  /** Snow motion: 0 = falling down, 0.5 = stalled mid-air, 1.0 = rising upward */
  snowInvert: number;
  /** Balcony doors open factor (0..1) */
  doorOpen: number;
  /** Hairline sky seam visibility (0..1) */
  seamReveal: number;
  /** Shortwave radio active hum & dial glow (0..1) */
  radioActive: number;
  /** Bell sway factor (0..1) — stalls dead after single muffled toll */
  bellAlive: number;
  /** Vapor exhale intensity from Victor's mouth on balcony (0..1) */
  vaporIntensity: number;
  /** Whether Boris's kindling is placed at the hearth (true) or still carried (false) */
  kindlingPlaced: boolean;
  /** Whether Boris's mug is placed on the workbench (true) or still carried (false) */
  mugPlaced: boolean;
  /** Camera position + lookAt target in world meters */
  camPos: [number, number, number];
  camTarget: [number, number, number];
  camFov: number;
}

export const DAY1_DURATION = 68;

function seg(t: number, a: number, b: number): number {
  return smooth(clamp((t - a) / Math.max(0.001, b - a), 0, 1));
}

function band(t: number, a: number, b: number, c: number, d: number): number {
  return seg(t, a, b) * (1 - seg(t, c, d));
}

/** Asymmetric organic breathing wave: ~38% inhale, ~8% hold, ~54% exhale */
function breathWave(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.38) return smooth(p / 0.38);
  if (p < 0.46) return 1.0;
  return 1.0 - smooth((p - 0.46) / 0.54);
}

/** Grounded natural blink every ~4.1s with deterministic jitter */
function blinkAmount(t: number, seedOffset: number): number {
  const period = 4.15;
  const cycle = Math.floor((t + seedOffset) / period);
  const jitter = (((Math.sin(cycle * 12.9898) * 43758.5453) % 1) + 1) % 1;
  const local = (t + seedOffset) % period;
  const blinkStart = 0.6 + jitter * 1.9;
  const dt = local - blinkStart;
  if (dt < 0 || dt > 0.22) return 0;
  if (dt < 0.06) return smooth(dt / 0.06);
  return 1 - smooth((dt - 0.06) / 0.16);
}

/** Smooth polyline interpolation helper for grounded character paths */
function lerpVec2(
  pts: Array<{ t: number; x: number; z: number }>,
  t: number
): [number, number, number] {
  if (t <= pts[0].t) return [pts[0].x, pts[0].z, 0];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (t >= a.t && t <= b.t) {
      const k = seg(t, a.t, b.t);
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const moving = dist > 0.08 && t > a.t + 0.05 && t < b.t - 0.05 ? Math.sin(k * Math.PI) : 0;
      return [lerp(a.x, b.x, k), lerp(a.z, b.z, k), moving];
    }
  }
  const last = pts[pts.length - 1];
  return [last.x, last.z, 0];
}

export function computeDay1State(rawTime: number): Day1BeatState {
  const t = clamp(rawTime, 0, DAY1_DURATION);

  const windFactor = 1.0 - seg(t, 14.0, 19.5);
  const snowInvert = seg(t, 18.5, 27.5);
  const doorOpen = seg(t, 33.2, 37.2);
  const seamReveal = seg(t, 36.5, 45.0);
  const radioActive = seg(t, 50.0, 52.8);
  const bellAlive = 1.0 - seg(t, 42.5, 43.2);
  const vaporIntensity = band(t, 41.0, 42.2, 46.2, 48.6);

  // Boris detaches real kindling at hearth first, then sets enamel mug on workbench
  const kindlingPlaced = t >= 6.4;
  const mugPlaced = t >= 10.6;

  let beatLabel = 'Latveria — The Morning Before';
  let speaker = '';
  let subtitle = '';

  if (t < 7.0) {
    beatLabel = 'The Workshop — Warmth Against Winter';
    if (t > 2.4 && t < 6.4) {
      speaker = 'BORIS';
      subtitle = 'You left the furnace open again. The whole ridge smells like wet coal.';
    }
  } else if (t < 14.0) {
    beatLabel = 'Unfinished Equations';
    if (t >= 7.2 && t < 9.4) {
      speaker = 'VICTOR';
      subtitle = 'Let it burn down.';
    } else if (t >= 10.0 && t < 13.8) {
      speaker = 'BORIS';
      subtitle = 'The baker’s boy asked if you wanted the new hinge hung. He said your light never went out.';
    }
  } else if (t < 21.0) {
    beatLabel = 'The Wind Dies';
    if (t >= 15.0 && t < 17.8) {
      speaker = 'VICTOR';
      subtitle = 'Boris. When you stepped outside just now… was there wind?';
    } else if (t >= 18.1 && t < 20.8) {
      speaker = 'BORIS';
      subtitle = 'Same wind as yesterday. Took my hat right off the gatepost.';
    }
  } else if (t < 29.5) {
    beatLabel = 'Upward Snow';
    if (t >= 21.2 && t < 23.0) {
      speaker = 'VICTOR';
      subtitle = 'Look at the snow.';
    } else if (t >= 26.0 && t < 28.9) {
      speaker = 'VICTOR';
      subtitle = 'Seventeen minutes early.';
    }
  } else if (t < 39.2) {
    beatLabel = 'The Balcony Doors';
    if (t >= 29.6 && t < 32.0) {
      speaker = 'BORIS';
      subtitle = 'Victor… what is that?';
    }
  } else if (t < 50.0) {
    beatLabel = 'The Seam in the Sky';
    if (t >= 43.2 && t < 46.2) {
      speaker = 'VICTOR';
      subtitle = 'I told them the margin wouldn’t hold.';
    } else if (t >= 46.8 && t < 49.8) {
      speaker = 'VICTOR';
      subtitle = 'They thought I was trying to frighten them into handing me the wheel.';
    }
  } else if (t < 58.0) {
    beatLabel = 'Four Years of Silence';
    if (t >= 52.8 && t < 54.8) {
      speaker = 'BORIS';
      subtitle = 'Victor…';
    }
  } else {
    beatLabel = 'The Voice Across the Divide';
    if (t >= 58.6 && t < 63.0) {
      speaker = 'REED (RADIO)';
      subtitle = '…Victor? If this frequency still reaches the ridge—';
    } else if (t >= 63.4 && t < 67.6) {
      speaker = 'REED (RADIO)';
      subtitle = 'Check the sky. Tell me you see it too.';
    }
  }

  // Camera keys aligned strictly to AI Studio's day1World anchors:
  // windowFocus (3.35, 2.52, -4.92), workbench (3.15, 0.92, -3.85), radio (4.02, 0.92, -3.96),
  // maskRack (-2.45, 1.48, -3.88), hearth (-5.6, 0, -0.2), balconySpot (0, -0.04, -7.2)
  type CamKey = { t: number; pos: [number, number, number]; target: [number, number, number]; fov: number };
  const keys: CamKey[] = [
    // Cold pre-dawn exterior establishing Castle Doom ridge, snow balcony & glowing amber workshop window
    { t: 0.0, pos: [8.2, 4.4, -18.5], target: [0.2, 1.4, -3.5], fov: 46 },
    // Wide theatrical workshop interior framing hearth, unpolished mask, Boris & Victor at right chalk window
    { t: 5.5, pos: [-0.45, 2.15, 4.2], target: [0.0, 1.32, -2.9], fov: 48 },
    // Hold across workshop as Boris places kindling & glances toward mask / walks to workbench
    { t: 10.6, pos: [0.45, 1.85, 1.65], target: [2.05, 1.25, -3.35], fov: 41 },
    // Quiet two-shot at the arched frosted chalk-equation window
    { t: 16.5, pos: [0.95, 1.75, -0.35], target: [2.85, 1.5, -4.3], fov: 39 },
    // Push closer past Victor's linen-wrapped shoulder as snow stalls & rises
    { t: 23.0, pos: [2.1, 1.68, -1.6], target: [3.35, 1.58, -5.2], fov: 36 },
    // 3/4 side-front framing for brass pocket watch, astrolabe, mug & humming radio (clear view!)
    { t: 27.2, pos: [4.9, 1.72, -1.65], target: [2.85, 1.25, -3.45], fov: 46 },
    // Track Victor across workshop opening the tall double balcony doors
    { t: 35.8, pos: [1.75, 1.92, 0.35], target: [0.0, 1.45, -5.8], fov: 42 },
    // Clear balcony shot OUTSIDE the doorway: bell tower, Castle Doom spires, hairline black sky seam & inverted city!
    { t: 43.2, pos: [1.45, 1.85, -6.55], target: [-0.35, 5.8, -24.0], fov: 54 },
    // Quiet close-profile of Victor on balcony exhaling upward vapor
    { t: 49.0, pos: [1.65, 1.7, -6.75], target: [0.0, 1.52, -7.2], fov: 36 },
    // Back inside over star-charts framing humming copper radio dial
    { t: 55.2, pos: [2.35, 1.58, -2.15], target: [4.05, 1.15, -3.85], fov: 44 },
    // Final locked frame: clear side-angle of Victor's linen-wrapped face & trembling hand over the glowing copper radio dial!
    { t: 62.0, pos: [2.15, 1.56, -1.95], target: [4.08, 1.32, -3.72], fov: 49 },
    { t: 68.0, pos: [2.25, 1.54, -2.02], target: [4.08, 1.3, -3.75], fov: 48 },
  ];

  let k0 = keys[0];
  let k1 = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].t && t <= keys[i + 1].t) {
      k0 = keys[i];
      k1 = keys[i + 1];
      break;
    }
  }
  const kt = seg(t, k0.t, k1.t);
  return {
    progress: t / DAY1_DURATION,
    time: t,
    beatLabel,
    speaker,
    subtitle,
    windFactor,
    snowInvert,
    doorOpen,
    seamReveal,
    radioActive,
    bellAlive,
    vaporIntensity,
    kindlingPlaced,
    mugPlaced,
    camPos: [lerp(k0.pos[0], k1.pos[0], kt), lerp(k0.pos[1], k1.pos[1], kt), lerp(k0.pos[2], k1.pos[2], kt)],
    camTarget: [lerp(k0.target[0], k1.target[0], kt), lerp(k0.target[1], k1.target[1], kt), lerp(k0.target[2], k1.target[2], kt)],
    camFov: lerp(k0.fov, k1.fov, kt),
  };
}

/**
 * Victor von Doom — grounded Day 1 performance aligned strictly to day1World anchors:
 * Workbench sits at x∈[1.38,4.92], z∈[-4.43,-3.27], y=0.92; stool at (2.4,-2.55); doors at (0,-5); balcony at (0,-7.2).
 */
export function applyVictorDay1Pose(rig: VictorDay1Rig, state: Day1BeatState): void {
  const t = state.time;

  const wWrite = 1 - seg(t, 13.5, 15.0);
  const wPause = band(t, 13.5, 15.0, 23.0, 24.5);
  const wWatch = band(t, 24.0, 25.5, 29.0, 30.8);
  const wTurnDoor = band(t, 30.8, 32.8, 36.6, 38.0);
  const wBalcony = band(t, 37.5, 40.0, 49.0, 51.0);
  const wRadio = seg(t, 52.8, 56.8);

  const [px, pz, walkAmt] = lerpVec2(
    [
      { t: 0, x: 3.35, z: -2.85 },
      { t: 30.5, x: 3.35, z: -2.85 },
      { t: 33.4, x: 0.0, z: -4.15 },
      { t: 36.2, x: 0.0, z: -4.15 },
      { t: 40.2, x: 0.0, z: -7.15 },
      { t: 49.8, x: 0.0, z: -7.15 },
      { t: 55.2, x: 4.58, z: -2.92 },
      { t: 68.0, x: 4.58, z: -2.92 },
    ],
    t
  );

  // Facing angles aligned to destination (Pi = facing north -Z window/balcony)
  let rotY = Math.PI;
  if (t >= 30.5 && t < 33.5) rotY = lerp(Math.PI, -Math.PI * 0.62, band(t, 30.5, 31.2, 32.6, 33.4));
  else if (t >= 33.5 && t < 49.8) rotY = Math.PI;
  else if (t >= 49.8 && t < 54.0) rotY = lerp(Math.PI, Math.PI * 0.34, seg(t, 49.8, 51.0));
  else if (t >= 54.0) rotY = lerp(Math.PI * 0.34, -Math.PI * 0.72, seg(t, 54.0, 55.8));

  const walkPhase = t * 5.2;
  const bob = walkAmt * Math.abs(Math.sin(walkPhase)) * 0.04;

  rig.root.position.set(px, 0, pz);
  rig.root.rotation.set(0, rotY, 0);
  rig.bodyPivot.position.set(0, 2.24 + bob / rig.scaleFactor, 0);

  // Asymmetric organic breathing (~0.20 Hz exhausted insomniac)
  const breathSuppress = 0.25 * wPause + 0.55 * wRadio;
  const b = breathWave(t * 0.20) * (1 - breathSuppress);
  const deepExhale = band(t, 41.0, 41.8, 43.5, 45.2);

  const leanX = 0.07 + 0.05 * wWrite + 0.04 * wWatch + 0.08 * wBalcony + 0.16 * wRadio + deepExhale * 0.06;
  rig.torso.rotation.set(leanX, wTurnDoor * -0.14, 0);
  rig.torso.scale.set(1 + b * 0.015, 1 + b * 0.009, 1 + b * 0.024);

  // Eyes lead head -> head leads shoulders
  const headLeadX =
    -0.08 * wWrite +
    0.04 * wPause +
    0.34 * wWatch +
    -0.24 * wBalcony +
    0.26 * wRadio;
  const headLeadY =
    Math.sin(t * 0.9) * 0.05 * wWrite +
    -0.18 * band(t, 16.0, 17.5, 22.0, 23.0) +
    -0.06 * wBalcony;
  const headRollZ = 0.07 * wPause + -0.05 * wRadio;

  const eyeLeadX =
    -0.1 * wWrite +
    0.04 * wPause +
    0.38 * wWatch +
    -0.3 * wBalcony +
    0.28 * wRadio;
  const eyeLeadY = headLeadY + (t > 14.2 && t < 15.8 ? -0.14 : 0);

  rig.neckPivot.rotation.set(headLeadX * 0.35, headLeadY * 0.35, headRollZ * 0.35);
  rig.headPivot.rotation.set(headLeadX * 0.65, headLeadY * 0.65, headRollZ * 0.65);

  const eyeYaw = clamp((eyeLeadY - headLeadY) * 0.65 + Math.sin(t * 0.6) * 0.02, -0.18, 0.18);
  const eyePitch = clamp((eyeLeadX - headLeadX) * 0.5, -0.12, 0.12);
  rig.face.lEye.rotation.set(eyePitch, eyeYaw, 0);
  rig.face.rEye.rotation.set(eyePitch, eyeYaw, 0);

  const bl = blinkAmount(t, 0.4);
  const squint = 0.16 * wWrite + 0.22 * wPause + 0.14 * wRadio;
  rig.face.lUpperLid.scale.y = lerp(0.72, 1.85, Math.max(bl, squint * 0.35));
  rig.face.rUpperLid.scale.y = lerp(0.72, 1.85, Math.max(bl, squint * 0.35));
  rig.face.lLowerLid.position.y = 0.06 - 0.128 + squint * 0.018;
  rig.face.rLowerLid.position.y = 0.06 - 0.128 + squint * 0.018;

  // Exposed brow + coupled linen brow overlay (~40% amplitude)
  const browTension = 0.16 * wWrite + 0.45 * wPause + 0.35 * wWatch + 0.3 * wBalcony + 0.55 * wRadio;
  rig.face.exposedBrow.position.y = 0.22 - browTension * 0.024;
  rig.face.exposedBrow.rotation.z = -0.06 - browTension * 0.16;
  if (rig.face.linenBrowOverlay) {
    rig.face.linenBrowOverlay.position.y = 0.23 - browTension * 0.01;
    rig.face.linenBrowOverlay.rotation.z = 0.12 + browTension * 0.065;
  }

  // Right arm: chalk strokes -> stillness pause -> pocket watch click -> unlatch door -> rail -> trembling radio hover
  const chalkStrokeX = Math.sin(t * 2.8) * 0.07 + Math.sin(t * 6.3) * 0.025;
  const chalkStrokeY = Math.cos(t * 1.9) * 0.05;
  const radioTremor = Math.sin(t * 15.0) * 0.008 + Math.cos(t * 21.0) * 0.005;

  const idleW = Math.max(0, 1 - wWrite - wPause - wWatch - wTurnDoor - wBalcony - wRadio);
  const rShX =
    (-1.26 + chalkStrokeY) * wWrite +
    -1.12 * wPause +
    -0.78 * wWatch +
    -1.02 * wTurnDoor +
    -0.68 * wBalcony +
    (-1.08 + radioTremor) * wRadio +
    -0.08 * idleW;
  const rShZ = -0.14 * wWrite - 0.1 * wPause + 0.18 * wWatch - 0.12 * wTurnDoor - 0.08 * wBalcony - 0.05 * wRadio;
  const rShY = (0.28 + chalkStrokeX) * wWrite + 0.18 * wWatch + 0.12 * wRadio;

  rig.rShoulder.position.set(-1.32, 0.98 - 0.045 + b * 0.018, 0.03);
  rig.rShoulder.rotation.set(rShX, rShY, rShZ);
  rig.rElbow.rotation.set(
    -0.46 * wWrite - 0.42 * wPause - 0.72 * wWatch - 0.34 * wTurnDoor - 0.56 * wBalcony - 0.44 * wRadio,
    0,
    wTurnDoor * -0.45 + wWrite * 0.18
  );
  rig.rHand.pivot.rotation.set(
    0.18 * wWrite + 0.1 * wRadio + band(t, 25.4, 25.6, 25.7, 25.9) * -0.35,
    0,
    0
  );
  rig.rHand.fingers.rotation.x = 0.25 + 0.38 * wWrite - 0.18 * wRadio;

  // Left arm (bridal silk ribbon chain parented to wrist!)
  const lShX =
    -0.18 * wWrite - 0.14 * wPause - 0.88 * wWatch - 0.86 * wTurnDoor - 0.68 * wBalcony - 0.55 * wRadio;
  rig.lShoulder.position.set(1.32, 0.98 - 0.048 + b * 0.018, 0.03);
  rig.lShoulder.rotation.set(lShX, -0.14 * wWatch, 0.08 + 0.12 * wWatch);
  rig.lElbow.rotation.set(
    -0.32 * wWrite - 0.85 * wWatch - 0.35 * wTurnDoor - 0.56 * wBalcony - 0.62 * wRadio,
    0,
    0.15 * wWatch
  );
  rig.lHand.pivot.rotation.set(-0.28 * wWatch + 0.12 * wRadio, 0, 0);
  rig.lHand.fingers.rotation.x = 0.32 + 0.32 * wWatch;

  rig.chalkStub.visible = t < 23.8;
  rig.pocketWatch.visible = wWatch > 0.08;
  const lidOpen = band(t, 25.45, 25.6, 27.6, 27.85);
  rig.watchLidPivot.rotation.x = -lidOpen * 1.85;

  const stride = Math.sin(walkPhase) * 0.36 * walkAmt;
  rig.rHip.rotation.set(stride, 0, -0.02);
  rig.lHip.rotation.set(-stride, 0, 0.02);
  rig.rKnee.rotation.set(Math.max(0, -stride * 0.9), 0, 0);
  rig.lKnee.rotation.set(Math.max(0, stride * 0.9), 0, 0);

  const breeze = (0.04 + 0.14 * wBalcony) * state.windFactor;
  rig.coatFlaps.frontL.rotation.x = -Math.max(0, -stride * 0.5) - breeze * 0.35;
  rig.coatFlaps.frontR.rotation.x = -Math.max(0, stride * 0.5) - breeze * 0.35;
  rig.coatFlaps.back.rotation.x = breeze * 0.8 + walkAmt * 0.08 + Math.sin(t * 1.6) * breeze * 0.25;
  rig.coatFlaps.sideL.rotation.z = -0.03 - breeze * 0.3;
  rig.coatFlaps.sideR.rotation.z = 0.03 + breeze * 0.3;

  const silkWind = 0.05 + wBalcony * 0.38 * Math.max(0.2, state.windFactor) + walkAmt * 0.22;
  for (let i = 0; i < rig.silkSegs.length; i++) {
    const lag = i * 0.45;
    rig.silkSegs[i].rotation.set(
      0.16 + Math.sin(t * 2.1 - lag) * silkWind * 0.65 + (i === 0 ? -lShX * 0.35 : 0),
      0,
      0.12 + Math.cos(t * 1.7 - lag) * silkWind * 0.55
    );
  }
}

/**
 * Boris — grounded Day 1 caretaker performance aligned strictly to day1World anchors:
 * hearthKindlingSpot (-4.68, 0.08, 1.02), mugSpot (2.26, 0.92, -3.56), maskRackSpot (-2.45, 1.48, -3.88).
 */
export function applyBorisDay1Pose(rig: BorisDay1Rig, state: Day1BeatState): void {
  const t = state.time;

  const wSetKindling = band(t, 5.2, 6.2, 6.6, 7.6);
  const wSetMug = band(t, 9.6, 10.5, 10.8, 11.7);
  const wGlanceMask = band(t, 12.2, 13.0, 15.0, 16.0);
  const wApproachWindow = seg(t, 16.5, 20.5);
  const wSnowFreeze = seg(t, 21.8, 25.0);
  const wLookRadio = seg(t, 50.8, 54.0);

  const [px, pz, walkAmt] = lerpVec2(
    [
      { t: 0.0, x: -2.2, z: 2.3 },
      { t: 5.2, x: -3.92, z: 1.02 },
      { t: 7.4, x: -3.92, z: 1.02 },
      { t: 9.8, x: 1.78, z: -2.85 },
      { t: 16.4, x: 1.78, z: -2.85 },
      { t: 20.4, x: 1.45, z: -2.95 },
      { t: 68.0, x: 1.45, z: -2.95 },
    ],
    t
  );

  // Rotate cleanly toward hearth (-X), workbench (-Z/+X), mask rack (-X/-Z), window, then radio
  let rotY = -Math.PI * 0.58;
  if (t >= 7.3 && t < 10.0) rotY = lerp(-Math.PI * 0.58, Math.PI * 0.65, seg(t, 7.3, 8.6));
  else if (t >= 10.0 && t < 12.0) rotY = lerp(Math.PI * 0.65, Math.PI * 0.88, seg(t, 10.0, 11.2));
  else if (t >= 12.0 && t < 16.5) rotY = lerp(Math.PI * 0.88, -Math.PI * 0.72, band(t, 12.0, 12.8, 15.0, 16.0));
  else if (t >= 16.5 && t < 50.6) rotY = lerp(Math.PI * 0.88, Math.PI * 0.78, seg(t, 16.5, 20.0));
  else if (t >= 50.6) rotY = lerp(Math.PI * 0.78, Math.PI * 0.62, seg(t, 50.6, 53.0));

  const walkPhase = t * 4.1;
  const waddleZ = Math.sin(walkPhase) * 0.03 * walkAmt;
  const bob = Math.abs(Math.sin(walkPhase)) * 0.045 * walkAmt;

  rig.root.position.set(px, 0, pz);
  rig.root.rotation.set(0, rotY, 0);
  rig.bodyPivot.position.set(0, 2.2 + bob / rig.scaleFactor, 0);

  const freezeStop = band(t, 22.0, 22.4, 23.4, 24.4);
  const bRate = lerp(0.35, 0.24, seg(t, 3.0, 12.0));
  const b = breathWave(t * bRate) * (1 - freezeStop * 0.85);

  const bend = Math.max(wSetKindling * 0.34, wSetMug * 0.22);
  const recoil = band(t, 22.2, 23.2, 26.0, 28.0) * -0.06;
  rig.torso.rotation.set(0.11 + bend + recoil, wGlanceMask * -0.18 + wLookRadio * 0.16, waddleZ);
  rig.torso.scale.set(1 + b * 0.018, 1 + b * 0.01, 1 + b * 0.026);

  // Eyes lead head when glancing at unpolished iron mask & upward snow
  const maskLeadY = band(t, 12.0, 12.3, 14.8, 15.6) * -0.38;
  const maskHeadY = wGlanceMask * -0.32;
  const upSnowEyeX = wSnowFreeze * -0.34;
  const upSnowHeadX = seg(t, 22.1, 25.4) * -0.28;

  const headX = upSnowHeadX + (wSetMug * 0.28 + wSetKindling * 0.3) - bend * 0.28;
  const headY = maskHeadY + wLookRadio * 0.14;
  const headZ = wGlanceMask * 0.06;
  rig.neckPivot.rotation.set(headX * 0.35, headY * 0.35, headZ * 0.35);
  rig.headPivot.rotation.set(headX * 0.65, headY * 0.65, headZ * 0.65);

  const eyeYaw = clamp((maskLeadY - maskHeadY) * 0.55, -0.18, 0.18);
  const eyePitch = clamp(upSnowEyeX - upSnowHeadX, -0.12, 0.12);
  rig.face.lEye.rotation.set(eyePitch, eyeYaw, 0);
  rig.face.rEye.rotation.set(eyePitch, eyeYaw, 0);

  const bl = blinkAmount(t, 2.3);
  rig.face.lUpperLid.scale.y = lerp(0.72, 1.85, bl);
  rig.face.rUpperLid.scale.y = lerp(0.72, 1.85, bl);

  const browLift = wSnowFreeze * 0.028 - wGlanceMask * 0.016;
  rig.face.exposedBrow.position.y = 0.22 + browLift;
  rig.face.exposedBrow.rotation.z = -0.05 + wGlanceMask * -0.12 + wSnowFreeze * 0.1;
  if (rig.face.otherBrow) {
    rig.face.otherBrow.position.y = 0.22 + browLift;
    rig.face.otherBrow.rotation.z = 0.05 + wGlanceMask * 0.12 - wSnowFreeze * 0.1;
  }

  // Right arm: carries real enamel mug LEVEL (counter-pitch) until mugPlaced
  const carryMug = state.mugPlaced ? 0 : 1;
  rig.rShoulder.position.set(-1.48, 0.96 - 0.04 + b * 0.02, 0.02);
  rig.rShoulder.rotation.set(carryMug * -0.62 + wSetMug * -0.82 + wApproachWindow * -0.1, 0, -0.08);
  rig.rElbow.rotation.set(carryMug * -0.95 + wSetMug * -0.42 - 0.15, 0, 0);
  rig.rHand.pivot.rotation.set(carryMug * 1.48, 0, 0);

  // Left arm: cradles real kindling bundle until kindlingPlaced
  const carryKindling = state.kindlingPlaced ? 0 : 1;
  rig.lShoulder.position.set(1.48, 0.96 - 0.065 + b * 0.02, 0.04);
  rig.lShoulder.rotation.set(carryKindling * -0.58 + wSetKindling * -0.8, carryKindling * 0.22, carryKindling * 0.18 + 0.08);
  rig.lElbow.rotation.set(carryKindling * -0.98 + wSetKindling * -0.3 - 0.12, 0, 0);

  const stride = Math.sin(walkPhase) * 0.34 * walkAmt;
  rig.rHip.rotation.set(stride - bend * 0.45, 0, -0.02);
  rig.lHip.rotation.set(-stride - bend * 0.45, 0, 0.02);
  rig.rKnee.rotation.set(Math.max(0, -stride * 0.95) + bend * 0.9, 0, 0);
  rig.lKnee.rotation.set(Math.max(0, stride * 0.95) + bend * 0.9, 0, 0);

  rig.coatFlaps.frontL.rotation.x = -Math.max(0, -stride * 0.45) - bend * 0.35;
  rig.coatFlaps.frontR.rotation.x = -Math.max(0, stride * 0.45) - bend * 0.35;
  rig.coatFlaps.back.rotation.x = walkAmt * 0.06 + bend * 0.18;
}
