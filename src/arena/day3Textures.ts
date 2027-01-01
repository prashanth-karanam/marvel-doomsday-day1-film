import * as THREE from 'three';

export interface Day3Textures {
  barkAncient: THREE.CanvasTexture;
  barkAncientBump: THREE.CanvasTexture;
  porchWood: THREE.CanvasTexture;
  porchWoodBump: THREE.CanvasTexture;
  cabinLog: THREE.CanvasTexture;
  cabinLogBump: THREE.CanvasTexture;
  snowNormal: THREE.CanvasTexture;
  tvaKeycardTex: THREE.CanvasTexture;
  windowWarm: THREE.CanvasTexture;
  rootThread: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  softSnow: THREE.CanvasTexture;
  dispose: () => void;
}

/** Deterministic Mulberry32 PRNG returning floats in [0, 1). */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  clampEdge = false
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clampEdge) t.repeat.set(repeatX, repeatY);
  t.anisotropy = Math.min(Math.max(maxAniso || 4, 1), 8);
  t.needsUpdate = true;
  return t;
}

/**
 * Generates deterministic seeded procedural PBR textures for Sequence 3:
 * Yggdrasil Root-Throne Cathedral & Steve/Peggy's Warm Winter Cabin Porch.
 */
export function createDay3Textures(maxAniso: number): Day3Textures {
  const safeAniso = Math.min(Math.max(maxAniso || 4, 1), 8);

  // 1. Gnarled dark cathedral-oak Yggdrasil bark (color + bump)
  const [barkC, bCtx] = makeCanvas(512, 512);
  const [barkBC, bbCtx] = makeCanvas(512, 512);
  {
    const rng = createSeededRng(3017);
    bCtx.fillStyle = '#241e19';
    bCtx.fillRect(0, 0, 512, 512);
    bbCtx.fillStyle = '#707070';
    bbCtx.fillRect(0, 0, 512, 512);

    // Twisted vertical grain fibers and deep fissures
    for (let i = 0; i < 240; i++) {
      const x0 = rng() * 512;
      const w = 1.5 + rng() * 5.2;
      const isFissure = rng() < 0.36;
      const waveAmp = 4 + rng() * 14;
      const waveFreq = 0.012 + rng() * 0.018;
      const phase = rng() * Math.PI * 2;
      const tone = isFissure ? 16 + Math.floor(rng() * 16) : 38 + Math.floor(rng() * 34);
      const bump = isFissure ? 24 + Math.floor(rng() * 30) : 138 + Math.floor(rng() * 88);

      bCtx.strokeStyle = isFissure
        ? `rgb(${tone}, ${Math.floor(tone * 0.85)}, ${Math.floor(tone * 0.72)})`
        : `rgb(${tone + 10}, ${tone + 4}, ${Math.max(12, tone - 6)})`;
      bCtx.lineWidth = w;
      bbCtx.strokeStyle = `rgb(${bump}, ${bump}, ${bump})`;
      bbCtx.lineWidth = w;

      bCtx.beginPath();
      bbCtx.beginPath();
      for (let y = 0; y <= 512; y += 16) {
        const px = x0 + Math.sin(y * waveFreq + phase) * waveAmp;
        if (y === 0) {
          bCtx.moveTo(px, y);
          bbCtx.moveTo(px, y);
        } else {
          bCtx.lineTo(px, y);
          bbCtx.lineTo(px, y);
        }
      }
      bCtx.stroke();
      bbCtx.stroke();
    }
    // Restrained ancient moss / gilded amber dust flecks nestled in bark ridges
    for (let i = 0; i < 70; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 4 + rng() * 12;
      bCtx.fillStyle = rng() < 0.65 ? 'rgba(38, 60, 48, 0.16)' : 'rgba(182, 138, 68, 0.09)';
      bCtx.beginPath();
      bCtx.ellipse(x, y, r * 0.55, r * 1.4, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
      bCtx.fill();
    }
  }
  const barkAncient = finalizeTex(barkC, true, safeAniso, 2, 3);
  const barkAncientBump = finalizeTex(barkBC, false, safeAniso, 2, 3);

  // 2. Warm weathered cedar front porch planks (color + bump)
  const [porchC, pCtx] = makeCanvas(512, 512);
  const [porchBC, pbCtx] = makeCanvas(512, 512);
  {
    const rng = createSeededRng(3089);
    const plankCount = 8;
    const ph = 512 / plankCount;
    for (let row = 0; row < plankCount; row++) {
      const y0 = row * ph;
      const baseR = 114 + Math.floor((rng() - 0.5) * 28);
      const baseG = 78 + Math.floor((rng() - 0.5) * 20);
      const baseB = 50 + Math.floor((rng() - 0.5) * 14);
      pCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      pCtx.fillRect(0, y0, 512, ph);

      pbCtx.fillStyle = `rgb(${150 + Math.floor((rng() - 0.5) * 26)}, ${150}, ${150})`;
      pbCtx.fillRect(0, y0, 512, ph);

      // Subtle wood grain streaks along plank length
      for (let g = 0; g < 38; g++) {
        const gy = y0 + 2 + rng() * (ph - 4);
        const dark = rng() < 0.5;
        pCtx.strokeStyle = dark ? 'rgba(42, 26, 16, 0.28)' : 'rgba(176, 128, 86, 0.16)';
        pCtx.lineWidth = 0.8 + rng() * 2.0;
        pbCtx.strokeStyle = dark ? 'rgba(92, 92, 92, 0.32)' : 'rgba(205, 205, 205, 0.2)';
        pbCtx.lineWidth = pCtx.lineWidth;
        pCtx.beginPath();
        pbCtx.beginPath();
        pCtx.moveTo(0, gy);
        pbCtx.moveTo(0, gy);
        for (let x = 0; x <= 512; x += 32) {
          const yy = gy + Math.sin(x * 0.015 + g) * 1.8;
          pCtx.lineTo(x, yy);
          pbCtx.lineTo(x, yy);
        }
        pCtx.stroke();
        pbCtx.stroke();
      }
      // Plank seam groove & iron nail heads
      pCtx.fillStyle = 'rgba(22, 14, 9, 0.85)';
      pCtx.fillRect(0, y0, 512, 3);
      pbCtx.fillStyle = 'rgb(20, 20, 20)';
      pbCtx.fillRect(0, y0, 512, 4);

      for (const nx of [46, 264, 472]) {
        const offsetX = nx + ((row % 2) * 16 - 8);
        pCtx.fillStyle = '#2d2926';
        pCtx.beginPath();
        pCtx.arc(offsetX, y0 + 14, 2.5, 0, Math.PI * 2);
        pCtx.arc(offsetX, y0 + ph - 14, 2.5, 0, Math.PI * 2);
        pCtx.fill();
      }
    }
    // Delicate wind-blown winter frost edge tinting
    for (let i = 0; i < 18; i++) {
      const fx = rng() * 512;
      const fy = rng() * 512;
      const fr = 18 + rng() * 38;
      pCtx.fillStyle = 'rgba(202, 220, 238, 0.06)';
      pCtx.beginPath();
      pCtx.arc(fx, fy, fr, 0, Math.PI * 2);
      pCtx.fill();
    }
  }
  const porchWood = finalizeTex(porchC, true, safeAniso, 3, 2);
  const porchWoodBump = finalizeTex(porchBC, false, safeAniso, 3, 2);

  // 3. Dark pine horizontal cabin logs with pale chinking (color + bump)
  const [logC, lCtx] = makeCanvas(512, 512);
  const [logBC, lbCtx] = makeCanvas(512, 512);
  {
    const rng = createSeededRng(3119);
    const courses = 7;
    const ch = 512 / courses;
    for (let r = 0; r < courses; r++) {
      const y0 = r * ch;
      // Rounded cylinder log shading across each horizontal course
      const grad = lCtx.createLinearGradient(0, y0, 0, y0 + ch);
      const warmShift = Math.floor((rng() - 0.5) * 18);
      grad.addColorStop(0.0, `rgb(${44 + warmShift}, ${31 + Math.floor(warmShift * 0.6)}, 22)`);
      grad.addColorStop(0.28, `rgb(${96 + warmShift}, ${66 + Math.floor(warmShift * 0.7)}, 44)`);
      grad.addColorStop(0.55, `rgb(${78 + warmShift}, ${52 + Math.floor(warmShift * 0.6)}, 34)`);
      grad.addColorStop(0.88, `rgb(${36 + Math.floor(warmShift * 0.5)}, 24, 17)`);
      grad.addColorStop(1.0, '#2a1d14');
      lCtx.fillStyle = grad;
      lCtx.fillRect(0, y0, 512, ch);

      const bGrad = lbCtx.createLinearGradient(0, y0, 0, y0 + ch);
      bGrad.addColorStop(0.0, '#262626');
      bGrad.addColorStop(0.42, '#eaeaea');
      bGrad.addColorStop(0.85, '#343434');
      bGrad.addColorStop(1.0, '#181818');
      lbCtx.fillStyle = bGrad;
      lbCtx.fillRect(0, y0, 512, ch);

      // Log bark grain & small knots
      for (let g = 0; g < 26; g++) {
        const gy = y0 + 8 + rng() * (ch - 16);
        lCtx.strokeStyle = rng() < 0.55 ? 'rgba(26, 16, 10, 0.25)' : 'rgba(138, 98, 62, 0.14)';
        lCtx.lineWidth = 1 + rng() * 1.8;
        lCtx.beginPath();
        lCtx.moveTo(0, gy);
        lCtx.lineTo(512, gy + (rng() - 0.5) * 4);
        lCtx.stroke();
      }
      // Subtle pale mortar chinking strip between logs
      lCtx.fillStyle = '#aba08e';
      lCtx.fillRect(0, y0 + ch - 7, 512, 6);
      lbCtx.fillStyle = '#585858';
      lbCtx.fillRect(0, y0 + ch - 7, 512, 6);
    }
  }
  const cabinLog = finalizeTex(logC, true, safeAniso, 2, 1.5);
  const cabinLogBump = finalizeTex(logBC, false, safeAniso, 2, 1.5);

  // 4. Clean winter snowpack normal/height bump map (NoColorSpace)
  const [snowC, sCtx] = makeCanvas(256, 256);
  {
    const rng = createSeededRng(3181);
    sCtx.fillStyle = 'rgb(128, 128, 255)';
    sCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 65; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const rx = 24 + rng() * 48;
      const ry = 10 + rng() * 22;
      const g = sCtx.createRadialGradient(x, y, 2, x, y, rx);
      const tiltX = 114 + Math.floor(rng() * 28);
      const tiltY = 114 + Math.floor(rng() * 28);
      g.addColorStop(0, `rgba(${tiltX}, ${tiltY}, 255, 0.34)`);
      g.addColorStop(1, 'rgba(128, 128, 255, 0)');
      sCtx.fillStyle = g;
      sCtx.beginPath();
      sCtx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
      sCtx.fill();
    }
    // Delicate crystalline micro-sparkle variations
    for (let i = 0; i < 420; i++) {
      const px = rng() * 256;
      const py = rng() * 256;
      sCtx.fillStyle = `rgba(${108 + Math.floor(rng() * 40)}, ${108 + Math.floor(rng() * 40)}, 255, 0.25)`;
      sCtx.fillRect(px, py, 2, 2);
    }
  }
  const snowNormal = finalizeTex(snowC, false, safeAniso, 6, 6);

  // 5. Crisp brushed brass & dark enamel TVA keycard stamped with golden Yggdrasil tree/root emblem
  const [cardC, cCtx] = makeCanvas(512, 320);
  {
    const rng = createSeededRng(3221);
    // Outer brushed brass border
    const bg = cCtx.createLinearGradient(0, 0, 512, 320);
    bg.addColorStop(0, '#c89f52');
    bg.addColorStop(0.45, '#e2be72');
    bg.addColorStop(0.7, '#9e7634');
    bg.addColorStop(1, '#c9a156');
    cCtx.fillStyle = bg;
    cCtx.fillRect(0, 0, 512, 320);

    // Fine horizontal brushed brass grain
    for (let y = 0; y < 320; y += 2) {
      cCtx.fillStyle = rng() > 0.5 ? 'rgba(255, 244, 210, 0.08)' : 'rgba(56, 36, 12, 0.09)';
      cCtx.fillRect(0, y, 512, 1);
    }

    // Inner recessed dark obsidian-espresso enamel face
    cCtx.fillStyle = '#181411';
    cCtx.fillRect(22, 22, 468, 276);
    cCtx.strokeStyle = '#d4ad5d';
    cCtx.lineWidth = 4;
    cCtx.strokeRect(28, 28, 456, 264);

    // Subtle hairline double inner border
    cCtx.strokeStyle = 'rgba(212, 173, 93, 0.45)';
    cCtx.lineWidth = 1.5;
    cCtx.strokeRect(38, 38, 436, 244);

    // Corner brass rivets
    for (const [rx, ry] of [[48, 48], [464, 48], [48, 272], [464, 272]]) {
      cCtx.fillStyle = '#d9b568';
      cCtx.beginPath();
      cCtx.arc(rx, ry, 5, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.fillStyle = '#6e501f';
      cCtx.beginPath();
      cCtx.arc(rx + 1, ry + 1, 2, 0, Math.PI * 2);
      cCtx.fill();
    }

    // Golden Yggdrasil tree & intertwined root emblem (centered slightly left)
    cCtx.save();
    cCtx.translate(154, 162);
    cCtx.strokeStyle = '#e8c474';
    cCtx.lineCap = 'round';
    // Outer mythic emblem circle
    cCtx.lineWidth = 3.5;
    cCtx.beginPath();
    cCtx.arc(0, 0, 74, 0, Math.PI * 2);
    cCtx.stroke();
    cCtx.strokeStyle = 'rgba(232, 196, 116, 0.42)';
    cCtx.lineWidth = 1.5;
    cCtx.beginPath();
    cCtx.arc(0, 0, 66, 0, Math.PI * 2);
    cCtx.stroke();

    // Central trunk
    cCtx.strokeStyle = '#f0cf82';
    cCtx.lineWidth = 5;
    cCtx.beginPath();
    cCtx.moveTo(0, 44);
    cCtx.quadraticCurveTo(-4, 4, 0, -28);
    cCtx.stroke();
    // Upper canopy branches
    const branches: [number, number, number, number, number][] = [
      [0, -14, -28, -32, -46],
      [0, -14, 28, -32, -46],
      [0, -26, -16, -48, -58],
      [0, -26, 16, -48, -58],
      [-22, -28, -42, -24, -18],
      [22, -28, 42, -24, -18],
    ];
    cCtx.lineWidth = 3.2;
    for (const [x0, y0, cx, cy, ey] of branches) {
      cCtx.beginPath();
      cCtx.moveTo(x0, y0);
      cCtx.quadraticCurveTo(cx, cy, cx * 1.12, ey);
      cCtx.stroke();
    }
    // Intertwined lower roots curving around emblem base
    cCtx.lineWidth = 3.2;
    const roots: [number, number, number, number, number][] = [
      [0, 18, -30, 38, 52],
      [0, 18, 30, 38, 52],
      [0, 28, -16, 52, 60],
      [0, 28, 16, 52, 60],
      [-18, 34, -44, 26, 36],
      [18, 34, 44, 26, 36],
    ];
    for (const [x0, y0, cx, cy, ey] of roots) {
      cCtx.beginPath();
      cCtx.moveTo(x0, y0);
      cCtx.quadraticCurveTo(cx, cy, cx * 1.08, ey);
      cCtx.stroke();
    }
    cCtx.restore();

    // Clean engraved typography on right side of keycard
    cCtx.fillStyle = '#e8c474';
    cCtx.font = 'bold 48px Georgia, serif';
    cCtx.textAlign = 'left';
    cCtx.fillText('TVA', 266, 128);

    cCtx.fillStyle = 'rgba(232, 196, 116, 0.72)';
    cCtx.fillRect(266, 146, 172, 2);

    cCtx.font = '600 18px Georgia, serif';
    cCtx.fillStyle = '#dfc07c';
    cCtx.fillText('BRANCH ACCESS', 266, 182);

    cCtx.font = '500 15px monospace';
    cCtx.fillStyle = 'rgba(212, 173, 93, 0.8)';
    cCtx.fillText('REF // E-828', 266, 214);
    cCtx.fillText('WARDEN MARK', 266, 240);
  }
  const tvaKeycardTex = finalizeTex(cardC, true, safeAniso, 1, 1, true);

  // 6. Soft glowing mullioned cabin window with drawn curtains & warm amber tungsten light
  const [winC, wCtx] = makeCanvas(512, 512);
  {
    const rng = createSeededRng(3259);
    // Warm amber tungsten interior bounce
    const wg = wCtx.createRadialGradient(256, 270, 28, 256, 270, 310);
    wg.addColorStop(0.0, '#fff0c2');
    wg.addColorStop(0.32, '#ffcf76');
    wg.addColorStop(0.68, '#d4822c');
    wg.addColorStop(1.0, '#6b3812');
    wCtx.fillStyle = wg;
    wCtx.fillRect(0, 0, 512, 512);

    // Subtle interior silhouettes: floor lamp shade & cozy armchair back (Peggy reads peacefully!)
    wCtx.fillStyle = 'rgba(92, 46, 18, 0.56)';
    wCtx.beginPath();
    wCtx.roundRect(142, 290, 142, 165, 22);
    wCtx.fill();
    // Subtle reading lamp glow disc
    const lg = wCtx.createRadialGradient(342, 225, 10, 342, 225, 92);
    lg.addColorStop(0, 'rgba(255, 248, 216, 0.92)');
    lg.addColorStop(1, 'rgba(255, 200, 108, 0)');
    wCtx.fillStyle = lg;
    wCtx.beginPath();
    wCtx.arc(342, 225, 92, 0, Math.PI * 2);
    wCtx.fill();
    wCtx.fillStyle = 'rgba(72, 36, 14, 0.65)';
    wCtx.fillRect(338, 250, 8, 220);

    // Softly drawn cream/ochre linen curtains framing left & right edges
    for (const side of [0, 1]) {
      const grad = side === 0
        ? wCtx.createLinearGradient(0, 0, 142, 0)
        : wCtx.createLinearGradient(512, 0, 370, 0);
      grad.addColorStop(0, 'rgba(98, 56, 26, 0.9)');
      grad.addColorStop(0.55, 'rgba(176, 118, 58, 0.72)');
      grad.addColorStop(1, 'rgba(232, 178, 98, 0)');
      wCtx.fillStyle = grad;
      wCtx.beginPath();
      if (side === 0) {
        wCtx.moveTo(0, 0);
        wCtx.lineTo(132, 0);
        wCtx.quadraticCurveTo(96, 240, 138, 512);
        wCtx.lineTo(0, 512);
      } else {
        wCtx.moveTo(512, 0);
        wCtx.lineTo(380, 0);
        wCtx.quadraticCurveTo(416, 240, 374, 512);
        wCtx.lineTo(512, 512);
      }
      wCtx.closePath();
      wCtx.fill();
    }

    // Subtle icy frost crystals clinging to outer pane corners
    for (let i = 0; i < 40; i++) {
      const cx = rng() < 0.5 ? rng() * 68 : 444 + rng() * 68;
      const cy = rng() < 0.5 ? rng() * 68 : 444 + rng() * 68;
      wCtx.fillStyle = 'rgba(220, 236, 252, 0.14)';
      wCtx.beginPath();
      wCtx.arc(cx, cy, 8 + rng() * 18, 0, Math.PI * 2);
      wCtx.fill();
    }

    // Crisp dark cedar wooden mullions dividing window into 6 panes
    wCtx.fillStyle = '#2d1c12';
    wCtx.fillRect(0, 0, 512, 22);
    wCtx.fillRect(0, 490, 512, 22);
    wCtx.fillRect(0, 0, 22, 512);
    wCtx.fillRect(490, 0, 22, 512);
    wCtx.fillRect(247, 0, 18, 512);
    wCtx.fillRect(0, 168, 512, 16);
    wCtx.fillRect(0, 332, 512, 16);
  }
  const windowWarm = finalizeTex(winC, true, safeAniso, 1, 1, true);

  // 7. Subtle golden-amber braided filament alpha texture (NOT blinding neon green!)
  const [threadC, tCtx] = makeCanvas(256, 128);
  {
    tCtx.clearRect(0, 0, 256, 128);
    // Soft outer golden halo along horizontal centerline
    const halo = tCtx.createLinearGradient(0, 0, 0, 128);
    halo.addColorStop(0.0, 'rgba(217, 169, 91, 0.0)');
    halo.addColorStop(0.32, 'rgba(217, 169, 91, 0.22)');
    halo.addColorStop(0.5, 'rgba(255, 224, 152, 0.72)');
    halo.addColorStop(0.68, 'rgba(217, 169, 91, 0.22)');
    halo.addColorStop(1.0, 'rgba(217, 169, 91, 0.0)');
    tCtx.fillStyle = halo;
    tCtx.fillRect(0, 0, 256, 128);

    // Three braided filament strands weaving smoothly along X
    const strandColors = [
      'rgba(255, 226, 160, 0.92)',
      'rgba(208, 154, 72, 0.78)',
      'rgba(128, 178, 154, 0.42)', // faint mythic sage-gold shimmer (zero neon green!)
    ];
    for (let s = 0; s < 3; s++) {
      tCtx.strokeStyle = strandColors[s];
      tCtx.lineWidth = s === 0 ? 3.5 : 2.2;
      tCtx.beginPath();
      for (let x = 0; x <= 256; x += 4) {
        const y = 64 + Math.sin((x / 256) * Math.PI * 4 + s * 2.094) * (10 + s * 3);
        if (x === 0) tCtx.moveTo(x, y);
        else tCtx.lineTo(x, y);
      }
      tCtx.stroke();
    }
  }
  const rootThread = finalizeTex(threadC, true, safeAniso, 3, 1);

  // 8. Soft curling chimney smoke puff
  const [smokeC, smCtx] = makeCanvas(128, 128);
  {
    const rng = createSeededRng(3301);
    smCtx.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 6; i++) {
      const cx = 64 + (rng() - 0.5) * 32;
      const cy = 64 + (rng() - 0.5) * 32;
      const r = 24 + rng() * 24;
      const g = smCtx.createRadialGradient(cx, cy, 4, cx, cy, r);
      g.addColorStop(0, 'rgba(220, 228, 238, 0.45)');
      g.addColorStop(1, 'rgba(180, 194, 212, 0)');
      smCtx.fillStyle = g;
      smCtx.beginPath();
      smCtx.arc(cx, cy, r, 0, Math.PI * 2);
      smCtx.fill();
    }
  }
  const smokePuff = finalizeTex(smokeC, true, safeAniso, 1, 1, true);

  // 9. Soft radial winter snow / floating golden dust mote sprite
  const [sfC, sfCtx] = makeCanvas(64, 64);
  {
    const g = sfCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.45, 'rgba(235, 242, 252, 0.58)');
    g.addColorStop(1.0, 'rgba(220, 232, 248, 0.0)');
    sfCtx.fillStyle = g;
    sfCtx.fillRect(0, 0, 64, 64);
  }
  const softSnow = finalizeTex(sfC, true, safeAniso, 1, 1, true);

  const all = [
    barkAncient,
    barkAncientBump,
    porchWood,
    porchWoodBump,
    cabinLog,
    cabinLogBump,
    snowNormal,
    tvaKeycardTex,
    windowWarm,
    rootThread,
    smokePuff,
    softSnow,
  ];

  return {
    barkAncient,
    barkAncientBump,
    porchWood,
    porchWoodBump,
    cabinLog,
    cabinLogBump,
    snowNormal,
    tvaKeycardTex,
    windowWarm,
    rootThread,
    smokePuff,
    softSnow,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}
