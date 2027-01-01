import * as THREE from 'three';
import { clamp, lerp, smooth } from './animator';
import { applyFaceLipSync } from './day1Rigs';
import type { DramaCastRig } from './day2Rigs';
import { computeLipShape, type LipShape } from './lipSync';

export interface Day2BeatState {
  progress: number;
  time: number;
  beatLabel: string;
  speaker: string;
  subtitle: string;
  seamReveal: number;
  radioActive: number;
  shadowAnomaly: number;
  collapseAmt: number;
  drawerOpen: number;
  exposure: number;
  reedLip: LipShape;
  sueLip: LipShape;
  benLip: LipShape;
  johnnyLip: LipShape;
  franklinLip: LipShape;
  camPos: [number, number, number];
  camTarget: [number, number, number];
  camFov: number;
}

/** Full Sequence 2 (Scenes 9–16): Earth-828 — "The House That Already Won" */
export const DAY2_DURATION = 78;

interface SpokenLine {
  speaker: 'REED' | 'SUE' | 'BEN' | 'JOHNNY' | 'FRANKLIN';
  t0: number;
  t1: number;
  text: string;
}

const LINES: SpokenLine[] = [
  { speaker: 'REED', t0: 8.2, t1: 12.6, text: 'Victor? It’s Reed. If you can hear the carrier tone… answer me.' },
  { speaker: 'SUE', t0: 15.8, t1: 20.6, text: 'The birds outside stopped singing at noon. You know what you didn’t write on that board.' },
  { speaker: 'REED', t0: 21.2, t1: 25.0, text: 'It’s just atmospheric drift, Sue. Give me until tonight.' },
  { speaker: 'BEN', t0: 28.0, t1: 31.6, text: 'Easy, kid — steady hands. Too tall and gravity wins.' },
  { speaker: 'JOHNNY', t0: 32.0, t1: 35.6, text: 'Relax, Ben, the kid builds straighter than Reed’s parking math.' },
  { speaker: 'FRANKLIN', t0: 36.2, t1: 38.6, text: 'Look, Uncle Ben! Two houses!' },
  { speaker: 'BEN', t0: 45.2, t1: 48.0, text: '…Funny quiet out there today, huh, Flame-On?' },
  { speaker: 'JOHNNY', t0: 48.6, t1: 51.8, text: 'Yeah. My engines never stall like that.' },
  { speaker: 'SUE', t0: 54.0, t1: 57.6, text: 'Franklin… stay right here with me for a minute.' },
  { speaker: 'FRANKLIN', t0: 69.8, t1: 74.2, text: 'Mom, I drew the clouds. The other house is upside down.' },
];

const SILENT: LipShape = { jawOpen: 0, lipSpread: 0, lipRound: 0, lipPress: 0 };

function seg(t: number, a: number, b: number): number {
  return smooth(clamp((t - a) / Math.max(0.001, b - a), 0, 1));
}

function band(t: number, a: number, b: number, c: number, d: number): number {
  return seg(t, a, b) * (1 - seg(t, c, d));
}

function breathWave(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.38) return smooth(p / 0.38);
  if (p < 0.46) return 1.0;
  return 1.0 - smooth((p - 0.46) / 0.54);
}

function blinkAmount(t: number, seedOffset: number): number {
  const period = 4.25;
  const cycle = Math.floor((t + seedOffset) / period);
  const jitter = (((Math.sin(cycle * 12.9898) * 43758.5453) % 1) + 1) % 1;
  const local = (t + seedOffset) % period;
  const blinkStart = 0.65 + jitter * 1.9;
  const dt = local - blinkStart;
  if (dt < 0 || dt > 0.22) return 0;
  if (dt < 0.06) return smooth(dt / 0.06);
  return 1 - smooth((dt - 0.06) / 0.16);
}

interface ShotDef {
  t0: number;
  t1: number;
  pos: [number, number, number][];
  target: [number, number, number][];
  fov0: number;
  fov1: number;
  drift: number;
}

/**
 * Exact anchor coordinates from AI Studio's day2World.ts:
 * - reedDeskSpot: (3.95, 0.76, -2.95)
 * - twinRadioSpot: (-4.95, 0.72, -1.65)
 * - drawerSpot: (4.61, 0.62, -2.51)
 * - rugBlocksSpot: (-2.1, 0.024, -1.25)
 * - sueWindowSpot: (-1.1, 0.0, -3.65)
 * - franklinBedSpot: (-2.55, 0.54, 3.65)
 * - kitchenDoorSpot: (1.65, 0.0, 2.65)
 * - windowShadowPivot: (-1.95, 0.028, -4.42)
 */
