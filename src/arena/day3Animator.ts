import { clamp, lerp, smooth } from './animator';
import type { Seq3CastRig } from './day3Rigs';
import type { Day3Location } from './day3World';
import { computeLipShape, type LipShape } from './lipSync';

export interface Day3BeatState {
  progress: number;
  time: number;
  location: Day3Location;
  modeBlend: number;
  beatLabel: string;
  speaker: string;
  subtitle: string;
  strandDrift: number;
  portalOpen: number;
  snowSpeed: number;
  exposure: number;
  showKeycardInHand: boolean;
  showStandaloneKeycard: boolean;
  showLogs: boolean;
  showLoki: boolean;
  showSteve: boolean;
  showPeggy: boolean;
  lokiShadowTop: number;
  lokiEyeGlow: number;
  lokiLip: LipShape;
  steveLip: LipShape;
  peggyLip: LipShape;
  camPos: [number, number, number];
  camTarget: [number, number, number];
  camFov: number;
}

/** Full Sequence 3 (Scenes 17–23): "The End of Time & The Quiet Porch" (~112s breathing feature pacing) */
export const DAY3_DURATION = 112;

interface SpokenLine {
  speaker: 'LOKI' | 'STEVE' | 'PEGGY';
  t0: number;
  t1: number;
  text: string;
}

const LINES: SpokenLine[] = [
  // Scene 17 — Yggdrasil Root-Throne
  { speaker: 'LOKI', t0: 8.2, t1: 12.6, text: 'Not that one. Not yet. Just… breathe.' },
  // Scene 18 — Root-Throne Balcony
  { speaker: 'LOKI', t0: 21.8, t1: 27.0, text: 'Forgive me, Captain. You already gave them everything.' },
  // Scene 19 — Rural Cabin & Porch (Dusk)
  { speaker: 'STEVE', t0: 36.2, t1: 39.2, text: 'Kettle’s singing, Peg.' },
  { speaker: 'PEGGY', t0: 40.0, t1: 43.8, text: 'Leave the door unlocked, darling. Two minutes.' },
  // Scene 20 — Porch Edge
  { speaker: 'STEVE', t0: 49.0, t1: 52.0, text: 'You’re a long way from New York.' },
  { speaker: 'LOKI', t0: 52.8, t1: 56.6, text: 'And you’re a long way from the war you thought you finished.' },
  { speaker: 'STEVE', t0: 57.6, t1: 62.2, text: 'My wife is inside. Say it out here. And keep your voice down.' },
  { speaker: 'LOKI', t0: 63.0, t1: 66.8, text: 'I didn’t come to fight you, Steve Rogers. Not tonight.' },
  // Scene 21 — TVA Keycard (Porch Steps)
  { speaker: 'LOKI', t0: 69.2, t1: 74.0, text: 'A loose branch. A debt the old ledger forgot to collect.' },
  { speaker: 'STEVE', t0: 74.8, t1: 78.6, text: 'We stayed quiet. I didn’t take a thing that wasn’t mine to live.' },
  { speaker: 'LOKI', t0: 79.4, t1: 85.2, text: 'Before dawn, a sweep clears this valley. Earth-828 is the one blind spot left.' },
  { speaker: 'STEVE', t0: 87.2, t1: 89.8, text: 'If you’re lying to me…' },
  { speaker: 'LOKI', t0: 90.4, t1: 93.6, text: 'Then you’ll know where to find me when the sky breaks.' },
  // Scene 22 — Doorway Goodbye
  { speaker: 'STEVE', t0: 96.4, t1: 99.6, text: 'I’ll be back before the wood runs out.' },
  // Scene 23 — Loki Alone in the Pines
  { speaker: 'LOKI', t0: 103.4, t1: 107.2, text: 'There was never a sweep, Captain. I run the ledger.' },
  { speaker: 'LOKI', t0: 107.6, t1: 111.4, text: 'She was always safe. I just needed a man Doom couldn’t erase.' },
];

const SILENT: LipShape = { jawOpen: 0, lipSpread: 0, lipRound: 0, lipPress: 0 };

function seg(t: number, a: number, b: number): number {
  return smooth(clamp((t - a) / Math.max(0.001, b - a), 0, 1));
}

