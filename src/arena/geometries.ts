import * as THREE from 'three';

/**
 * Creates a rounded/chamfered extruded box centered at (0,0,0) with crisp beveled edges.
 */
export function makeBeveledBox(w: number, h: number, d: number, radius = 0.06, bevel = 0.04): THREE.BufferGeometry {
  const hw = w / 2 - bevel;
  const hh = h / 2 - bevel;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.center();
  // Normalize UVs to [0..1] on the front/back faces so painted suit textures map cleanly!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const sx = bb.max.x - bb.min.x || 1;
  const sy = bb.max.y - bb.min.y || 1;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x - bb.min.x) / sx, (y - bb.min.y) / sy);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Real extruded 5-pointed star (Captain America chest star!).
 */
export function makeStarGeometry(outerR = 0.42, innerR = 0.17, depth = 0.1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * Curved draped cape with realistic pleats and bottom flare.
 */
export function makeDrapedCape(tw = 2.0, bw = 3.2, len = 3.8, folds = 5): THREE.BufferGeometry {
  const segX = 18;
  const segY = 10;
  const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.max(0, Math.min(1, pos.getX(i) + 0.5)); // 0..1
    const v = Math.max(0, Math.min(1, 0.5 - pos.getY(i))); // 0 top .. 1 bottom
    const x = (u - 0.5) * (tw + (bw - tw) * Math.pow(v, 0.9));
    const y = -v * len;
    const z = Math.sin(u * Math.PI * folds) * (0.04 + 0.14 * v) - v * v * 0.62;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Split wing cape for Storm (sweeping bat/bird wing silhouette from wrists to waist!).
 */
export function makeWingCape(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(2.45, 0.35);
  shape.quadraticCurveTo(2.8, -0.7, 2.2, -1.9);
  shape.quadraticCurveTo(1.5, -1.5, 1.0, -2.8);
  shape.quadraticCurveTo(0.45, -2.1, 0, -2.5);
  shape.quadraticCurveTo(-0.45, -2.1, -1.0, -2.8);
  shape.quadraticCurveTo(-1.5, -1.5, -2.2, -1.9);
  shape.quadraticCurveTo(-2.8, -0.7, -2.45, 0.35);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

/**
 * Sculpted swept hair mane (Thor, Loki, Sue Storm, Storm).
 */
export function makeSweptHair(width = 1.05, length = 1.15, flare = 0.18): THREE.BufferGeometry {
  const segX = 12;
  const segY = 8;
  const geo = new THREE.PlaneGeometry(width, length, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.max(0, Math.min(1, pos.getX(i) / width + 0.5));
    const v = Math.max(0, Math.min(1, 0.5 - pos.getY(i) / length));
    const wave = Math.sin(u * Math.PI * 6) * 0.055 * (0.3 + v);
    const curl = -Math.pow(v, 1.35) * 0.42 - Math.abs(u - 0.5) * flare;
    pos.setXYZ(i, pos.getX(i) * (1 + v * 0.18), -v * length, wave + curl);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Swept curved Loki crown horn (left/right mirrorable).
 */
export function makeLokiHorn(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.32, 0.25, 0.16),
    new THREE.Vector3(0.68, 0.72, 0.08),
    new THREE.Vector3(0.76, 1.25, -0.14),
    new THREE.Vector3(0.55, 1.72, -0.34),
  ]);
  const geo = new THREE.TubeGeometry(curve, 22, 0.11, 10, false);
  // Taper thickness from base to tip
  const pos = geo.attributes.position;
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const center = curve.getPointAt(t);
    const taper = Math.max(0.08, 1 - t * 0.88);
    for (let j = 0; j <= 10; j++) {
      const idx = i * 11 + j;
      if (idx < pos.count) {
        pos.setXYZ(
          idx,
          center.x + (pos.getX(idx) - center.x) * taper,
          center.y + (pos.getY(idx) - center.y) * taper,
          center.z + (pos.getZ(idx) - center.z) * taper
        );
      }
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Carved winged helmet ear fin (Thor, Captain America, Wolverine cowl ears!).
 */
export function makeWingFin(len = 0.56, height = 0.34, sweep = 0.22): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(len * 0.7, height * 0.92);
  shape.lineTo(len, height * 0.82);
  shape.lineTo(len * 0.55, height * 0.35);
  shape.lineTo(len * 0.82, height * 0.15);
  shape.lineTo(sweep * 0.4, -height * 0.12);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Real sculpted crescent Stormbreaker axe blade!
 */
export function makeStormbreakerBlade(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.0, -0.34);
  shape.lineTo(0.48, -0.58);
  shape.quadraticCurveTo(0.95, -0.32, 0.98, 0.0);
  shape.quadraticCurveTo(0.95, 0.38, 0.46, 0.64);
  shape.lineTo(0.0, 0.36);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  geo.rotateY(-Math.PI / 2); // blade projects toward +Z
  geo.center();
  return geo;
}

/**
 * Curved Groot wood handle for Stormbreaker!
 */
export function makeStormbreakerHandle(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(0.04, 0.45, -0.06),
    new THREE.Vector3(-0.05, 1.35, 0.04),
    new THREE.Vector3(0.02, 2.25, -0.02),
    new THREE.Vector3(0, 2.75, 0),
  ]);
  return new THREE.TubeGeometry(curve, 18, 0.075, 8, false);
}

/**
 * Slightly domed Vibranium Shield disc with beveled outer rim.
 */
export function makeShieldDisc(radius = 1.42): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0.12),
    new THREE.Vector2(radius * 0.4, 0.1),
    new THREE.Vector2(radius * 0.78, 0.03),
    new THREE.Vector2(radius, -0.08),
    new THREE.Vector2(radius, -0.15),
    new THREE.Vector2(radius * 0.76, -0.05),
    new THREE.Vector2(0, 0.03),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  // Planar front UV mapping for the concentric shield star texture!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, x / (radius * 2) + 0.5, z / (radius * 2) + 0.5);
  }
  uv.needsUpdate = true;
  geo.rotateX(Math.PI / 2); // face +Z
  return geo;
}