const SHOTS: ShotDef[] = [
  // Scene 9: Optimistic retro-blue skyline & gliding monorail
  {
    t0: 0.0, t1: 6.5,
    pos: [[8.8, 6.2, -14.5], [4.2, 4.4, -11.5], [0.6, 3.2, -9.8]],
    target: [[0.0, 2.8, -28.0], [0.0, 2.2, -20.0]],
    fov0: 46, fov1: 42, drift: 0.0,
  },
  // Scene 10: Front-3/4 Reed Richards facing the TWIN copper shortwave radio (full face, silver wings, glasses & "4"!)
  {
    t0: 6.5, t1: 14.0,
    pos: [[-4.72, 1.74, -0.52], [-4.56, 1.72, -0.78]],
    target: [[-3.38, 1.62, -1.85], [-3.32, 1.64, -1.85]],
    fov0: 52, fov1: 48, drift: 0.008,
  },
  // Scene 11: Clean front-side two-shot — Reed & Sue side-by-side (zero overlap, both faces visible!)
  {
    t0: 14.0, t1: 26.0,
    pos: [[3.25, 1.66, -3.95], [3.15, 1.64, -3.75]],
    target: [[3.15, 1.52, -1.85], [3.18, 1.52, -1.85]],
    fov0: 52, fov1: 46, drift: 0.008,
  },
  // Scene 12a: Warm sunlit living room — Ben's rocky face + "4", Franklin's round kid face & Johnny (clear above table rim!)
  {
    t0: 26.0, t1: 37.5,
    pos: [[-0.08, 1.82, 1.92], [-0.45, 1.72, 1.52]],
    target: [[-1.85, 1.24, -0.95], [-1.92, 1.18, -1.05]],
    fov0: 54, fov1: 50, drift: 0.008,
  },
  // Scene 12b: RAJAMOULI DRAMATIC IRONY — sunlit north window shadow bending backward on floor!
  {
    t0: 37.5, t1: 43.0,
    pos: [[-0.35, 2.65, -0.45], [-0.55, 2.35, -0.95]],
    target: [[-1.95, 0.05, -2.75], [-1.95, 0.05, -3.1]],
    fov0: 46, fov1: 42, drift: 0.0,
  },
  // Scene 13: Clean front-3/4 Johnny & Ben uneasy beat (Johnny's expression turns serious!)
  {
    t0: 43.0, t1: 52.5,
    pos: [[-1.75, 1.68, -2.55], [-1.45, 1.66, -2.25]],
    target: [[-0.75, 1.56, -1.05], [-0.65, 1.56, -1.1]],
    fov0: 48, fov1: 42, drift: 0.008,
  },
  // Scene 14: Sue sees the faint noon hairline black crack across bright retro-blue sky!
  {
    t0: 52.5, t1: 59.5,
    pos: [[-2.35, 1.72, -1.85], [-1.85, 1.78, -2.5]],
    target: [[-0.85, 2.85, -18.0], [-0.55, 3.85, -26.0]],
    fov0: 46, fov1: 50, drift: 0.005,
  },
  // Scene 15: TACTILE MACRO PAYOFF — Reed's sliding walnut drawer & sepia college photo with Victor
  {
    t0: 59.5, t1: 68.0,
    pos: [[4.55, 1.38, -1.35], [4.58, 1.24, -1.68]],
    target: [[4.61, 0.62, -2.46], [4.61, 0.61, -2.5]],
    fov0: 38, fov1: 30, drift: 0.004,
  },
  // Scene 16a: Unobstructed macro on Franklin's crayon drawing of two houses roof-to-roof
  {
    t0: 68.0, t1: 70.6,
    pos: [[-2.58, 1.32, 4.38], [-2.55, 1.2, 4.2]],
    target: [[-2.52, 0.56, 3.65], [-2.52, 0.55, 3.64]],
    fov0: 42, fov1: 35, drift: 0.004,
  },
  // Scene 16b: FRANKLIN'S FACE clear of bedside lamp! Innocent wide eyes & smooth speaking lips
  {
    t0: 70.6, t1: 78.0,
    pos: [[-1.65, 1.18, 3.35], [-1.78, 1.14, 3.22]],
    target: [[-2.55, 0.98, 2.85], [-2.55, 0.98, 2.85]],
    fov0: 44, fov1: 38, drift: 0.006,
  },
];