function breathWave(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.38) return smooth(p / 0.38);
  if (p < 0.46) return 1.0;
  return 1.0 - smooth((p - 0.46) / 0.54);
}

function blinkAmount(t: number, seedOffset: number): number {
  const period = 4.35;
  const cycle = Math.floor((t + seedOffset) / period);
  const jitter = (((Math.sin(cycle * 12.9898) * 43758.5453) % 1) + 1) % 1;
  const local = (t + seedOffset) % period;
  const blinkStart = 0.65 + jitter * 1.9;
  const dt = local - blinkStart;
  if (dt < 0 || dt > 0.22) return 0;
  if (dt < 0.06) return smooth(dt / 0.06);
  return 1 - smooth((dt - 0.06) / 0.16);
}

function lerpAngle(a: number, b: number, f: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * f;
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
 * Anchors from AI Studio's day3World.ts:
 * - throneSpot: (0.0, 0.0, 1.35) (backrest at +z, faces -z)
 * - yggBalconySpot: (0.0, 0.0, -3.55) (faces -z toward glowing threads)
 * - porchSpot: (-0.35, 0.0, 0.72) (deck y=0)
 * - porchStepsSpot: (0.0, -0.32, 2.55)
 * - windowSpot: (-2.05, 1.38, -1.24)
 * - pineEdgeSpot: (1.95, -0.58, 3.65)
 * - doorwaySpot: (0.65, 0.0, -1.16)
 * - portalSpot: (3.35, -0.58, 4.95)
 * - firewoodRack: (2.85, 0.0, -0.68), rockingChair: (-2.45, 0.0, 0.58)
 * Standing eye level for 0.42 scale rig: y_ground + 2.04m!
 */
const SHOTS: ShotDef[] = [
  // 17a: Grand low-angle Yggdrasil Tree Wide — winged golden halo framing tiny lonely Loki cleanly!
  {
    t0: 0.0, t1: 5.0,
    pos: [[-3.4, 1.35, -4.8], [-1.8, 1.52, -3.2]],
    target: [[0.0, 2.05, 1.4], [0.0, 1.72, 1.25]],
    fov0: 50, fov1: 44, drift: 0.0,
  },
  // 17b: Dramatic Shadow-Eyes Close-Up (inspired by ref frame 00:00:07.4 — luminous emerald-gold eyes!)
  {
    t0: 5.0, t1: 8.2,
    pos: [[0.14, 1.68, 0.25], [0.06, 1.68, 0.42]],
    target: [[0.0, 1.68, 1.25], [0.0, 1.68, 1.25]],
    fov0: 36, fov1: 32, drift: 0.005,
  },
  // 17c: Clean Hero Throne Speaking Shot — spiky raven hair, expressive anime eyes & smooth 2D lip-sync!
  {
    t0: 8.2, t1: 14.5,
    pos: [[0.28, 1.74, -0.35], [0.16, 1.70, -0.08]],
    target: [[0.0, 1.62, 1.25], [0.0, 1.64, 1.25]],
    fov0: 42, fov1: 38, drift: 0.007,
  },
  // 18a: Macro insert on braided Earth-828 blue strand vs cold iron thread nudging closer
  {
    t0: 14.5, t1: 20.6,
    pos: [[1.35, 2.65, -2.55], [0.75, 2.55, -2.95]],
    target: [[0.0, 2.45, -4.55], [0.0, 2.42, -4.85]],
    fov0: 44, fov1: 38, drift: 0.006,
  },
  // 18b: Front-3/4 Loki at Yggdrasil balcony facing -z (full face & weary eyes visible)
  {
    t0: 20.6, t1: 29.0,
    pos: [[1.12, 2.02, -5.35], [0.85, 2.00, -5.05]],
    target: [[0.0, 1.92, -3.55], [0.0, 1.92, -3.55]],
    fov0: 46, fov1: 41, drift: 0.008,
  },
  // 19a: Emotional whiplash — wide peaceful cabin in dusk twilight, downward snow & warm porch glow
  {
    t0: 29.0, t1: 35.0,
    pos: [[-5.2, 2.35, 8.8], [-3.2, 2.05, 7.2]],
    target: [[0.0, 1.45, 0.2], [0.05, 1.42, 0.1]],
    fov0: 46, fov1: 42, drift: 0.0,
  },
  // 19b: Warm porch front-3/4 — Steve sets down firewood & smiles warmly toward Peggy's window
  {
    t0: 35.0, t1: 44.6,
    pos: [[2.45, 1.88, 1.55], [2.15, 1.86, 1.35]],
    target: [[1.15, 1.72, 0.25], [1.05, 1.74, 0.3]],
    fov0: 48, fov1: 44, drift: 0.008,
  },
  // 20a: Low reveal — Loki stepping quietly out from the pines outside warm porchlight
  {
    t0: 44.6, t1: 48.6,
    pos: [[0.55, 1.38, 6.2], [0.75, 1.42, 5.6]],
    target: [[1.95, 1.38, 3.65], [1.95, 1.38, 3.65]],
    fov0: 44, fov1: 40, drift: 0.006,
  },
  // 20b: Opposing-will side two-shot — warm porch Steve vs cold blue snow Loki
  {
    t0: 48.6, t1: 67.4,
    pos: [[-2.05, 1.72, 4.95], [-1.75, 1.70, 4.45]],
    target: [[0.92, 1.45, 2.95], [0.92, 1.45, 2.95]],
    fov0: 48, fov1: 44, drift: 0.007,
  },
  // 21a: Front-3/4 Loki on cold pine edge offering the weathered lie
  {
    t0: 67.4, t1: 74.6,
    pos: [[0.55, 1.56, 2.25], [0.68, 1.54, 2.42]],
    target: [[1.95, 1.40, 3.65], [1.95, 1.40, 3.65]],
    fov0: 42, fov1: 38, drift: 0.007,
  },
  // 21b: Front-3/4 Steve on porch steps catching warm tungsten & cold dusk
  {
    t0: 74.6, t1: 85.8,
    pos: [[1.45, 1.88, 3.85], [1.22, 1.86, 3.68]],
    target: [[-0.08, 1.62, 2.25], [-0.08, 1.62, 2.25]],
    fov0: 42, fov1: 38, drift: 0.007,
  },
  // 21c: Macro close-up directly onto Loki's outstretched palm holding the golden brass TVA keycard!
  {
    t0: 85.8, t1: 94.2,
    pos: [[0.52, 1.48, 2.55], [0.72, 1.44, 2.75]],
    target: [[1.62, 1.16, 3.35], [1.66, 1.16, 3.38]],
    fov0: 40, fov1: 36, drift: 0.006,
  },
  // 22a: Cleared right past Steve's shoulder so Peggy's warm face & brunette bob glow clearly in doorway!
  {
    t0: 94.2, t1: 99.8,
    pos: [[1.96, 1.82, 0.35], [1.82, 1.80, 0.18]],
    target: [[0.65, 1.66, -0.92], [0.65, 1.68, -0.92]],
    fov0: 44, fov1: 40, drift: 0.008,
  },
  // 22b: Golden-amber TVA Time Door 100% unobstructed from SE clearing (clear of pine at 1.85, 6.4!)
  {
    t0: 99.8, t1: 102.6,
    pos: [[4.35, 1.32, 8.15], [4.05, 1.26, 7.65]],
    target: [[3.15, 0.72, 4.95], [3.35, 0.72, 4.95]],
    fov0: 48, fov1: 44, drift: 0.006,
  },
  // 23: From porch looking OUT onto Loki's devastated face — warm cabin glow framing his confession!
  {
    t0: 102.6, t1: 112.0,
    pos: [[0.35, 1.56, 2.05], [0.15, 1.68, 1.75]],
    target: [[1.95, 1.38, 3.65], [1.95, 1.36, 3.65]],
    fov0: 42, fov1: 46, drift: 0.006,
  },
];

function evalPath(pts: [number, number, number][], u: number): [number, number, number] {
  if (pts.length === 1) return pts[0];
  const s = clamp(u, 0, 1) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(s));
  const f = smooth(s - i);
  return [
    lerp(pts[i][0], pts[i + 1][0], f),
    lerp(pts[i][1], pts[i + 1][1], f),
    lerp(pts[i][2], pts[i + 1][2], f),
  ];
}

