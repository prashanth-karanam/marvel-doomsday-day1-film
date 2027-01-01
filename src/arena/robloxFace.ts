import * as THREE from 'three';
import type { LipShape } from './lipSync';

export type FaceMood = 'weary' | 'warm' | 'guarded' | 'grief' | 'awe';

export interface RobloxFaceStyle {
  skin: string;
  irisTop: string;
  irisBottom: string;
  eyeAccent: string;
  browColor: string;
  blushColor?: string;
  blushAlpha?: number;
  eyeScale?: number;
  lashThickness?: number;
  lipTint?: string;
  noseStyle?: 'dot' | 'tinyLine';
  browThickness?: number;
  mustacheColor?: string;
  beardColor?: string;
  noScleraShadow?: boolean;
  /** 'sharp' = mature gritty hero/villain eyes, 'almond' = refined adult woman, 'child' = wide cute kid eyes */
  eyeShape?: 'sharp' | 'almond' | 'child';
  /** 0..1 subtle tired/battle-hardened under-eye shadow crease */
  gritLine?: number;
}

export interface RobloxFaceState {
  lip: LipShape;
  blink: number;        // 0 = open, 1 = fully closed soft curved lash
  mood: FaceMood;
  lookX?: number;       // -1..1
  lookY?: number;       // -1..1
  shadowTop?: number;   // 0..0.9 dramatic upper-face shadow veil (eyes stay luminous!)
  eyeGlow?: number;     // 0..1 luminous golden/emerald iris reflection boost
}

export interface RobloxFaceController {
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
  update: (state: RobloxFaceState) => void;
  dispose: () => void;
}

