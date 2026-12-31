import * as THREE from 'three';

export interface Day1Textures {
  cobbleAlbedo: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  cobbleRoughness: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  plasterWallBump: THREE.CanvasTexture;
  timberBeam: THREE.CanvasTexture;
  slateRoof: THREE.CanvasTexture;
  slateRoofBump: THREE.CanvasTexture;
  dressedStone: THREE.CanvasTexture;
  dressedStoneBump: THREE.CanvasTexture;
  verdigrisCopper: THREE.CanvasTexture;
  agedBronze: THREE.CanvasTexture;
  castleSlate: THREE.CanvasTexture;
  castleSlateBump: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  woodPlankBump: THREE.CanvasTexture;
  sootStone: THREE.CanvasTexture;
  chalkEquations: THREE.CanvasTexture;
  watchDial: THREE.CanvasTexture;
  radioDial: THREE.CanvasTexture;
  starChart: THREE.CanvasTexture;
  ashBed: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  softSnow: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Deterministic LCG pseudo-random generator for reproducible procedural textures.
 */
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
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
  tex.anisotropy = Math.max(1, Math.min(maxAniso || 1, 8));
  tex.needsUpdate = true;
  return tex;
}

export function createDay1Textures(maxAniso: number): Day1Textures {
  const all: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture): THREE.CanvasTexture => {
    all.push(t);
    return t;
  };

  // 1. Cobblestone Albedo / Bump / Roughness (damp cobbles 0.35-0.50 vs matte snow 0.88-0.95)
  const [cCobA, xCobA] = makeCanvas(512);
  const [cCobB, xCobB] = makeCanvas(512);
  const [cCobR, xCobR] = makeCanvas(512);
  const rCob = createSeededRng(1013);
  // Snow-packed mortar joints
  xCobA.fillStyle = '#aebbc9';
  xCobA.fillRect(0, 0, 512, 512);
  xCobB.fillStyle = '#383838';
  xCobB.fillRect(0, 0, 512, 512);
  // Matte snow roughness ~0.91 -> 232
  xCobR.fillStyle = 'rgb(232,232,232)';
  xCobR.fillRect(0, 0, 512, 512);

  const cobRows = 12;
  const rowH = 512 / cobRows;
  for (let row = 0; row < cobRows; row++) {
    const offset = (row % 2) * 28 + (rCob() - 0.5) * 8;
    const cols = 9;
    const colW = 512 / cols;
    for (let col = -1; col <= cols; col++) {
      const w = colW - 8 + (rCob() - 0.5) * 8;
      const h = rowH - 8 + (rCob() - 0.5) * 5;
      const cx = col * colW + offset + colW * 0.5;
      const cy = row * rowH + rowH * 0.5 + (rCob() - 0.5) * 3;
      const shade = Math.floor(48 + rCob() * 34);
      const blueTint = Math.floor(10 + rCob() * 14);
      const snowCovered = rCob() > 0.72;

      const drawRoundedStone = (ctx: CanvasRenderingContext2D, rCorner: number) => {
        const hw = w * 0.5;
        const hh = h * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx - hw + rCorner, cy - hh);
        ctx.lineTo(cx + hw - rCorner, cy - hh);
        ctx.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + rCorner);
        ctx.lineTo(cx + hw, cy + hh - rCorner);
        ctx.quadraticCurveTo(cx + hw, cy + hh, cx + hw - rCorner, cy + hh);
        ctx.lineTo(cx - hw + rCorner, cy + hh);
        ctx.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - rCorner);
        ctx.lineTo(cx - hw, cy - hh + rCorner);
        ctx.quadraticCurveTo(cx - hw, cy - hh, cx - hw + rCorner, cy - hh);
        ctx.closePath();
      };

      // Albedo
      drawRoundedStone(xCobA, 9);
      const sg = xCobA.createLinearGradient(cx, cy - h * 0.5, cx, cy + h * 0.5);
      sg.addColorStop(0, `rgb(${shade + 14},${shade + 18},${shade + blueTint + 20})`);
      sg.addColorStop(1, `rgb(${shade - 10},${shade - 6},${shade + blueTint - 2})`);
      xCobA.fillStyle = sg;
      xCobA.fill();
      xCobA.strokeStyle = 'rgba(20,26,34,0.45)';
      xCobA.lineWidth = 1.5;
      xCobA.stroke();

      // Bump
      drawRoundedStone(xCobB, 9);
      const bv = Math.floor(155 + rCob() * 75);
      xCobB.fillStyle = `rgb(${bv},${bv},${bv})`;
      xCobB.fill();

      // Roughness: damp stone 0.36–0.49 (92..125)
      drawRoundedStone(xCobR, 9);
      const rv = Math.floor(92 + rCob() * 33);
      xCobR.fillStyle = `rgb(${rv},${rv},${rv})`;
      xCobR.fill();

      // Subtle snow dusting on edges/some stones (matte roughness 0.90-0.95 -> 230..242)
      if (snowCovered) {
        const sx = cx + (rCob() - 0.5) * 10;
        const sy = cy - h * 0.16;
        const sr = Math.min(w, h) * (0.28 + rCob() * 0.22);
        const snGrad = xCobA.createRadialGradient(sx, sy, 2, sx, sy, sr);
        snGrad.addColorStop(0, 'rgba(210,222,235,0.82)');
        snGrad.addColorStop(1, 'rgba(182,196,214,0)');
        xCobA.fillStyle = snGrad;
        xCobA.beginPath();
        xCobA.arc(sx, sy, sr, 0, Math.PI * 2);
        xCobA.fill();

        const rGrad = xCobR.createRadialGradient(sx, sy, 2, sx, sy, sr);
        rGrad.addColorStop(0, 'rgba(240,240,240,0.95)');
        rGrad.addColorStop(1, 'rgba(230,230,230,0)');
        xCobR.fillStyle = rGrad;
        xCobR.beginPath();
        xCobR.arc(sx, sy, sr, 0, Math.PI * 2);
        xCobR.fill();
      }
    }
  }
  // Fine grit speckle
  for (let i = 0; i < 2400; i++) {
    const px = rCob() * 512;
    const py = rCob() * 512;
    xCobA.fillStyle = rCob() > 0.5 ? 'rgba(220,235,250,0.06)' : 'rgba(8,12,18,0.12)';
    xCobA.fillRect(px, py, 2, 2);
  }
  const cobbleAlbedo = reg(finalizeTexture(cCobA, true, true, maxAniso, 2, 12));
  const cobbleBump = reg(finalizeTexture(cCobB, false, true, maxAniso, 2, 12));
  const cobbleRoughness = reg(finalizeTexture(cCobR, false, true, maxAniso, 2, 12));

  // 2. Aged Plaster Wall + Bump
  const [cPl, xPl] = makeCanvas(512);
  const [cPlB, xPlB] = makeCanvas(512);
  const rPl = createSeededRng(2029);
  xPl.fillStyle = '#5c5850';
  xPl.fillRect(0, 0, 512, 512);
  xPlB.fillStyle = '#808080';
  xPlB.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 280; i++) {
    const px = rPl() * 512;
    const py = rPl() * 512;
    const rad = 14 + rPl() * 52;
    const light = rPl() > 0.45;
    const g = xPl.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, light ? 'rgba(130,122,108,0.11)' : 'rgba(42,39,35,0.14)');
    g.addColorStop(1, 'rgba(90,85,78,0)');
    xPl.fillStyle = g;
    xPl.beginPath();
    xPl.arc(px, py, rad, 0, Math.PI * 2);
    xPl.fill();

    const gb = xPlB.createRadialGradient(px, py, 1, px, py, rad * 0.8);
    gb.addColorStop(0, light ? 'rgba(165,165,165,0.2)' : 'rgba(95,95,95,0.2)');
    gb.addColorStop(1, 'rgba(128,128,128,0)');
    xPlB.fillStyle = gb;
    xPlB.beginPath();
    xPlB.arc(px, py, rad * 0.8, 0, Math.PI * 2);
    xPlB.fill();
  }
  // Hairline trowel streaks and age cracks
  for (let i = 0; i < 900; i++) {
    const px = rPl() * 512;
    const py = rPl() * 512;
    const len = 8 + rPl() * 28;
    xPl.strokeStyle = rPl() > 0.5 ? 'rgba(175,166,150,0.05)' : 'rgba(20,18,16,0.08)';
    xPl.lineWidth = 1 + rPl() * 1.5;
    xPl.beginPath();
    xPl.moveTo(px, py);
    xPl.lineTo(px + len, py + (rPl() - 0.5) * 6);
    xPl.stroke();
  }
  for (let c = 0; c < 14; c++) {
    let cx = rPl() * 512;
    let cy = rPl() * 512;
    xPl.strokeStyle = 'rgba(24,22,20,0.34)';
    xPl.lineWidth = 0.8 + rPl() * 0.9;
    xPlB.strokeStyle = '#404040';
    xPlB.lineWidth = 1.4;
    xPl.beginPath();
    xPlB.beginPath();
    xPl.moveTo(cx, cy);
    xPlB.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rPl() - 0.5) * 34;
      cy += rPl() * 28;
      xPl.lineTo(cx, cy);
      xPlB.lineTo(cx, cy);
    }
    xPl.stroke();
    xPlB.stroke();
  }
  const plasterWall = reg(finalizeTexture(cPl, true, true, maxAniso, 0.35, 0.35));
  const plasterWallBump = reg(finalizeTexture(cPlB, false, true, maxAniso, 0.35, 0.35));

  // 3. Dark Hand-Hewn Timber Beam
  const [cTb, xTb] = makeCanvas(512, 256);
  const rTb = createSeededRng(3041);
  xTb.fillStyle = '#2d2117';
  xTb.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.14) * 0.5 + Math.cos(y * 0.05) * 0.5;
    const tone = Math.floor(38 + wave * 12 + rTb() * 14);
    xTb.fillStyle = `rgb(${tone + 12},${tone},${Math.max(12, tone - 12)})`;
    xTb.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 480; i++) {
    const px = rTb() * 512;
    const py = rTb() * 256;
    const l = 20 + rTb() * 90;
    xTb.strokeStyle = rTb() > 0.5 ? 'rgba(90,66,46,0.2)' : 'rgba(12,8,5,0.34)';
    xTb.lineWidth = 1 + rTb() * 2;
    xTb.beginPath();
    xTb.moveTo(px, py);
    xTb.lineTo(px + l, py + (rTb() - 0.5) * 3);
    xTb.stroke();
  }
  const timberBeam = reg(finalizeTexture(cTb, true, true, maxAniso, 2, 1));

  // 4. Steep Slate Roof Tiles + Bump
  const [cSl, xSl] = makeCanvas(512);
  const [cSlB, xSlB] = makeCanvas(512);
  const rSl = createSeededRng(4099);
  xSl.fillStyle = '#1b222c';
  xSl.fillRect(0, 0, 512, 512);
  xSlB.fillStyle = '#303030';
  xSlB.fillRect(0, 0, 512, 512);
  const sRows = 16;
  const sCols = 12;
  const sh = 512 / sRows;
  const sw = 512 / sCols;
  for (let r = 0; r < sRows; r++) {
    const off = (r % 2) * (sw * 0.5);
    for (let c = -1; c <= sCols; c++) {
      const tx = c * sw + off;
      const ty = r * sh;
      const v = Math.floor(34 + rSl() * 26);
      const b = Math.floor(v + 12 + rSl() * 14);
      const g = xSl.createLinearGradient(tx, ty, tx, ty + sh);
      g.addColorStop(0, `rgb(${v + 8},${v + 12},${b + 8})`);
      g.addColorStop(1, `rgb(${v - 8},${v - 5},${b - 6})`);
      xSl.fillStyle = g;
      xSl.fillRect(tx + 1, ty + 1, sw - 2, sh - 2);
      xSl.fillStyle = 'rgba(10,14,20,0.65)';
      xSl.fillRect(tx, ty + sh - 3, sw, 3);
      if (rSl() > 0.78) {
        xSl.fillStyle = 'rgba(188,205,224,0.42)';
        xSl.fillRect(tx + 3, ty + sh - 7, sw - 6, 4);
      }
      const bv = Math.floor(110 + rSl() * 90);
      xSlB.fillStyle = `rgb(${bv},${bv},${bv})`;
      xSlB.fillRect(tx + 2, ty + 2, sw - 4, sh - 4);
      xSlB.fillStyle = '#242424';
      xSlB.fillRect(tx, ty + sh - 3, sw, 3);
    }
  }
  const slateRoof = reg(finalizeTexture(cSl, true, true, maxAniso, 2, 2));
  const slateRoofBump = reg(finalizeTexture(cSlB, false, true, maxAniso, 2, 2));

  // 5. Dressed Ashlar Stone + Bump
  const [cDs, xDs] = makeCanvas(512);
  const [cDsB, xDsB] = makeCanvas(512);
  const rDs = createSeededRng(5101);
  xDs.fillStyle = '#22262c';
  xDs.fillRect(0, 0, 512, 512);
  xDsB.fillStyle = '#2e2e2e';
  xDsB.fillRect(0, 0, 512, 512);
  const dRows = 8;
  const dH = 512 / dRows;
  for (let r = 0; r < dRows; r++) {
    const off = (r % 2) * 56;
    const cols = 4;
    const dW = 512 / cols;
    for (let c = -1; c <= cols; c++) {
      const bx = c * dW + off;
      const by = r * dH;
      const tone = Math.floor(66 + rDs() * 28);
      const warm = Math.floor((rDs() - 0.5) * 10);
      xDs.fillStyle = `rgb(${tone + warm},${tone + 2},${tone + 8 - warm * 0.4})`;
      xDs.fillRect(bx + 3, by + 3, dW - 6, dH - 6);
      xDs.strokeStyle = 'rgba(200,210,225,0.08)';
      xDs.lineWidth = 2;
      xDs.strokeRect(bx + 5, by + 5, dW - 10, dH - 10);

      const bv = Math.floor(135 + rDs() * 80);
      xDsB.fillStyle = `rgb(${bv},${bv},${bv})`;
      xDsB.fillRect(bx + 4, by + 4, dW - 8, dH - 8);
    }
  }
  for (let i = 0; i < 2800; i++) {
    const px = rDs() * 512;
    const py = rDs() * 512;
    xDs.fillStyle = rDs() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    xDs.fillRect(px, py, 2.5, 2.5);
    xDsB.fillStyle = rDs() > 0.5 ? 'rgba(220,220,220,0.22)' : 'rgba(40,40,40,0.22)';
    xDsB.fillRect(px, py, 2.5, 2.5);
  }
  const dressedStone = reg(finalizeTexture(cDs, true, true, maxAniso, 2.5, 1.5));
  const dressedStoneBump = reg(finalizeTexture(cDsB, false, true, maxAniso, 2.5, 1.5));

  // 6. Verdigris Copper (church spire)
  const [cVc, xVc] = makeCanvas(256);
  const rVc = createSeededRng(6113);
  xVc.fillStyle = '#335954';
  xVc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const sx = (i / 24) * 256;
    xVc.strokeStyle = 'rgba(18,32,30,0.48)';
    xVc.lineWidth = 2;
    xVc.beginPath();
    xVc.moveTo(sx, 0);
    xVc.lineTo(sx, 256);
    xVc.stroke();
    xVc.strokeStyle = 'rgba(104,158,144,0.24)';
    xVc.lineWidth = 1;
    xVc.beginPath();
    xVc.moveTo(sx + 2, 0);
    xVc.lineTo(sx + 2, 256);
    xVc.stroke();
  }
  for (let i = 0; i < 240; i++) {
    const px = rVc() * 256;
    const py = rVc() * 256;
    const h = 14 + rVc() * 48;
    const gr = xVc.createLinearGradient(px, py, px, py + h);
    gr.addColorStop(0, rVc() > 0.35 ? 'rgba(92,150,136,0.22)' : 'rgba(60,44,34,0.18)');
    gr.addColorStop(1, 'rgba(51,89,84,0)');
    xVc.fillStyle = gr;
    xVc.fillRect(px, py, 3 + rVc() * 5, h);
  }
  const verdigrisCopper = reg(finalizeTexture(cVc, true, true, maxAniso, 2, 2));

  // 7. Aged Bronze (bell, astrolabe accents, watch trim)
  const [cAb, xAb] = makeCanvas(256);
  const rAb = createSeededRng(7001);
  xAb.fillStyle = '#6f5634';
  xAb.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = Math.floor((rAb() - 0.5) * 16);
    xAb.fillStyle = `rgba(${120 + shade},${94 + shade * 0.8},${54 + shade * 0.5},0.35)`;
    xAb.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 180; i++) {
    const px = rAb() * 256;
    const py = rAb() * 256;
    const rad = 6 + rAb() * 26;
    const gr = xAb.createRadialGradient(px, py, 1, px, py, rad);
    gr.addColorStop(0, rAb() > 0.65 ? 'rgba(64,86,74,0.22)' : 'rgba(182,146,84,0.18)');
    gr.addColorStop(1, 'rgba(110,86,52,0)');
    xAb.fillStyle = gr;
    xAb.beginPath();
    xAb.arc(px, py, rad, 0, Math.PI * 2);
    xAb.fill();
  }
  const agedBronze = reg(finalizeTexture(cAb, true, true, maxAniso, 1, 1));

  // 8. Castle Dark Basalt Slate + Bump
  const [cCs, xCs] = makeCanvas(512);
  const [cCsB, xCsB] = makeCanvas(512);
  const rCs = createSeededRng(8111);
  xCs.fillStyle = '#141920';
  xCs.fillRect(0, 0, 512, 512);
  xCsB.fillStyle = '#505050';
  xCsB.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const cx = rCs() * 512;
    const cy = rCs() * 512;
    const w = 24 + rCs() * 78;
    const h = 18 + rCs() * 64;
    const tone = Math.floor(20 + rCs() * 26);
    xCs.fillStyle = `rgb(${tone},${tone + 4},${tone + 11})`;
    xCs.beginPath();
    xCs.moveTo(cx, cy);
    xCs.lineTo(cx + w, cy + (rCs() - 0.5) * 18);
    xCs.lineTo(cx + w * 0.85, cy + h);
    xCs.lineTo(cx - w * 0.1, cy + h * 0.9);
    xCs.closePath();
    xCs.fill();
    xCs.strokeStyle = 'rgba(180,200,224,0.06)';
    xCs.lineWidth = 1.5;
    xCs.stroke();

    const bv = Math.floor(70 + rCs() * 145);
    xCsB.fillStyle = `rgb(${bv},${bv},${bv})`;
    xCsB.beginPath();
    xCsB.moveTo(cx, cy);
    xCsB.lineTo(cx + w, cy + (rCs() - 0.5) * 18);
    xCsB.lineTo(cx + w * 0.85, cy + h);
    xCsB.lineTo(cx - w * 0.1, cy + h * 0.9);
    xCsB.closePath();
    xCsB.fill();
  }
  const castleSlate = reg(finalizeTexture(cCs, true, true, maxAniso, 3, 2));
  const castleSlateBump = reg(finalizeTexture(cCsB, false, true, maxAniso, 3, 2));

  // 9. Worn Oak Floor Planks + Bump
  const [cWp, xWp] = makeCanvas(512);
  const [cWpB, xWpB] = makeCanvas(512);
  const rWp = createSeededRng(9007);
  xWp.fillStyle = '#332316';
  xWp.fillRect(0, 0, 512, 512);
  xWpB.fillStyle = '#888888';
  xWpB.fillRect(0, 0, 512, 512);
  const pCount = 8;
  const pH = 512 / pCount;
  for (let i = 0; i < pCount; i++) {
    const py = i * pH;
    const base = Math.floor(54 + (rWp() - 0.5) * 20);
    xWp.fillStyle = `rgb(${base + 18},${base},${Math.max(16, base - 16)})`;
    xWp.fillRect(0, py + 2, 512, pH - 4);
    for (let g = 0; g < 60; g++) {
      const gy = py + 3 + rWp() * (pH - 6);
      xWp.strokeStyle = rWp() > 0.5 ? 'rgba(110,78,48,0.22)' : 'rgba(22,13,7,0.28)';
      xWp.lineWidth = 0.8 + rWp() * 1.4;
      xWp.beginPath();
      xWp.moveTo(0, gy);
      xWp.bezierCurveTo(170, gy + (rWp() - 0.5) * 6, 340, gy + (rWp() - 0.5) * 6, 512, gy);
      xWp.stroke();

      xWpB.strokeStyle = rWp() > 0.5 ? '#a8a8a8' : '#646464';
      xWpB.lineWidth = 1;
      xWpB.beginPath();
      xWpB.moveTo(0, gy);
      xWpB.lineTo(512, gy);
      xWpB.stroke();
    }
    // Plank joint gap + end butt joint + iron nails
    xWp.fillStyle = '#140c06';
    xWp.fillRect(0, py, 512, 3);
    xWpB.fillStyle = '#202020';
    xWpB.fillRect(0, py, 512, 4);

    const buttX = ((i * 193 + 96) % 440) + 36;
    xWp.fillRect(buttX, py, 3, pH);
    xWpB.fillRect(buttX, py, 4, pH);
    for (const nx of [buttX - 10, buttX + 12]) {
      for (const ny of [py + 14, py + pH - 14]) {
        xWp.fillStyle = '#18181b';
        xWp.beginPath();
        xWp.arc(nx, ny, 2.5, 0, Math.PI * 2);
        xWp.fill();
      }
    }
  }
  const woodPlank = reg(finalizeTexture(cWp, true, true, maxAniso, 3, 3));
  const woodPlankBump = reg(finalizeTexture(cWpB, false, true, maxAniso, 3, 3));

  // 10. Soot-Blackened Hearth Stone
  const [cSs, xSs] = makeCanvas(256);
  const rSs = createSeededRng(10243);
  xSs.fillStyle = '#171516';
  xSs.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    const by = r * 43;
    const off = (r % 2) * 32;
    for (let c = -1; c <= 4; c++) {
      const bx = c * 64 + off;
      const v = Math.floor(24 + rSs() * 20);
      xSs.fillStyle = `rgb(${v + 4},${v + 1},${v + 2})`;
      xSs.fillRect(bx + 2, by + 2, 60, 39);
    }
  }
  const sootGrad = xSs.createLinearGradient(0, 0, 0, 256);
  sootGrad.addColorStop(0, 'rgba(6,5,5,0.72)');
  sootGrad.addColorStop(0.55, 'rgba(18,14,12,0.25)');
  sootGrad.addColorStop(1, 'rgba(42,18,10,0.4)');
  xSs.fillStyle = sootGrad;
  xSs.fillRect(0, 0, 256, 256);
  const sootStone = reg(finalizeTexture(cSs, true, true, maxAniso, 1.5, 1.5));

  // 11. Frosted Chalk Equations (transparent alpha physics / multiverse tensor diagrams)
  const [cCh, xCh] = makeCanvas(512, 768);
  xCh.clearRect(0, 0, 512, 768);
  // Subtle frost haze near glass perimeter
  const frostG = xCh.createRadialGradient(256, 384, 120, 256, 384, 420);
  frostG.addColorStop(0, 'rgba(205,222,240,0.03)');
  frostG.addColorStop(1, 'rgba(200,220,242,0.24)');
  xCh.fillStyle = frostG;
  xCh.fillRect(0, 0, 512, 768);

  xCh.save();
  xCh.strokeStyle = 'rgba(232,240,248,0.82)';
  xCh.fillStyle = 'rgba(232,240,248,0.86)';
  xCh.lineCap = 'round';
  xCh.lineJoin = 'round';

  // Upper multiverse manifold rings & intersection seam sketch
  xCh.lineWidth = 2.2;
  xCh.beginPath();
  xCh.ellipse(215, 175, 92, 54, -0.22, 0, Math.PI * 2);
  xCh.stroke();
  xCh.strokeStyle = 'rgba(208,224,242,0.72)';
  xCh.beginPath();
  xCh.ellipse(295, 200, 96, 56, 0.28, 0, Math.PI * 2);
  xCh.stroke();
  // Hairline intersection chord
  xCh.strokeStyle = 'rgba(248,250,252,0.92)';
  xCh.lineWidth = 2.6;
  xCh.beginPath();
  xCh.moveTo(118, 224);
  xCh.lineTo(404, 154);
  xCh.stroke();
  // Small tangent ticks & orbital nodes
  for (const [nx, ny] of [[190, 206], [254, 190], [322, 174]]) {
    xCh.beginPath();
    xCh.arc(nx, ny, 4.5, 0, Math.PI * 2);
    xCh.fill();
  }

  // Chalk equations & tensor indices
  xCh.font = 'italic 600 28px Georgia, serif';
  xCh.fillText('Gμν + Λgμν = κ Tμν', 56, 300);
  xCh.font = 'italic 500 23px Georgia, serif';
  xCh.fillText('Δτ(M₁ ∩ M₂) → 0', 64, 354);
  xCh.fillText('∮ ∂Σ Aᵢ ∧ dψⁱ = 2πn', 58, 408);
  xCh.font = '500 20px Georgia, serif';
  xCh.fillText('Rαβγδ · κ⁻¹  [drift: -0.041s]', 62, 460);

  // Crossed-out chalk equation (Victor revising urgently!)
  xCh.fillStyle = 'rgba(218,228,240,0.52)';
  xCh.font = 'italic 500 22px Georgia, serif';
  xCh.fillText('v_g = ∂ω/∂k ≈ c', 72, 520);
  xCh.strokeStyle = 'rgba(235,242,250,0.78)';
  xCh.lineWidth = 2.4;
  xCh.beginPath();
  xCh.moveTo(64, 514);
  xCh.lineTo(268, 510);
  xCh.moveTo(68, 522);
  xCh.lineTo(256, 518);
  xCh.stroke();
  xCh.fillStyle = 'rgba(238,245,252,0.88)';
  xCh.font = 'italic 600 22px Georgia, serif';
  xCh.fillText('g₀₀ → 0   (INVERSION)', 66, 566);

  // Penrose-style diamond diagram lower right
  xCh.strokeStyle = 'rgba(224,236,248,0.72)';
  xCh.lineWidth = 1.8;
  xCh.beginPath();
  xCh.moveTo(390, 500);
  xCh.lineTo(448, 576);
  xCh.lineTo(390, 652);
  xCh.lineTo(332, 576);
  xCh.closePath();
  xCh.stroke();
  xCh.beginPath();
  xCh.moveTo(332, 576);
  xCh.lineTo(448, 576);
  xCh.stroke();

  // Horizontal dashed reference line + annotations
  xCh.setLineDash([7, 7]);
  xCh.strokeStyle = 'rgba(210,224,240,0.45)';
  xCh.beginPath();
  xCh.moveTo(52, 622);
  xCh.lineTo(300, 622);
  xCh.stroke();
  xCh.setLineDash([]);
  xCh.font = '500 18px Georgia, serif';
  xCh.fillStyle = 'rgba(216,228,242,0.75)';
  xCh.fillText('04:18  LATVERIA — SEAM α', 60, 668);

  // Subtle chalk dust smudge arcs
  const rCh = createSeededRng(11057);
  for (let i = 0; i < 65; i++) {
    xCh.fillStyle = `rgba(220,232,246,${0.03 + rCh() * 0.05})`;
    xCh.beginPath();
    xCh.arc(50 + rCh() * 412, 80 + rCh() * 610, 4 + rCh() * 20, 0, Math.PI * 2);
    xCh.fill();
  }
  xCh.restore();
  const chalkEquations = reg(finalizeTexture(cCh, true, false, maxAniso));

  // 12. Antique Pocket Watch Dial (Roman numerals + hairline crack)
  const [cWd, xWd] = makeCanvas(512);
  xWd.fillStyle = '#ddd4c0';
  xWd.fillRect(0, 0, 512, 512);
  const wGrad = xWd.createRadialGradient(256, 256, 40, 256, 256, 256);
  wGrad.addColorStop(0, '#ebe3cf');
  wGrad.addColorStop(0.75, '#d1c5ac');
  wGrad.addColorStop(1, '#9c8b6e');
  xWd.fillStyle = wGrad;
  xWd.beginPath();
  xWd.arc(256, 256, 254, 0, Math.PI * 2);
  xWd.fill();
  // Railroad minute track
  xWd.strokeStyle = '#1f1c18';
  xWd.lineWidth = 4;
  xWd.beginPath();
  xWd.arc(256, 256, 234, 0, Math.PI * 2);
  xWd.stroke();
  xWd.lineWidth = 2;
  xWd.beginPath();
  xWd.arc(256, 256, 218, 0, Math.PI * 2);
  xWd.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r0 = isHour ? 214 : 220;
    xWd.lineWidth = isHour ? 4.5 : 1.8;
    xWd.beginPath();
    xWd.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    xWd.lineTo(256 + Math.cos(a) * 234, 256 + Math.sin(a) * 234);
    xWd.stroke();
  }
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  xWd.fillStyle = '#1a1612';
  xWd.font = '700 40px Georgia, serif';
  xWd.textAlign = 'center';
  xWd.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    xWd.save();
    xWd.translate(256 + Math.cos(a) * 174, 256 + Math.sin(a) * 174);
    xWd.rotate(a + Math.PI / 2);
    xWd.fillText(numerals[i], 0, 0);
    xWd.restore();
  }
  // Sub-seconds dial at 6 o'clock
  xWd.strokeStyle = '#2d2620';
  xWd.lineWidth = 2;
  xWd.beginPath();
  xWd.arc(256, 352, 46, 0, Math.PI * 2);
  xWd.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    xWd.beginPath();
    xWd.moveTo(256 + Math.cos(a) * 38, 352 + Math.sin(a) * 38);
    xWd.lineTo(256 + Math.cos(a) * 45, 352 + Math.sin(a) * 45);
    xWd.stroke();
  }
  // Stopped hands at 04:18
  xWd.strokeStyle = '#151210';
  xWd.lineCap = 'round';
  xWd.lineWidth = 10;
  xWd.beginPath();
  xWd.moveTo(256, 256);
  xWd.lineTo(256 + Math.cos(0.68) * 112, 256 + Math.sin(0.68) * 112);
  xWd.stroke();
  xWd.lineWidth = 6;
  xWd.beginPath();
  xWd.moveTo(256, 256);
  xWd.lineTo(256 + Math.cos(0.32) * 168, 256 + Math.sin(0.32) * 168);
  xWd.stroke();
  xWd.fillStyle = '#8b6a38';
  xWd.beginPath();
  xWd.arc(256, 256, 12, 0, Math.PI * 2);
  xWd.fill();
  // Hairline crack across dial glass
  xWd.strokeStyle = 'rgba(28,26,24,0.65)';
  xWd.lineWidth = 1.6;
  xWd.beginPath();
  xWd.moveTo(118, 62);
  xWd.lineTo(192, 178);
  xWd.lineTo(222, 224);
  xWd.lineTo(298, 286);
  xWd.lineTo(396, 420);
  xWd.stroke();
  xWd.strokeStyle = 'rgba(255,252,245,0.45)';
  xWd.lineWidth = 1;
  xWd.beginPath();
  xWd.moveTo(120, 62);
  xWd.lineTo(194, 178);
  xWd.lineTo(224, 224);
  xWd.lineTo(300, 286);
  xWd.stroke();
  const watchDial = reg(finalizeTexture(cWd, true, false, maxAniso));

  // 13. Shortwave Radio Copper Tuning Scale
  const [cRd, xRd] = makeCanvas(512, 192);
  const rBack = xRd.createLinearGradient(0, 0, 0, 192);
  rBack.addColorStop(0, '#3a1d0d');
  rBack.addColorStop(0.5, '#7c3c18');
  rBack.addColorStop(1, '#2b1408');
  xRd.fillStyle = rBack;
  xRd.fillRect(0, 0, 512, 192);
  xRd.strokeStyle = '#ffcb8a';
  xRd.lineWidth = 3;
  xRd.strokeRect(8, 8, 496, 176);
  const bands = [
    { y: 58, label: 'SW1', ticks: ['3.5', '4.0', '5.0', '6.0', '7.2', '8.5', '9.8'] },
    { y: 112, label: 'SW2', ticks: ['11', '12', '13', '15', '17', '19', '21'] },
    { y: 158, label: 'AM', ticks: ['550', '700', '900', '1100', '1300', '1500'] },
  ];
  for (const band of bands) {
    xRd.strokeStyle = 'rgba(255,214,158,0.85)';
    xRd.lineWidth = 2;
    xRd.beginPath();
    xRd.moveTo(64, band.y);
    xRd.lineTo(486, band.y);
    xRd.stroke();
    xRd.fillStyle = '#ffe0b3';
    xRd.font = '700 16px "Inter", sans-serif';
    xRd.textAlign = 'left';
    xRd.fillText(band.label, 20, band.y + 5);
    xRd.textAlign = 'center';
    xRd.font = '600 14px "Inter", sans-serif';
    for (let i = 0; i < 36; i++) {
      const tx = 70 + (i / 35) * 410;
      const tall = i % 5 === 0 ? 12 : 6;
      xRd.beginPath();
      xRd.moveTo(tx, band.y - tall);
      xRd.lineTo(tx, band.y);
      xRd.stroke();
    }
    band.ticks.forEach((lbl, idx) => {
      const tx = 74 + (idx / (band.ticks.length - 1)) * 400;
      xRd.fillText(lbl, tx, band.y - 17);
    });
  }
  // Vertical crimson-amber tuning needle
  xRd.strokeStyle = '#ff9c4a';
  xRd.lineWidth = 4;
  xRd.beginPath();
  xRd.moveTo(286, 18);
  xRd.lineTo(286, 174);
  xRd.stroke();
  const radioDial = reg(finalizeTexture(cRd, true, false, maxAniso));

  // 14. Aged Parchment Star Chart
  const [cSc, xSc] = makeCanvas(512, 384);
  const rSc = createSeededRng(14009);
  xSc.fillStyle = '#c8b693';
  xSc.fillRect(0, 0, 512, 384);
  const pGrad = xSc.createRadialGradient(256, 192, 30, 256, 192, 310);
  pGrad.addColorStop(0, 'rgba(232,218,186,0.65)');
  pGrad.addColorStop(1, 'rgba(130,104,68,0.55)');
  xSc.fillStyle = pGrad;
  xSc.fillRect(0, 0, 512, 384);
  // Subtle creases
  xSc.strokeStyle = 'rgba(72,54,34,0.28)';
  xSc.lineWidth = 2;
  xSc.beginPath();
  xSc.moveTo(256, 0);
  xSc.lineTo(256, 384);
  xSc.moveTo(0, 192);
  xSc.lineTo(512, 192);
  xSc.stroke();
  // Ink border
  xSc.strokeStyle = '#2d2318';
  xSc.lineWidth = 3;
  xSc.strokeRect(16, 16, 480, 352);
  xSc.lineWidth = 1;
  xSc.strokeRect(24, 24, 464, 336);
  // Celestial orbital arcs
  xSc.strokeStyle = 'rgba(42,34,26,0.68)';
  xSc.lineWidth = 1.4;
  for (const r of [64, 112, 154]) {
    xSc.beginPath();
    xSc.arc(256, 192, r, 0, Math.PI * 2);
    xSc.stroke();
  }
  xSc.beginPath();
  xSc.ellipse(256, 192, 196, 98, -0.34, 0, Math.PI * 2);
  xSc.stroke();
  // Constellations
  const starPts: [number, number][] = [];
  for (let i = 0; i < 42; i++) {
    const sx = 46 + rSc() * 420;
    const sy = 44 + rSc() * 296;
    starPts.push([sx, sy]);
    xSc.fillStyle = '#1f1812';
    xSc.beginPath();
    xSc.arc(sx, sy, 1.4 + rSc() * 2.2, 0, Math.PI * 2);
    xSc.fill();
  }
  xSc.strokeStyle = 'rgba(58,42,26,0.52)';
  xSc.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    const a = starPts[i];
    const b = starPts[(i + 1) % 16];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 130) {
      xSc.beginPath();
      xSc.moveTo(a[0], a[1]);
      xSc.lineTo(b[0], b[1]);
      xSc.stroke();
    }
  }
  xSc.fillStyle = '#241b12';
  xSc.font = 'italic 600 18px Georgia, serif';
  xSc.fillText('Ephemeris · Latveria 46°N', 40, 56);
  xSc.font = 'italic 500 15px Georgia, serif';
  xSc.fillText('Ω anomaly', 368, 336);
  const starChart = reg(finalizeTexture(cSc, true, false, maxAniso));

  // 15. Ash Bed & Dying Coal
  const [cAs, xAs] = makeCanvas(256);
  const rAs = createSeededRng(15017);
  xAs.fillStyle = '#1b1a1c';
  xAs.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const px = rAs() * 256;
    const py = rAs() * 256;
    const v = Math.floor(20 + rAs() * 54);
    xAs.fillStyle = `rgb(${v},${v},${v + 2})`;
    xAs.fillRect(px, py, 2 + rAs() * 4, 2 + rAs() * 4);
  }
  // Subtle dull-red ember flecks tucked between dead coals (no roaring fire)
  for (let i = 0; i < 36; i++) {
    const ex = 32 + rAs() * 192;
    const ey = 32 + rAs() * 192;
    const er = 3 + rAs() * 9;
    const eg = xAs.createRadialGradient(ex, ey, 0.5, ex, ey, er);
    eg.addColorStop(0, 'rgba(154,36,8,0.85)');
    eg.addColorStop(0.5, 'rgba(59,13,6,0.45)');
    eg.addColorStop(1, 'rgba(20,10,8,0)');
    xAs.fillStyle = eg;
    xAs.beginPath();
    xAs.arc(ex, ey, er, 0, Math.PI * 2);
    xAs.fill();
  }
  const ashBed = reg(finalizeTexture(cAs, true, true, maxAniso, 1, 1));

  // 16. Cool Chimney Smoke Puff (soft radial alpha)
  const [cSm, xSm] = makeCanvas(128);
  const rSm = createSeededRng(16061);
  xSm.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) {
    const sx = 64 + (rSm() - 0.5) * 28;
    const sy = 64 + (rSm() - 0.5) * 28;
    const sr = 26 + rSm() * 26;
    const sg = xSm.createRadialGradient(sx, sy, 2, sx, sy, sr);
    sg.addColorStop(0, 'rgba(195,208,224,0.28)');
    sg.addColorStop(0.6, 'rgba(152,168,188,0.12)');
    sg.addColorStop(1, 'rgba(120,136,158,0)');
    xSm.fillStyle = sg;
    xSm.beginPath();
    xSm.arc(sx, sy, sr, 0, Math.PI * 2);
    xSm.fill();
  }
  const smokePuff = reg(finalizeTexture(cSm, true, false, maxAniso));

  // 17. Soft Snow Particle Sprite
  const [cSn, xSn] = makeCanvas(64);
  const snG = xSn.createRadialGradient(32, 32, 1, 32, 32, 30);
  snG.addColorStop(0, 'rgba(232,244,255,0.95)');
  snG.addColorStop(0.45, 'rgba(196,220,245,0.58)');
  snG.addColorStop(1, 'rgba(165,198,232,0)');
  xSn.fillStyle = snG;
  xSn.fillRect(0, 0, 64, 64);
  const softSnow = reg(finalizeTexture(cSn, true, false, maxAniso));

  return {
    cobbleAlbedo,
    cobbleBump,
    cobbleRoughness,
    plasterWall,
    plasterWallBump,
    timberBeam,
    slateRoof,
    slateRoofBump,
    dressedStone,
    dressedStoneBump,
    verdigrisCopper,
    agedBronze,
    castleSlate,
    castleSlateBump,
    woodPlank,
    woodPlankBump,
    sootStone,
    chalkEquations,
    watchDial,
    radioDial,
    starChart,
    ashBed,
    smokePuff,
    softSnow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
