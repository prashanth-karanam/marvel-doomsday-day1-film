import * as THREE from 'three';

export interface TextureBundle {
  doomCloth: THREE.CanvasTexture;
  doomSteel: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  thorArmor: THREE.CanvasTexture;
  thorChain: THREE.CanvasTexture;
  capScale: THREE.CanvasTexture;
  capScaleBump: THREE.CanvasTexture;
  capShield: THREE.CanvasTexture;
  spideyTorso: THREE.CanvasTexture;
  spideyBack: THREE.CanvasTexture;
  spideyWeb: THREE.CanvasTexture;
  spideyHead: THREE.CanvasTexture;
  lokiCoat: THREE.CanvasTexture;
  antmanSuit: THREE.CanvasTexture;
  f4Suit: THREE.CanvasTexture;
  f4TorchSuit: THREE.CanvasTexture;
  thingRock: THREE.CanvasTexture;
  thingRockBump: THREE.CanvasTexture;
  wolverineSuit: THREE.CanvasTexture;
  cyclopsSuit: THREE.CanvasTexture;
  stormSuit: THREE.CanvasTexture;
  magnetoArmor: THREE.CanvasTexture;
  arenaFloor: THREE.CanvasTexture;
  arenaFloorBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalize(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat: boolean,
  maxAniso: number,
  rx = 1,
  ry = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

// Deterministic pseudo-random so textures always look crisp and identical
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawFourBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, bg: string, fg: string, glow?: string) {
  ctx.save();
  if (glow) {
    ctx.strokeStyle = glow;
    ctx.lineWidth = r * 0.24;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = r * 0.14;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = `900 ${Math.round(r * 1.45)}px "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('4', cx, cy + r * 0.06);
  ctx.restore();
}

export function createTextureBundle(maxAniso: number): TextureBundle {
  const all: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Doom Emerald Weave Cloth
  const [cDoomC, xDC] = makeCanvas(256);
  xDC.fillStyle = '#12331f';
  xDC.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const d = Math.abs(((x + y) % 32) - 16) + Math.abs(((x - y + 256) % 32) - 16);
      xDC.fillStyle = d < 5 || d === 12 ? '#215434' : (x + y) % 8 === 0 ? '#163f26' : '#0b2113';
      xDC.fillRect(x, y, 4, 4);
    }
  }
  const doomGrad = xDC.createLinearGradient(0, 0, 256, 0);
  doomGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
  doomGrad.addColorStop(0.5, 'rgba(0,0,0,0.02)');
  doomGrad.addColorStop(1, 'rgba(0,0,0,0.42)');
  xDC.fillStyle = doomGrad;
  xDC.fillRect(0, 0, 256, 256);
  const doomCloth = reg(finalize(cDoomC, true, false, maxAniso));

  // 2. Brushed Steel & Rivets + Bump
  const [cSteel, xS] = makeCanvas(256);
  const [cSteelB, xSB] = makeCanvas(256);
  const rS = rng(101);
  xS.fillStyle = '#8b95a0';
  xS.fillRect(0, 0, 256, 256);
  xSB.fillStyle = '#808080';
  xSB.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const px = rS() * 256;
    const py = rS() * 256;
    const l = 10 + rS() * 34;
    const bright = rS() > 0.5;
    xS.strokeStyle = bright ? 'rgba(255,255,255,0.12)' : 'rgba(15,20,28,0.16)';
    xS.lineWidth = 1;
    xS.beginPath();
    xS.moveTo(px, py);
    xS.lineTo(px + l, py + (rS() - 0.5) * 2);
    xS.stroke();
    xSB.strokeStyle = bright ? '#989898' : '#666666';
    xSB.beginPath();
    xSB.moveTo(px, py);
    xSB.lineTo(px + l, py);
    xSB.stroke();
  }
  xS.strokeStyle = '#252c35';
  xS.lineWidth = 8;
  xS.strokeRect(4, 4, 248, 248);
  xS.strokeStyle = '#cfd8e3';
  xS.lineWidth = 2;
  xS.strokeRect(14, 14, 228, 228);
  xSB.strokeStyle = '#333333';
  xSB.lineWidth = 8;
  xSB.strokeRect(4, 4, 248, 248);
  for (const [rx, ry] of [[24, 24], [232, 24], [24, 232], [232, 232]]) {
    xS.fillStyle = '#303945';
    xS.beginPath();
    xS.arc(rx, ry, 5.5, 0, Math.PI * 2);
    xS.fill();
    xS.fillStyle = '#dbe4ee';
    xS.beginPath();
    xS.arc(rx - 1.5, ry - 1.5, 2.2, 0, Math.PI * 2);
    xS.fill();
    xSB.fillStyle = '#e0e0e0';
    xSB.beginPath();
    xSB.arc(rx, ry, 5, 0, Math.PI * 2);
    xSB.fill();
  }
  const doomSteel = reg(finalize(cSteel, true, false, maxAniso));
  const steelBump = reg(finalize(cSteelB, false, false, maxAniso));

  // 3. Thor Asgardian Engraved Dark Plate
  const [cTh, xTh] = makeCanvas(256);
  const rTh = rng(202);
  xTh.fillStyle = '#1b222c';
  xTh.fillRect(0, 0, 256, 256);
  // Subtle leather-metal grain
  for (let i = 0; i < 650; i++) {
    xTh.fillStyle = rTh() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
    xTh.fillRect(rTh() * 256, rTh() * 256, 14, 2);
  }
  // Engraved chevron ribs & Norse gold-blue seam inlays
  xTh.strokeStyle = '#3b485b';
  xTh.lineWidth = 6;
  xTh.strokeRect(8, 8, 240, 240);
  xTh.strokeStyle = '#0c1016';
  xTh.lineWidth = 5;
  for (const y of [58, 128, 198]) {
    xTh.beginPath();
    xTh.moveTo(16, y - 10);
    xTh.lineTo(128, y + 18);
    xTh.lineTo(240, y - 10);
    xTh.stroke();
  }
  xTh.strokeStyle = 'rgba(125,211,252,0.32)';
  xTh.lineWidth = 2;
  xTh.beginPath();
  xTh.moveTo(128, 18);
  xTh.lineTo(128, 238);
  xTh.moveTo(28, 128);
  xTh.lineTo(228, 128);
  xTh.stroke();
  const thorArmor = reg(finalize(cTh, true, false, maxAniso));

  // 4. Thor Chainmail
  const [cCh, xCh] = makeCanvas(128);
  xCh.fillStyle = '#1a2029';
  xCh.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      xCh.strokeStyle = (x + y) % 16 === 0 ? '#a1b2c7' : '#526275';
      xCh.lineWidth = 2;
      xCh.beginPath();
      xCh.arc(x + ((y / 8) % 2) * 4, y, 3.6, 0, Math.PI * 2);
      xCh.stroke();
    }
  }
  const thorChain = reg(finalize(cCh, true, true, maxAniso, 2, 2));

  // 5. Captain America Interlocking Tactical Scale Mail + Bump
  const [cCap, xCap] = makeCanvas(256);
  const [cCapB, xCapB] = makeCanvas(256);
  xCap.fillStyle = '#102954';
  xCap.fillRect(0, 0, 256, 256);
  xCapB.fillStyle = '#303030';
  xCapB.fillRect(0, 0, 256, 256);
  for (let y = -16; y < 280; y += 16) {
    const off = (Math.floor((y + 16) / 16) % 2) * 12;
    for (let x = -12; x < 276; x += 24) {
      const gx = x + off;
      const g = xCap.createLinearGradient(gx, y - 6, gx, y + 12);
      g.addColorStop(0, '#27539e');
      g.addColorStop(1, '#122f63');
      xCap.fillStyle = g;
      xCap.beginPath();
      xCap.moveTo(gx - 11, y - 4);
      xCap.lineTo(gx + 11, y - 4);
      xCap.lineTo(gx + 10, y + 5);
      xCap.lineTo(gx, y + 12);
      xCap.lineTo(gx - 10, y + 5);
      xCap.closePath();
      xCap.fill();
      xCap.strokeStyle = '#07142a';
      xCap.lineWidth = 2;
      xCap.stroke();
      xCap.strokeStyle = 'rgba(191,219,254,0.28)';
      xCap.lineWidth = 1;
      xCap.beginPath();
      xCap.moveTo(gx - 8, y - 2);
      xCap.lineTo(gx + 8, y - 2);
      xCap.stroke();

      xCapB.fillStyle = '#c8c8c8';
      xCapB.beginPath();
      xCapB.moveTo(gx - 10, y - 3);
      xCapB.lineTo(gx + 10, y - 3);
      xCapB.lineTo(gx, y + 11);
      xCapB.closePath();
      xCapB.fill();
    }
  }
  const capScale = reg(finalize(cCap, true, true, maxAniso, 1, 1));
  const capScaleBump = reg(finalize(cCapB, false, true, maxAniso, 1, 1));

  // 6. Captain America Vibranium Shield
  const [cSh, xSh] = makeCanvas(512);
  const scx = 256;
  const scy = 256;
  const drawRing = (r: number, col: string) => {
    xSh.fillStyle = col;
    xSh.beginPath();
    xSh.arc(scx, scy, r, 0, Math.PI * 2);
    xSh.fill();
  };
  drawRing(256, '#7f1d1d');
  drawRing(248, '#dc2626');
  drawRing(202, '#e2e8f0');
  drawRing(154, '#c81e1e');
  drawRing(106, '#1e3a8a');
  // Radial brushed metal sheen
  const rSh = rng(303);
  for (let i = 0; i < 240; i++) {
    const r = 10 + rSh() * 242;
    xSh.strokeStyle = rSh() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)';
    xSh.lineWidth = 1 + rSh() * 1.5;
    xSh.beginPath();
    xSh.arc(scx, scy, r, rSh() * 6, rSh() * 6 + 1.5);
    xSh.stroke();
  }
  // Crisp metallic divider bevel rings
  for (const r of [202, 154, 106]) {
    xSh.strokeStyle = 'rgba(0,0,0,0.35)';
    xSh.lineWidth = 3;
    xSh.beginPath();
    xSh.arc(scx, scy, r, 0, Math.PI * 2);
    xSh.stroke();
  }
  xSh.fillStyle = '#f8fafc';
  xSh.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? 94 : 36;
    const px = scx + Math.cos(a) * rad;
    const py = scy + Math.sin(a) * rad;
    if (i === 0) xSh.moveTo(px, py);
    else xSh.lineTo(px, py);
  }
  xSh.closePath();
  xSh.fill();
  const capShield = reg(finalize(cSh, true, false, maxAniso));

  // 7. Spider-Man Advanced Suit 2.0 Torso (Front + Back + Limbs + Head Webbing)
  const makeSpideyChest = (isBack: boolean) => {
    const [c, x] = makeCanvas(512);
    // Athletic cobalt blue side panels
    x.fillStyle = '#0c2459';
    x.fillRect(0, 0, 512, 512);
    // Vibrant crimson core
    x.fillStyle = '#d61c2e';
    x.beginPath();
    x.moveTo(76, 0);
    x.lineTo(436, 0);
    x.lineTo(400, 310);
    x.lineTo(310, 420);
    x.lineTo(256, 448);
    x.lineTo(202, 420);
    x.lineTo(112, 310);
    x.closePath();
    x.fill();
    // Crisp dark web grid clipped to red core
    x.save();
    x.clip();
    x.strokeStyle = 'rgba(20,2,6,0.68)';
    x.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      x.beginPath();
      x.moveTo(256, 210);
      x.lineTo(256 + Math.cos(a) * 320, 210 + Math.sin(a) * 320);
      x.stroke();
    }
    for (const r of [42, 84, 128, 174, 224, 276]) {
      x.beginPath();
      x.arc(256, 210, r, 0, Math.PI * 2);
      x.stroke();
    }
    x.restore();
    // White carbon-fiber piping
    x.strokeStyle = 'rgba(241,245,249,0.55)';
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(76, 0);
    x.lineTo(112, 310);
    x.lineTo(256, 448);
    x.lineTo(400, 310);
    x.lineTo(436, 0);
    x.stroke();
    // Bold Insomniac White Spider Emblem
    x.fillStyle = '#ffffff';
    x.strokeStyle = '#ffffff';
    x.lineCap = 'round';
    x.lineJoin = 'round';
    if (!isBack) {
      x.beginPath();
      x.ellipse(256, 232, 26, 44, 0, 0, Math.PI * 2);
      x.fill();
      x.beginPath();
      x.ellipse(256, 172, 16, 18, 0, 0, Math.PI * 2);
      x.fill();
      x.lineWidth = 17;
      for (const s of [-1, 1]) {
        x.beginPath(); x.moveTo(256, 180); x.lineTo(256 + s * 92, 126); x.lineTo(256 + s * 176, 44); x.stroke();
        x.beginPath(); x.moveTo(256, 200); x.lineTo(256 + s * 116, 166); x.lineTo(256 + s * 204, 108); x.stroke();
        x.beginPath(); x.moveTo(256, 224); x.lineTo(256 + s * 112, 266); x.lineTo(256 + s * 182, 376); x.stroke();
        x.beginPath(); x.moveTo(256, 248); x.lineTo(256 + s * 78, 306); x.lineTo(256 + s * 104, 422); x.stroke();
      }
    } else {
      x.beginPath();
      x.ellipse(256, 238, 34, 52, 0, 0, Math.PI * 2);
      x.fill();
      x.beginPath();
      x.ellipse(256, 168, 18, 22, 0, 0, Math.PI * 2);
      x.fill();
      x.lineWidth = 19;
      for (const s of [-1, 1]) {
        x.beginPath(); x.moveTo(256, 182); x.lineTo(256 + s * 88, 102); x.lineTo(256 + s * 158, 32); x.stroke();
        x.beginPath(); x.moveTo(256, 202); x.lineTo(256 + s * 124, 152); x.lineTo(256 + s * 194, 96); x.stroke();
        x.beginPath(); x.moveTo(256, 228); x.lineTo(256 + s * 124, 286); x.lineTo(256 + s * 184, 404); x.stroke();
        x.beginPath(); x.moveTo(256, 256); x.lineTo(256 + s * 82, 336); x.lineTo(256 + s * 98, 456); x.stroke();
      }
    }
    return reg(finalize(c, true, false, maxAniso));
  };
  const spideyTorso = makeSpideyChest(false);
  const spideyBack = makeSpideyChest(true);

  const [cSW, xSW] = makeCanvas(256);
  xSW.fillStyle = '#d61c2e';
  xSW.fillRect(0, 0, 256, 256);
  xSW.strokeStyle = 'rgba(20,2,6,0.58)';
  xSW.lineWidth = 3;
  for (let i = 0; i <= 256; i += 24) {
    xSW.beginPath(); xSW.moveTo(i, 0); xSW.lineTo(i, 256); xSW.stroke();
    xSW.beginPath(); xSW.moveTo(0, i); xSW.lineTo(256, i); xSW.stroke();
  }
  const spideyWeb = reg(finalize(cSW, true, true, maxAniso, 1, 1));

  // Head radial webbing
  const [cSH, xSH] = makeCanvas(256);
  xSH.fillStyle = '#d61c2e';
  xSH.fillRect(0, 0, 256, 256);
  xSH.strokeStyle = 'rgba(24,2,6,0.68)';
  xSH.lineWidth = 2.5;
  for (let x = 0; x <= 256; x += 22) {
    xSH.beginPath(); xSH.moveTo(x, 0); xSH.lineTo(x, 256); xSH.stroke();
  }
  for (let y = 0; y <= 256; y += 22) {
    xSH.beginPath(); xSH.moveTo(0, y);
    for (let x = 0; x <= 256; x += 22) {
      xSH.quadraticCurveTo(x + 11, y + 6, x + 22, y);
    }
    xSH.stroke();
  }
  const spideyHead = reg(finalize(cSH, true, true, maxAniso, 1, 1));

  // 8. Loki Embroidered Emerald-Gold Coat
  const [cLoki, xL] = makeCanvas(256);
  xL.fillStyle = '#0e331e';
  xL.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const d = Math.abs(((x + y) % 32) - 16) + Math.abs(((x - y + 256) % 32) - 16);
      xL.fillStyle = d < 4 ? '#1f613b' : (x + y) % 8 === 0 ? '#124026' : '#092114';
      xL.fillRect(x, y, 4, 4);
    }
  }
  xL.strokeStyle = '#eab308';
  xL.lineWidth = 7;
  xL.beginPath(); xL.moveTo(128, 0); xL.lineTo(128, 256); xL.stroke();
  xL.lineWidth = 3;
  for (const ox of [28, 228]) {
    xL.beginPath(); xL.moveTo(ox, 0); xL.lineTo(ox, 256); xL.stroke();
  }
  xL.strokeStyle = 'rgba(250,204,21,0.68)';
  xL.lineWidth = 4;
  for (let y = 32; y < 240; y += 44) {
    xL.beginPath(); xL.moveTo(64, y); xL.lineTo(128, y + 24); xL.lineTo(192, y); xL.stroke();
  }
  const lokiCoat = reg(finalize(cLoki, true, false, maxAniso));

  // 9. Ant-Man Pym Tech Suit
  const [cAnt, xA] = makeCanvas(256);
  xA.fillStyle = '#18181b';
  xA.fillRect(0, 0, 256, 256);
  // Subtle hex leather texture
  xA.strokeStyle = '#27272a';
  xA.lineWidth = 2;
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      xA.strokeRect(x + ((y / 16) % 2) * 8, y, 16, 16);
    }
  }
  // Crimson racing V-panels
  xA.fillStyle = '#b91c1c';
  xA.beginPath();
  xA.moveTo(28, 0); xA.lineTo(86, 0); xA.lineTo(128, 128); xA.lineTo(96, 256); xA.lineTo(44, 256); xA.lineTo(66, 128); xA.closePath(); xA.fill();
  xA.beginPath();
  xA.moveTo(228, 0); xA.lineTo(170, 0); xA.lineTo(128, 128); xA.lineTo(160, 256); xA.lineTo(212, 256); xA.lineTo(190, 128); xA.closePath(); xA.fill();
  // Silver piping
  xA.strokeStyle = '#e4e4e7';
  xA.lineWidth = 5;
  xA.beginPath();
  xA.moveTo(86, 0); xA.lineTo(128, 128); xA.lineTo(170, 0); xA.stroke();
  const antmanSuit = reg(finalize(cAnt, true, false, maxAniso));

  // 10. Fantastic Four Classic/Modern Navy & White Suit + Torch Suit
  const [cF4, xF4] = makeCanvas(256);
  xF4.fillStyle = '#14387a';
  xF4.fillRect(0, 0, 256, 256);
  // Subtle micro-ribbed unstable molecule weave
  xF4.strokeStyle = 'rgba(147,197,253,0.16)';
  xF4.lineWidth = 2;
  for (let y = 0; y < 256; y += 12) {
    xF4.beginPath(); xF4.moveTo(0, y); xF4.lineTo(256, y); xF4.stroke();
  }
  // White collar & shoulder yoke
  xF4.fillStyle = '#f1f5f9';
  xF4.fillRect(0, 0, 256, 44);
  xF4.fillStyle = '#0c234d';
  xF4.fillRect(0, 44, 256, 8);
  xF4.fillRect(0, 0, 26, 256);
  xF4.fillRect(230, 0, 26, 256);
  drawFourBadge(xF4, 128, 126, 48, '#f8fafc', '#14387a', '#60a5fa');
  const f4Suit = reg(finalize(cF4, true, false, maxAniso));

  const [cF4T, xF4T] = makeCanvas(256);
  const rFt = rng(303);
  xF4T.fillStyle = '#9a1b06';
  xF4T.fillRect(0, 0, 256, 256);
  const tGrad = xF4T.createRadialGradient(128, 120, 18, 128, 128, 170);
  tGrad.addColorStop(0, '#fff7aa');
  tGrad.addColorStop(0.38, '#fb923c');
  tGrad.addColorStop(0.75, '#ea580c');
  tGrad.addColorStop(1, '#7c2d12');
  xF4T.fillStyle = tGrad;
  xF4T.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const fx = rFt() * 256;
    const fy = rFt() * 256;
    const fr = 10 + rFt() * 32;
    const fg = xF4T.createRadialGradient(fx, fy, 1, fx, fy, fr);
    fg.addColorStop(0, i % 3 === 0 ? 'rgba(255,250,180,0.55)' : 'rgba(255,120,20,0.4)');
    fg.addColorStop(1, 'rgba(180,30,0,0)');
    xF4T.fillStyle = fg;
    xF4T.beginPath();
    xF4T.arc(fx, fy, fr, 0, Math.PI * 2);
    xF4T.fill();
  }
  drawFourBadge(xF4T, 128, 126, 48, '#7c2d12', '#fef08a', '#f97316');
  const f4TorchSuit = reg(finalize(cF4T, true, false, maxAniso));

  // 11. The Thing Rugged Organic Craggy Stone Plates + Bump (irregular polygons!)
  const [cRk, xRk] = makeCanvas(256);
  const [cRkB, xRkB] = makeCanvas(256);
  const rRk = rng(404);
  xRk.fillStyle = '#3b1908';
  xRk.fillRect(0, 0, 256, 256);
  xRkB.fillStyle = '#181818';
  xRkB.fillRect(0, 0, 256, 256);
  // Seed jittered Voronoi cells
  const cells: { x: number; y: number; shade: number; g: number; b: number; bv: number }[] = [];
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      cells.push({
        x: gx * 64 + 16 + rRk() * 32,
        y: gy * 64 + 16 + rRk() * 32,
        shade: Math.floor(194 + (rRk() - 0.5) * 38),
        g: Math.floor(104 + (rRk() - 0.5) * 26),
        b: Math.floor(38 + (rRk() - 0.5) * 16),
        bv: Math.floor(175 + rRk() * 70),
      });
    }
  }
  const imgRk = xRk.getImageData(0, 0, 256, 256);
  const imgRkB = xRkB.getImageData(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      let d1 = 1e9;
      let d2 = 1e9;
      let best = cells[0];
      for (const c of cells) {
        let dx = Math.abs(x - c.x);
        let dy = Math.abs(y - c.y);
        if (dx > 128) dx = 256 - dx;
        if (dy > 128) dy = 256 - dy;
        const d = Math.hypot(dx, dy);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          best = c;
        } else if (d < d2) {
          d2 = d;
        }
      }
      const edge = d2 - d1;
      const idx = (y * 256 + x) * 4;
      if (edge < 4.0) {
        // Dark craggy stone fissure
        imgRk.data[idx] = 62;
        imgRk.data[idx + 1] = 28;
        imgRk.data[idx + 2] = 10;
        imgRk.data[idx + 3] = 255;
        imgRkB.data[idx] = 24;
        imgRkB.data[idx + 1] = 24;
        imgRkB.data[idx + 2] = 24;
        imgRkB.data[idx + 3] = 255;
      } else {
        const hi = edge < 8.5 ? 18 : 0;
        imgRk.data[idx] = Math.min(255, best.shade + hi);
        imgRk.data[idx + 1] = Math.min(255, best.g + hi * 0.7);
        imgRk.data[idx + 2] = Math.min(255, best.b + hi * 0.4);
        imgRk.data[idx + 3] = 255;
        const bv = Math.min(255, best.bv + (edge < 9 ? 15 : 0));
        imgRkB.data[idx] = bv;
        imgRkB.data[idx + 1] = bv;
        imgRkB.data[idx + 2] = bv;
        imgRkB.data[idx + 3] = 255;
      }
    }
  }
  xRk.putImageData(imgRk, 0, 0);
  xRkB.putImageData(imgRkB, 0, 0);
  const thingRock = reg(finalize(cRk, true, true, maxAniso, 1, 1));
  const thingRockBump = reg(finalize(cRkB, false, true, maxAniso, 1, 1));

  // 12. Wolverine Classic Yellow/Blue/Black Tiger-Stripe Suit
  const [cWol, xW] = makeCanvas(256);
  xW.fillStyle = '#facc15';
  xW.fillRect(0, 0, 256, 256);
  // Blue side abs panels
  xW.fillStyle = '#1d4ed8';
  xW.fillRect(0, 128, 44, 128);
  xW.fillRect(212, 128, 44, 128);
  // Iconic black chevron tiger stripes
  xW.fillStyle = '#0f172a';
  for (const sy of [60, 118, 176]) {
    for (const side of [-1, 1]) {
      xW.beginPath();
      xW.moveTo(128 + side * 128, sy - 16);
      xW.lineTo(128 + side * 38, sy + 6);
      xW.lineTo(128 + side * 128, sy + 20);
      xW.closePath();
      xW.fill();
    }
  }
  xW.strokeStyle = 'rgba(0,0,0,0.22)';
  xW.lineWidth = 3;
  xW.beginPath(); xW.moveTo(128, 40); xW.lineTo(128, 256); xW.stroke();
  const wolverineSuit = reg(finalize(cWol, true, false, maxAniso));

  // 13. Cyclops Navy & Gold Harness Suit
  const [cCyc, xCyc] = makeCanvas(256);
  xCyc.fillStyle = '#173678';
  xCyc.fillRect(0, 0, 256, 256);
  xCyc.strokeStyle = 'rgba(147,197,253,0.18)';
  xCyc.lineWidth = 2;
  for (let i = 0; i < 256; i += 24) {
    xCyc.beginPath(); xCyc.moveTo(i, 0); xCyc.lineTo(i, 256); xCyc.stroke();
  }
  // Yellow diagonal tactical strap
  xCyc.fillStyle = '#facc15';
  xCyc.beginPath();
  xCyc.moveTo(30, 0); xCyc.lineTo(74, 0); xCyc.lineTo(220, 256); xCyc.lineTo(174, 256);
  xCyc.closePath(); xCyc.fill();
  // Round red/black X badge on strap
  xCyc.fillStyle = '#0f172a';
  xCyc.beginPath(); xCyc.arc(100, 108, 24, 0, Math.PI * 2); xCyc.fill();
  xCyc.strokeStyle = '#ef4444'; xCyc.lineWidth = 6;
  xCyc.beginPath(); xCyc.moveTo(86, 94); xCyc.lineTo(114, 122); xCyc.moveTo(114, 94); xCyc.lineTo(86, 122); xCyc.stroke();
  const cyclopsSuit = reg(finalize(cCyc, true, false, maxAniso));

  // 14. Storm Regal Black & Silver/Gold Suit
  const [cStm, xStm] = makeCanvas(256);
  xStm.fillStyle = '#111827';
  xStm.fillRect(0, 0, 256, 256);
  xStm.strokeStyle = '#e5e7eb';
  xStm.lineWidth = 5;
  xStm.beginPath(); xStm.moveTo(32, 0); xStm.lineTo(128, 128); xStm.lineTo(224, 0); xStm.stroke();
  xStm.strokeStyle = '#facc15';
  xStm.lineWidth = 3;
  xStm.beginPath(); xStm.moveTo(128, 128); xStm.lineTo(128, 256); xStm.stroke();
  xStm.fillStyle = '#facc15';
  xStm.beginPath(); xStm.arc(128, 128, 14, 0, Math.PI * 2); xStm.fill();
  const stormSuit = reg(finalize(cStm, true, false, maxAniso));

  // 15. Magneto Crimson & Royal Purple Armored Plate
  const [cMag, xMag] = makeCanvas(256);
  xMag.fillStyle = '#7f1d1d';
  xMag.fillRect(0, 0, 256, 256);
  xMag.fillStyle = '#581c87';
  xMag.beginPath();
  xMag.moveTo(0, 0); xMag.lineTo(256, 0); xMag.lineTo(220, 120); xMag.lineTo(128, 168); xMag.lineTo(36, 120);
  xMag.closePath(); xMag.fill();
  xMag.strokeStyle = '#d8b4fe';
  xMag.lineWidth = 4;
  xMag.beginPath(); xMag.moveTo(36, 120); xMag.lineTo(128, 168); xMag.lineTo(220, 120); xMag.stroke();
  const magnetoArmor = reg(finalize(cMag, true, false, maxAniso));

  // 16. Arena Carved Stone Floor + Bump
  const [cFl, xFl] = makeCanvas(512);
  const [cFlB, xFlB] = makeCanvas(512);
  const rFl = rng(505);
  xFl.fillStyle = '#242b33';
  xFl.fillRect(0, 0, 512, 512);
  xFlB.fillStyle = '#707070';
  xFlB.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const px = rFl() * 512;
    const py = rFl() * 512;
    const bright = rFl() > 0.5;
    xFl.fillStyle = bright ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.14)';
    xFl.fillRect(px, py, 3, 3);
    xFlB.fillStyle = bright ? '#969696' : '#555555';
    xFlB.fillRect(px, py, 3, 3);
  }
  xFl.strokeStyle = 'rgba(255,255,255,0.14)';
  xFl.lineWidth = 3;
  xFl.strokeRect(4, 4, 504, 504);
  xFl.strokeStyle = 'rgba(255,255,255,0.06)';
  xFl.lineWidth = 2;
  xFl.strokeRect(128, 128, 256, 256);
  xFlB.strokeStyle = '#303030';
  xFlB.lineWidth = 6;
  xFlB.strokeRect(4, 4, 504, 504);
  const arenaFloor = reg(finalize(cFl, true, true, maxAniso, 10, 10));
  const arenaFloorBump = reg(finalize(cFlB, false, true, maxAniso, 10, 10));

  // 17. Contact Shadow Radial Disc
  const [cCS, xCS] = makeCanvas(128);
  const cg = xCS.createRadialGradient(64, 64, 4, 64, 64, 62);
  cg.addColorStop(0, 'rgba(0,0,0,0.85)');
  cg.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  xCS.fillStyle = cg;
  xCS.fillRect(0, 0, 128, 128);
  const contactShadow = reg(finalize(cCS, true, false, maxAniso));

  return {
    doomCloth,
    doomSteel,
    steelBump,
    thorArmor,
    thorChain,
    capScale,
    capScaleBump,
    capShield,
    spideyTorso,
    spideyBack,
    spideyWeb,
    spideyHead,
    lokiCoat,
    antmanSuit,
    f4Suit,
    f4TorchSuit,
    thingRock,
    thingRockBump,
    wolverineSuit,
    cyclopsSuit,
    stormSuit,
    magnetoArmor,
    arenaFloor,
    arenaFloorBump,
    contactShadow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