function evalCam(t: number): { pos: [number, number, number]; target: [number, number, number]; fov: number } {
  const s = SHOTS.find((sh) => t >= sh.t0 && t <= sh.t1) ?? SHOTS[SHOTS.length - 1];
  const u = smooth(clamp((t - s.t0) / Math.max(0.001, s.t1 - s.t0), 0, 1));
  const pPts = s.pos.map((p) => new THREE.Vector3(...p));
  const tPts = s.target.map((p) => new THREE.Vector3(...p));
  const p = pPts.length >= 3
    ? new THREE.CatmullRomCurve3(pPts, false, 'catmullrom', 0.4).getPoint(u)
    : pPts[0].clone().lerp(pPts[pPts.length - 1], u);
  const g = tPts.length >= 3
    ? new THREE.CatmullRomCurve3(tPts, false, 'catmullrom', 0.4).getPoint(u)
    : tPts[0].clone().lerp(tPts[tPts.length - 1], u);
  const bx = Math.sin(t * 0.8) * s.drift;
  const by = Math.sin(t * 1.1 + 0.5) * s.drift * 0.7;
  return { pos: [p.x + bx, p.y + by, p.z], target: [g.x + bx * 0.3, g.y + by * 0.3, g.z], fov: lerp(s.fov0, s.fov1, u) };
}

export function computeDay2State(rawTime: number): Day2BeatState {
  const t = clamp(rawTime, 0, DAY2_DURATION);

  const seamReveal = seg(t, 44.0, 58.5) * 0.9;
  const radioActive = band(t, 6.2, 8.0, 13.5, 16.0);
  const shadowAnomaly = band(t, 37.8, 39.4, 41.2, 42.6);
  const collapseAmt = seg(t, 36.6, 37.8);
  const drawerOpen = seg(t, 60.2, 62.6) * (1 - seg(t, 66.8, 67.9));
  const exposure = lerp(1.06, 0.99, seamReveal * 0.45);

  const line = LINES.find((l) => t >= l.t0 && t <= l.t1);
  const speaker = line?.speaker ?? '';
  const subtitle = line?.text ?? '';

  const lipFor = (sp: SpokenLine['speaker'], e: number) =>
    line?.speaker === sp ? computeLipShape(t, line.t0, line.t1, line.text, e) : SILENT;

  let beatLabel = 'Earth-828 — The House That Already Won';
  if (t < 6.5) beatLabel = 'Scene 9 — Sunlight on Mid-Century Glass';
  else if (t < 14.0) beatLabel = 'Scene 10 — The Twin Receiver';
  else if (t < 26.0) beatLabel = 'Scene 11 — The Blanket & The Tell';
  else if (t < 43.0) beatLabel = 'Scene 12 — Block Towers & Backward Shadows';
  else if (t < 52.5) beatLabel = 'Scene 14 — The Restless Brother';
  else if (t < 59.5) beatLabel = 'Scene 13 — First Glance at the Noon Seam';
  else if (t < 68.0) beatLabel = 'Scene 15 — What Reed Didn’t Put on the Board';
  else beatLabel = 'Scene 16 — A Child’s Drawing';

  const cam = evalCam(t);
  return {
    progress: t / DAY2_DURATION,
    time: t,
    beatLabel,
    speaker,
    subtitle,
    seamReveal,
    radioActive,
    shadowAnomaly,
    collapseAmt,
    drawerOpen,
    exposure,
    reedLip: lipFor('REED', 0.78),
    sueLip: lipFor('SUE', 0.8),
    benLip: lipFor('BEN', 0.9),
    johnnyLip: lipFor('JOHNNY', 0.88),
    franklinLip: lipFor('FRANKLIN', 0.92),
    camPos: cam.pos,
    camTarget: cam.target,
    camFov: cam.fov,
  };
}

function applyIdleBreath(rig: DramaCastRig, t: number, seed: number, lip: LipShape, leanX = 0.04, headX = 0, headY = 0) {
  const b = breathWave(t * (0.2 + (seed % 3) * 0.025) + seed);
  rig.torso.rotation.set(leanX, 0, 0);
  rig.torso.scale.set(1 + b * 0.014, 1 + b * 0.008, 1 + b * 0.02);
  rig.neckPivot.rotation.set(headX * 0.35, headY * 0.35, 0);
  rig.headPivot.rotation.set(headX * 0.65, headY * 0.65, 0);
  const bl = blinkAmount(t, seed * 1.7);
  rig.face.lUpperLid.scale.y = lerp(0.72, 1.85, bl);
  rig.face.rUpperLid.scale.y = lerp(0.72, 1.85, bl);
  applyFaceLipSync(rig.face, lip);
}

