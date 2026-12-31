import * as THREE from 'three';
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
  /** Dynamic cinema exposure multiplier (cool exterior vs warm workshop) */
  exposure: number;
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

/** Shortest-path angle lerp so turns never spin the long way around. */
function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((((b - a) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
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

interface Waypoint {
  t: number;
  x: number;
  z: number;
  /** Optional resting facing angle (radians) when paused at this waypoint */
  face?: number;
}

/**
 * Evaluates a collision-free path with smooth position, speed-weighted walk cycle,
 * and automatic velocity-aligned heading (zero sideways moonwalking through doors!).
 */
function samplePath(pts: Waypoint[], t: number): { x: number; z: number; walkAmt: number; heading: number } {
  if (t <= pts[0].t) {
    return { x: pts[0].x, z: pts[0].z, walkAmt: 0, heading: pts[0].face ?? Math.PI };
  }
  const last = pts[pts.length - 1];
  if (t >= last.t) {
    return { x: last.x, z: last.z, walkAmt: 0, heading: last.face ?? Math.PI };
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (t >= a.t && t <= b.t) {
      const dur = Math.max(0.001, b.t - a.t);
      const u = clamp((t - a.t) / dur, 0, 1);
      const k = smooth(u);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const x = lerp(a.x, b.x, k);
      const z = lerp(a.z, b.z, k);

      if (dist < 0.05) {
        // Stationary pause / pivot turn between waypoint facings
        const h0 = a.face ?? Math.PI;
        const h1 = b.face ?? h0;
        return { x, z, walkAmt: 0, heading: lerpAngle(h0, h1, k) };
      }

      const travelHeading = Math.atan2(dx, dz);
      const startFace = a.face ?? travelHeading;
      const endFace = b.face ?? travelHeading;

      // Smoothly turn into the travel direction at the start and toward resting face at the end
      let heading = travelHeading;
      if (u < 0.18) heading = lerpAngle(startFace, travelHeading, smooth(u / 0.18));
      else if (u > 0.82 && b.face !== undefined) heading = lerpAngle(travelHeading, endFace, smooth((u - 0.82) / 0.18));

      const walkAmt = Math.sin(u * Math.PI);
      return { x, z, walkAmt, heading };
    }
  }
  return { x: last.x, z: last.z, walkAmt: 0, heading: last.face ?? Math.PI };
}

/**
 * Motivated prestige-cinema shots using Catmull-Rom-smoothed motion + subtle breathing drift.
 * Explicitly follows Victor straight OUT the double doors AND straight BACK IN around the workbench!
 */
interface ShotDef {
  t0: number;
  t1: number;
  pos: [number, number, number][];
  target: [number, number, number][];
  fov0: number;
  fov1: number;
  /** Subtle handheld breathing amplitude in meters (0 = locked tripod) */
  drift: number;
}

/**
 * Motivated S.S. Rajamouli × K.K. Senthil Kumar shot grammar (see scripts/RAJAMOULI_GRAMMAR.md):
 * Grand Scale -> Whole-Room Master -> Face/Eyeline -> Tactile Macro Insert -> Elemental Snow POV ->
 * Low-Angle Threshold -> Sky Seam Vista -> Front-Profile Exhale -> Whole-Room Return -> Radio Macro -> Final Face+Hand Lock.
 */
const SHOTS: ShotDef[] = [
  // 1. GRAND SCALE ESTABLISHING: Low creeping crane from snowy ridge toward the single glowing amber workshop
  {
    t0: 0.0,
    t1: 4.5,
    pos: [[10.2, 5.2, -21.2], [7.4, 4.1, -17.6], [5.8, 3.6, -15.0]],
    target: [[0.0, 1.35, -3.5], [0.15, 1.48, -3.9]],
    fov0: 45,
    fov1: 42,
    drift: 0.0,
  },
  // 2. WHOLE-ROOM MASTER INTERIOR: Hearth, kindling, iron mask rack, vaulted beams, Boris & Victor
  {
    t0: 4.5,
    t1: 8.6,
    pos: [[-2.6, 2.25, 4.45], [-1.35, 2.15, 4.2], [-0.45, 2.08, 3.9]],
    target: [[-0.45, 1.28, -2.55], [0.45, 1.32, -3.15], [1.1, 1.35, -3.4]],
    fov0: 52,
    fov1: 48,
    drift: 0.006,
  },
  // 3. VICTOR'S FACE & CHALK (front-3/4 FROM the window side, eye-level y=1.82!)
  {
    t0: 8.6,
    t1: 12.6,
    pos: [[2.0, 1.94, -3.82], [2.2, 1.92, -3.68]],
    target: [[3.35, 1.82, -2.85], [3.35, 1.8, -2.88]],
    fov0: 42,
    fov1: 40,
    drift: 0.01,
  },
  // 4. TACTILE MACRO INSERT — Unpolished Raw-Iron Mask on Rack (zero green glow!)
  {
    t0: 12.6,
    t1: 15.8,
    pos: [[-1.65, 1.56, -2.35], [-1.85, 1.54, -2.7]],
    target: [[-2.45, 1.48, -3.88], [-2.45, 1.5, -3.88]],
    fov0: 34,
    fov1: 31,
    drift: 0.006,
  },
  // 5. VICTOR'S EYELINE ("was there wind?") — clean side-front profile at true eye level y=1.82
  {
    t0: 15.8,
    t1: 19.4,
    pos: [[4.95, 1.92, -3.45], [4.75, 1.9, -3.55]],
    target: [[3.32, 1.82, -2.86], [3.32, 1.8, -2.88]],
    fov0: 42,
    fov1: 40,
    drift: 0.01,
  },
  // 6. ELEMENTAL VISUAL POV ("Look at the snow.") — CAMERA GOES OUTSIDE showing actual snowflakes stalling & rising!
  {
    t0: 19.4,
    t1: 24.4,
    pos: [[3.8, 2.35, -6.2], [2.4, 2.55, -8.2], [1.6, 2.95, -9.8]],
    target: [[0.5, 2.1, -18.5], [-0.4, 2.8, -22.0], [-0.6, 3.8, -24.0]],
    fov0: 46,
    fov1: 48,
    drift: 0.0,
  },
  // 7. TACTILE MACRO INSERT — Open Brass Pocket Watch & Star-Charts ("Seventeen minutes early.")
  {
    t0: 24.4,
    t1: 29.0,
    pos: [[2.15, 1.38, -2.78], [2.28, 1.3, -2.95]],
    target: [[2.72, 0.96, -3.52], [2.66, 0.96, -3.48]],
    fov0: 34,
    fov1: 30,
    drift: 0.008,
  },
  // 8. LOW-ANGLE THRESHOLD TRACKING — Victor striding across the whole floor & unlatching double balcony doors
  {
    t0: 29.0,
    t1: 39.8,
    pos: [[-2.15, 1.32, 1.15], [-1.35, 1.48, -0.85], [-0.55, 1.56, -2.95]],
    target: [[1.65, 1.35, -2.5], [0.2, 1.42, -4.6], [0.0, 1.48, -7.2]],
    fov0: 46,
    fov1: 44,
    drift: 0.008,
  },
  // 9. GRAND BALCONY VISTA — Verdigris bell tower, Castle Doom spires, razor black sky seam & inverted ghost city
  {
    t0: 39.8,
    t1: 45.6,
    pos: [[1.65, 1.78, -6.45], [1.45, 1.84, -6.58]],
    target: [[-0.35, 4.9, -24.0], [-0.35, 5.85, -24.0]],
    fov0: 48,
    fov1: 54,
    drift: 0.0,
  },
  // 10. FRONT-PROFILE FACE REACTION — Victor facing the sky, white vapor rising upward, bridal silk on wrist
  {
    t0: 45.6,
    t1: 50.0,
    pos: [[1.68, 1.94, -8.62], [1.5, 1.92, -8.42]],
    target: [[0.0, 1.8, -7.15], [0.0, 1.76, -7.1]],
    fov0: 46,
    fov1: 43,
    drift: 0.008,
  },
  // 11. WHOLE-ROOM MASTER RETURN — Showing the ENTIRE amber workshop as Victor walks straight back in
  //     through the open double doors and curves around the front of the workbench & stool!
  {
    t0: 50.0,
    t1: 56.8,
    pos: [[-3.15, 2.38, 4.15], [-2.25, 2.26, 3.85], [-1.35, 2.1, 3.25]],
    target: [[0.15, 1.28, -3.95], [1.15, 1.28, -2.55], [2.45, 1.24, -2.75]],
    fov0: 54,
    fov1: 50,
    drift: 0.006,
  },
  // 12. TACTILE MACRO INSERT — Humming Copper Shortwave Radio waking after 4 years of silence
  {
    t0: 56.8,
    t1: 60.2,
    pos: [[3.05, 1.28, -2.85], [3.3, 1.24, -3.12]],
    target: [[4.02, 1.06, -3.94], [4.02, 1.06, -3.96]],
    fov0: 34,
    fov1: 31,
    drift: 0.006,
  },
  // 13. FINAL RAJAMOULI LOCK — Victor's full linen-wrapped face, exposed eye & trembling hand hovering over dial
  {
    t0: 60.2,
    t1: 68.0,
    pos: [[2.22, 1.54, -1.95], [2.1, 1.52, -2.02]],
    target: [[4.08, 1.32, -3.72], [4.08, 1.3, -3.76]],
    fov0: 48,
    fov1: 45,
    drift: 0.009,
  },
];

function evalShotCam(t: number): { pos: [number, number, number]; target: [number, number, number]; fov: number } {
  const shot = SHOTS.find((s) => t >= s.t0 && t <= s.t1) ?? SHOTS[SHOTS.length - 1];
  const u = smooth(clamp((t - shot.t0) / Math.max(0.001, shot.t1 - shot.t0), 0, 1));

  const posPts = shot.pos.map((p) => new THREE.Vector3(...p));
  const tgtPts = shot.target.map((p) => new THREE.Vector3(...p));
  const p = posPts.length >= 3
    ? new THREE.CatmullRomCurve3(posPts, false, 'catmullrom', 0.4).getPoint(u)
    : posPts[0].clone().lerp(posPts[posPts.length - 1], u);
  const g = tgtPts.length >= 3
    ? new THREE.CatmullRomCurve3(tgtPts, false, 'catmullrom', 0.4).getPoint(u)
    : tgtPts[0].clone().lerp(tgtPts[tgtPts.length - 1], u);

  // Subtle organic cinema handheld micro-breathing
  const bx = Math.sin(t * 0.85) * shot.drift;
  const by = Math.sin(t * 1.17 + 0.8) * shot.drift * 0.7;

  return {
    pos: [p.x + bx, p.y + by, p.z],
    target: [g.x + bx * 0.3, g.y + by * 0.3, g.z],
    fov: lerp(shot.fov0, shot.fov1, u),
  };
}

export function computeDay1State(rawTime: number): Day1BeatState {
  const t = clamp(rawTime, 0, DAY1_DURATION);

  const windFactor = 1.0 - seg(t, 14.0, 19.5);
  const snowInvert = seg(t, 18.5, 27.5);
  const doorOpen = seg(t, 34.4, 36.6); // Opens smoothly right as Victor reaches threshold, stays open for return!
  const seamReveal = seg(t, 37.5, 44.5);
  const radioActive = seg(t, 50.0, 52.8);
  const bellAlive = 1.0 - seg(t, 42.5, 43.2);
  const vaporIntensity = band(t, 41.0, 42.2, 46.2, 48.6);

  const kindlingPlaced = t >= 6.4;
  const mugPlaced = t >= 10.6;

  // Dynamic exposure shifts softly between cold exterior (0.97) and warm tungsten workshop (1.07)
  const isExterior = 1 - seg(t, 4.0, 5.8) + band(t, 39.2, 40.5, 50.4, 52.0);
  const exposure = lerp(1.07, 0.98, clamp(isExterior, 0, 1));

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
  } else if (t < 30.0) {
    beatLabel = 'Upward Snow';
    if (t >= 21.2 && t < 23.0) {
      speaker = 'VICTOR';
      subtitle = 'Look at the snow.';
    } else if (t >= 26.0 && t < 29.1) {
      speaker = 'VICTOR';
      subtitle = 'Seventeen minutes early.';
    }
  } else if (t < 40.0) {
    beatLabel = 'The Balcony Doors';
    if (t >= 30.2 && t < 32.6) {
      speaker = 'BORIS';
      subtitle = 'Victor… what is that?';
    }
  } else if (t < 50.2) {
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
    if (t >= 52.6 && t < 54.8) {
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

  const cam = evalShotCam(t);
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
    exposure,
    camPos: cam.pos,
    camTarget: cam.target,
    camFov: cam.fov,
  };
}

/**
 * Victor von Doom — 100% wall-free, furniture-free path BOTH OUT and BACK IN through the open double doors!
 * Doorway opening: x ∈ [-1.35, +1.35], z = -5.0
 * Workbench footprint: x ∈ [1.38, 4.92], z ∈ [-4.43, -3.27]
 * Stool footprint: center (2.4, -2.55), r = 0.24
 */
const VICTOR_PATH: Waypoint[] = [
  // At arched frosted chalk-equation window
  { t: 0.0, x: 3.35, z: -2.85, face: Math.PI },
  { t: 30.2, x: 3.35, z: -2.85, face: Math.PI },
  // Step straight back clear of workbench & stool
  { t: 31.3, x: 3.35, z: -1.75 },
  // Walk cleanly west across open floor (clears stool by 0.56m and Boris by 1.2m)
  { t: 33.1, x: 0.0, z: -1.75 },
  // Walk straight north up to closed double doors
  { t: 34.4, x: 0.0, z: -4.15, face: Math.PI },
  // Pause while unlatching & doors swing outward
  { t: 36.2, x: 0.0, z: -4.15, face: Math.PI },
  // Stride straight through DEAD-CENTER of open double doors (x=0, z=-5.0) onto stone balcony
  { t: 39.8, x: 0.0, z: -7.15, face: Math.PI },
  // Hold at parapet facing north sky seam
  { t: 49.8, x: 0.0, z: -7.15, face: Math.PI },
  // Pivot cleanly 180° on the balcony to face back inside (+Z)
  { t: 50.6, x: 0.0, z: -7.15, face: 0 },
  // Walk straight BACK IN through DEAD-CENTER of open double doors (x=0, z=-5.0)!
  { t: 52.0, x: 0.0, z: -4.95 },
  // Clear threshold deep into workshop before turning east (1.0m+ south of workbench front!)
  { t: 53.0, x: 0.0, z: -2.25 },
  // Curve cleanly across open floor AROUND the front of the stool (2.4,-2.55) and workbench
  { t: 54.6, x: 2.35, z: -1.65 },
  { t: 55.8, x: 4.58, z: -1.95 },
  // Step forward beside the glowing shortwave radio and face northwest toward the copper dial
  { t: 56.9, x: 4.58, z: -2.92, face: -Math.PI * 0.72 },
  { t: 68.0, x: 4.58, z: -2.92, face: -Math.PI * 0.72 },
];

export function applyVictorDay1Pose(rig: VictorDay1Rig, state: Day1BeatState): void {
  const t = state.time;

  const wWrite = 1 - seg(t, 13.5, 15.0);
  const wPause = band(t, 13.5, 15.0, 23.0, 24.5);
  const wWatch = band(t, 24.0, 25.5, 29.0, 30.2);
  const wTurnDoor = band(t, 34.0, 34.8, 36.2, 37.0);
  const wBalcony = band(t, 39.2, 40.5, 49.4, 50.4);
  const wRadio = seg(t, 56.2, 58.0);

  const pos = samplePath(VICTOR_PATH, t);
  const walkAmt = pos.walkAmt;
  const walkPhase = t * 5.2;
  const bob = walkAmt * Math.abs(Math.sin(walkPhase)) * 0.04;

  rig.root.position.set(pos.x, 0, pos.z);
  rig.root.rotation.set(0, pos.heading, 0);
  rig.bodyPivot.position.set(0, 2.24 + bob / rig.scaleFactor, 0);

  const breathSuppress = 0.25 * wPause + 0.55 * wRadio;
  const b = breathWave(t * 0.20) * (1 - breathSuppress);
  const deepExhale = band(t, 41.0, 41.8, 43.5, 45.2);

  const leanX = 0.07 + 0.05 * wWrite + 0.04 * wWatch + 0.08 * wBalcony + 0.16 * wRadio + deepExhale * 0.06;
  rig.torso.rotation.set(leanX, wTurnDoor * -0.1, 0);
  rig.torso.scale.set(1 + b * 0.015, 1 + b * 0.009, 1 + b * 0.024);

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

  const browTension = 0.16 * wWrite + 0.45 * wPause + 0.35 * wWatch + 0.3 * wBalcony + 0.55 * wRadio;
  rig.face.exposedBrow.position.y = 0.22 - browTension * 0.024;
  rig.face.exposedBrow.rotation.z = -0.06 - browTension * 0.16;
  if (rig.face.linenBrowOverlay) {
    rig.face.linenBrowOverlay.position.y = 0.23 - browTension * 0.01;
    rig.face.linenBrowOverlay.rotation.z = 0.12 + browTension * 0.065;
  }

  const chalkStrokeX = Math.sin(t * 2.8) * 0.07 + Math.sin(t * 6.3) * 0.025;
  const chalkStrokeY = Math.cos(t * 1.9) * 0.05;
  const radioTremor = Math.sin(t * 15.0) * 0.008 + Math.cos(t * 21.0) * 0.005;
  const stride = Math.sin(walkPhase) * 0.36 * walkAmt;

  const idleW = Math.max(0, 1 - wWrite - wPause - wWatch - wTurnDoor - wBalcony - wRadio);
  const rShX =
    (-1.26 + chalkStrokeY) * wWrite +
    -1.12 * wPause +
    -0.78 * wWatch +
    -1.02 * wTurnDoor +
    -0.68 * wBalcony +
    (-1.08 + radioTremor) * wRadio +
    (-0.08 - stride * 0.42) * idleW;
  const rShZ = -0.14 * wWrite - 0.1 * wPause + 0.18 * wWatch - 0.12 * wTurnDoor - 0.08 * wBalcony - 0.05 * wRadio;
  const rShY = (0.28 + chalkStrokeX) * wWrite + 0.18 * wWatch + 0.12 * wRadio;

  rig.rShoulder.position.set(-1.32, 0.98 - 0.045 + b * 0.018, 0.03);
  rig.rShoulder.rotation.set(rShX, rShY, rShZ);
  rig.rElbow.rotation.set(
    -0.46 * wWrite - 0.42 * wPause - 0.72 * wWatch - 0.34 * wTurnDoor - 0.56 * wBalcony - 0.44 * wRadio - 0.12 * walkAmt,
    0,
    wTurnDoor * -0.45 + wWrite * 0.18
  );
  rig.rHand.pivot.rotation.set(
    0.18 * wWrite + 0.1 * wRadio + band(t, 25.4, 25.6, 25.7, 25.9) * -0.35,
    0,
    0
  );
  rig.rHand.fingers.rotation.x = 0.25 + 0.38 * wWrite - 0.18 * wRadio;

  const lShX =
    -0.18 * wWrite - 0.14 * wPause - 0.88 * wWatch - 0.86 * wTurnDoor - 0.68 * wBalcony - 0.55 * wRadio + stride * 0.42 * idleW;
  rig.lShoulder.position.set(1.32, 0.98 - 0.048 + b * 0.018, 0.03);
  rig.lShoulder.rotation.set(lShX, -0.14 * wWatch, 0.08 + 0.12 * wWatch);
  rig.lElbow.rotation.set(
    -0.32 * wWrite - 0.85 * wWatch - 0.35 * wTurnDoor - 0.56 * wBalcony - 0.62 * wRadio - 0.12 * walkAmt,
    0,
    0.15 * wWatch
  );
  rig.lHand.pivot.rotation.set(-0.28 * wWatch + 0.12 * wRadio, 0, 0);
  rig.lHand.fingers.rotation.x = 0.32 + 0.32 * wWatch;

  rig.chalkStub.visible = t < 23.8;
  rig.pocketWatch.visible = wWatch > 0.08;
  const lidOpen = band(t, 25.45, 25.6, 27.6, 27.85);
  rig.watchLidPivot.rotation.x = -lidOpen * 1.85;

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

  const silkWind = 0.05 + wBalcony * 0.38 * Math.max(0.2, state.windFactor) + walkAmt * 0.24;
  for (let i = 0; i < rig.silkSegs.length; i++) {
    const lag = i * 0.45;
    rig.silkSegs[i].rotation.set(
      0.16 + Math.sin(t * 2.1 - lag) * silkWind * 0.65 + (i === 0 ? -lShX * 0.35 : 0),
      0,
      0.12 + Math.cos(t * 1.7 - lag) * silkWind * 0.55
    );
  }
}

const BORIS_PATH: Waypoint[] = [
  { t: 0.0, x: -2.2, z: 2.3, face: -Math.PI * 0.58 },
  { t: 5.2, x: -3.92, z: 1.02, face: -Math.PI * 0.55 },
  { t: 7.4, x: -3.92, z: 1.02, face: -Math.PI * 0.55 },
  // Walk across open floor to workbench left corner
  { t: 9.8, x: 1.78, z: -2.85, face: Math.PI * 0.85 },
  { t: 16.4, x: 1.78, z: -2.85, face: Math.PI * 0.88 },
  { t: 20.4, x: 1.45, z: -2.95, face: Math.PI * 0.82 },
  // Step gently aside toward radio when Victor returns
  { t: 52.5, x: 1.45, z: -2.95, face: Math.PI * 0.68 },
  { t: 68.0, x: 1.45, z: -2.95, face: Math.PI * 0.62 },
];

export function applyBorisDay1Pose(rig: BorisDay1Rig, state: Day1BeatState): void {
  const t = state.time;

  const wSetKindling = band(t, 5.2, 6.2, 6.6, 7.6);
  const wSetMug = band(t, 9.6, 10.5, 10.8, 11.7);
  const wGlanceMask = band(t, 12.2, 13.0, 15.0, 16.0);
  const wApproachWindow = seg(t, 16.5, 20.5);
  const wSnowFreeze = seg(t, 21.8, 25.0);
  const wLookRadio = seg(t, 50.8, 54.0);

  const pos = samplePath(BORIS_PATH, t);
  const walkAmt = pos.walkAmt;
  const walkPhase = t * 4.1;
  const waddleZ = Math.sin(walkPhase) * 0.03 * walkAmt;
  const bob = Math.abs(Math.sin(walkPhase)) * 0.045 * walkAmt;

  rig.root.position.set(pos.x, 0, pos.z);
  rig.root.rotation.set(0, pos.heading, 0);
  rig.bodyPivot.position.set(0, 2.2 + bob / rig.scaleFactor, 0);

  const freezeStop = band(t, 22.0, 22.4, 23.4, 24.4);
  const bRate = lerp(0.35, 0.24, seg(t, 3.0, 12.0));
  const b = breathWave(t * bRate) * (1 - freezeStop * 0.85);

  const bend = Math.max(wSetKindling * 0.34, wSetMug * 0.22);
  const recoil = band(t, 22.2, 23.2, 26.0, 28.0) * -0.06;
  rig.torso.rotation.set(0.11 + bend + recoil, wGlanceMask * -0.18 + wLookRadio * 0.16, waddleZ);
  rig.torso.scale.set(1 + b * 0.018, 1 + b * 0.01, 1 + b * 0.026);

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

  const carryMug = state.mugPlaced ? 0 : 1;
  rig.rShoulder.position.set(-1.48, 0.96 - 0.04 + b * 0.02, 0.02);
  rig.rShoulder.rotation.set(carryMug * -0.62 + wSetMug * -0.82 + wApproachWindow * -0.1, 0, -0.08);
  rig.rElbow.rotation.set(carryMug * -0.95 + wSetMug * -0.42 - 0.15, 0, 0);
  rig.rHand.pivot.rotation.set(carryMug * 1.48, 0, 0);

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