function sampleCam(t: number): { pos: [number, number, number]; target: [number, number, number]; fov: number } {
  const shot = SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
  const u = clamp((t - shot.t0) / Math.max(0.01, shot.t1 - shot.t0), 0, 1);
  const pos = evalPath(shot.pos, u);
  const target = evalPath(shot.target, u);
  const dx = Math.sin(t * 0.72) * shot.drift;
  const dy = Math.cos(t * 0.56) * shot.drift * 0.7;
  return {
    pos: [pos[0] + dx, pos[1] + dy, pos[2]],
    target,
    fov: lerp(shot.fov0, shot.fov1, u),
  };
}

function beatLabelFor(t: number): string {
  if (t < 14.5) return 'Scene 17 · Ten Thousand Fragile Glasses';
  if (t < 29.0) return 'Scene 18 · The Thread He Cannot Save';
  if (t < 44.6) return 'Scene 19 · The House Where Snow Falls Right';
  if (t < 67.4) return 'Scene 20 · The Knock That Never Comes';
  if (t < 94.2) return 'Scene 21 · The TVA Keycard';
  if (t < 102.6) return 'Scene 22 · One Last Look Through the Glass';
  return 'Scene 23 · The Price of Being the Warden';
}

export function computeDay3State(rawT: number): Day3BeatState {
  const t = clamp(rawT, 0, DAY3_DURATION);
  const location: Day3Location = t < 29.0 ? 'yggdrasil' : 'porch';
  const modeBlend = location === 'porch' ? 1 : 0;

  let speaker = '';
  let subtitle = '';
  let lokiLip: LipShape = SILENT;
  let steveLip: LipShape = SILENT;
  let peggyLip: LipShape = SILENT;

  for (const line of LINES) {
    if (t >= line.t0 && t <= line.t1) {
      speaker = line.speaker === 'PEGGY' ? 'PEGGY (O.S.)' : line.speaker;
      subtitle = line.text;
      const shape = computeLipShape(t, line.t0, line.t1, line.text);
      if (line.speaker === 'LOKI') lokiLip = shape;
      else if (line.speaker === 'STEVE') steveLip = shape;
      else peggyLip = shape;
      break;
    }
  }

  // Threads visibly nudge closer during Scene 18
  const strandDrift = location === 'yggdrasil' ? seg(t, 14.5, 24.5) * 0.85 : 0;

  // Golden-amber TVA doorway opens quietly after Scene 21, folds shut after Steve crosses in Scene 22
  const portalOpen = t >= 94.0 && t <= 103.8
    ? seg(t, 94.2, 96.4) * (1 - seg(t, 102.2, 103.6))
    : 0;

  const cam = sampleCam(t);
  const lokiShadowTop = t >= 4.8 && t <= 8.4 ? seg(t, 4.8, 5.5) * (1 - seg(t, 7.6, 8.4)) * 0.78 : t >= 102.6 ? seg(t, 102.6, 105.5) * 0.32 : 0.06;
  const lokiEyeGlow = t >= 4.8 && t <= 8.8 ? seg(t, 4.8, 5.5) * (1 - seg(t, 8.0, 8.8)) * 0.92 : location === 'yggdrasil' ? 0.35 : 0.12;
  return {
    progress: t / DAY3_DURATION,
    time: t,
    location,
    modeBlend,
    beatLabel: beatLabelFor(t),
    speaker,
    subtitle,
    strandDrift,
    portalOpen,
    snowSpeed: 1.0,
    exposure: location === 'yggdrasil' ? 1.08 : 1.04,
    showKeycardInHand: t >= 68.2 && t <= 93.8,
    showStandaloneKeycard: t < 68.2,
    showLogs: t >= 29.0 && t < 38.2,
    showLoki: t < 111.8,
    showSteve: t >= 29.0 && t < 102.2,
    showPeggy: t >= 94.2 && t <= 99.8,
    lokiShadowTop,
    lokiEyeGlow,
    lokiLip,
    steveLip,
    peggyLip,
    camPos: cam.pos,
    camTarget: cam.target,
    camFov: cam.fov,
  };
}

