import * as THREE from 'three';

export interface Day2Textures {
  walnutWood: THREE.CanvasTexture;
  walnutBump: THREE.CanvasTexture;
  terrazzoFloor: THREE.CanvasTexture;
  terrazzoBump: THREE.CanvasTexture;
  plasterCream: THREE.CanvasTexture;
  plasterCreamBump: THREE.CanvasTexture;
  rugWeave: THREE.CanvasTexture;
  collegePhoto: THREE.CanvasTexture;
  crayonDrawing: THREE.CanvasTexture;
  radioDial828: THREE.CanvasTexture;
  chalkboard828: THREE.CanvasTexture;
  baxterGlass: THREE.CanvasTexture;
  cityFacade: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Deterministic LCG pseudo-random generator for reproducible Day 2 procedural textures.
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

export function createDay2Textures(maxAniso: number): Day2Textures {
  const all: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture): THREE.CanvasTexture => {
    all.push(t);
    return t;
  };

  // 1. Mid-Century Sleek Walnut Wood + Bump
  const [cWal, xWal] = makeCanvas(512, 256);
  const [cWalB, xWalB] = makeCanvas(512, 256);
  const rWal = createSeededRng(82801);
  xWal.fillStyle = '#5a3a25';
  xWal.fillRect(0, 0, 512, 256);
  xWalB.fillStyle = '#808080';
  xWalB.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.11) * 0.55 + Math.cos(y * 0.043) * 0.45;
    const tone = Math.floor(82 + wave * 18 + (rWal() - 0.5) * 14);
    xWal.fillStyle = `rgb(${tone + 14},${Math.max(24, tone - 14)},${Math.max(16, tone - 34)})`;
    xWal.fillRect(0, y, 512, 2);
    const bv = Math.floor(126 + wave * 24 + (rWal() - 0.5) * 18);
    xWalB.fillStyle = `rgb(${bv},${bv},${bv})`;
    xWalB.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 420; i++) {
    const px = rWal() * 512;
    const py = rWal() * 256;
    const len = 30 + rWal() * 110;
    const dark = rWal() > 0.35;
    xWal.strokeStyle = dark ? 'rgba(32,18,10,0.28)' : 'rgba(156,112,76,0.20)';
    xWal.lineWidth = 0.8 + rWal() * 1.4;
    xWal.beginPath();
    xWal.moveTo(px, py);
    xWal.bezierCurveTo(px + len * 0.33, py + (rWal() - 0.5) * 5, px + len * 0.66, py + (rWal() - 0.5) * 5, px + len, py);
    xWal.stroke();

    xWalB.strokeStyle = dark ? 'rgba(72,72,72,0.45)' : 'rgba(176,176,176,0.35)';
    xWalB.lineWidth = 1;
    xWalB.beginPath();
    xWalB.moveTo(px, py);
    xWalB.lineTo(px + len, py);
    xWalB.stroke();
  }
  const walnutWood = reg(finalizeTexture(cWal, true, true, maxAniso, 1.5, 1));
  const walnutBump = reg(finalizeTexture(cWalB, false, true, maxAniso, 1.5, 1));

  // 2. Warm Sunlit Terrazzo Floor + Bump
  const [cTer, xTer] = makeCanvas(512);
  const [cTerB, xTerB] = makeCanvas(512);
  const rTer = createSeededRng(82802);
  xTer.fillStyle = '#ddd3c0';
  xTer.fillRect(0, 0, 512, 512);
  xTerB.fillStyle = '#8e8e8e';
  xTerB.fillRect(0, 0, 512, 512);
  // Subtle mineral mottling
  for (let i = 0; i < 180; i++) {
    const px = rTer() * 512;
    const py = rTer() * 512;
    const rad = 18 + rTer() * 44;
    const gr = xTer.createRadialGradient(px, py, 2, px, py, rad);
    gr.addColorStop(0, rTer() > 0.5 ? 'rgba(244,238,226,0.28)' : 'rgba(188,176,154,0.22)');
    gr.addColorStop(1, 'rgba(221,211,192,0)');
    xTer.fillStyle = gr;
    xTer.beginPath();
    xTer.arc(px, py, rad, 0, Math.PI * 2);
    xTer.fill();
  }
  // Irregular terrazzo marble chips (ochre, sage-gray, slate, warm cream, muted terracotta)
  const chipColors = ['#b79e72', '#7e8f8b', '#5d6b73', '#ede6d8', '#a86e54', '#c9beaa'];
  for (let i = 0; i < 540; i++) {
    const cx = rTer() * 512;
    const cy = rTer() * 512;
    const sz = 4 + rTer() * 14;
    const sides = 3 + Math.floor(rTer() * 3);
    const col = chipColors[Math.floor(rTer() * chipColors.length)];
    const pts: [number, number][] = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + (rTer() - 0.5) * 0.65;
      const rad = sz * (0.55 + rTer() * 0.55);
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
    const drawChip = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
      ctx.closePath();
      ctx.fill();
    };
    xTer.fillStyle = col;
    drawChip(xTer);
    const bv = Math.floor(150 + rTer() * 35);
    xTerB.fillStyle = `rgb(${bv},${bv},${bv})`;
    drawChip(xTerB);
  }
  // Subtle brass terrazzo divider grid lines
  xTer.strokeStyle = 'rgba(166,138,88,0.42)';
  xTer.lineWidth = 2;
  xTer.strokeRect(1, 1, 510, 510);
  xTer.beginPath();
  xTer.moveTo(256, 0);
  xTer.lineTo(256, 512);
  xTer.moveTo(0, 256);
  xTer.lineTo(512, 256);
  xTer.stroke();
  xTerB.strokeStyle = '#606060';
  xTerB.lineWidth = 2;
  xTerB.strokeRect(1, 1, 510, 510);
  const terrazzoFloor = reg(finalizeTexture(cTer, true, true, maxAniso, 3.5, 2.8));
  const terrazzoBump = reg(finalizeTexture(cTerB, false, true, maxAniso, 3.5, 2.8));

  // 3. Mid-Century Cream Plaster Wall + Bump
  const [cPls, xPls] = makeCanvas(512);
  const [cPlsB, xPlsB] = makeCanvas(512);
  const rPls = createSeededRng(82803);
  xPls.fillStyle = '#e5dcc8';
  xPls.fillRect(0, 0, 512, 512);
  xPlsB.fillStyle = '#808080';
  xPlsB.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const px = rPls() * 512;
    const py = rPls() * 512;
    const rad = 16 + rPls() * 48;
    const gr = xPls.createRadialGradient(px, py, 2, px, py, rad);
    gr.addColorStop(0, rPls() > 0.48 ? 'rgba(248,242,230,0.14)' : 'rgba(196,184,162,0.12)');
    gr.addColorStop(1, 'rgba(229,220,200,0)');
    xPls.fillStyle = gr;
    xPls.beginPath();
    xPls.arc(px, py, rad, 0, Math.PI * 2);
    xPls.fill();
  }
  for (let i = 0; i < 3200; i++) {
    const px = rPls() * 512;
    const py = rPls() * 512;
    const light = rPls() > 0.5;
    xPls.fillStyle = light ? 'rgba(255,252,244,0.06)' : 'rgba(140,128,110,0.05)';
    xPls.fillRect(px, py, 2.5, 2.5);
    xPlsB.fillStyle = light ? 'rgba(165,165,165,0.28)' : 'rgba(105,105,105,0.28)';
    xPlsB.fillRect(px, py, 2.5, 2.5);
  }
  const plasterCream = reg(finalizeTexture(cPls, true, true, maxAniso, 0.45, 0.45));
  const plasterCreamBump = reg(finalizeTexture(cPlsB, false, true, maxAniso, 0.45, 0.45));

  // 4. Warm Muted Sage / Ochre Geometric Woven Rug
  const [cRug, xRug] = makeCanvas(512, 384);
  const rRug = createSeededRng(82804);
  xRug.fillStyle = '#738275'; // muted mid-century sage
  xRug.fillRect(0, 0, 512, 384);
  // Subtle horizontal woven thread texture
  for (let y = 0; y < 384; y += 3) {
    xRug.fillStyle = y % 6 === 0 ? 'rgba(235,224,200,0.08)' : 'rgba(24,32,26,0.08)';
    xRug.fillRect(0, y, 512, 2);
  }
  for (let x = 0; x < 512; x += 6) {
    xRug.fillStyle = rRug() > 0.5 ? 'rgba(255,248,232,0.04)' : 'rgba(18,24,20,0.05)';
    xRug.fillRect(x, 0, 2, 384);
  }
  // Outer cream & warm ochre geometric borders
  xRug.strokeStyle = '#d6c8aa';
  xRug.lineWidth = 14;
  xRug.strokeRect(20, 20, 472, 344);
  xRug.strokeStyle = '#b48a4e';
  xRug.lineWidth = 6;
  xRug.strokeRect(42, 42, 428, 300);
  // Mid-century nested diamond motif
  xRug.fillStyle = '#b48a4e';
  const drawDiamond = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    xRug.fillStyle = color;
    xRug.beginPath();
    xRug.moveTo(cx, cy - ry);
    xRug.lineTo(cx + rx, cy);
    xRug.lineTo(cx, cy + ry);
    xRug.lineTo(cx - rx, cy);
    xRug.closePath();
    xRug.fill();
  };
  for (const dx of [136, 256, 376]) {
    drawDiamond(dx, 192, 54, 78, '#c8b896');
    drawDiamond(dx, 192, 34, 50, '#b0864c');
    drawDiamond(dx, 192, 16, 24, '#5a6a5d');
  }
  // Corner accents
  for (const [cx, cy] of [[78, 78], [434, 78], [78, 306], [434, 306]]) {
    xRug.fillStyle = '#dfd3b8';
    xRug.fillRect(cx - 12, cy - 12, 24, 24);
  }
  const rugWeave = reg(finalizeTexture(cRug, true, false, maxAniso));

  // 5. Faded Sepia College Photo (two young men beside brass ring prototype)
  const [cPh, xPh] = makeCanvas(512, 384);
  // Vintage white snapshot frame
  xPh.fillStyle = '#e8dfd0';
  xPh.fillRect(0, 0, 512, 384);
  // Sepia interior print
  const pBg = xPh.createLinearGradient(0, 22, 0, 328);
  pBg.addColorStop(0, '#c8b18c');
  pBg.addColorStop(0.55, '#9d825f');
  pBg.addColorStop(1, '#584430');
  xPh.fillStyle = pBg;
  xPh.fillRect(24, 24, 464, 300);
  // Background arched lab window hint
  xPh.fillStyle = 'rgba(232,216,188,0.45)';
  xPh.fillRect(190, 48, 132, 150);
  xPh.strokeStyle = 'rgba(84,62,42,0.5)';
  xPh.lineWidth = 4;
  xPh.strokeRect(190, 48, 132, 150);
  // Early brass armillary / ring prototype centered between the two young men
  xPh.save();
  xPh.strokeStyle = '#6c4d2d';
  xPh.lineWidth = 7;
  xPh.beginPath();
  xPh.arc(256, 178, 46, 0, Math.PI * 2);
  xPh.stroke();
  xPh.lineWidth = 4;
  xPh.beginPath();
  xPh.ellipse(256, 178, 46, 20, -0.45, 0, Math.PI * 2);
  xPh.stroke();
  xPh.fillStyle = '#4e3722';
  xPh.fillRect(248, 222, 16, 48);
  xPh.fillRect(220, 268, 72, 14);
  xPh.restore();
  // Two silhouetted young scholars (Reed & Victor in college days!)
  const drawPerson = (px: number, shoulderW: number) => {
    xPh.fillStyle = '#3b2b1d';
    // Coat & shoulders
    xPh.beginPath();
    xPh.moveTo(px - shoulderW, 324);
    xPh.lineTo(px - shoulderW * 0.78, 196);
    xPh.quadraticCurveTo(px, 174, px + shoulderW * 0.78, 196);
    xPh.lineTo(px + shoulderW, 324);
    xPh.closePath();
    xPh.fill();
    // Shirt collar V
    xPh.fillStyle = '#d8c5a4';
    xPh.beginPath();
    xPh.moveTo(px - 14, 186);
    xPh.lineTo(px, 224);
    xPh.lineTo(px + 14, 186);
    xPh.closePath();
    xPh.fill();
    // Head
    xPh.fillStyle = '#c4a882';
    xPh.beginPath();
    xPh.ellipse(px, 148, 22, 27, 0, 0, Math.PI * 2);
    xPh.fill();
    // Hair
    xPh.fillStyle = '#302216';
    xPh.beginPath();
    xPh.arc(px, 136, 22, Math.PI, Math.PI * 2);
    xPh.fill();
  };
  drawPerson(152, 52);
  drawPerson(360, 54);
  // Subtle film fade, dust specks, and diagonal corner crease
  const vig = xPh.createRadialGradient(256, 174, 80, 256, 174, 290);
  vig.addColorStop(0, 'rgba(255,244,220,0.06)');
  vig.addColorStop(1, 'rgba(66,46,28,0.44)');
  xPh.fillStyle = vig;
  xPh.fillRect(24, 24, 464, 300);
  xPh.strokeStyle = 'rgba(244,234,214,0.45)';
  xPh.lineWidth = 2;
  xPh.beginPath();
  xPh.moveTo(395, 24);
  xPh.lineTo(488, 108);
  xPh.stroke();
  xPh.fillStyle = '#5c4b3a';
  xPh.font = 'italic 500 20px Georgia, serif';
  xPh.textAlign = 'center';
  xPh.fillText('State Univ. — Proto IV (R. & V.)', 256, 358);
  const collegePhoto = reg(finalizeTexture(cPh, true, false, maxAniso));

  // 6. Franklin's Crayon Drawing (two houses hanging roof-to-roof in blue clouds!)
  const [cDr, xDr] = makeCanvas(512, 384);
  const rDr = createSeededRng(82806);
  // Toothy cream construction paper
  xDr.fillStyle = '#f2ead8';
  xDr.fillRect(0, 0, 512, 384);
  for (let i = 0; i < 1600; i++) {
    xDr.fillStyle = rDr() > 0.5 ? 'rgba(255,252,245,0.45)' : 'rgba(182,168,144,0.16)';
    xDr.fillRect(rDr() * 512, rDr() * 384, 2, 2);
  }
  const waxLine = (x1: number, y1: number, x2: number, y2: number, col: string, w: number) => {
    xDr.save();
    xDr.strokeStyle = col;
    xDr.lineCap = 'round';
    xDr.lineWidth = w;
    for (let pass = 0; pass < 3; pass++) {
      xDr.globalAlpha = 0.45 + pass * 0.16;
      xDr.beginPath();
      xDr.moveTo(x1 + (rDr() - 0.5) * 2.5, y1 + (rDr() - 0.5) * 2.5);
      xDr.lineTo(x2 + (rDr() - 0.5) * 2.5, y2 + (rDr() - 0.5) * 2.5);
      xDr.stroke();
    }
    xDr.restore();
  };
  // Blue crayon cloud swirls
  const drawCloud = (cx: number, cy: number, s: number) => {
    xDr.save();
    xDr.fillStyle = 'rgba(116,174,224,0.38)';
    xDr.strokeStyle = '#5390c7';
    xDr.lineWidth = 4;
    for (const [ox, oy, r] of [[-26 * s, 0, 22 * s], [0, -14 * s, 26 * s], [28 * s, 2, 21 * s]]) {
      xDr.beginPath();
      xDr.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
      xDr.fill();
      xDr.stroke();
    }
    xDr.restore();
  };
  drawCloud(102, 118, 1.0);
  drawCloud(412, 134, 1.15);
  drawCloud(118, 286, 0.9);
  drawCloud(396, 280, 0.95);

  // Subtle horizontal black crayon line separating the two mirrored worlds
  waxLine(74, 192, 438, 192, '#242933', 5);

  // Bottom upright house (warm terracotta + yellow windows)
  xDr.fillStyle = 'rgba(204,116,88,0.42)';
  xDr.fillRect(202, 252, 108, 86);
  waxLine(202, 338, 310, 338, '#7d3a2c', 6);
  waxLine(202, 252, 202, 338, '#7d3a2c', 6);
  waxLine(310, 252, 310, 338, '#7d3a2c', 6);
  waxLine(190, 252, 256, 194, '#b84232', 7);
  waxLine(256, 194, 322, 252, '#b84232', 7);
  waxLine(190, 252, 322, 252, '#b84232', 6);
  xDr.fillStyle = 'rgba(240,200,82,0.7)';
  xDr.fillRect(220, 276, 24, 24);
  xDr.fillRect(268, 276, 24, 24);
  waxLine(246, 338, 246, 304, '#5e3c22', 4);
  waxLine(266, 338, 266, 304, '#5e3c22', 4);

  // Top upside-down house hanging roof-to-roof directly above!
  xDr.fillStyle = 'rgba(92,130,174,0.42)';
  xDr.fillRect(202, 46, 108, 86);
  waxLine(202, 46, 310, 46, '#365475', 6);
  waxLine(202, 46, 202, 132, '#365475', 6);
  waxLine(310, 46, 310, 132, '#365475', 6);
  waxLine(190, 132, 256, 190, '#2c415c', 7);
  waxLine(256, 190, 322, 132, '#2c415c', 7);
  waxLine(190, 132, 322, 132, '#2c415c', 6);
  xDr.fillStyle = 'rgba(196,216,238,0.68)';
  xDr.fillRect(220, 82, 24, 24);
  xDr.fillRect(268, 82, 24, 24);

  // Small crooked yellow crayon caption
  xDr.fillStyle = '#334861';
  xDr.font = '700 22px "Comic Sans MS", "Chalkboard SE", Georgia, serif';
  xDr.fillText('FRANKLIN', 30, 356);
  xDr.fillStyle = '#d19e36';
  xDr.beginPath();
  xDr.arc(462, 54, 22, 0, Math.PI * 2);
  xDr.fill();
  const crayonDrawing = reg(finalizeTexture(cDr, true, false, maxAniso));

  // 7. Twin Radio Copper Tuning Dial (matches Day 1 shortwave dial layout!)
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
  xRd.strokeStyle = '#ff9c4a';
  xRd.lineWidth = 4;
  xRd.beginPath();
  xRd.moveTo(286, 18);
  xRd.lineTo(286, 174);
  xRd.stroke();
  const radioDial828 = reg(finalizeTexture(cRd, true, false, maxAniso));

  // 8. Chalkboard 828 (neat physics math + faint crossed-out "ALTERNATE MARGINS")
  const [cCb, xCb] = makeCanvas(768, 512);
  const rCb = createSeededRng(82808);
  xCb.fillStyle = '#1f2b27'; // classic mid-century muted slate-green chalkboard
  xCb.fillRect(0, 0, 768, 512);
  // Subtle chalk-dust erased haze
  for (let i = 0; i < 42; i++) {
    const cx = rCb() * 768;
    const cy = rCb() * 512;
    const cr = 30 + rCb() * 80;
    const cg = xCb.createRadialGradient(cx, cy, 4, cx, cy, cr);
    cg.addColorStop(0, 'rgba(220,228,224,0.06)');
    cg.addColorStop(1, 'rgba(31,43,39,0)');
    xCb.fillStyle = cg;
    xCb.beginPath();
    xCb.arc(cx, cy, cr, 0, Math.PI * 2);
    xCb.fill();
  }
  // Vertical chalk divider separating neat column from crossed-out alternate margins
  xCb.strokeStyle = 'rgba(226,232,226,0.42)';
  xCb.lineWidth = 2;
  xCb.beginPath();
  xCb.moveTo(492, 34);
  xCb.lineTo(492, 478);
  xCb.stroke();

  xCb.fillStyle = 'rgba(234,240,236,0.92)';
  xCb.font = '600 26px Georgia, serif';
  xCb.fillText('BRIDGE TELEMETRY · 828', 38, 66);
  xCb.font = 'italic 500 24px Georgia, serif';
  xCb.fillText('E = ½ m v²  +  Φ(r)', 44, 126);
  xCb.fillText('∇ × B = μ₀ J  +  ε₀μ₀ ∂E/∂t', 44, 178);
  xCb.fillText('Δx · Δp ≥ ħ / 2', 44, 232);
  xCb.fillText('λ_monorail = 14.20 mHz', 44, 286);
  xCb.font = '500 20px Georgia, serif';
  xCb.fillText('Stability: 99.94%  [PASS]', 44, 344);

  // Small clean sinusoidal wave diagram
  xCb.strokeStyle = 'rgba(230,238,232,0.8)';
  xCb.lineWidth = 2.2;
  xCb.beginPath();
  for (let i = 0; i <= 60; i++) {
    const px = 48 + i * 6.5;
    const py = 424 + Math.sin(i * 0.34) * 28 * Math.exp(-Math.abs(i - 30) * 0.04);
    if (i === 0) xCb.moveTo(px, py);
    else xCb.lineTo(px, py);
  }
  xCb.stroke();

  // Faint crossed-out right column: "ALTERNATE MARGINS"
  xCb.save();
  xCb.fillStyle = 'rgba(214,222,216,0.44)';
  xCb.font = '600 18px "Inter", sans-serif';
  xCb.fillText('ALTERNATE MARGINS', 518, 66);
  xCb.font = 'italic 500 20px Georgia, serif';
  xCb.fillText('δ(M₈₂₈, M?) = -0.04', 518, 126);
  xCb.fillText('t_drift → -0.041s', 518, 176);
  xCb.fillText('shadow bend: +3.1"', 518, 226);
  // Subtle hesitant chalk strikethrough lines
  xCb.strokeStyle = 'rgba(222,228,224,0.46)';
  xCb.lineWidth = 2.4;
  xCb.beginPath();
  xCb.moveTo(510, 61);
  xCb.lineTo(732, 57);
  xCb.moveTo(514, 122);
  xCb.lineTo(726, 118);
  xCb.moveTo(514, 172);
  xCb.lineTo(706, 168);
  xCb.moveTo(512, 222);
  xCb.lineTo(712, 217);
  xCb.stroke();
  xCb.restore();
  const chalkboard828 = reg(finalizeTexture(cCb, true, false, maxAniso));

  // 9. Baxter Building Frosted Edge Architectural Glass Tint
  const [cBg, xBg] = makeCanvas(256, 256);
  const bgGrad = xBg.createLinearGradient(0, 0, 0, 256);
  bgGrad.addColorStop(0, 'rgba(182,218,242,0.34)');
  bgGrad.addColorStop(0.5, 'rgba(224,240,252,0.14)');
  bgGrad.addColorStop(1, 'rgba(164,206,232,0.36)');
  xBg.fillStyle = bgGrad;
  xBg.fillRect(0, 0, 256, 256);
  xBg.strokeStyle = 'rgba(218,238,252,0.48)';
  xBg.lineWidth = 10;
  xBg.strokeRect(5, 5, 246, 246);
  const baxterGlass = reg(finalizeTexture(cBg, true, false, maxAniso));

  // 10. Retro-Futurist Mid-Century Pale Limestone & Teal-Glass City Facade
  const [cCf, xCf] = makeCanvas(256, 512);
  xCf.fillStyle = '#d7d2c6';
  xCf.fillRect(0, 0, 256, 512);
  // Subtle vertical limestone piers
  for (let x = 0; x < 256; x += 64) {
    xCf.fillStyle = '#c8c1b4';
    xCf.fillRect(x, 0, 12, 512);
  }
  // Clean horizontal mid-century teal glass ribbon windows
  for (let y = 12; y < 512; y += 32) {
    xCf.fillStyle = '#79a8b8';
    xCf.fillRect(10, y, 236, 18);
    // Subtle sunlit sky reflection stripe across window band
    xCf.fillStyle = 'rgba(212,238,248,0.48)';
    xCf.fillRect(10, y + 2, 236, 5);
    // Thin vertical mullions
    xCf.fillStyle = '#d7d2c6';
    for (let mx = 64; mx < 256; mx += 64) {
      xCf.fillRect(mx - 2, y, 8, 18);
    }
  }
  const cityFacade = reg(finalizeTexture(cCf, true, true, maxAniso, 1, 2));

  return {
    walnutWood,
    walnutBump,
    terrazzoFloor,
    terrazzoBump,
    plasterCream,
    plasterCreamBump,
    rugWeave,
    collegePhoto,
    crayonDrawing,
    radioDial828,
    chalkboard828,
    baxterGlass,
    cityFacade,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