export function applyDay2CastPoses(
  cast: {
    reed: DramaCastRig;
    sue: DramaCastRig;
    ben: DramaCastRig;
    johnny: DramaCastRig;
    franklin: DramaCastRig;
  },
  state: Day2BeatState
): void {
  const t = state.time;

  // Reed stands near the twin radio (-4.95, 0.72, -1.65) in Scene 10, then beside desk, stepping left in Scene 15 so drawer macro is wide open!
  const reedAtDesk = seg(t, 13.5, 15.2);
  const reedStepLeft = seg(t, 58.8, 60.0);
  cast.reed.root.position.set(lerp(lerp(-3.25, 3.55, reedAtDesk), 2.95, reedStepLeft), 0, lerp(-1.85, -1.85, reedAtDesk));
  cast.reed.root.rotation.set(0, lerp(-Math.PI * 0.45, Math.PI * 0.86, reedAtDesk), 0);
  const reedHeadY = t >= 15.0 && t < 26.0 ? -0.38 : t >= 59.5 ? 0.16 : 0.08;
  const reedHeadX = t >= 59.5 ? 0.32 : t >= 6.5 && t < 14.0 ? 0.16 : 0.04;
  applyIdleBreath(cast.reed, t, 0.3, state.reedLip, t >= 59.5 ? 0.14 : 0.06, reedHeadX, reedHeadY);
  cast.reed.rShoulder.rotation.set(t >= 59.5 ? -0.82 : t >= 6.5 && t < 14.0 ? -0.68 : -0.18, 0.12, -0.06);
  cast.reed.rElbow.rotation.set(-0.45, 0, 0);

  // Sue: study doorway -> north window seam (-1.1, 0, -3.65) -> Franklin's bedside (-2.55, 0.54, 3.65)
  const sueToWindow = seg(t, 50.0, 52.8);
  const sueToBed = seg(t, 66.0, 68.8);
  cast.sue.root.position.set(
    lerp(lerp(2.75, -1.1, sueToWindow), -3.25, sueToBed),
    0,
    lerp(lerp(-1.95, -3.45, sueToWindow), 2.55, sueToBed)
  );
  cast.sue.root.rotation.set(0, lerp(lerp(Math.PI * 0.32, Math.PI, sueToWindow), 0.35, sueToBed), 0);
  applyIdleBreath(cast.sue, t, 1.1, state.sueLip, 0.04, t >= 53.0 && t < 59.5 ? -0.22 : 0.06, 0.05);
  cast.sue.lShoulder.rotation.set(-0.34, 0.14, 0.08);
  cast.sue.lElbow.rotation.set(-0.62, 0, 0);

  // Ben kneeling/leaning beside wooden block tower (-2.1, 0.024, -1.25)
  cast.ben.root.position.set(-2.45, 0, -0.55);
  cast.ben.root.rotation.set(0, Math.PI * 0.25, 0);
  applyIdleBreath(cast.ben, t, 2.1, state.benLip, 0.16, t >= 43.0 ? -0.04 : 0.24, t >= 43.0 ? 0.32 : 0.08);
  cast.ben.rShoulder.rotation.set(-0.55, 0, -0.1);
  cast.ben.rElbow.rotation.set(-0.42, 0, 0);

  // Johnny leaning relaxed by living-room/kitchen edge -> straightens uneasily
  cast.johnny.root.position.set(-0.35, 0, -1.35);
  cast.johnny.root.rotation.set(0, -Math.PI * 0.35, 0);
  applyIdleBreath(cast.johnny, t, 3.0, state.johnnyLip, t >= 44.0 ? 0.06 : 0.02, -0.02, t >= 44.0 ? -0.25 : 0.0);
  cast.johnny.rShoulder.rotation.set(-0.18, 0, -0.1);
  cast.johnny.lShoulder.rotation.set(-0.18, 0, 0.1);

  // Franklin beside wooden block tower facing warmly toward Ben/camera -> holding crayon drawing at nightstand (-2.55, 0.54, 3.65)
  const frBed = seg(t, 66.0, 68.2);
  cast.franklin.root.position.set(lerp(-1.55, -2.55, frBed), 0, lerp(-1.25, 2.85, frBed));
  cast.franklin.root.rotation.set(0, lerp(-0.22, 0.15, frBed), 0);
  applyIdleBreath(cast.franklin, t, 4.2, state.franklinLip, 0.06, frBed > 0.5 ? 0.12 : 0.02, 0.06);
  const laughLift = band(t, 36.2, 36.8, 38.4, 39.2);
  cast.franklin.rShoulder.rotation.set(-0.35 - laughLift * 0.9, 0, -0.08);
  cast.franklin.lShoulder.rotation.set(-0.3 - laughLift * 0.9, 0, 0.08);
}