/**
 * Carved Adamantium Claw blade for Wolverine (tapered razor curve).
 */
export function makeAdamantiumClaw(len = 1.05): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.022);
  shape.quadraticCurveTo(len * 0.65, -0.015, len, 0.035);
  shape.quadraticCurveTo(len * 0.68, 0.04, 0, 0.032);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  geo.rotateY(-Math.PI / 2); // extends along +Z
  return geo;
}

/**
 * Exact original faceted Doctor Doom metallic faceplate (restored from original repo).
 */
export function makeDoomMask(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const q = (a: number[], b: number[], c: number[], d: number[]) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 6; k++) norm.push(nx, ny, nz);
    uv.push(0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0);
  };
  for (const s of [-1, 1]) {
    const Q = (a: number[], b: number[], c: number[], d: number[]) => (s > 0 ? q(a, b, c, d) : q(a, d, c, b));
    Q([0, 0.50, 0.56], [s * 0.36, 0.44, 0.48], [s * 0.44, 0.20, 0.46], [0, 0.14, 0.58]);
    Q([s * 0.36, 0.44, 0.48], [s * 0.50, 0.34, 0.22], [s * 0.52, -0.16, 0.20], [s * 0.44, 0.20, 0.46]);
    Q([0, 0.08, 0.59], [s * 0.44, 0.12, 0.48], [s * 0.46, -0.14, 0.40], [0, -0.14, 0.62]);
    Q([0, -0.14, 0.62], [s * 0.46, -0.14, 0.40], [s * 0.36, -0.48, 0.32], [0, -0.54, 0.52]);
    Q([s * 0.46, -0.14, 0.40], [s * 0.52, -0.16, 0.20], [s * 0.42, -0.44, 0.14], [s * 0.36, -0.48, 0.32]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/**
 * Exact original faceted Doctor Doom cowl hood (restored from original repo).
 */
export function makeDoomHood(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const q = (a: number[], b: number[], c: number[], d: number[]) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 6; k++) norm.push(nx, ny, nz);
    uv.push(0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0);
  };
  for (const s of [-1, 1]) {
    const Q = (a: number[], b: number[], c: number[], d: number[]) => (s > 0 ? q(a, b, c, d) : q(a, d, c, b));
    Q([0, 0.88, 0.72], [s * 0.54, 0.72, 0.62], [s * 0.72, 0.48, -0.05], [0, 0.82, -0.18]);
    Q([0, 0.82, -0.18], [s * 0.72, 0.48, -0.05], [s * 0.44, 0.56, -0.82], [0, 0.74, -0.96]);
    Q([s * 0.54, 0.72, 0.62], [s * 0.76, 0.08, 0.48], [s * 0.80, -0.58, 0.34], [s * 0.72, 0.48, -0.05]);
    Q([s * 0.72, 0.48, -0.05], [s * 0.80, -0.58, 0.34], [s * 0.66, -0.62, -0.64], [s * 0.44, 0.56, -0.82]);
    Q([0, 0.74, -0.96], [s * 0.44, 0.56, -0.82], [s * 0.66, -0.62, -0.64], [0, -0.62, -0.78]);
    Q([0, 0.70, 0.56], [0, 0.88, 0.72], [s * 0.54, 0.72, 0.62], [s * 0.48, 0.56, 0.46]);
    Q([s * 0.48, 0.56, 0.46], [s * 0.54, 0.72, 0.62], [s * 0.76, 0.08, 0.48], [s * 0.56, 0.02, 0.32]);
    Q([s * 0.56, 0.02, 0.32], [s * 0.76, 0.08, 0.48], [s * 0.80, -0.58, 0.34], [s * 0.56, -0.58, 0.18]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/**
 * Crisp angular/chamfered R15 tactical helmet shell for Captain America (flat-top, NOT round!).
 */
export function makeCapHelmet(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const q = (a: number[], b: number[], c: number[], d: number[]) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 6; k++) norm.push(nx, ny, nz);
    uv.push(0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0);
  };
  for (const s of [-1, 1]) {
    const Q = (a: number[], b: number[], c: number[], d: number[]) => (s > 0 ? q(a, b, c, d) : q(a, d, c, b));
    // Flat-top center crown (squared heroic R15 silhouette)
    Q([0, 0.58, 0.42], [s * 0.42, 0.56, 0.38], [s * 0.44, 0.55, -0.36], [0, 0.58, -0.42]);
    // Chamfered side upper bevels
    Q([s * 0.42, 0.56, 0.38], [s * 0.57, 0.40, 0.40], [s * 0.58, 0.38, -0.40], [s * 0.44, 0.55, -0.36]);
    // Crisp forehead plate sloping slightly forward to sharp brow ridge
    Q([0, 0.58, 0.42], [0, 0.19, 0.56], [s * 0.44, 0.21, 0.53], [s * 0.42, 0.56, 0.38]);
    // Corner brow chamfer
    Q([s * 0.42, 0.56, 0.38], [s * 0.44, 0.21, 0.53], [s * 0.57, 0.18, 0.40], [s * 0.57, 0.40, 0.40]);
    // Flat vertical side temple/ear plates
    Q([s * 0.57, 0.40, 0.40], [s * 0.57, -0.18, 0.34], [s * 0.58, -0.22, -0.42], [s * 0.58, 0.38, -0.40]);
    // Sculpted angular cheek armor guarding the jaw
    Q([s * 0.57, 0.18, 0.40], [s * 0.44, 0.12, 0.52], [s * 0.43, -0.18, 0.48], [s * 0.57, -0.18, 0.34]);
    // Sloped rear upper chamfer
    Q([0, 0.58, -0.42], [s * 0.44, 0.55, -0.36], [s * 0.58, 0.38, -0.40], [0, 0.42, -0.57]);
    // Solid tactical rear skull shell
    Q([0, 0.42, -0.57], [s * 0.58, 0.38, -0.40], [s * 0.58, -0.22, -0.42], [0, -0.26, -0.56]);
    // Lower nape edge
    Q([0, -0.26, -0.56], [s * 0.58, -0.22, -0.42], [s * 0.52, -0.44, -0.32], [0, -0.46, -0.48]);
    // Sharp brow underside rim
    Q([0, 0.19, 0.56], [0, 0.16, 0.48], [s * 0.43, 0.17, 0.46], [s * 0.44, 0.21, 0.53]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/**
 * Raised 3D block-letter "A" emblem for Captain America's helmet forehead.
 */
export function makeLetterA(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.14, -0.13);
  shape.lineTo(-0.045, 0.15);
  shape.lineTo(0.045, 0.15);
  shape.lineTo(0.14, -0.13);
  shape.lineTo(0.078, -0.13);
  shape.lineTo(0.052, -0.05);
  shape.lineTo(-0.052, -0.05);
  shape.lineTo(-0.078, -0.13);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-0.032, 0.01);
  hole.lineTo(0, 0.095);
  hole.lineTo(0.032, 0.01);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

/**
 * Sculpted slash arc ribbon geometry (curved 3D crescent).
 */
export function makeSlashArc(R = 3.8, width = 0.95, sweep = 2.75, segs = 32): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    const a0 = -sweep / 2 + sweep * u0;
    const a1 = -sweep / 2 + sweep * u1;
    const w0 = width * Math.sin(u0 * Math.PI);
    const w1 = width * Math.sin(u1 * Math.PI);
    const rI0 = R - w0;
    const rO0 = R + w0 * 0.48;
    const rI1 = R - w1;
    const rO1 = R + w1 * 0.48;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    pos.push(
      c0 * rI0, 0, s0 * rI0,
      c0 * rO0, 0, s0 * rO0,
      c1 * rO1, 0, s1 * rO1,
      c0 * rI0, 0, s0 * rI0,
      c1 * rO1, 0, s1 * rO1,
      c1 * rI1, 0, s1 * rI1
    );
    for (let k = 0; k < 6; k++) norm.push(0, 1, 0);
    uv.push(u0, 0, u0, 1, u1, 1, u0, 0, u1, 1, u1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/**
 * Shared geometry library created once and reused across all 14 heroes & VFX.
 */
export interface SharedGeometries {
  headCore: THREE.BufferGeometry;
  headRound: THREE.BufferGeometry;
  uTorso: THREE.BufferGeometry;
  lTorso: THREE.BufferGeometry;
  chestPlate: THREE.BufferGeometry;
  belt: THREE.BufferGeometry;
  buckle: THREE.BufferGeometry;
  pouch: THREE.BufferGeometry;
  tabard: THREE.BufferGeometry;
  mantle: THREE.BufferGeometry;
  clasp: THREE.BufferGeometry;
  pauldron: THREE.BufferGeometry;
  uArm: THREE.BufferGeometry;
  lArm: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  uLeg: THREE.BufferGeometry;
  lLeg: THREE.BufferGeometry;
  knee: THREE.BufferGeometry;
  foot: THREE.BufferGeometry;
  cape: THREE.BufferGeometry;
  wingCape: THREE.BufferGeometry;
  hairCap: THREE.BufferGeometry;
  hairFlow: THREE.BufferGeometry;
  eyeBar: THREE.BufferGeometry;
  eyeTri: THREE.BufferGeometry;
  disc: THREE.BufferGeometry;
  star3D: THREE.BufferGeometry;
  wingFin: THREE.BufferGeometry;
  shieldDisc: THREE.BufferGeometry;
  axeHandle: THREE.BufferGeometry;
  axeHead: THREE.BufferGeometry;
  axeBlade: THREE.BufferGeometry;
  mjHandle: THREE.BufferGeometry;
  mjHead: THREE.BufferGeometry;
  doomMask: THREE.BufferGeometry;
  doomHood: THREE.BufferGeometry;
  capHelmet: THREE.BufferGeometry;
  letterA: THREE.BufferGeometry;
  armband: THREE.BufferGeometry;
  horn: THREE.BufferGeometry;
  tiaraPeak: THREE.BufferGeometry;
  dagger: THREE.BufferGeometry;
  claw: THREE.BufferGeometry;
  rockChunk: THREE.BufferGeometry;
  waldoSeg: THREE.BufferGeometry;
  waldoTip: THREE.BufferGeometry;
  waldoJoint: THREE.BufferGeometry;
  sphere: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
  coneBolt: THREE.BufferGeometry;
  diveCone: THREE.BufferGeometry;
  spear: THREE.BufferGeometry;
  pillar: THREE.BufferGeometry;
  vortexOuter: THREE.BufferGeometry;
  vortexMid: THREE.BufferGeometry;
  vortexInner: THREE.BufferGeometry;
  quad: THREE.BufferGeometry;
  slashArc: THREE.BufferGeometry;
  beamCyl: THREE.BufferGeometry;
  dispose: () => void;
}

export function createSharedGeometries(): SharedGeometries {
  const g: Omit<SharedGeometries, 'dispose'> = {
    headCore: makeBeveledBox(1.06, 1.06, 1.02, 0.22, 0.08),
    headRound: new THREE.SphereGeometry(0.58, 20, 16),
    uTorso: makeBeveledBox(1.92, 1.24, 0.96, 0.14, 0.07),
    lTorso: makeBeveledBox(1.82, 0.56, 0.92, 0.12, 0.06),
    chestPlate: makeBeveledBox(1.58, 0.84, 0.18, 0.1, 0.05),
    belt: makeBeveledBox(1.98, 0.28, 1.08, 0.08, 0.04),
    buckle: makeBeveledBox(0.48, 0.34, 0.16, 0.06, 0.03),
    pouch: makeBeveledBox(0.28, 0.3, 0.2, 0.04, 0.025),
    tabard: makeBeveledBox(0.76, 1.38, 0.1, 0.05, 0.025),
    mantle: makeBeveledBox(2.26, 0.36, 1.18, 0.12, 0.06),
    clasp: new THREE.CylinderGeometry(0.18, 0.18, 0.1, 18),
    pauldron: makeBeveledBox(1.12, 0.58, 1.08, 0.16, 0.07),
    uArm: makeBeveledBox(0.8, 0.88, 0.8, 0.12, 0.06),
    lArm: makeBeveledBox(0.86, 0.9, 0.86, 0.12, 0.06),
    hand: makeBeveledBox(0.74, 0.36, 0.74, 0.12, 0.06),
    uLeg: makeBeveledBox(0.84, 0.9, 0.84, 0.12, 0.06),
    lLeg: makeBeveledBox(0.82, 0.88, 0.82, 0.12, 0.06),
    knee: makeBeveledBox(0.56, 0.32, 0.24, 0.08, 0.04),
    foot: makeBeveledBox(0.92, 0.36, 1.14, 0.1, 0.05),
    cape: makeDrapedCape(2.2, 3.25, 4.0, 5),
    wingCape: makeWingCape(),
    hairCap: new THREE.SphereGeometry(0.61, 18, 14),
    hairFlow: makeSweptHair(0.96, 1.2, 0.2),
    eyeBar: makeBeveledBox(0.22, 0.08, 0.06, 0.02, 0.015),
    eyeTri: makeBeveledBox(0.3, 0.18, 0.08, 0.06, 0.02),
    disc: new THREE.CylinderGeometry(0.19, 0.19, 0.09, 20),
    star3D: makeStarGeometry(0.42, 0.17, 0.09),
    wingFin: makeWingFin(0.58, 0.34, 0.22),
    shieldDisc: makeShieldDisc(1.42),
    axeHandle: makeStormbreakerHandle(),
    axeHead: makeBeveledBox(0.44, 0.46, 0.68, 0.08, 0.045),
    axeBlade: makeStormbreakerBlade(),
    mjHandle: new THREE.CylinderGeometry(0.055, 0.06, 1.05, 10),
    mjHead: makeBeveledBox(0.46, 0.44, 0.78, 0.07, 0.04),
    doomMask: makeDoomMask(),
    doomHood: makeDoomHood(),
    capHelmet: makeCapHelmet(),
    letterA: makeLetterA(),
    armband: makeBeveledBox(0.92, 0.18, 0.92, 0.06, 0.03),
    horn: makeLokiHorn(),
    tiaraPeak: new THREE.ConeGeometry(0.18, 0.48, 4),
    dagger: makeBeveledBox(0.06, 1.25, 0.16, 0.02, 0.015),
    claw: makeAdamantiumClaw(1.08),
    rockChunk: new THREE.DodecahedronGeometry(0.38, 0),
    waldoSeg: new THREE.CylinderGeometry(0.075, 0.095, 1.48, 8),
    waldoTip: new THREE.ConeGeometry(0.075, 0.6, 8),
    waldoJoint: new THREE.SphereGeometry(0.125, 12, 10),
    sphere: new THREE.SphereGeometry(1, 24, 20),
    ring: new THREE.TorusGeometry(1, 0.038, 10, 40),
    coneBolt: new THREE.ConeGeometry(0.3, 2.8, 16, 1, true),
    diveCone: new THREE.CylinderGeometry(0.14, 1.45, 3.6, 24, 1, true),
    spear: new THREE.CylinderGeometry(0.02, 0.18, 3.8, 10, 1, false),
    pillar: new THREE.CylinderGeometry(1.3, 0.62, 18.0, 24, 1, true),
    vortexOuter: new THREE.CylinderGeometry(4.8, 1.2, 10.2, 32, 1, true),
    vortexMid: new THREE.CylinderGeometry(3.5, 0.9, 9.6, 28, 1, true),
    vortexInner: new THREE.CylinderGeometry(2.0, 0.5, 8.8, 24, 1, true),
    quad: new THREE.PlaneGeometry(2, 2),
    slashArc: makeSlashArc(3.9, 0.95, 2.75, 32),
    beamCyl: new THREE.CylinderGeometry(0.26, 0.34, 1.0, 18, 1, true),
  };

  return {
    ...g,
    dispose: () => {
      for (const val of Object.values(g)) {
        val.dispose();
      }
    },
  };
}
