import type { HeroId } from './roster';

export interface HeroPose {
  y: number;
  z: number;
  leanX: number;
  leanZ: number;
  bodyY: number;
  headY: number;
  headX: number;
  rArmX: number;
  rArmZ: number;
  rElbowX: number;
  lArmX: number;
  lArmZ: number;
  lElbowX: number;
  rLegX: number;
  rKneeX: number;
  lLegX: number;
  lKneeX: number;
  capeX: number;
  waldoOpen: number;
  armStretch: number; // Mister Fantastic elastic extension
  sizeMult: number; // Ant-Man dynamic shrink/giant factor
  visibility: number; // Invisible Woman phase cloak opacity
  weaponSpin: number;
  auraIntensity: number;
  dynPos: [number, number, number];
  dynPower: number;
}

export const clamp = (x: number, a = 0, b = 1): number =>
  Math.max(a, Math.min(b, x));

export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;

export const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

export const easeOut = (t: number): number =>
  1 - Math.pow(1 - clamp(t), 3);

export const easeIn = (t: number): number =>
  Math.pow(clamp(t), 3);

export const easeOutBack = (t: number): number => {
  const x = clamp(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function createNeutralPose(): HeroPose {
  return {
    y: 0,
    z: 0,
    leanX: 0,
    leanZ: 0,
    bodyY: 0,
    headY: 0,
    headX: 0.03,
    rArmX: -0.14,
    rArmZ: -0.12,
    rElbowX: -0.25,
    lArmX: 0.06,
    lArmZ: 0.14,
    lElbowX: -0.26,
    rLegX: -0.04,
    rKneeX: 0.06,
    lLegX: 0.04,
    lKneeX: 0.06,
    capeX: 0.18,
    waldoOpen: 0,
    armStretch: 1,
    sizeMult: 1,
    visibility: 1,
    weaponSpin: 0,
    auraIntensity: 0.25,
    dynPos: [0, 3.0, 1.5],
    dynPower: 0.85,
  };
}

/**
 * Helper for hand-to-visor Cyclops trigger posture (right hand touching ruby visor temple).
 */
function applyCyclopsVisorGrip(p: HeroPose, amt: number, bothHands = false): void {
  p.rArmX = lerp(p.rArmX, -1.52, amt);
  p.rArmZ = lerp(p.rArmZ, 0.28, amt);
  p.rElbowX = lerp(p.rElbowX, -1.48, amt);
  if (bothHands) {
    p.lArmX = lerp(p.lArmX, -1.52, amt);
    p.lArmZ = lerp(p.lArmZ, -0.28, amt);
    p.lElbowX = lerp(p.lElbowX, -1.48, amt);
  }
}

export function computeHeroPose(
  heroId: HeroId,
  skill: number,
  st: number,
  t: number,
  giantToggle = false
): HeroPose {
  const breathe = Math.sin(t * 2.0);
  const sway = Math.sin(t * 0.9);
  const p = createNeutralPose();

  // Signature hero idle attitudes
  p.headY = sway * 0.1;
  p.headX = 0.02 + Math.sin(t * 1.1) * 0.025;
  p.rArmX = -0.14 + breathe * 0.04;
  p.lArmX = 0.06 - breathe * 0.03;
  p.capeX = 0.18 + Math.sin(t * 2.2) * 0.05;
  p.sizeMult = heroId === 'antman' && giantToggle ? 1.55 : 1.0;

  if (heroId === 'doom') {
    p.rArmX = -0.22 + breathe * 0.03;
    p.rArmZ = -0.18;
    p.rElbowX = -0.35;
    p.lArmX = -0.05;
    p.lArmZ = 0.16;
    p.lElbowX = -0.5;
    p.capeX = 0.2 + Math.sin(t * 1.9) * 0.04;
  } else if (heroId === 'thor') {
    p.rArmX = -0.28 + breathe * 0.03;
    p.rArmZ = -0.22;
    p.rElbowX = -0.42;
    p.lArmZ = 0.18;
    p.capeX = 0.26 + Math.sin(t * 2.6) * 0.06;
  } else if (heroId === 'cap') {
    p.lArmX = -0.42;
    p.lArmZ = 0.24;
    p.lElbowX = -0.68;
    p.rArmX = -0.18;
    p.rElbowX = -0.45;
  } else if (heroId === 'spidey') {
    p.y = -0.28 + breathe * 0.04;
    p.leanX = 0.18;
    p.rLegX = -0.32;
    p.rKneeX = 0.48;
    p.lLegX = 0.22;
    p.lKneeX = 0.38;
    p.rArmX = -0.48;
    p.rElbowX = -0.82;
    p.lArmX = -0.32;
    p.lElbowX = -0.72;
    p.waldoOpen = 0.38 + Math.sin(t * 1.6) * 0.06;
  } else if (heroId === 'loki') {
    p.y = 0.14 + Math.sin(t * 1.6) * 0.06;
    p.rArmX = -0.24;
    p.rArmZ = -0.28;
    p.rElbowX = -0.55;
    p.lArmX = -0.16;
    p.lArmZ = 0.2;
    p.lElbowX = -0.48;
    p.capeX = 0.28 + Math.sin(t * 2.0) * 0.06;
  } else if (heroId === 'sue') {
    p.y = 0.16 + Math.sin(t * 1.7) * 0.07;
    p.rArmX = -0.26;
    p.rArmZ = -0.24;
    p.rElbowX = -0.52;
    p.lArmX = -0.26;
    p.lArmZ = 0.24;
    p.lElbowX = -0.52;
  } else if (heroId === 'torch') {
    p.y = 0.22 + Math.sin(t * 2.4) * 0.09;
    p.rArmX = -0.2;
    p.rArmZ = -0.28;
    p.lArmX = -0.2;
    p.lArmZ = 0.28;
    p.rLegX = 0.08;
    p.lLegX = -0.06;
  } else if (heroId === 'thing') {
    p.rArmZ = -0.3;
    p.lArmZ = 0.3;
    p.rElbowX = -0.48;
    p.lElbowX = -0.48;
    p.rLegX = -0.12;
    p.lLegX = 0.12;
  } else if (heroId === 'wolverine') {
    p.y = -0.22 + breathe * 0.03;
    p.leanX = 0.24;
    p.rArmX = -0.44;
    p.rArmZ = -0.28;
    p.rElbowX = -0.62;
    p.lArmX = -0.38;
    p.lArmZ = 0.28;
    p.lElbowX = -0.58;
    p.rLegX = -0.22;
    p.rKneeX = 0.36;
    p.lLegX = 0.22;
    p.lKneeX = 0.28;
  } else if (heroId === 'cyclops') {
    // Wide braced X-Men field leader stance
    p.rLegX = -0.14;
    p.lLegX = 0.14;
    p.rArmX = -0.2;
    p.rElbowX = -0.45;
    p.lArmX = -0.18;
    p.lElbowX = -0.4;
  } else if (heroId === 'storm' || heroId === 'magneto') {
    p.y = 0.56 + Math.sin(t * 1.5) * 0.12;
    p.rArmX = -0.2;
    p.rArmZ = -0.26;
    p.lArmX = -0.2;
    p.lArmZ = 0.26;
    p.rLegX = 0.12;
    p.rKneeX = 0.24;
    p.lLegX = -0.06;
    p.lKneeX = 0.18;
    p.capeX = 0.36 + Math.sin(t * 2.4) * 0.08;
  }

  if (skill === 0) return p;

  // =========================================================================
  // T1: Signature Fast Strike / Projectile (14 COMPLETELY UNIQUE ANIMATIONS!)
  // =========================================================================
  if (skill === 1) {
    const w = smooth(st / 0.3);
    const thr = smooth((st - 0.3) / 0.15);
    const rec = smooth((st - 1.55) / 0.65);
    const act = thr * (1 - rec);
    p.auraIntensity = 0.3 + act * 0.9;

    switch (heroId) {
      case 'doom':
        // Regal sorcerer snap-cast (original Doom bolt stance!)
        p.bodyY = lerp(0.55 * w, -0.42, thr) * (1 - rec);
        p.rArmX = lerp(-0.55 * w, -1.6, thr) * (1 - rec) + p.rArmX * rec;
        p.rElbowX = lerp(-0.85 * w, -0.06, thr) * (1 - rec) + p.rElbowX * rec;
        p.lArmX = lerp(0.2 * w, 0.38, thr) * (1 - rec);
        p.lArmZ = 0.28 * act;
        p.capeX = 0.25 + act * 0.45;
        p.dynPos = [-1.1, 3.1, lerp(0.9, 9.5, clamp((st - 0.35) / 0.85))];
        break;
      case 'thor':
        // Heavy sweeping Stormbreaker lightning cleave
        p.bodyY = lerp(-0.9 * w, 0.85, thr) * (1 - rec);
        p.leanX = lerp(-0.12 * w, 0.22, thr) * (1 - rec);
        p.rArmX = lerp(-2.3 * w, -0.75, thr) * (1 - rec);
        p.rArmZ = lerp(-0.7 * w, 0.55, thr) * (1 - rec);
        p.rElbowX = lerp(-0.4 * w, -0.1, thr) * (1 - rec);
        p.lArmX = lerp(-0.4 * w, 0.45, thr) * (1 - rec);
        p.rLegX = -0.35 * act;
        p.lLegX = 0.32 * act;
        p.dynPos = [0, 3.0, lerp(1.0, 9.0, clamp((st - 0.3) / 0.6))];
        break;
      case 'cap':
        // Athletic sidearm discus Vibranium shield whip throw!
        p.bodyY = lerp(-0.95 * w, 0.92, thr) * (1 - rec);
        p.leanX = 0.14 * act;
        p.lArmX = lerp(-1.1 * w, -1.55, thr) * (1 - rec);
        p.lArmZ = lerp(1.25 * w, -0.35, thr) * (1 - rec);
        p.lElbowX = lerp(-0.25 * w, -0.05, thr) * (1 - rec);
        p.rArmX = lerp(-0.35 * w, 0.55, thr) * (1 - rec);
        p.rLegX = -0.28 * act;
        p.lLegX = 0.35 * act;
        p.weaponSpin = act * 30;
        p.dynPos = [0, 3.1, lerp(1.0, 10.5, Math.sin(clamp((st - 0.3) / 1.4) * Math.PI))];
        break;
      case 'spidey':
        // Low agile twin-wrist "THWIP!" crouch shoot
        p.y = -0.58 * act;
        p.leanX = 0.36 * act;
        p.rArmX = -1.55 * act + p.rArmX * rec;
        p.lArmX = -1.55 * act + p.lArmX * rec;
        p.rArmZ = -0.2 * act;
        p.lArmZ = 0.2 * act;
        p.rElbowX = -0.06 * act;
        p.lElbowX = -0.06 * act;
        p.rLegX = -0.68 * act;
        p.rKneeX = 0.95 * act;
        p.lLegX = 0.48 * act;
        p.lKneeX = 0.62 * act;
        p.waldoOpen = lerp(0.38, 0.85, act);
        p.dynPos = [0, 2.5, 6.0];
        break;
      case 'loki':
        // Debonair side-step triple dagger flick!
        p.bodyY = lerp(0.65 * w, -0.55, thr) * (1 - rec);
        p.leanZ = -0.1 * act;
        p.rArmX = lerp(-1.2 * w, -1.65, thr) * (1 - rec);
        p.rArmZ = lerp(-0.8 * w, 0.15, thr) * (1 - rec);
        p.lArmX = -0.4 * act;
        p.lArmZ = 0.65 * act;
        p.lElbowX = -0.7 * act;
        p.dynPos = [0, 3.2, lerp(1.2, 10.0, clamp((st - 0.25) / 0.8))];
        break;
      case 'antman':
        // Quick nimble baseball sidearm Pym disc flick
        p.bodyY = lerp(-0.8 * w, 0.72, thr) * (1 - rec);
        p.rArmX = lerp(-0.8 * w, -1.48, thr) * (1 - rec);
        p.rArmZ = lerp(-1.05 * w, 0.35, thr) * (1 - rec);
        p.lArmX = -0.6 * act;
        p.lArmZ = 0.45 * act;
        p.rLegX = -0.25 * act;
        p.lLegX = 0.38 * act;
        p.dynPos = [0, 2.8, lerp(1.0, 9.5, clamp((st - 0.28) / 0.85))];
        break;
      case 'reed':
        // Hyper-extended elastic jab straight out!
        p.bodyY = lerp(0.62 * w, -0.55, thr) * (1 - rec);
        p.leanX = 0.26 * act;
        p.rArmX = -1.56 * act + p.rArmX * rec;
        p.rElbowX = -0.02 * act;
        p.armStretch = 1 + easeOut(thr) * (1 - rec) * 4.8;
        p.lArmX = 0.55 * act;
        p.dynPos = [-1.2, 3.0, 5.5];
        break;
      case 'sue':
        // Graceful alternating psionic palm push volley
        p.y = 0.32 * act;
        const alt = Math.sin(st * 10) * 0.45 * act;
        p.rArmX = (-1.42 - alt * 0.5) * act;
        p.lArmX = (-1.42 + alt * 0.5) * act;
        p.rArmZ = -0.18 * act;
        p.lArmZ = 0.18 * act;
        p.bodyY = alt * 0.35;
        p.dynPos = [0, 3.0, 6.5];
        break;
      case 'torch':
        // Cocky hovering alternating fireball finger-snap tosses
        p.y = 0.48 * act;
        p.bodyY = Math.sin(st * 9) * 0.38 * act;
        p.rArmX = lerp(-1.2, -1.7, Math.sin(st * 9) * 0.5 + 0.5) * act;
        p.lArmX = lerp(-1.7, -1.2, Math.sin(st * 9) * 0.5 + 0.5) * act;
        p.rLegX = 0.2 * act;
        p.lLegX = -0.15 * act;
        p.dynPos = [0, 3.2, lerp(1.0, 9.8, clamp((st - 0.25) / 0.85))];
        break;
      case 'thing':
        // Brutal coiled boxing haymaker right hook!
        p.bodyY = lerp(1.05 * w, -0.95, thr) * (1 - rec);
        p.leanX = lerp(-0.1 * w, 0.36, thr) * (1 - rec);
        p.rArmX = lerp(-0.4 * w, -1.48, thr) * (1 - rec);
        p.rArmZ = lerp(-1.1 * w, 0.68, thr) * (1 - rec);
        p.rElbowX = -0.75 * act;
        p.lArmX = -0.65 * act;
        p.lElbowX = -1.2 * act;
        p.rLegX = -0.32 * act;
        p.lLegX = 0.35 * act;
        p.dynPos = [0, 2.5, 3.2];
        break;
      case 'wolverine':
        // Vicious low-slung diagonal triple-claw rip!
        p.y = -0.38 * act;
        p.z = Math.sin(act * Math.PI) * 0.8;
        p.bodyY = lerp(0.92 * w, -1.02, thr) * (1 - rec);
        p.leanX = 0.4 * act;
        p.rArmX = lerp(-1.95 * w, -0.45, thr) * (1 - rec);
        p.rArmZ = lerp(-0.92 * w, 0.8, thr) * (1 - rec);
        p.lArmX = lerp(-0.35 * w, -1.55, thr) * (1 - rec);
        p.rLegX = -0.45 * act;
        p.lLegX = 0.42 * act;
        p.dynPos = [0, 2.6, 2.6];
        break;
      case 'cyclops':
        // Iconic right-hand-to-visor temple trigger tap optic pulse!
        p.bodyY = 0;
        p.headY = 0;
        p.headX = 0.04 * act;
        p.leanX = -0.1 * act;
        applyCyclopsVisorGrip(p, act, false);
        p.lArmX = lerp(p.lArmX, -0.45, act);
        p.lElbowX = lerp(p.lElbowX, -0.85, act);
        p.rLegX = -0.26 * act;
        p.lLegX = 0.32 * act;
        p.dynPos = [0, 4.3, 6.0];
        break;
      case 'storm':
        // Regal skyward pointer calling down jagged white lightning!
        p.y = 0.95 * act;
        p.headX = -0.18 * act;
        p.rArmX = -2.85 * act + p.rArmX * rec;
        p.rArmZ = -0.25 * act;
        p.rElbowX = -0.05 * act;
        p.lArmX = -0.8 * act;
        p.lArmZ = 0.52 * act;
        p.capeX = 0.52 * act;
        p.dynPos = [0, 7.5, 2.2];
        break;
      case 'magneto':
        // Calm aristocrat flick launching ferrous shrapnel spears!
        p.y = 0.72 * act;
        p.bodyY = lerp(0.4 * w, -0.35, thr) * (1 - rec);
        p.rArmX = lerp(-0.8 * w, -1.52, thr) * (1 - rec);
        p.rArmZ = lerp(-0.4 * w, 0.12, thr) * (1 - rec);
        p.lArmX = -0.45 * act;
        p.lArmZ = 0.4 * act;
        p.lElbowX = -0.8 * act;
        p.dynPos = [0, 3.2, lerp(1.0, 9.5, clamp((st - 0.25) / 0.85))];
        break;
    }
    p.dynPower = 4.6 * (1 - rec * 0.75);
  }

  // =========================================================================
  // T2: Defensive / Utility / Aura / Shrink (14 UNIQUE ANIMATIONS!)
  // =========================================================================
  else if (skill === 2) {
    const up = smooth(st / 0.4);
    const hold = 1 - smooth((st - 2.4) / 0.75);
    const env = up * hold;
    p.auraIntensity = 0.3 + env * 0.95;

    switch (heroId) {
      case 'doom':
        // Crossed-forearms sovereign Mystic Hex Dome summon!
        p.y = 0.18 * env;
        p.rArmX = -1.2 * env;
        p.rArmZ = 0.52 * env;
        p.rElbowX = -1.05 * env;
        p.lArmX = -1.2 * env;
        p.lArmZ = -0.52 * env;
        p.lElbowX = -1.05 * env;
        p.capeX = 0.34 + env * 0.26;
        break;
      case 'thor':
        // Overhead Stormbreaker guard summoning spinning axe cyclone
        p.y = 0.32 * env;
        p.rArmX = -2.45 * env;
        p.rArmZ = -0.25 * env;
        p.lArmX = -1.3 * env;
        p.lArmZ = 0.55 * env;
        p.headX = -0.1 * env;
        break;
      case 'cap':
        // Low braced kneeling Vibranium shield wall
        p.y = -0.72 * env;
        p.leanX = 0.2 * env;
        p.rLegX = -1.08 * env;
        p.rKneeX = 1.32 * env;
        p.lLegX = 0.68 * env;
        p.lKneeX = 1.08 * env;
        p.lArmX = -1.46 * env;
        p.lArmZ = 0.44 * env;
        p.rArmX = -0.52 * env;
        break;
      case 'spidey':
        // Alert Spider-Sense crouched head-snap dodge!
        p.y = -0.64 * env;
        p.leanX = 0.44 * env;
        p.headY = Math.sin(st * 11) * 0.55 * env;
        p.rLegX = -0.88 * env;
        p.lLegX = -0.65 * env;
        p.rKneeX = 1.24 * env;
        p.lKneeX = 1.0 * env;
        p.rArmX = -0.85 * env;
        p.lArmX = -0.85 * env;
        p.rArmZ = -0.58 * env;
        p.lArmZ = 0.58 * env;
        p.waldoOpen = lerp(0.38, 0.96, env);
        break;
      case 'loki':
        // Poised illusion decoy split arms-behind/folded hover
        p.y = 0.42 * env;
        p.bodyY = Math.sin(st * 1.8) * 0.25 * env;
        p.rArmX = -1.1 * env;
        p.rArmZ = 0.58 * env;
        p.rElbowX = -1.2 * env;
        p.lArmX = -1.1 * env;
        p.lArmZ = -0.58 * env;
        p.lElbowX = -1.2 * env;
        break;
      case 'antman':
        // REAL subatomic shrink + playful bouncing evasion!
        p.sizeMult = lerp(1.0, 0.24, env);
        p.y = Math.abs(Math.sin(st * 5.6)) * 0.95 * env;
        p.bodyY = st * 2.8 * env;
        p.rArmX = -1.15 * env;
        p.lArmX = -0.42 * env;
        break;
      case 'reed':
        // Coiled spring torso twist elastic defense!
        p.bodyY = Math.sin(st * 7.5) * 0.95 * env;
        p.armStretch = 1 + 0.85 * env;
        p.rArmX = -1.05 * env;
        p.rArmZ = -0.85 * env;
        p.lArmX = -1.05 * env;
        p.lArmZ = 0.85 * env;
        p.rElbowX = -1.35 * env;
        p.lElbowX = -1.35 * env;
        break;
      case 'sue':
        // Genuine translucent Invisible Woman phase cloak!
        p.visibility = lerp(1.0, 0.18, env);
        p.y = 0.44 * env;
        p.rArmX = -1.15 * env;
        p.rArmZ = -0.42 * env;
        p.lArmX = -1.15 * env;
        p.lArmZ = 0.42 * env;
        break;
      case 'torch':
        // Roaring fists-clenched Flare-Up convection roar!
        p.y = 0.65 * env;
        p.leanX = -0.18 * env;
        p.headX = -0.25 * env;
        p.rArmX = -0.35 * env;
        p.rArmZ = -0.85 * env;
        p.rElbowX = -1.25 * env;
        p.lArmX = -0.35 * env;
        p.lArmZ = 0.85 * env;
        p.lElbowX = -1.25 * env;
        break;
      case 'thing':
        // Chest-beating rocky armor roar stance!
        p.y = -0.12 * env;
        p.leanX = -0.1 * env;
        p.rArmX = -1.35 * env;
        p.rArmZ = 0.48 * env;
        p.rElbowX = -1.35 * env;
        p.lArmX = -1.35 * env;
        p.lArmZ = -0.48 * env;
        p.lElbowX = -1.35 * env;
        p.rLegX = -0.24 * env;
        p.lLegX = 0.24 * env;
        break;
      case 'wolverine':
        // Ferocious snarling crouch with adamantium claws crossed!
        p.y = -0.48 * env;
        p.leanX = 0.34 * env;
        p.rArmX = -1.3 * env;
        p.rArmZ = 0.56 * env;
        p.lArmX = -1.3 * env;
        p.lArmZ = -0.56 * env;
        p.rLegX = -0.35 * env;
        p.rKneeX = 0.55 * env;
        p.lLegX = 0.35 * env;
        p.lKneeX = 0.45 * env;
        break;
      case 'cyclops':
        // Tactical sweeping optic scan left-to-right!
        p.bodyY = Math.sin(st * 2.3) * 0.72 * env;
        p.headY = Math.sin(st * 2.3) * 0.12 * env;
        p.headX = 0.05 * env;
        p.leanX = -0.08 * env;
        applyCyclopsVisorGrip(p, env, false);
        p.rLegX = -0.22 * env;
        p.lLegX = 0.24 * env;
        break;
      case 'storm':
        // Sweeping wind-goddess wing-cape spread gale stance!
        p.y = 0.92 * env;
        p.rArmX = -0.25 * env;
        p.rArmZ = -1.38 * env;
        p.lArmX = -0.25 * env;
        p.lArmZ = 1.38 * env;
        p.capeX = 0.68 * env + Math.sin(t * 9) * 0.1 * env;
        break;
      case 'magneto':
        // Sovereign crossed-palm polarity dome command!
        p.y = 0.88 * env;
        p.rArmX = -0.95 * env;
        p.rArmZ = -0.55 * env;
        p.rElbowX = -0.65 * env;
        p.lArmX = -0.95 * env;
        p.lArmZ = 0.55 * env;
        p.lElbowX = -0.65 * env;
        p.capeX = 0.55 * env;
        break;
    }
    p.dynPos = [0, 2.8 + p.y * 0.3, 1.0];
    p.dynPower = 4.8 * env;
  }

  // =========================================================================
  // T3: Unique Aerial / Dive / Drop Signature (14 DISTINCT CHOREOGRAPHIES!)
  // =========================================================================
  else if (skill === 3) {
    const isUp = st < 0.85;
    const isDrop = st >= 0.85 && st < 1.12;
    const uUp = easeOut(st / 0.85);
    const uDrop = easeIn((st - 0.85) / 0.27);
    const rec = smooth((st - 2.05) / 1.0);
    const landEnv = st >= 1.12 ? 1 - rec : 0;

    if (heroId === 'doom') {
      // ICONIC MvC FOOTDIVE: right leg locked straight down-forward, arms back!
      if (isUp) {
        p.y = 5.4 * uUp; p.leanX = -0.22 * uUp;
        p.rLegX = -0.95 * uUp; p.rKneeX = 0.15 * uUp;
        p.lLegX = 0.45 * uUp; p.lKneeX = 1.1 * uUp;
        p.rArmX = 0.55 * uUp; p.rArmZ = -0.45 * uUp;
        p.lArmX = 0.55 * uUp; p.lArmZ = 0.45 * uUp;
        p.capeX = 0.9 * uUp;
      } else if (isDrop) {
        p.y = lerp(5.4, 0, uDrop); p.leanX = 0.52;
        p.rLegX = -0.82; p.rKneeX = 0.05; // Iconic straight boot kick!
        p.lLegX = 0.88; p.lKneeX = 1.15;
        p.rArmX = 0.72; p.lArmX = 0.72; p.capeX = 1.3;
      } else {
        p.y = -0.38 * landEnv; p.leanX = 0.35 * landEnv;
        p.rLegX = -0.6 * landEnv; p.rKneeX = 0.9 * landEnv;
        p.lLegX = 0.65 * landEnv; p.capeX = 0.45 * landEnv + 0.18 * rec;
      }
    } else if (heroId === 'cyclops') {
      // Agile airborne BACKFLIP firing downward angled optic beam!
      if (isUp) {
        p.y = 4.6 * uUp;
        p.leanX = -0.95 * uUp; // Iconic backward acrobatic tilt!
        p.headX = 0.85 * uUp; // Looking down at floor target!
        p.rLegX = -0.9 * uUp; p.rKneeX = 1.25 * uUp;
        p.lLegX = -0.65 * uUp; p.lKneeX = 1.1 * uUp;
        applyCyclopsVisorGrip(p, uUp, false);
      } else if (isDrop) {
        p.y = lerp(4.6, 0, uDrop);
        p.leanX = lerp(-0.95, 0.25, uDrop);
        p.headX = lerp(0.85, 0.45, uDrop);
        applyCyclopsVisorGrip(p, 1.0, false);
      } else {
        p.y = -0.32 * landEnv; p.leanX = 0.12 * landEnv;
        p.rLegX = -0.5 * landEnv; p.rKneeX = 0.9 * landEnv;
        p.lLegX = 0.5 * landEnv;
        applyCyclopsVisorGrip(p, landEnv * 0.7, false);
      }
    } else if (heroId === 'antman') {
      // Shrink TINY low -> explode into GIANT uppercut launch!
      if (isUp) {
        p.sizeMult = lerp(1.0, 0.32, uUp);
        p.y = 0.2 * uUp; p.leanX = 0.45 * uUp;
        p.rLegX = -0.75 * uUp; p.rKneeX = 1.1 * uUp;
      } else if (isDrop) {
        p.sizeMult = lerp(0.32, 1.55, uDrop);
        p.y = 2.6 * uDrop; p.leanX = -0.18;
        p.rArmX = -2.95; p.rElbowX = -0.1; // Sky uppercut!
        p.rLegX = -0.65; p.rKneeX = 0.8;
      } else {
        p.sizeMult = lerp(1.55, 1.0, rec);
        p.y = 0; p.rArmX = -2.5 * landEnv; p.lArmX = 0.3 * landEnv;
      }
    } else if (heroId === 'spidey') {
      // Twin-webbed backward slingshot -> explosive dropkick slam!
      if (isUp) {
        p.y = 4.8 * uUp; p.leanX = -0.45 * uUp;
        p.rArmX = -2.2 * uUp; p.rArmZ = -0.5 * uUp;
        p.lArmX = -2.2 * uUp; p.lArmZ = 0.5 * uUp;
        p.waldoOpen = 1.0;
      } else if (isDrop) {
        p.y = lerp(4.8, 0, uDrop); p.leanX = -0.6;
        p.rLegX = -1.3; p.lLegX = -1.2; p.rKneeX = 0.08; p.lKneeX = 0.12;
        p.waldoOpen = 1.0;
      } else {
        p.y = -0.58 * landEnv; p.leanX = 0.48 * landEnv;
        p.rLegX = -0.8 * landEnv; p.rKneeX = 1.2 * landEnv;
        p.lLegX = 0.65 * landEnv; p.lKneeX = 0.9 * landEnv;
        p.waldoOpen = lerp(0.38, 0.95, landEnv);
      }
    } else if (heroId === 'loki') {
      // Dramatic backward TVA time-slip drop -> graceful kneeling catch
      if (isUp) {
        p.y = 4.2 * uUp; p.leanX = -0.65 * uUp;
        p.rArmX = -0.7 * uUp; p.rArmZ = -0.9 * uUp;
        p.lArmX = -0.7 * uUp; p.lArmZ = 0.9 * uUp;
      } else if (isDrop) {
        p.y = lerp(4.2, 0, uDrop); p.leanX = -0.1; p.bodyY = uDrop * Math.PI * 2;
      } else {
        p.y = -0.25 * landEnv; p.rArmX = -0.9 * landEnv; p.lArmX = -0.3 * landEnv;
      }
    } else if (heroId === 'reed') {
      // Giant ballooned double-fist overhead elastic drop!
      if (isUp) {
        p.y = 4.5 * uUp; p.armStretch = lerp(1.0, 2.4, uUp);
        p.rArmX = -2.8 * uUp; p.lArmX = -2.8 * uUp;
      } else if (isDrop) {
        p.y = lerp(4.5, 0, uDrop); p.armStretch = 2.6;
        p.rArmX = -0.9; p.lArmX = -0.9; p.leanX = 0.48;
      } else {
        p.y = -0.35 * landEnv; p.armStretch = lerp(1.0, 1.8, landEnv);
        p.leanX = 0.38 * landEnv; p.rArmX = -1.2 * landEnv; p.lArmX = -1.2 * landEnv;
      }
    } else if (heroId === 'sue') {
      // Levitating double-palm psionic cage compression crush!
      if (isUp) {
        p.y = 2.4 * uUp; p.rArmX = -2.1 * uUp; p.lArmX = -2.1 * uUp;
        p.rArmZ = -0.9 * uUp; p.lArmZ = 0.9 * uUp;
      } else if (isDrop) {
        p.y = lerp(2.4, 0.5, uDrop); p.rArmX = -1.3; p.lArmX = -1.3;
        p.rArmZ = -0.1; p.lArmZ = 0.1; p.leanX = 0.25;
      } else {
        p.y = 0.3 * landEnv; p.rArmX = -1.25 * landEnv; p.lArmX = -1.25 * landEnv;
      }
    } else if (heroId === 'torch') {
      // Streamlined head-first blazing COMET reentry dive!
      if (isUp) {
        p.y = 5.8 * uUp; p.leanX = -0.3 * uUp; p.rArmX = -2.8 * uUp; p.lArmX = -2.8 * uUp;
      } else if (isDrop) {
        p.y = lerp(5.8, 0, uDrop); p.leanX = 1.15; // Nose-first comet!
        p.rArmX = 0.6; p.lArmX = 0.6;
      } else {
        p.y = -0.3 * landEnv; p.leanX = 0.35 * landEnv;
        p.rArmX = -0.9 * landEnv; p.lArmX = -0.9 * landEnv;
      }
    } else if (heroId === 'wolverine') {
      // Feral X-pounce dive landing on all fours!
      if (isUp) {
        p.y = 4.2 * uUp; p.leanX = 0.35 * uUp;
        p.rArmX = -2.2 * uUp; p.rArmZ = -0.7 * uUp;
        p.lArmX = -2.2 * uUp; p.lArmZ = 0.7 * uUp;
      } else if (isDrop) {
        p.y = lerp(4.2, 0, uDrop); p.leanX = 0.78;
        p.rArmX = -1.2; p.rArmZ = 0.6; p.lArmX = -1.2; p.lArmZ = -0.6;
      } else {
        p.y = -0.58 * landEnv; p.leanX = 0.55 * landEnv;
        p.rArmX = -1.25 * landEnv; p.rArmZ = 0.45 * landEnv;
        p.lArmX = -1.25 * landEnv; p.lArmZ = -0.45 * landEnv;
      }
    } else if (heroId === 'cap') {
      // Aerial corkscrew shield-edge drop slam!
      if (isUp) {
        p.y = 4.6 * uUp; p.bodyY = uUp * Math.PI * 2;
        p.lArmX = -2.4 * uUp; p.rArmX = -1.1 * uUp;
      } else if (isDrop) {
        p.y = lerp(4.6, 0, uDrop); p.leanX = 0.45; p.lArmX = -1.1; p.lArmZ = 0.2;
      } else {
        p.y = -0.62 * landEnv; p.leanX = 0.36 * landEnv;
        p.rLegX = -0.95 * landEnv; p.rKneeX = 1.2 * landEnv;
        p.lLegX = 0.65 * landEnv; p.lArmX = -1.2 * landEnv;
      }
    } else if (heroId === 'thor') {
      // Bifrost Meteor axe-first descending slam!
      if (isUp) {
        p.y = 6.0 * uUp; p.rArmX = -2.95 * uUp; p.lArmX = -2.0 * uUp; p.capeX = 1.0 * uUp;
      } else if (isDrop) {
        p.y = lerp(6.0, 0, uDrop); p.leanX = 0.52; p.rArmX = -1.3; p.lArmX = -0.9; p.capeX = 1.35;
      } else {
        p.y = -0.46 * landEnv; p.leanX = 0.44 * landEnv;
        p.rLegX = -0.7 * landEnv; p.rKneeX = 1.05 * landEnv;
        p.lLegX = 0.72 * landEnv; p.rArmX = -1.0 * landEnv;
      }
    } else if (heroId === 'storm') {
      // Graceful floating hailstorm drop pointing palms downward
      if (isUp) {
        p.y = 4.4 * uUp; p.rArmX = -2.3 * uUp; p.lArmX = -2.3 * uUp; p.capeX = 0.85 * uUp;
      } else if (isDrop) {
        p.y = lerp(4.4, 0.8, uDrop); p.rArmX = -0.7; p.lArmX = -0.7; p.rArmZ = -0.6; p.lArmZ = 0.6;
      } else {
        p.y = 0.8 * landEnv; p.rArmX = -0.8 * landEnv; p.lArmX = -0.8 * landEnv;
      }
    } else if (heroId === 'magneto') {
      // Hovering double-palm crushing steel girder slam!
      if (isUp) {
        p.y = 3.2 * uUp; p.rArmX = -2.6 * uUp; p.lArmX = -2.6 * uUp;
      } else if (isDrop) {
        p.y = lerp(3.2, 0.9, uDrop); p.rArmX = -0.9; p.lArmX = -0.9; p.leanX = 0.25;
      } else {
        p.y = 0.9 * landEnv; p.rArmX = -1.1 * landEnv; p.lArmX = -1.1 * landEnv;
      }
    } else {
      // Thing Clobberin' two-handed boulder leap slam!
      if (isUp) {
        p.y = 4.0 * uUp; p.rArmX = -2.85 * uUp; p.lArmX = -2.85 * uUp; p.leanX = -0.2 * uUp;
      } else if (isDrop) {
        p.y = lerp(4.0, 0, uDrop); p.rArmX = -0.9; p.lArmX = -0.9; p.leanX = 0.56;
      } else {
        p.y = -0.5 * landEnv; p.leanX = 0.5 * landEnv;
        p.rArmX = -1.05 * landEnv; p.lArmX = -1.05 * landEnv;
      }
    }

    p.auraIntensity = isDrop ? 1.15 : 0.3 + landEnv * 0.95;
    p.dynPos = [0, isUp || isDrop ? p.y + 1.8 : 0.9, 0.6];
    p.dynPower = isDrop ? 7.2 : st >= 1.12 ? 9.8 * Math.exp(-(st - 1.12) * 1.4) : 3.2;
  }

  // =========================================================================
  // T4: Unique Flurry / Combo / Special Construct (14 DISTINCT ANIMATIONS!)
  // =========================================================================
  else if (skill === 4) {
    const w = smooth(st / 0.34);
    const act = smooth((st - 0.34) / 0.22);
    const rec = smooth((st - 2.35) / 0.85);
    const env = act * (1 - rec);
    p.auraIntensity = 0.3 + env * 0.95;

    switch (heroId) {
      case 'doom':
        // Sovereign right-arm raised summoning emerald sky spears!
        p.y = 0.35 * env;
        p.rArmX = -2.75 * env;
        p.rArmZ = -0.22 * env;
        p.lArmX = -0.95 * env;
        p.lArmZ = 0.48 * env;
        p.lElbowX = -0.85 * env;
        p.headX = -0.16 * env;
        p.capeX = 0.48 * env;
        break;
      case 'thor':
        // Mighty windup -> single-arm Stormbreaker boomerang throw!
        p.bodyY = lerp(-1.15 * w, 1.05, act) * (1 - rec);
        p.rArmX = lerp(-2.2 * w, -1.55, act) * (1 - rec);
        p.rArmZ = lerp(-0.95 * w, 0.22, act) * (1 - rec);
        p.lArmX = -0.45 * env;
        p.rLegX = -0.35 * env;
        p.lLegX = 0.35 * env;
        break;
      case 'cap':
        // Boxer left-jab / right-cross / shield-bash rhythm combo!
        const jab = Math.sin(st * 13);
        p.bodyY = jab * 0.55 * env;
        p.rArmX = (-1.1 - Math.max(0, jab) * 0.6) * env;
        p.lArmX = (-1.1 - Math.max(0, -jab) * 0.6) * env;
        p.rElbowX = (-0.9 + Math.max(0, jab) * 0.8) * env;
        p.lElbowX = (-0.9 + Math.max(0, -jab) * 0.8) * env;
        p.leanX = 0.22 * env;
        break;
      case 'spidey':
        // Airborne Iron-Spider corkscrew waldo barrage!
        p.y = 1.45 * env;
        p.bodyY = st * 6.5 * env;
        p.rArmX = -1.2 * env; p.rArmZ = -0.95 * env;
        p.lArmX = -1.2 * env; p.lArmZ = 0.95 * env;
        p.waldoOpen = lerp(0.38, 1.0, w * (1 - rec));
        break;
      case 'loki':
        // Sweeping figure-eight Yggdrasil timeline ribbon whip-lash!
        p.y = 0.45 * env;
        p.bodyY = Math.sin(st * 4.5) * 0.65 * env;
        p.rArmX = -1.45 * env;
        p.rArmZ = (-0.6 + Math.cos(st * 9) * 0.5) * env;
        p.lArmX = -1.45 * env;
        p.lArmZ = (0.6 - Math.cos(st * 9) * 0.5) * env;
        break;
      case 'antman':
        // Commanding knee-drop directing cyber flying Ant-thony squadron!
        p.y = -0.38 * env;
        p.rLegX = -0.65 * env; p.rKneeX = 0.95 * env;
        p.lLegX = 0.52 * env; p.lKneeX = 0.72 * env;
        p.rArmX = -1.55 * env; p.rElbowX = -0.1 * env;
        p.lArmX = -1.2 * env; p.lElbowX = -1.2 * env; // Touching helmet comms!
        break;
      case 'reed':
        // Windmill double-arm elastic whip barrage!
        p.bodyY = Math.sin(st * 9.5) * 1.05 * env;
        p.rArmX = -1.56 * env; p.lArmX = -1.56 * env;
        p.rArmZ = Math.sin(st * 9.5) * 0.45 * env;
        p.lArmZ = -Math.sin(st * 9.5) * 0.45 * env;
        p.armStretch = 1 + 3.4 * env;
        break;
      case 'sue':
        // Sweeping double-palm Aegis Barrier Wall arc!
        p.y = 0.35 * env;
        p.rArmX = -1.35 * env; p.lArmX = -1.35 * env;
        p.rArmZ = lerp(-0.15, -1.25, env);
        p.lArmZ = lerp(0.15, 1.25, env);
        break;
      case 'torch':
        // Spinning dancer double flame-whip lash!
        p.y = 0.75 * env;
        p.bodyY = st * 7.2 * env;
        p.rArmX = -1.1 * env; p.rArmZ = -1.1 * env;
        p.lArmX = -1.1 * env; p.lArmZ = 1.1 * env;
        break;
      case 'thing':
        // Iconic wide-to-clap THUNDERCLAP QUAKE!
        const clap = smooth((st - 0.58) / 0.12);
        p.rArmZ = lerp(-1.42, -0.04, clap) * (1 - rec);
        p.lArmZ = lerp(1.42, 0.04, clap) * (1 - rec);
        p.rArmX = -1.42 * (1 - rec);
        p.lArmX = -1.42 * (1 - rec);
        p.leanX = 0.34 * clap * (1 - rec);
        break;
      case 'wolverine':
        // High-speed horizontal TORNADO CLAW drill!
        p.y = 0.55 * env;
        p.bodyY = st * 18.0 * env;
        p.rArmX = -1.45 * env; p.rArmZ = -1.15 * env;
        p.lArmX = -1.45 * env; p.lArmZ = 1.15 * env;
        break;
      case 'cyclops':
        // Angled Prism Bank-Shot visor flick sweeping targets!
        p.headY = Math.sin(st * 4.2) * 0.42 * env;
        p.headX = (0.08 + Math.cos(st * 3.1) * 0.06) * env;
        p.leanX = -0.1 * env;
        applyCyclopsVisorGrip(p, env, false);
        break;
      case 'storm':
        // Alternating palms-up atmospheric arc conductor!
        p.y = 1.15 * env;
        p.rArmX = (-1.9 + Math.sin(st * 6) * 0.6) * env;
        p.lArmX = (-1.9 - Math.sin(st * 6) * 0.6) * env;
        p.rArmZ = -0.65 * env;
        p.lArmZ = 0.65 * env;
        p.capeX = 0.65 * env;
        break;
      case 'magneto':
        // Floating orchestra conductor steering Steel Sentinel Ring!
        p.y = 1.15 * env;
        p.bodyY = Math.sin(st * 2.5) * 0.35 * env;
        p.rArmX = -1.2 * env; p.rArmZ = -0.95 * env;
        p.lArmX = -1.2 * env; p.lArmZ = 0.95 * env;
        p.rElbowX = -0.45 * env; p.lElbowX = -0.45 * env;
        break;
    }
    p.dynPos = [0, 3.2, 2.2];
    p.dynPower = 6.8 * (1 - rec * 0.7);
  }

  // =========================================================================
  // T5: Unique Vortex / Domain / Barrage (14 DISTINCT ANIMATIONS!)
  // =========================================================================
  else if (skill === 5) {
    const up = smooth(st / 0.6);
    const end = 1 - smooth((st - 3.6) / 0.85);
    const env = up * end;
    p.auraIntensity = 0.3 + env * 1.15;

    switch (heroId) {
      case 'doom':
        // Original World Maelstrom levitation arms wide!
        p.y = (3.1 + Math.sin(t * 3.8) * 0.25) * env;
        p.headX = -0.22 * env; p.leanX = -0.14 * env;
        p.rArmX = -0.58 * env; p.rArmZ = -1.28 * env;
        p.lArmX = -0.58 * env; p.lArmZ = 1.28 * env;
        p.rLegX = 0.18 * env; p.lLegX = -0.12 * env;
        p.rKneeX = 0.3 * env; p.lKneeX = 0.2 * env;
        p.capeX = 0.92 * env + Math.sin(t * 14) * 0.18 * env;
        break;
      case 'thor':
        // Ascending Viking thunder god arms wide summoning lightning crown!
        p.y = (2.8 + Math.sin(t * 3.2) * 0.2) * env;
        p.headX = -0.32 * env; p.leanX = -0.22 * env;
        p.rArmX = -2.15 * env; p.rArmZ = -0.88 * env;
        p.lArmX = -2.15 * env; p.lArmZ = 0.88 * env;
        p.capeX = 1.05 * env + Math.sin(t * 16) * 0.15 * env;
        break;
      case 'cap':
        // Firm grounded Avengers Rally beacon salute!
        p.y = 0;
        p.rArmX = -2.65 * env; p.rArmZ = -0.18 * env;
        p.lArmX = -1.1 * env; p.lArmZ = 0.45 * env;
        p.rLegX = -0.18 * env; p.lLegX = 0.18 * env;
        p.headX = -0.12 * env;
        break;
      case 'spidey':
        // Low hyper-fast Web-Zip Cyclone tornado spin!
        p.y = 1.45 * env;
        p.bodyY = st * 13.0 * env;
        p.leanX = 0.32 * env;
        p.rArmX = -1.3 * env; p.rArmZ = -1.2 * env;
        p.lArmX = -1.3 * env; p.lArmZ = 1.2 * env;
        p.waldoOpen = env;
        break;
      case 'loki':
        // Regal floating cross-legged lotus timeline weaver!
        p.y = (2.2 + Math.sin(t * 2.4) * 0.2) * env;
        p.rLegX = -0.95 * env; p.rKneeX = 1.55 * env;
        p.lLegX = -0.95 * env; p.lKneeX = 1.55 * env;
        p.rArmX = -1.25 * env; p.rArmZ = (-0.75 + Math.sin(t * 3) * 0.3) * env;
        p.lArmX = -1.25 * env; p.lArmZ = (0.75 - Math.sin(t * 3) * 0.3) * env;
        p.capeX = 0.65 * env;
        break;
      case 'antman':
        // Streamlined horizontal quantum tunnel diver!
        p.y = 2.0 * env;
        p.sizeMult = lerp(1.0, 0.55, env);
        p.leanX = 1.25 * env;
        p.rArmX = -2.6 * env; p.lArmX = -2.6 * env;
        p.bodyY = st * 3.8 * env;
        break;
      case 'reed':
        // Analytical scientist chin-hand hologram blueprint stance!
        p.y = 0.85 * env;
        p.rArmX = -1.65 * env; p.rArmZ = 0.25 * env; p.rElbowX = -1.55 * env;
        p.lArmX = -1.25 * env; p.lArmZ = 0.55 * env;
        p.headX = 0.1 * env; p.headY = Math.sin(t * 1.8) * 0.25 * env;
        break;
      case 'sue':
        // Floating serene meditative refractive sphere orbit!
        p.y = (2.1 + Math.sin(t * 2.0) * 0.18) * env;
        p.rLegX = -0.65 * env; p.rKneeX = 1.25 * env;
        p.lLegX = -0.35 * env; p.lKneeX = 0.9 * env;
        p.rArmX = -0.75 * env; p.rArmZ = -1.05 * env;
        p.lArmX = -0.75 * env; p.lArmZ = 1.05 * env;
        break;
      case 'torch':
        // Rising spiraling firestorm tornado lift-off!
        p.y = (2.9 + Math.sin(t * 5) * 0.25) * env;
        p.bodyY = st * 5.2 * env;
        p.rArmX = -2.4 * env; p.lArmX = -2.4 * env;
        p.rArmZ = -0.55 * env; p.lArmZ = 0.55 * env;
        break;
      case 'thing':
        // Furious grounded alternating tectonic earth-pound pistons!
        p.y = Math.abs(Math.sin(st * 4.5)) * 1.15 * env;
        p.leanX = 0.34 * env;
        p.rArmX = (-1.1 + Math.sin(st * 9.0) * 0.85) * env;
        p.lArmX = (-1.1 - Math.sin(st * 9.0) * 0.85) * env;
        break;
      case 'wolverine':
        // Relentless alternating BERSERKER BARRAGE fury!
        p.y = 0.35 * env;
        p.leanX = 0.38 * env;
        p.bodyY = Math.sin(st * 18) * 0.65 * env;
        p.rArmX = (-1.2 + Math.sin(st * 18) * 0.75) * env;
        p.lArmX = (-1.2 - Math.sin(st * 18) * 0.75) * env;
        p.rArmZ = -0.65 * env; p.lArmZ = 0.65 * env;
        break;
      case 'cyclops':
        // BOTH hands bracing visor fighting massive overload recoil!
        p.y = 0;
        p.leanX = -0.22 * env;
        p.headX = 0.06 * env;
        applyCyclopsVisorGrip(p, env, true);
        p.rLegX = -0.35 * env; p.lLegX = 0.42 * env; p.rKneeX = 0.25 * env;
        break;
      case 'storm':
        // Floating regal Eye of the Hurricane wind-goddess ascension!
        p.y = (3.0 + Math.sin(t * 2.8) * 0.22) * env;
        p.headX = -0.26 * env;
        p.rArmX = -0.35 * env; p.rArmZ = -1.48 * env;
        p.lArmX = -0.35 * env; p.lArmZ = 1.48 * env;
        p.capeX = 0.95 * env + Math.sin(t * 16) * 0.16 * env;
        break;
      case 'magneto':
        // Opposing push-pull EMP polarity reversal stance!
        p.y = (2.4 + Math.sin(t * 2.6) * 0.2) * env;
        const flip = Math.sin(st * 3.8);
        p.rArmX = (-1.4 + flip * 0.45) * env;
        p.lArmX = (-1.4 - flip * 0.45) * env;
        p.rArmZ = -0.9 * env; p.lArmZ = 0.9 * env;
        p.capeX = 0.8 * env;
        break;
    }

    p.dynPos = [0, p.y + 2.6, 0.4];
    p.dynPower = 9.0 * env;
  }

  // =========================================================================
  // T6: Mythic Ultimate! (14 DISTINCT ICONIC SHOWSTOPPERS!)
  // =========================================================================
  else if (skill === 6) {
    const isCharge = st < 2.2;
    const u = smooth(st / 1.45);
    const b = smooth((st - 2.2) / 0.24);
    const end = 1 - smooth((st - 4.45) / 1.05);

    if (heroId === 'doom') {
      // Original DOOMSDAY Collapse: pull orb inward -> sovereign wide eruption!
      if (isCharge) {
        p.y = 3.9 * u; p.headX = -0.22 * u;
        p.rArmX = -1.55 * u; p.rArmZ = lerp(-0.82, -0.2, smooth((st - 1.1) / 0.9));
        p.lArmX = -1.55 * u; p.lArmZ = lerp(0.82, 0.2, smooth((st - 1.1) / 0.9));
        p.capeX = 0.85 * u + Math.sin(t * 16) * 0.16 * u;
      } else {
        p.y = 3.9 * end;
        p.rArmX = lerp(-1.55, -0.45, b) * end; p.rArmZ = -1.35 * b * end;
        p.lArmX = lerp(-1.55, -0.45, b) * end; p.lArmZ = 1.35 * b * end;
        p.leanX = -0.22 * b * end; p.headX = -0.26 * b * end;
        p.capeX = 1.1 * end + Math.sin(t * 18) * 0.18 * end;
      }
    } else if (heroId === 'thor') {
      // Raise Stormbreaker high -> colossal Bifrost sky-slam eruption!
      if (isCharge) {
        p.y = 3.4 * u; p.rArmX = -2.95 * u; p.lArmX = -2.4 * u; p.headX = -0.35 * u;
        p.capeX = 0.95 * u;
      } else {
        p.y = lerp(3.4, 0, b) * end; p.leanX = 0.55 * b * end;
        p.rArmX = -0.8 * b * end; p.lArmX = -0.8 * b * end;
        p.rLegX = -0.7 * b * end; p.rKneeX = 1.0 * b * end;
        p.capeX = 1.15 * end;
      }
    } else if (heroId === 'cap') {
      // Right hand skyward calling Mjolnir -> mighty dual Mjolnir + Shield roar!
      if (isCharge) {
        p.y = 0; p.rArmX = -2.85 * u; p.lArmX = -0.9 * u; p.lArmZ = 0.45 * u; p.headX = -0.28 * u;
      } else {
        p.y = 0; p.leanX = -0.1 * b * end;
        p.rArmX = -1.9 * b * end; p.rArmZ = -0.75 * b * end;
        p.lArmX = -1.4 * b * end; p.lArmZ = 0.65 * b * end;
        p.rLegX = -0.22 * b * end; p.lLegX = 0.25 * b * end;
      }
    } else if (heroId === 'spidey') {
      // MAXIMUM SPIDER: rapid high-energy zig-zag blitz slashes!
      const blitz = Math.sin(st * 16);
      p.y = (0.9 + Math.abs(Math.cos(st * 8)) * 1.4) * (isCharge ? u : end);
      p.z = Math.sin(st * 9) * 1.2 * (isCharge ? u : end);
      p.bodyY = blitz * 1.1 * (isCharge ? u : end);
      p.leanX = 0.42 * (isCharge ? u : end);
      p.rArmX = (-1.6 + blitz * 0.5) * (isCharge ? u : end);
      p.lArmX = (-1.6 - blitz * 0.5) * (isCharge ? u : end);
      p.waldoOpen = isCharge ? u : end;
    } else if (heroId === 'loki') {
      // GLORIOUS PURPOSE: iconic TVA horned ascension cradling Yggdrasil!
      if (isCharge) {
        p.y = 2.6 * u; p.headX = -0.18 * u;
        p.rArmX = -1.7 * u; p.rArmZ = -0.55 * u;
        p.lArmX = -1.7 * u; p.lArmZ = 0.55 * u;
        p.capeX = 0.72 * u;
      } else {
        p.y = 3.2 * end; p.headX = -0.12 * end;
        p.rArmX = -2.2 * end; p.rArmZ = -0.95 * end;
        p.lArmX = -2.2 * end; p.lArmZ = 0.95 * end;
        p.capeX = 1.1 * end;
      }
    } else if (heroId === 'antman') {
      // GIANT-MAN colossal 2.35x grow -> slow heavy titan stomp!
      if (isCharge) {
        p.sizeMult = lerp(1.0, 2.35, easeOutBack(st / 1.8));
        p.y = 0; p.rArmX = -1.75 * u; p.lArmX = -1.75 * u;
        p.rArmZ = -0.4 * u; p.lArmZ = 0.4 * u; p.headX = -0.18 * u;
      } else {
        p.sizeMult = lerp(2.35, 1.0, 1 - end);
        const stomp = smooth((st - 2.2) / 0.45);
        p.y = 0; p.leanX = 0.34 * stomp * end;
        p.rLegX = -0.65 * stomp * end; p.rKneeX = 0.95 * stomp * end;
        p.rArmX = -0.9 * end; p.lArmX = -0.9 * end;
      }
    } else if (heroId === 'reed') {
      // FANTASTIC CONVERGE: wide stretching helix -> snap inward!
      p.y = 2.0 * (isCharge ? u : end);
      p.armStretch = isCharge ? lerp(1.0, 4.2, u) : lerp(4.2, 1.0, b * (1 - end));
      p.rArmX = -1.45 * (isCharge ? u : end);
      p.lArmX = -1.45 * (isCharge ? u : end);
      p.rArmZ = isCharge ? -1.1 * u : -0.15 * end;
      p.lArmZ = isCharge ? 1.1 * u : 0.15 * end;
    } else if (heroId === 'sue') {
      // SUPERNOVA BUBBLE: serene radiant cathedral dome expansion!
      if (isCharge) {
        p.y = 2.8 * u; p.rArmX = -1.4 * u; p.lArmX = -1.4 * u;
        p.rArmZ = -0.25 * u; p.lArmZ = 0.25 * u;
      } else {
        p.y = 3.0 * end; p.rArmX = -0.5 * end; p.lArmX = -0.5 * end;
        p.rArmZ = -1.45 * b * end; p.lArmZ = 1.45 * b * end;
        p.headX = -0.2 * end;
      }
    } else if (heroId === 'torch') {
      // SUPERNOVA IGNITE: tightly compressed core -> explosive star burst!
      if (isCharge) {
        p.y = 3.2 * u; p.leanX = 0.25 * u;
        p.rArmX = -1.2 * u; p.rArmZ = 0.48 * u; p.rElbowX = -1.3 * u;
        p.lArmX = -1.2 * u; p.lArmZ = -0.48 * u; p.lElbowX = -1.3 * u;
      } else {
        p.y = 3.4 * end; p.leanX = -0.28 * b * end; p.headX = -0.35 * b * end;
        p.rArmX = -0.4 * end; p.rArmZ = -1.52 * b * end;
        p.lArmX = -0.4 * end; p.lArmZ = 1.52 * b * end;
      }
    } else if (heroId === 'thing') {
      // IT'S CLOBBERIN' TIME: high enraged lift -> earth-shattering double-fist slam!
      if (isCharge) {
        p.y = 2.8 * u; p.rArmX = -2.6 * u; p.lArmX = -2.6 * u; p.leanX = -0.24 * u;
      } else {
        p.y = 0; p.leanX = 0.52 * b * end;
        p.rArmX = -0.95 * b * end; p.lArmX = -0.95 * b * end;
        p.rKneeX = 0.92 * b * end;
      }
    } else if (heroId === 'wolverine') {
      // WEAPON X: Final Cut — coiled crouch -> leaping double-cross X-slash!
      if (isCharge) {
        p.y = -0.55 * u; p.leanX = 0.42 * u;
        p.rArmX = -1.2 * u; p.rArmZ = 0.55 * u;
        p.lArmX = -1.2 * u; p.lArmZ = -0.55 * u;
      } else {
        p.y = (1.6 * Math.exp(-(st - 2.2) * 1.4)) * end;
        p.leanX = 0.25 * end;
        p.rArmX = -1.4 * end; p.rArmZ = -1.3 * b * end;
        p.lArmX = -1.4 * end; p.lArmZ = 1.3 * b * end;
      }
    } else if (heroId === 'cyclops') {
      // BEHOLD: MEGA OPTIC — deep braced leaning-back maximum output blast!
      p.y = 0;
      p.headY = 0;
      if (isCharge) {
        p.leanX = -0.14 * u;
        p.headX = 0.05 * u;
        applyCyclopsVisorGrip(p, u, true);
        p.rLegX = -0.28 * u; p.lLegX = 0.34 * u;
      } else {
        p.leanX = -0.26 * b * end;
        p.headX = 0.14 * b * end; // Keeps visor aimed straight forward toward arena!
        applyCyclopsVisorGrip(p, end, true);
        p.rLegX = -0.45 * b * end; p.lLegX = 0.5 * b * end;
        p.rKneeX = 0.28 * b * end;
      }
    } else if (heroId === 'storm') {
      // OMEGA: Tempest Wrath — majestic high-hover double-arm skyward summon!
      p.y = (3.4 + Math.sin(t * 3.0) * 0.22) * (isCharge ? u : end);
      p.rArmX = -2.45 * (isCharge ? u : end);
      p.lArmX = -2.45 * (isCharge ? u : end);
      p.rArmZ = -0.78 * (isCharge ? u : end);
      p.lArmZ = 0.78 * (isCharge ? u : end);
      p.headX = -0.32 * (isCharge ? u : end);
      p.capeX = 1.15 * (isCharge ? u : end);
    } else {
      // ASTEROID M: Collapse — sovereign pulling arms inward -> crushing downward wave!
      if (isCharge) {
        p.y = 3.2 * u; p.rArmX = -2.2 * u; p.lArmX = -2.2 * u;
        p.rArmZ = -0.8 * u; p.lArmZ = 0.8 * u; p.capeX = 0.9 * u;
      } else {
        p.y = 2.6 * end; p.leanX = 0.25 * b * end;
        p.rArmX = -0.9 * b * end; p.lArmX = -0.9 * b * end;
        p.rArmZ = -0.2 * end; p.lArmZ = 0.2 * end;
        p.capeX = 1.05 * end;
      }
    }

    p.auraIntensity = isCharge ? 0.4 + u * 1.15 : 0.4 + end * 1.45;
    p.dynPos = [0, isCharge ? p.y + 4.2 : 3.2, 1.4];
    p.dynPower = isCharge ? 4.0 + 7.5 * u : 14.0 * Math.exp(-(st - 2.2) * 0.65) * end;
  }

  return p;
}

export function blendPoses(current: HeroPose, target: HeroPose, lambda: number, dt: number): HeroPose {
  const k = 1 - Math.exp(-lambda * dt);
  return {
    y: lerp(current.y, target.y, k),
    z: lerp(current.z, target.z, k),
    leanX: lerp(current.leanX, target.leanX, k),
    leanZ: lerp(current.leanZ, target.leanZ, k),
    bodyY: lerp(current.bodyY, target.bodyY, k),
    headY: lerp(current.headY, target.headY, k),
    headX: lerp(current.headX, target.headX, k),
    rArmX: lerp(current.rArmX, target.rArmX, k),
    rArmZ: lerp(current.rArmZ, target.rArmZ, k),
    rElbowX: lerp(current.rElbowX, target.rElbowX, k),
    lArmX: lerp(current.lArmX, target.lArmX, k),
    lArmZ: lerp(current.lArmZ, target.lArmZ, k),
    lElbowX: lerp(current.lElbowX, target.lElbowX, k),
    rLegX: lerp(current.rLegX, target.rLegX, k),
    rKneeX: lerp(current.rKneeX, target.rKneeX, k),
    lLegX: lerp(current.lLegX, target.lLegX, k),
    lKneeX: lerp(current.lKneeX, target.lKneeX, k),
    capeX: lerp(current.capeX, target.capeX, k),
    waldoOpen: lerp(current.waldoOpen, target.waldoOpen, k),
    armStretch: lerp(current.armStretch, target.armStretch, k),
    sizeMult: lerp(current.sizeMult, target.sizeMult, k),
    visibility: lerp(current.visibility, target.visibility, k),
    weaponSpin: target.weaponSpin,
    auraIntensity: lerp(current.auraIntensity, target.auraIntensity, k),
    dynPos: [
      lerp(current.dynPos[0], target.dynPos[0], k),
      lerp(current.dynPos[1], target.dynPos[1], k),
      lerp(current.dynPos[2], target.dynPos[2], k),
    ],
    dynPower: lerp(current.dynPower, target.dynPower, k),
  };
}