const SIZE = 512;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  side: -1 | 1,
  style: RobloxFaceStyle,
  state: RobloxFaceState
) {
  const blink = Math.max(0, Math.min(1, state.blink));
  const eyeOpen = 1 - blink;
  const lookX = (state.lookX ?? 0) * 14;
  const lookY = (state.lookY ?? 0) * 10;
  const glow = Math.max(0, Math.min(1, state.eyeGlow ?? 0));

  if (eyeOpen < 0.14) {
    // Clean adorable curved closed lash arc (zero creepy horizontal skin bar!)
    ctx.save();
    ctx.strokeStyle = '#141318';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.48, cy + 4);
    ctx.quadraticCurveTo(cx, cy + 20, cx + w * 0.48, cy + 4);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const curH = h * (0.18 + 0.82 * eyeOpen);
  const shape = style.eyeShape ?? 'sharp';
  const isSharp = shape === 'sharp';
  const isAlmond = shape === 'almond';

  // Clip eye sclera interior — SHARP flat-cut intense hero eyes vs refined almond vs wide child!
  ctx.save();
  ctx.beginPath();
  if (isSharp) {
    const shH = curH * 0.62;
    const tiltIn = side * 6;
    ctx.moveTo(cx - w * 0.50, cy + 2 - shH * 0.30 + (side === -1 ? -4 : tiltIn));
    ctx.quadraticCurveTo(cx, cy - shH * 0.68, cx + w * 0.50, cy + 2 - shH * 0.30 + (side === 1 ? -4 : -tiltIn));
    ctx.lineTo(cx + w * 0.46, cy + shH * 0.48);
    ctx.quadraticCurveTo(cx, cy + shH * 0.66, cx - w * 0.46, cy + shH * 0.48);
    ctx.closePath();
  } else if (isAlmond) {
    const alH = curH * 0.78;
    ctx.ellipse(cx, cy + 4, w * 0.48, alH * 0.5, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(cx, cy + 4, w * 0.49, curH * 0.5, 0, 0, Math.PI * 2);
  }
  ctx.clip();

  // Clean sclera with deeper upper shadow cast by strong brow ridge
  const scGrad = ctx.createLinearGradient(cx, cy - curH * 0.5, cx, cy + curH * 0.5);
  scGrad.addColorStop(0, isSharp ? '#aab2be' : '#cfd4df');
  scGrad.addColorStop(0.32, isSharp ? '#eaecef' : '#f6f7fa');
  scGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = scGrad;
  ctx.fillRect(cx - w * 0.58, cy - curH * 0.65, w * 1.16, curH * 1.3);

  // Focused smaller iris for mature warriors, larger warm iris for child!
  const ix = cx + lookX;
  const iy = cy + (isSharp ? 2 : 6) + lookY;
  const iw = w * (isSharp ? 0.23 : isAlmond ? 0.29 : 0.34);
  const ih = h * (isSharp ? 0.27 : isAlmond ? 0.34 : 0.41);

  const irisGrad = ctx.createLinearGradient(ix, iy - ih, ix, iy + ih);
  irisGrad.addColorStop(0, style.irisTop);
  irisGrad.addColorStop(0.58, style.irisBottom);
  irisGrad.addColorStop(1, style.eyeAccent);

  ctx.beginPath();
  ctx.ellipse(ix, iy, iw, ih, 0, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(10, 14, 18, 0.8)';
  ctx.lineWidth = isSharp ? 3.5 : 4;
  ctx.stroke();

  if (!isSharp || glow > 0.25) {
    const lumGrad = ctx.createRadialGradient(ix, iy + ih * 0.36, 2, ix, iy + ih * 0.34, iw * 0.9);
    lumGrad.addColorStop(0, glow > 0.1 ? `rgba(255, 240, 175, ${0.38 + glow * 0.48})` : 'rgba(220, 248, 232, 0.26)');
    lumGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = lumGrad;
    ctx.beginPath();
    ctx.ellipse(ix, iy + ih * 0.2, iw * 0.82, ih * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep sharp pupil
  ctx.beginPath();
  ctx.ellipse(ix, iy + 1, iw * (isSharp ? 0.42 : 0.44), ih * (isSharp ? 0.44 : 0.48), 0, 0, Math.PI * 2);
  ctx.fillStyle = glow > 0.5 ? '#07120e' : '#0b0e14';
  ctx.fill();

  // Single crisp realistic glint for mature eyes; adorable dual bubbles ONLY for 'child'!
  ctx.fillStyle = isSharp ? 'rgba(255, 255, 255, 0.78)' : '#ffffff';
  if (isSharp) {
    ctx.beginPath();
    ctx.arc(ix - iw * 0.30, iy - ih * 0.28, iw * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(ix - iw * 0.32, iy - ih * 0.34, iw * 0.24, ih * 0.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    if (shape === 'child') {
      ctx.beginPath();
      ctx.arc(ix + iw * 0.28, iy + ih * 0.26, iw * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Bold sculpted upper lid — FLAT & INTENSE for 'sharp', graceful curve for 'almond'/'child'
  const lashW = style.lashThickness ?? (isSharp ? 13 : 15);
  ctx.save();
  ctx.strokeStyle = '#121218';
  ctx.lineWidth = lashW;
  ctx.lineCap = isSharp ? 'butt' : 'round';
  ctx.beginPath();
  if (isSharp) {
    const shH = curH * 0.62;
    const tiltIn = side * 6;
    ctx.moveTo(cx - w * 0.52, cy + 2 - shH * 0.30 + (side === -1 ? -4 : tiltIn));
    ctx.quadraticCurveTo(cx, cy - shH * 0.68, cx + w * 0.52, cy + 2 - shH * 0.30 + (side === 1 ? -4 : -tiltIn));
  } else {
    const useH = isAlmond ? curH * 0.78 : curH;
    ctx.moveTo(cx - w * 0.48, cy + 4 - useH * 0.08 + (side === -1 ? -2 : 4));
    ctx.quadraticCurveTo(cx, cy - useH * 0.58, cx + w * 0.49, cy + 4 - useH * 0.08 + (side === 1 ? -2 : 4));
  }
  ctx.stroke();

  // Lower lid edge + subtle weathered fatigue/grit shadow crease on grown icons!
  const grit = style.gritLine ?? (isSharp ? 0.42 : 0);
  ctx.strokeStyle = isSharp ? `rgba(22, 20, 26, ${0.42 + grit * 0.25})` : 'rgba(22, 20, 26, 0.45)';
  ctx.lineWidth = isSharp ? 4.5 : 3.5;
  ctx.beginPath();
  const lowY = isSharp ? cy + curH * 0.30 : cy + (isAlmond ? curH * 0.39 : curH * 0.5) + 3;
  ctx.moveTo(cx - w * 0.34, lowY);
  ctx.quadraticCurveTo(cx, lowY + (isSharp ? 4 : 6), cx + w * 0.34, lowY);
  ctx.stroke();

  if (grit > 0.1) {
    ctx.strokeStyle = `rgba(68, 52, 48, ${grit * 0.46})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.28, lowY + 13);
    ctx.quadraticCurveTo(cx, lowY + 18, cx + w * 0.26, lowY + 11);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMouth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  style: RobloxFaceStyle,
  lip: LipShape,
  mood: FaceMood
) {
  const open = Math.max(0, Math.min(1, lip.jawOpen));
  const spread = Math.max(-1, Math.min(1, lip.lipSpread));
  const round = Math.max(0, Math.min(1, lip.lipRound));
  const tint = style.lipTint ?? '#54262b';

  ctx.save();
  if (open < 0.11) {
    // Clean expressive anime rest mouth line (NO floating pink sausage!)
    const w = 44 + spread * 14 - round * 12;
    const curve = mood === 'warm' ? 14 : mood === 'grief' ? -11 : mood === 'weary' ? -4 : 2;
    ctx.strokeStyle = tint;
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - w, cy);
    ctx.quadraticCurveTo(cx, cy + curve, cx + w, cy);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Smooth expressive anime vowel shapes tailored cleanly to mood (solemn whisper vs warm smile!)
  const isSolemn = mood === 'grief' || mood === 'weary' || mood === 'guarded';
  const mw = Math.max(24, (isSolemn ? 48 : 58) + spread * 20 - round * 24) * (0.68 + open * 0.38);
  const mh = Math.max(16, (isSolemn ? 18 + open * 40 : 22 + open * 56) + round * 14);

  ctx.beginPath();
  if (round > 0.45) {
    // Cute rounded "O" / "U" vowel
    ctx.ellipse(cx, cy + open * 6, mw * 0.6, mh * 0.6, 0, 0, Math.PI * 2);
  } else if (isSolemn) {
    // Solemn slightly-arched open speaking mouth (never looks cheerful during grief!)
    ctx.moveTo(cx - mw * 0.82, cy + mh * 0.16);
    ctx.quadraticCurveTo(cx, cy - mh * 0.48, cx + mw * 0.82, cy + mh * 0.16);
    ctx.quadraticCurveTo(cx + mw * 0.72, cy + mh * 0.56, cx, cy + mh * 0.50);
    ctx.quadraticCurveTo(cx - mw * 0.72, cy + mh * 0.56, cx - mw * 0.82, cy + mh * 0.16);
    ctx.closePath();
  } else {
    // Warm expressive rounded-D speaking mouth
    ctx.moveTo(cx - mw * 0.85, cy - mh * 0.18);
    ctx.quadraticCurveTo(cx, cy - mh * 0.34, cx + mw * 0.85, cy - mh * 0.18);
    ctx.quadraticCurveTo(cx + mw * 0.78, cy + mh * 0.72, cx, cy + mh * 0.74);
    ctx.quadraticCurveTo(cx - mw * 0.78, cy + mh * 0.72, cx - mw * 0.85, cy - mh * 0.18);
    ctx.closePath();
  }

  // Warm deep plum-burgundy mouth interior
  ctx.save();
  ctx.fillStyle = '#3b151c';
  ctx.fill();
  ctx.clip();

  // Crisp subtle upper teeth strip when open enough (warm/awe or clear open vowels)
  if (open > (isSolemn ? 0.45 : 0.28) && round < 0.65) {
    ctx.fillStyle = '#f5f1ea';
    roundRect(ctx, cx - mw * 0.72, cy - mh * 0.38, mw * 1.44, Math.min(16, mh * 0.36), 4);
    ctx.fill();
  }

  // Soft muted tongue arc (warmer coral for smile, subtle muted rose for solemn speech)
  ctx.fillStyle = isSolemn ? '#9c4e56' : '#c86870';
  ctx.beginPath();
  ctx.ellipse(cx, cy + mh * 0.62, mw * 0.52, mh * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clean crisp dark lip outline hugging mouth
  ctx.strokeStyle = tint;
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * Mounts an ultra-crisp 512×512 dynamic 2D Roblox-anime face decal directly onto the front of `head`.
 * Replaces blocky 3D noses, thick pink sausage lips & creepy horizontal eyelid bars!
 */
export function createRobloxFace(
  head: THREE.Object3D,
  style: RobloxFaceStyle,
  width = 0.94,
  height = 0.94,
  zPos = 0.514,
  yPos = -0.02
): RobloxFaceController {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    roughness: 0.56,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const geo = new THREE.PlaneGeometry(width, height);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, yPos, zPos);
  mesh.renderOrder = 2;
  head.add(mesh);

  let lastKey = '';
  const update = (state: RobloxFaceState) => {
    // Quantize gently (~60 levels) so animations stay silky smooth without wasting CPU redraws
    const key = [
      Math.round(state.lip.jawOpen * 30),
      Math.round(state.lip.lipSpread * 12),
      Math.round(state.lip.lipRound * 12),
      Math.round(state.blink * 16),
      state.mood,
      Math.round((state.lookX ?? 0) * 10),
      Math.round((state.lookY ?? 0) * 10),
      Math.round((state.shadowTop ?? 0) * 12),
      Math.round((state.eyeGlow ?? 0) * 10),
    ].join('|');
    if (key === lastKey) return;
    lastKey = key;

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Subtle soft anime cheek blush
    if ((style.blushAlpha ?? 0.14) > 0.01) {
      const ba = style.blushAlpha ?? 0.14;
      const bc = style.blushColor ?? 'rgba(232, 132, 128, ';
      for (const sx of [-1, 1]) {
        const bx = SIZE * 0.5 + sx * 136;
        const by = 298;
        const g = ctx.createRadialGradient(bx, by, 4, bx, by, 46);
        g.addColorStop(0, `${bc}${ba})`);
        g.addColorStop(1, `${bc}0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(bx, by, 50, 26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dramatic upper-face shadow veil (inspired by frame 00:00:07.4!)
    const sh = Math.max(0, Math.min(0.92, state.shadowTop ?? 0));
    if (sh > 0.02) {
      const sg = ctx.createLinearGradient(0, 0, 0, 315);
      sg.addColorStop(0, `rgba(6, 9, 14, ${sh * 0.94})`);
      sg.addColorStop(0.62, `rgba(8, 12, 18, ${sh * 0.68})`);
      sg.addColorStop(1, 'rgba(8, 12, 18, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, SIZE, 325);
    }

    // Big gorgeous stylized Roblox eyes!
    const es = style.eyeScale ?? 1.0;
    const ew = 104 * es;
    const eh = 112 * es;
    drawEye(ctx, SIZE * 0.5 - 102, 232, ew, eh, -1, style, state);
    drawEye(ctx, SIZE * 0.5 + 102, 232, ew, eh, 1, style, state);

    // Strong sculpted brows — tighter & lower above eyes on 'sharp' adult warriors!
    const isSharpBrow = (style.eyeShape ?? 'sharp') === 'sharp';
    const baseTilt = isSharpBrow ? 0.08 : 0.0;
    const tilt = (state.mood === 'grief' ? -0.22 : state.mood === 'weary' ? -0.10 : state.mood === 'guarded' ? 0.18 : state.mood === 'awe' ? -0.06 : 0.0) + baseTilt;
    const raise = (state.mood === 'awe' ? -10 : state.mood === 'grief' ? -3 : state.mood === 'guarded' ? 8 : 0) + (isSharpBrow ? 22 : 0);
    ctx.save();
    ctx.strokeStyle = style.browColor;
    ctx.lineWidth = style.browThickness ?? (isSharpBrow ? 15 : 11);
    ctx.lineCap = isSharpBrow ? 'butt' : 'round';
    for (const side of [-1, 1] as const) {
      const bx = SIZE * 0.5 + side * 102;
      const by = 148 + raise;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(side * -tilt);
      ctx.beginPath();
      ctx.moveTo(-46, isSharpBrow ? 2 : 4);
      ctx.quadraticCurveTo(0, isSharpBrow ? -2 : -7, 46, isSharpBrow ? 2 : 6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Optional clean painted smith beard (under mouth so speaking lips NEVER clip!)
    if (style.beardColor) {
      ctx.save();
      ctx.fillStyle = style.beardColor;
      ctx.beginPath();
      ctx.moveTo(SIZE * 0.5 - 155, 340);
      ctx.quadraticCurveTo(SIZE * 0.5 - 175, 488, SIZE * 0.5, 496);
      ctx.quadraticCurveTo(SIZE * 0.5 + 175, 488, SIZE * 0.5 + 155, 340);
      ctx.quadraticCurveTo(SIZE * 0.5 + 88, 365, SIZE * 0.5, 362);
      ctx.quadraticCurveTo(SIZE * 0.5 - 88, 365, SIZE * 0.5 - 155, 340);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Cute minimal anime nose hint (ZERO chunky 3D cube nose!)
    ctx.save();
    ctx.fillStyle = 'rgba(130, 88, 74, 0.34)';
    if (style.noseStyle === 'tinyLine') {
      ctx.strokeStyle = 'rgba(110, 74, 62, 0.38)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(SIZE * 0.5 - 3, 294);
      ctx.lineTo(SIZE * 0.5 + 4, 310);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(SIZE * 0.5, 304, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Silky-smooth animated lip-sync mouth!
    drawMouth(ctx, SIZE * 0.5, 366, style, state.lip, state.mood);

    // Optional clean mustache hugging upper lip cleanly above open mouth
    if (style.mustacheColor) {
      ctx.save();
      ctx.fillStyle = style.mustacheColor;
      ctx.beginPath();
      ctx.moveTo(SIZE * 0.5 - 88, 344);
      ctx.quadraticCurveTo(SIZE * 0.5 - 42, 314, SIZE * 0.5, 326);
      ctx.quadraticCurveTo(SIZE * 0.5 + 42, 314, SIZE * 0.5 + 88, 344);
      ctx.quadraticCurveTo(SIZE * 0.5 + 42, 352, SIZE * 0.5, 338);
      ctx.quadraticCurveTo(SIZE * 0.5 - 42, 352, SIZE * 0.5 - 88, 344);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    texture.needsUpdate = true;
  };

  // Render initial rest frame immediately
  update({ lip: { jawOpen: 0, lipSpread: 0, lipRound: 0, lipPress: 0 }, blink: 0, mood: 'weary' });

  return {
    mesh,
    texture,
    update,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      texture.dispose();
    },
  };
}