function resetLimbs(rig: Seq3CastRig) {
  rig.bodyPivot.position.set(0, 2.22, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.neckPivot.rotation.set(0, 0, 0);
  rig.headPivot.rotation.set(0, 0, 0);
  rig.rShoulder.rotation.set(0, 0, -0.05);
  rig.rElbow.rotation.set(-0.08, 0, 0);
  rig.lShoulder.rotation.set(0, 0, 0.05);
  rig.lElbow.rotation.set(-0.08, 0, 0);
  rig.rHip.rotation.set(0, 0, 0);
  rig.rKnee.rotation.set(0, 0, 0);
  rig.lHip.rotation.set(0, 0, 0);
  rig.lKnee.rotation.set(0, 0, 0);
}

function applyBlinkAndBreath(rig: Seq3CastRig, t: number, seed: number, breathSpeed = 0.24) {
  const b = breathWave(t * breathSpeed + seed);
  rig.torso.rotation.x += b * 0.024;
  const bl = blinkAmount(t, seed);
  const lidY = 0.068 - bl * 0.062;
  const lidSY = 0.7 + bl * 1.15;
  rig.face.rUpperLid.position.y = lidY;
  rig.face.lUpperLid.position.y = lidY;
  rig.face.rUpperLid.scale.y = lidSY;
  rig.face.lUpperLid.scale.y = lidSY;
}

export function applyDay3CastPoses(
  cast: { loki: Seq3CastRig; steve: Seq3CastRig; peggy: Seq3CastRig },
  beat: Day3BeatState
) {
  const t = beat.time;
  const { loki, steve, peggy } = cast;

  // --- LOKI (God of Stories / TVA Warden) ---
  loki.root.visible = beat.showLoki;
  resetLimbs(loki);
  if (loki.keycardProp) loki.keycardProp.visible = beat.showKeycardInHand;

  if (beat.location === 'yggdrasil') {
    if (t < 14.5) {
      // Scene 17: Seated exhausted on obsidian root throne facing -z
      loki.root.position.set(0.0, 0.0, 1.25);
      loki.root.rotation.y = Math.PI;
      loki.bodyPivot.position.y = 1.62;
      loki.rHip.rotation.x = -1.42;
      loki.lHip.rotation.x = -1.42;
      loki.rKnee.rotation.x = 1.48;
      loki.lKnee.rotation.x = 1.48;
      loki.torso.rotation.x = 0.14;
      loki.headPivot.rotation.set(0.12, Math.sin(t * 0.45) * 0.08, 0);
      loki.rShoulder.rotation.set(-0.55, 0, -0.1);
      loki.rElbow.rotation.set(-0.45, 0, 0);
      loki.lShoulder.rotation.set(-0.52, 0, 0.1);
      loki.lElbow.rotation.set(-0.42, 0, 0);
    } else {
      // Scene 18: Standing at Yggdrasil balcony facing -z across glowing threads
      const walk = seg(t, 14.5, 19.0);
      loki.root.position.set(0.0, 0.0, lerp(1.0, -3.55, walk));
      loki.root.rotation.y = Math.PI;
      loki.headPivot.rotation.set(0.06, Math.sin(t * 0.38) * 0.12, 0);
      // Quietly testing the frayed iron thread
      const reach = seg(t, 17.5, 22.0) * (1 - seg(t, 25.0, 28.0));
      loki.rShoulder.rotation.set(-0.2 - reach * 0.85, 0, -0.06);
      loki.rElbow.rotation.set(-0.15 - reach * 0.25, 0, 0);
    }
    loki.cloakFlaps.forEach((f, i) => {
      f.rotation.x = (i === 0 ? 0.05 : 0.02) + Math.sin(t * 0.9 + i) * 0.03;
    });
  } else {
    // Porch dusk (Scenes 20–23): Loki waits calmly just beyond warm porchlight
    const enter = seg(t, 44.6, 48.0);
    const lx = lerp(2.95, 1.95, enter);
    const lz = lerp(4.25, 3.65, enter);
    loki.root.position.set(lx, -0.58, lz);
    // Face Steve on porch steps smoothly
    const targetRot = Math.atan2(-0.08 - lx, 2.25 - lz);
    loki.root.rotation.y = lerpAngle(Math.PI, targetRot, enter);
    loki.headPivot.rotation.set(-0.04, 0, 0);

    // Subtle open-hand keycard presentation held clearly through Scene 21
    const offer = seg(t, 68.0, 71.0) * (1 - seg(t, 92.8, 94.2));
    loki.rShoulder.rotation.set(-0.1 - offer * 0.96, 0, -0.08);
    loki.rElbow.rotation.set(-0.12 - offer * 0.22, 0, 0);
    loki.lShoulder.rotation.set(-0.05, 0, 0.14);

    // Scene 23: weight of the lie — head bows downward quietly
    const grief = seg(t, 102.6, 107.2);
    loki.torso.rotation.x += grief * 0.16;
    loki.headPivot.rotation.x += grief * 0.24;

    if (t < 44.6) loki.root.visible = false;
    loki.cloakFlaps.forEach((f, i) => {
      f.rotation.x = (i === 0 ? 0.06 : 0.02) + Math.sin(t * 1.1 + i * 0.7) * 0.04;
    });
  }
  applyBlinkAndBreath(loki, t, 0.4, 0.21);

  // --- STEVE ROGERS (Peaceful civilian on warm porch) ---
  steve.root.visible = beat.showSteve;
  resetLimbs(steve);
  if (steve.logsProp) steve.logsProp.visible = beat.showLogs;

  if (beat.showSteve) {
    if (t < 38.2) {
      // Scene 19a: steps out door carrying split oak firewood across toward rack
      const u = seg(t, 31.0, 36.8);
      const sx = lerp(0.65, 2.05, u);
      const sz = lerp(-0.55, 0.05, u);
      steve.root.position.set(sx, 0.0, sz);
      steve.root.rotation.y = lerpAngle(0.0, 0.85, u);
      steve.rShoulder.rotation.set(-0.75, 0, -0.1);
      steve.rElbow.rotation.set(-0.65, 0, 0);
      steve.lShoulder.rotation.set(-0.75, 0, 0.1);
      steve.lElbow.rotation.set(-0.65, 0, 0);
    } else if (t < 48.0) {
      // Turns calmly toward Peggy's warm glowing window
      steve.root.position.set(1.25, 0.0, 0.45);
      steve.root.rotation.y = -0.65;
      steve.headPivot.rotation.set(-0.04, -0.22, 0);
    } else if (t < 94.2) {
      // Scenes 20–21: steps down onto porch step, facing Loki defensively without shield
      const stepDown = seg(t, 48.6, 51.4);
      const sx = lerp(1.0, -0.08, stepDown);
      const sz = lerp(0.55, 2.25, stepDown);
      const sy = lerp(0.0, -0.32, stepDown);
      steve.root.position.set(sx, sy, sz);
      steve.root.rotation.y = Math.atan2(1.95 - sx, 3.65 - sz);
      // Reaches cautiously for the brass keycard at end of Scene 21
      const take = seg(t, 85.8, 88.2) * (1 - seg(t, 92.2, 94.0));
      steve.rShoulder.rotation.set(-0.1 - take * 0.72, 0, -0.08);
      steve.rElbow.rotation.set(-0.12 - take * 0.18, 0, 0);
    } else if (t < 99.8) {
      // Scene 22a: pauses at porch doorway watching Peggy gently inside
      steve.root.position.set(0.65, 0.0, -0.35);
      steve.root.rotation.y = Math.PI;
      steve.headPivot.rotation.set(0.04, 0, 0);
    } else {
      // Scene 22b: walks calmly toward golden-amber TVA doorway and crosses through
      const walk = seg(t, 99.8, 102.0);
      const sx = lerp(1.65, 3.35, walk);
      const sz = lerp(2.85, 4.95, walk);
      steve.root.position.set(sx, -0.58, sz);
      steve.root.rotation.y = Math.atan2(3.35 - sx, 4.95 - sz);
      const stride = Math.sin(t * 5.2) * 0.34;
      steve.rHip.rotation.x = stride;
      steve.lHip.rotation.x = -stride;
      steve.rShoulder.rotation.x = -stride * 0.45;
      steve.lShoulder.rotation.x = stride * 0.45;
    }
    applyBlinkAndBreath(steve, t, 1.8, 0.25);
  }

  // --- PEGGY CARTER (Warm glimpse in doorway during Scene 22a) ---
  peggy.root.visible = beat.showPeggy;
  resetLimbs(peggy);
  if (beat.showPeggy) {
    peggy.root.position.set(0.65, 0.0, -0.92);
    peggy.root.rotation.y = 0.0;
    peggy.headPivot.rotation.set(0.06, Math.sin(t * 0.6) * 0.08, 0);
    applyBlinkAndBreath(peggy, t, 3.1, 0.22);
  }
}
