import * as THREE from 'three';
import type { HeroDef, HeroId } from './roster';
import type { SharedGeometries } from './geometries';
import type { HeroPose } from './animator';
import type { HeroRig } from './models';
import { clamp, easeIn, easeOut, lerp, smooth } from './animator';
import { createVfxMaterial } from './shaders';

const _vTmp = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _vAnchor = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vQuat = new THREE.Quaternion();
const _quat = new THREE.Quaternion();

interface PoolEntry {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

class MeshPool {
  private entries: PoolEntry[] = [];
  private cursor = 0;
  private geo: THREE.BufferGeometry;
  private mode: number;
  private parent: THREE.Object3D;

  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, mode: number, capacity: number) {
    this.parent = parent;
    this.geo = geo;
    this.mode = mode;
    for (let i = 0; i < capacity; i++) {
      const mat = createVfxMaterial(mode);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      parent.add(mesh);
      this.entries.push({ mesh, mat });
    }
  }

  reset(): void {
    this.cursor = 0;
  }

  hideUnused(): void {
    for (let i = this.cursor; i < this.entries.length; i++) {
      this.entries[i].mesh.visible = false;
    }
  }

  acquire(
    pos: [number, number, number],
    rot: [number, number, number],
    scale: [number, number, number],
    colA: string,
    colB: string,
    alpha: number,
    time: number,
    modeOverride?: number
  ): THREE.Mesh | null {
    if (this.cursor >= this.entries.length || alpha <= 0.01) return null;
    const entry = this.entries[this.cursor++];
    entry.mesh.visible = true;
    entry.mesh.position.set(pos[0], pos[1], pos[2]);
    entry.mesh.rotation.set(rot[0], rot[1], rot[2]);
    entry.mesh.scale.set(scale[0], scale[1], scale[2]);
    entry.mat.uniforms.uColA.value.set(colA);
    entry.mat.uniforms.uColB.value.set(colB);
    entry.mat.uniforms.uAlpha.value = alpha;
    entry.mat.uniforms.uTime.value = time;
    entry.mat.uniforms.uMode.value = modeOverride ?? this.mode;
    return entry.mesh;
  }

  dispose(): void {
    for (const e of this.entries) {
      this.parent.remove(e.mesh);
      e.mat.dispose();
    }
  }
}

interface BoltRibbon {
  outer: THREE.Mesh;
  core: THREE.Mesh;
  geoOuter: THREE.BufferGeometry;
  geoCore: THREE.BufferGeometry;
  matOuter: THREE.ShaderMaterial;
  matCore: THREE.ShaderMaterial;
  maxSegs: number;
}

export class ArenaVfxSystem {
  public readonly group = new THREE.Group();
  private spheres: MeshPool;
  private quads: MeshPool;
  private rings: MeshPool;
  private slashes: MeshPool;
  private pillars: MeshPool;
  private cones: MeshPool;
  private spears: MeshPool;
  private beams: MeshPool;
  private vortexOut: MeshPool;
  private vortexMid: MeshPool;
  private vortexIn: MeshPool;
  private bolts: BoltRibbon[] = [];
  private boltCursor = 0;

  // Special hero-specific prop groups
  private flyingAxe: THREE.Group;
  private flyingShield: THREE.Group;
  private antSwarm: THREE.Group;
  private steelGirders: THREE.Group;
  private stonePillars: THREE.Group;
  private localMats: THREE.Material[] = [];

  constructor(private geo: SharedGeometries) {
    this.spheres = new MeshPool(this.group, geo.sphere, 0, 14);
    this.quads = new MeshPool(this.group, geo.quad, 2, 14);
    this.rings = new MeshPool(this.group, geo.ring, 5, 22);
    this.slashes = new MeshPool(this.group, geo.slashArc, 3, 18);
    this.pillars = new MeshPool(this.group, geo.pillar, 6, 12);
    this.cones = new MeshPool(this.group, geo.diveCone, 6, 6);
    this.spears = new MeshPool(this.group, geo.spear, 0, 16);
    this.beams = new MeshPool(this.group, geo.beamCyl, 5, 14);
    this.vortexOut = new MeshPool(this.group, geo.vortexOuter, 6, 2);
    this.vortexMid = new MeshPool(this.group, geo.vortexMid, 6, 2);
    this.vortexIn = new MeshPool(this.group, geo.vortexInner, 6, 2);

    // Pre-allocate 18 jagged 3D lightning / web / timeline ribbon slots (ZERO GC!)
    const maxSegs = 12;
    for (let i = 0; i < 18; i++) {
      const geoOuter = new THREE.BufferGeometry();
      const geoCore = new THREE.BufferGeometry();
      geoOuter.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSegs * 12 * 3), 3));
      geoOuter.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(maxSegs * 12 * 3), 3));
      geoOuter.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(maxSegs * 12 * 2), 2));
      geoCore.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSegs * 12 * 3), 3));
      geoCore.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(maxSegs * 12 * 3), 3));
      geoCore.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(maxSegs * 12 * 2), 2));

      const matOuter = createVfxMaterial(5);
      const matCore = createVfxMaterial(5);
      const outer = new THREE.Mesh(geoOuter, matOuter);
      const core = new THREE.Mesh(geoCore, matCore);
      outer.frustumCulled = false;
      core.frustumCulled = false;
      outer.visible = false;
      core.visible = false;
      outer.renderOrder = 3;
      core.renderOrder = 4;
      this.group.add(outer, core);
      this.bolts.push({ outer, core, geoOuter, geoCore, matOuter, matCore, maxSegs });
    }

    // Hero thrown weapon proxies
    const metalMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.2, metalness: 0.94 });
    const glowBlue = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#5c3c22', roughness: 0.85 });
    const shieldMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.22, metalness: 0.85 });
    const starMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.2 });
    const antMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.35, metalness: 0.75 });
    const antWingMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    const girderMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.32, metalness: 0.9 });
    const rockPillarMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.92, metalness: 0.05 });
    this.localMats.push(metalMat, glowBlue, woodMat, shieldMat, starMat, antMat, antWingMat, girderMat, rockPillarMat);

    // Flying Stormbreaker
    this.flyingAxe = new THREE.Group();
    const h = new THREE.Mesh(geo.axeHandle, woodMat);
    const hd = new THREE.Mesh(geo.axeHead, metalMat);
    hd.position.y = 2.25;
    const bl = new THREE.Mesh(geo.axeBlade, metalMat);
    bl.position.set(0, 2.25, 0.56);
    const eg = new THREE.Mesh(geo.eyeBar, glowBlue);
    eg.position.set(0, 2.25, 1.02);
    eg.scale.set(0.3, 14, 1.2);
    this.flyingAxe.add(h, hd, bl, eg);
    this.flyingAxe.visible = false;
    this.group.add(this.flyingAxe);

    // Flying Vibranium Shield
    this.flyingShield = new THREE.Group();
    const sd = new THREE.Mesh(geo.shieldDisc, shieldMat);
    const ss = new THREE.Mesh(geo.star3D, starMat);
    ss.position.z = 0.14;
    ss.scale.setScalar(1.3);
    this.flyingShield.add(sd, ss);
    this.flyingShield.visible = false;
    this.group.add(this.flyingShield);

    // Ant-Man cyber flying ant squadron
    this.antSwarm = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const ant = new THREE.Group();
      const body = new THREE.Mesh(geo.sphere, antMat);
      body.scale.set(0.14, 0.11, 0.28);
      const wingL = new THREE.Mesh(geo.quad, antWingMat);
      wingL.position.set(-0.22, 0.08, 0);
      wingL.scale.set(0.18, 0.06, 0.08);
      wingL.rotation.x = Math.PI / 2;
      const wingR = wingL.clone();
      wingR.position.x = 0.22;
      ant.add(body, wingL, wingR);
      this.antSwarm.add(ant);
    }
    this.antSwarm.visible = false;
    this.group.add(this.antSwarm);

    // Magneto floating steel girders
    this.steelGirders = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const beam = new THREE.Mesh(geo.eyeBar, girderMat);
      beam.scale.set(2.4, 24.0, 2.4);
      beam.castShadow = true;
      this.steelGirders.add(beam);
    }
    this.steelGirders.visible = false;
    this.group.add(this.steelGirders);

    // The Thing seismic stone spikes
    this.stonePillars = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(geo.spear, rockPillarMat);
      sp.scale.set(2.6, 1.35, 2.6);
      sp.castShadow = true;
      this.stonePillars.add(sp);
    }
    this.stonePillars.visible = false;
    this.group.add(this.stonePillars);
  }

  private getJointPos(obj: THREE.Object3D | undefined, lx: number, ly: number, lz: number, fallback: [number, number, number]): [number, number, number] {
    if (!obj) return fallback;
    _vAnchor.set(lx, ly, lz);
    obj.localToWorld(_vAnchor);
    return [_vAnchor.x, _vAnchor.y, _vAnchor.z];
  }

  private getJointForward(obj: THREE.Object3D | undefined, fallback: [number, number, number]): [number, number, number] {
    if (!obj) return fallback;
    obj.getWorldQuaternion(_vQuat);
    _vDir.set(0, 0, 1).applyQuaternion(_vQuat).normalize();
    return [_vDir.x, _vDir.y, _vDir.z];
  }

  private drawBolt(
    a: [number, number, number],
    b: [number, number, number],
    thick: number,
    segs: number,
    seed: number,
    colA: string,
    colB: string,
    alpha: number,
    time: number
  ): void {
    if (this.boltCursor >= this.bolts.length || alpha <= 0.02) return;
    const ribbon = this.bolts[this.boltCursor++];
    const count = Math.min(segs, ribbon.maxSegs);

    const writePass = (geo: THREE.BufferGeometry, w: number) => {
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      let ptr = 0;
      let p0x = a[0], p0y = a[1], p0z = a[2];
      for (let i = 1; i <= count; i++) {
        const f = i / count;
        const j = Math.sin(f * Math.PI) * 0.68;
        const p1x = lerp(a[0], b[0], f) + (i < count ? Math.sin(i * 12.9 + seed) * j : 0);
        const p1y = lerp(a[1], b[1], f) + (i < count ? Math.cos(i * 19.3 + seed * 1.4) * j * 0.55 : 0);
        const p1z = lerp(a[2], b[2], f) + (i < count ? Math.sin(i * 7.7 + seed * 1.8) * j : 0);

        const pushTri = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
          arr[ptr++] = x0; arr[ptr++] = y0; arr[ptr++] = z0;
          arr[ptr++] = x1; arr[ptr++] = y1; arr[ptr++] = z1;
          arr[ptr++] = x2; arr[ptr++] = y2; arr[ptr++] = z2;
        };
        pushTri(p0x - w, p0y, p0z, p0x + w, p0y, p0z, p1x + w, p1y, p1z);
        pushTri(p0x - w, p0y, p0z, p1x + w, p1y, p1z, p1x - w, p1y, p1z);
        pushTri(p0x, p0y - w, p0z - w, p0x, p0y + w, p0z + w, p1x, p1y + w, p1z + w);
        pushTri(p0x, p0y - w, p0z - w, p1x, p1y + w, p1z + w, p1x, p1y - w, p1z - w);

        p0x = p1x; p0y = p1y; p0z = p1z;
      }
      posAttr.needsUpdate = true;
      geo.setDrawRange(0, count * 12);
    };

    writePass(ribbon.geoOuter, thick);
    writePass(ribbon.geoCore, thick * 0.34);

    ribbon.matOuter.uniforms.uColA.value.set(colB);
    ribbon.matOuter.uniforms.uColB.value.set(colB);
    ribbon.matOuter.uniforms.uAlpha.value = alpha * 0.55;
    ribbon.matOuter.uniforms.uTime.value = time;

    ribbon.matCore.uniforms.uColA.value.set(colA);
    ribbon.matCore.uniforms.uColB.value.set(colB);
    ribbon.matCore.uniforms.uAlpha.value = alpha * 0.98;
    ribbon.matCore.uniforms.uTime.value = time;

    ribbon.outer.visible = true;
    ribbon.core.visible = true;
  }

  private drawBeam(
    start: [number, number, number],
    end: [number, number, number],
    radius: number,
    colA: string,
    colB: string,
    alpha: number,
    time: number
  ): void {
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const dz = end[2] - start[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return;
    const mesh = this.beams.acquire(
      [(start[0] + end[0]) * 0.5, (start[1] + end[1]) * 0.5, (start[2] + end[2]) * 0.5],
      [0, 0, 0],
      [radius, len, radius],
      colA,
      colB,
      alpha,
      time,
      5
    );
    if (mesh) {
      _vTmp.set(dx / len, dy / len, dz / len);
      _quat.setFromUnitVectors(_vUp, _vTmp);
      mesh.quaternion.copy(_quat);
    }
  }

  private drawOpticBlast(
    origin: [number, number, number],
    target: [number, number, number],
    radius: number,
    alpha: number,
    t: number,
    ringCount = 4
  ): void {
    // 3-layer blazing concussive ruby-quartz optic beam!
    this.drawBeam(origin, target, radius * 1.55, '#dc2626', '#7f1d1d', alpha * 0.52, t);
    this.drawBeam(origin, target, radius * 0.95, '#ff1744', '#dc2626', alpha * 0.94, t);
    this.drawBeam(origin, target, radius * 0.36, '#ffffff', '#ff8a80', alpha * 1.0, t);

    // Visor muzzle flare
    this.spheres.acquire(origin, [0, t * 4, 0], [radius * 0.42, radius * 0.22, radius * 0.42], '#ff8a80', '#ff002e', alpha * 0.98, t, 5);

    // Traveling concentric recoil aperture rings aligned perpendicular to beam!
    const dx = target[0] - origin[0];
    const dy = target[1] - origin[1];
    const dz = target[2] - origin[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    _vTmp.set(dx / len, dy / len, dz / len);
    _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _vTmp);

    for (let i = 0; i < ringCount; i++) {
      const ph = (t * 4.8 + i / ringCount) % 1;
      const rx = origin[0] + dx * ph;
      const ry = origin[1] + dy * ph;
      const rz = origin[2] + dz * ph;
      const rMesh = this.rings.acquire(
        [rx, ry, rz],
        [0, 0, 0],
        [radius * (0.62 + ph * 0.38), radius * (0.62 + ph * 0.38), 1],
        '#ff5252',
        '#d50000',
        (1 - ph * 0.65) * alpha,
        t,
        5
      );
      if (rMesh) rMesh.quaternion.copy(_quat);
    }

    // Impact glow flare at beam end
    this.spheres.acquire(target, [0, t * 2, 0], [radius * 0.95, radius * 0.95, radius * 0.95], '#ff5252', '#d50000', alpha * 0.72, t, 7);
  }

  update(
    hero: HeroDef,
    pose: HeroPose,
    skill: number,
    st: number,
    t: number,
    transitionProg: number,
    rig: HeroRig | null
  ): void {
    this.spheres.reset();
    this.quads.reset();
    this.rings.reset();
    this.slashes.reset();
    this.pillars.reset();
    this.cones.reset();
    this.spears.reset();
    this.beams.reset();
    this.vortexOut.reset();
    this.vortexMid.reset();
    this.vortexIn.reset();
    this.boltCursor = 0;

    this.flyingAxe.visible = false;
    this.flyingShield.visible = false;
    this.antSwarm.visible = false;
    this.steelGirders.visible = false;
    this.stonePillars.visible = false;

    const id: HeroId = hero.id;
    const P = hero.palette;

    // Real world joint anchors for exact spell/beam/web origins!
    const rHandPos = this.getJointPos(rig?.rHand, 0, -0.05, 0.25, [-1.3, 3.0 + pose.y, 0.8]);
    const lHandPos = this.getJointPos(rig?.lHand, 0, -0.05, 0.25, [1.3, 3.0 + pose.y, 0.8]);

    // 1. Character Switch Transition Portal Ring + Rising Energy Veil
    if (transitionProg > 0.01) {
      const tp = transitionProg;
      const r = 1.6 + (1 - tp) * 4.4;
      this.rings.acquire([0, 0.25 + (1 - tp) * 4.5, 0], [Math.PI / 2, 0, t * 4], [r, r, 1], P.fxCore, P.fxMain, tp * 0.95, t, 5);
      this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, t * 2.4, 0], [r * 1.15, r * 1.15, 1], P.fxCore, P.fxMain, tp * 0.85, t, 2);
      this.spheres.acquire([0, 2.5, 0], [0, t * 2, 0], [2.4 * (1 - tp * 0.35), 3.0, 2.4 * (1 - tp * 0.35)], P.fxCore, P.fxAccent, tp * 0.55, t, 7);
    }

    // 2. Always-on subtle ambient hero signatures
    if (id === 'loki') {
      for (let i = 0; i < 2; i++) {
        const a = t * 2.4 + i * Math.PI;
        const side = i === 0 ? -1.4 : 1.4;
        this.drawBolt(
          [side, 2.6 + pose.y, 0.4],
          [side + Math.cos(a) * 1.2, 3.6 + pose.y + Math.sin(t * 2.2) * 0.3, Math.sin(a) * 1.2],
          0.075, 8, Math.floor(t * 10) + i * 5, '#fde047', '#34d399', 0.72, t
        );
      }
    } else if (id === 'torch') {
      this.rings.acquire([0, 0.25 + pose.y * 0.2, 0], [Math.PI / 2, 0, t * 2.5], [2.4, 2.4, 1], '#fff59d', '#ff5722', 0.58, t, 5);
      this.rings.acquire([0, 1.8 + pose.y, 0], [Math.PI / 2 + 0.15, -t * 1.8, 0], [1.95, 1.95, 1], '#fde047', '#ea580c', 0.28, t, 5);
    } else if (id === 'thor' && skill === 0) {
      const a = t * 3.8;
      this.drawBolt(
        [Math.cos(a) * 0.9, 4.4 + pose.y, Math.sin(a) * 0.9],
        [Math.cos(a + 2.2) * 0.95, 4.8 + pose.y, Math.sin(a + 2.2) * 0.95],
        0.055, 6, Math.floor(t * 16), '#ffffff', '#38bdf8', 0.65, t
      );
    } else if (id === 'storm' && skill === 0) {
      this.rings.acquire([0, 0.3 + pose.y, 0], [Math.PI / 2, 0, t * 2], [2.4, 2.4, 1], '#ffffff', '#7dd3fc', 0.32, t, 5);
    } else if (id === 'magneto' && skill === 0) {
      this.rings.acquire([0, 2.8 + pose.y, 0], [Math.PI / 2 + 0.3, t * 1.2, 0], [2.8, 2.8, 1], '#faf5ff', '#a855f7', 0.38, t, 5);
    } else if (id === 'cyclops' && skill === 0) {
      // Subtle charged ruby glint right across Cyclops's real visor!
      const vp = this.getJointPos(rig?.head, 0, 0.1, 0.6, [0, 4.5 + pose.y, 0.6]);
      this.spheres.acquire(vp, [0, 0, 0], [0.22, 0.08, 0.12], '#fff1f2', '#ff1744', 0.55 + Math.sin(t * 7) * 0.18, t, 5);
    }

    // Idle ambient floor rune halo
    if (skill === 0) {
      this.quads.acquire([0, 0.05, 0], [-Math.PI / 2, t * 0.22, 0], [3.4, 3.4, 1], P.fxMain, P.fxDeep, 0.32, t, 2);
      this.finalize();
      return;
    }

    // =====================================================================
    // 1. DOCTOR DOOM — EXACT RESTORED ORIGINAL LATVERIAN SORCERY VFX!
    // =====================================================================
    if (id === 'doom') {
      if (skill === 1) {
        if (st < 0.45) this.spheres.acquire(rHandPos, [0, t * 3, 0], [0.48, 0.48, 0.48], P.fxCore, P.fxMain, 0.9, t, 0);
        if (st >= 0.4 && st < 1.45) {
          const p = (st - 0.4) / 1.0;
          const z = lerp(0.8, 12.0, p);
          this.cones.acquire([-1.15, 3.1, z], [Math.PI / 2, 0, t * 8], [1.15, 1.7, 1.15], P.fxCore, P.fxMain, 0.98 * (1 - p * 0.2), t, 0);
          this.drawBolt([-1.15, 3.1, Math.max(0.6, z - 4.8)], [-1.15, 3.1, z], 0.12, 10, t * 18, P.fxCore, P.fxMain, 0.9, t);
        }
        if (st >= 1.2) {
          const bp = (st - 1.2) / 1.0;
          const ex = 0.5 + bp * 4.0;
          this.spheres.acquire([-1.1, 3.1, 10.8], [0, t, 0], [ex * 0.6, ex * 0.6, ex * 0.6], P.fxCore, P.fxMain, (1 - bp) * 0.9, t, 7);
          this.quads.acquire([-1.1, 3.1, 10.8], [0, 0, 0], [ex * 1.3, ex * 1.3, 1], P.fxCore, P.fxMain, (1 - bp) * 0.9, t, 4);
        }
      } else if (skill === 2) {
        const a = smooth(st / 0.45) * (1 - smooth((st - 2.6) / 0.75));
        const r = 2.9 + 0.6 * easeOut(st / 0.6);
        this.spheres.acquire([0, 2.35, 0], [0, t * 0.28, 0], [r, r * 0.92, r], P.fxCore, P.fxMain, 0.92 * a, t, 1);
        this.quads.acquire([0, 0.06, 0], [-Math.PI / 2, -t * 0.4, 0], [4.6, 4.6, 1], P.fxCore, P.fxMain, 0.88 * a, t, 2);
      } else if (skill === 3) {
        if (st < 1.12) {
          const dive = st > 0.85;
          this.cones.acquire([0, pose.y + 2.5, 0], [0, t * 6.5, 0], [dive ? 1.25 : 0.8, dive ? 1.5 : 0.85, dive ? 1.25 : 0.8], P.fxCore, P.fxMain, dive ? 0.78 : 0.42, t, 6);
          for (let i = 0; i < 3; i++) {
            this.rings.acquire([0, pose.y + 0.4 + i * 1.15, 0], [Math.PI / 2, 0, 0], [1.05 + i * 0.42, 1.05 + i * 0.42, 1], P.fxCore, P.fxMain, 0.85 - i * 0.2, t, 5);
          }
          this.drawBolt([0, pose.y + 5.4, 0], [0, pose.y + 0.2, 0], 0.14, 10, t * 20, P.fxCore, P.fxMain, 0.82, t);
        } else {
          const et = st - 1.12;
          const f = Math.max(0, 1 - et / 1.9);
          const r1 = 1.2 + et * 9.2;
          this.spheres.acquire([0, 0.6, 0], [0, t, 0], [1.2 + et * 5.2, 0.9 + et * 3.2, 1.2 + et * 5.2], P.fxCore, P.fxMain, Math.max(0, 1 - et / 0.85) * 0.95, t, 7);
          this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, 0, 0], [r1, r1, 1], P.fxCore, P.fxMain, f, t, 4);
          this.quads.acquire([0, 0.14, 0], [-Math.PI / 2, t * 0.7, 0], [r1 * 0.68, r1 * 0.68, 1], P.fxAccent, P.fxDeep, f * 0.92, t, 2);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            this.drawBolt([0, 0.22, 0], [Math.cos(a) * r1 * 0.82, 0.22, Math.sin(a) * r1 * 0.82], 0.14, 8, i * 7 + Math.floor(t * 14), P.fxCore, P.fxMain, f * 0.95, t);
          }
        }
      } else if (skill === 4) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.5) / 0.8));
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + 0.35;
          const drop = easeIn(clamp((st - i * 0.09) / 0.38));
          const sx = Math.cos(ang) * 3.2;
          const sz = Math.sin(ang) * 3.2;
          this.spears.acquire([sx, lerp(13.5, 1.8, drop), sz], [0, -ang, 0.18], [1.15, 1.25, 1.15], P.fxCore, P.fxMain, 0.96 * a, t, 0);
          if (drop > 0.9) this.drawBolt([sx, 0.1, sz], [sx, 11.0, sz], 0.11, 10, i * 9 + Math.floor(t * 16), P.fxCore, P.fxMain, a * 0.8, t);
        }
        this.rings.acquire([0, 2.2, 0], [Math.PI / 2, 0, t * 2.4], [3.2, 3.2, 1], P.fxCore, P.fxMain, 0.92 * a, t, 5);
        this.rings.acquire([0, 4.2, 0], [Math.PI / 2, 0, -t * 2.0], [2.8, 2.8, 1], P.fxAccent, P.fxMain, 0.85 * a, t, 5);
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, t * 1.1, 0], [4.8, 4.8, 1], P.fxCore, P.fxMain, 0.92 * a, t, 2);
      } else if (skill === 5) {
        const a = smooth(st / 0.65) * (1 - smooth((st - 3.7) / 0.9));
        this.vortexOut.acquire([0, 4.8, 0], [0, t * 2.8, 0], [1.08, 1, 1.08], P.fxMain, P.fxDeep, 0.58 * a, t, 6);
        this.vortexMid.acquire([0, 4.6, 0], [0, -t * 4.2, 0], [1.05, 1, 1.05], P.fxAccent, P.fxMain, 0.62 * a, t, 6);
        this.vortexIn.acquire([0, 4.3, 0], [0, t * 6.4, 0], [1, 1, 1], P.fxCore, P.fxMain, 0.7 * a, t, 6);
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, t * 1.4, 0], [7.4, 7.4, 1], P.fxCore, P.fxMain, 0.95 * a, t, 2);
        this.rings.acquire([0, 3.8, 0], [Math.PI / 2, 0, -t * 2.2], [4.1, 4.1, 1], P.fxAccent, P.fxMain, 0.88 * a, t, 5);
        this.rings.acquire([0, 8.2, 0], [Math.PI / 2, 0, t * 1.8], [5.2, 5.2, 1], P.fxCore, P.fxMain, 0.82 * a, t, 5);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + t * 1.6;
          const rx = Math.cos(ang) * 3.9;
          const rz = Math.sin(ang) * 3.9;
          this.drawBolt([rx * 0.85, 13.5, rz * 0.85], [rx, 0.1, rz], 0.15, 12, Math.floor(t * 15) + i * 9, P.fxCore, P.fxMain, a * 0.95, t);
          if (i % 2 === 0) {
            const a2 = ((i + 2) / 8) * Math.PI * 2 + t * 1.6;
            this.drawBolt([rx, 4.5, rz], [Math.cos(a2) * 3.9, 5.0, Math.sin(a2) * 3.9], 0.1, 8, Math.floor(t * 18) + i, P.fxCore, P.fxAccent, a * 0.82, t);
          }
        }
      } else if (skill === 6) {
        if (st < 2.2) {
          const u = smooth(st / 2.0);
          const oS = lerp(0.18, 1.75, u) * (1 + 0.07 * Math.sin(t * 28));
          const pO: [number, number, number] = [0, pose.y + 4.6, 1.8];
          this.spheres.acquire(pO, [0, t * 2, 0], [oS, oS, oS], P.fxCore, P.fxMain, 0.98 * u, t, 8);
          this.rings.acquire(pO, [0.8, t * 3.2, 0], [oS * 1.45, oS * 1.45, 1], P.fxCore, P.fxMain, 0.92 * u, t, 5);
          this.rings.acquire(pO, [t * 2.6, 0, -0.7], [oS * 1.72, oS * 1.72, 1], P.fxAccent, P.fxMain, 0.86 * u, t, 5);
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + t * 3.0;
            this.drawBolt([Math.cos(ang) * 7.2, pO[1] + (i % 2 ? 4.0 : -3.6), Math.sin(ang) * 7.2], pO, 0.13, 10, Math.floor(t * 18) + i * 5, P.fxCore, P.fxMain, 0.92 * u, t);
          }
          this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, -t * 1.6, 0], [8.5 * u, 8.5 * u, 1], P.fxCore, P.fxMain, 0.9 * u, t, 2);
        } else {
          const et = st - 2.2;
          const fade = 1 - smooth((st - 4.6) / 1.2);
          const shockR = 1.5 + et * 10.5;
          this.spheres.acquire([0, 3.2, 0], [0, t, 0], [shockR * 0.64, shockR * 0.64, shockR * 0.64], P.fxCore, P.fxMain, Math.max(0, 1 - et / 1.9) * 0.98, t, 7);
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [shockR, shockR, 1], P.fxCore, P.fxMain, Math.max(0, 1 - et / 2.0), t, 4);
          this.quads.acquire([0, 0.16, 0], [-Math.PI / 2, t * 0.9, 0], [10.5, 10.5, 1], P.fxAccent, P.fxDeep, 0.95 * fade, t, 2);
          this.rings.acquire([0, 7.8, 0], [Math.PI / 2, 0, -t * 1.4], [6.8, 6.8, 1], P.fxCore, P.fxMain, 0.88 * fade, t, 5);
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + et * 0.24;
            const px = Math.cos(ang) * 6.2;
            const pz = Math.sin(ang) * 6.2;
            const hS = smooth((et - i * 0.05) / 0.25) * fade;
            if (hS > 0.01) {
              this.pillars.acquire([px, 8.0 * hS, pz], [0, t * 4 + i, 0], [0.88, hS, 0.88], P.fxCore, P.fxMain, 0.86 * hS, t, 6);
              this.drawBolt([px, 16, pz], [px, 0.1, pz], 0.16, 12, Math.floor(t * 16) + i * 11, P.fxCore, P.fxAccent, 0.96 * hS, t);
            }
          }
        }
      }
    }

    // =====================================================================
    // 2. THOR — ODINFORCE LIGHTNING & RAINBOW BIFROST
    // =====================================================================
    else if (id === 'thor') {
      if (skill === 1 && st > 0.3 && st < 1.7) {
        const p = clamp((st - 0.3) / 0.45);
        const z = lerp(1.2, 11.8, p);
        const a = 1 - smooth((st - 1.15) / 0.55);
        this.slashes.acquire([0, 3.0, 0.6], [0.1, -0.4 + p * 1.6, 0.3], [1.2, 1.2, 1.2], '#ffffff', '#38bdf8', a, t, 3);
        this.drawBolt(rHandPos, [0, 2.8, z], 0.19, 12, Math.floor(t * 24), '#ffffff', '#38bdf8', a, t);
        this.drawBolt([0, 2.8, z], [-2.8, 0.2, z + 1.8], 0.12, 8, Math.floor(t * 26) + 3, '#fde047', '#0284c7', a * 0.92, t);
        this.drawBolt([0, 2.8, z], [2.8, 0.2, z + 1.6], 0.12, 8, Math.floor(t * 26) + 7, '#fde047', '#0284c7', a * 0.92, t);
        this.quads.acquire([0, 0.09, z], [-Math.PI / 2, 0, 0], [3.0, 3.0, 1], '#f0faff', '#0ea5e9', a * 0.9, t, 4);
      } else if (skill === 2) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.5) / 0.7));
        for (let i = 0; i < 3; i++) {
          this.rings.acquire([0, 1.2 + i * 1.15, 0], [Math.PI / 2 + Math.sin(t * 2 + i) * 0.15, 0, t * 3], [3.0, 3.0, 1], '#e0f2fe', '#38bdf8', 0.85 * a, t, 5);
        }
        this.flyingAxe.visible = true;
        this.flyingAxe.position.set(Math.cos(t * 7) * 3.1, 2.8 + Math.sin(t * 4) * 0.4, Math.sin(t * 7) * 3.1);
        this.flyingAxe.rotation.set(t * 14, -t * 7, 0.5);
        for (let i = 0; i < 6; i++) {
          const ang = t * 5 + (i * Math.PI) / 3;
          this.drawBolt([Math.cos(ang) * 3.0, 0.4, Math.sin(ang) * 3.0], [Math.cos(ang + 0.9) * 3.0, 4.4, Math.sin(ang + 0.9) * 3.0], 0.1, 8, Math.floor(t * 22) + i, '#fde047', '#38bdf8', a * 0.92, t);
        }
      } else if (skill === 3) {
        if (st < 1.12) {
          this.pillars.acquire([0, 7.6, 0], [0, t * 5, 0], [1.05, 1.05, 1.05], '#bae6fd', '#0284c7', 0.82, t, 9);
          this.rings.acquire([0, pose.y + 0.8, 0], [Math.PI / 2, 0, t * 5], [2.2, 2.2, 1], '#fde047', '#38bdf8', 0.9, t, 5);
          this.drawBolt([0, 15.0, 0], rHandPos, 0.18, 12, Math.floor(t * 22), '#ffffff', '#38bdf8', 0.95, t);
        } else {
          const et = st - 1.12;
          const f = Math.max(0, 1 - et / 1.9);
          const r = 1.4 + et * 10.2;
          this.pillars.acquire([0, 8.2, 0], [0, t * 3, 0], [1.3, 1.1, 1.3], '#f0faff', '#38bdf8', f * 0.72, t, 9);
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#f0faff', '#0ea5e9', f, t, 4);
          this.quads.acquire([0, 0.14, 0], [-Math.PI / 2, t * 0.6, 0], [r * 0.65, r * 0.65, 1], '#fde047', '#0284c7', f * 0.9, t, 2);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + et * 0.4;
            this.drawBolt([0, 0.25, 0], [Math.cos(a) * r * 0.75, 0.25, Math.sin(a) * r * 0.75], 0.15, 10, Math.floor(t * 20) + i * 7, '#ffffff', '#38bdf8', f, t);
          }
        }
      } else if (skill === 4 && st > 0.32 && st < 2.35) {
        const p = (st - 0.32) / 2.03;
        const z = 1.0 + Math.sin(p * Math.PI) * 9.8;
        const x = Math.sin(p * Math.PI * 2) * 2.4;
        this.flyingAxe.visible = true;
        this.flyingAxe.position.set(x, 3.1, z);
        this.flyingAxe.rotation.set(t * 24, 0.4, 0);
        this.drawBolt(rHandPos, [x, 3.1, z], 0.16, 12, Math.floor(t * 22), '#ffffff', '#38bdf8', 0.92, t);
        this.rings.acquire([x, 3.1, z], [0, 0, t * 8], [1.45, 1.45, 1], '#fde047', '#38bdf8', 0.85, t, 5);
      } else if (skill === 5) {
        const a = smooth(st / 0.5) * (1 - smooth((st - 3.5) / 0.8));
        this.rings.acquire([0, 4.9 + pose.y, 0], [Math.PI / 2, 0, t * 6], [1.35, 1.35, 1], '#fde047', '#38bdf8', 0.95 * a, t, 5);
        this.rings.acquire([0, 7.6, 0], [Math.PI / 2, 0, -t * 3], [4.8, 4.8, 1], '#e0f2fe', '#0284c7', 0.85 * a, t, 5);
        this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, t * 1.1, 0], [7.2, 7.2, 1], '#fde047', '#0284c7', 0.9 * a, t, 2);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + t * 2.4;
          const rx = Math.cos(ang) * 4.4;
          const rz = Math.sin(ang) * 4.4;
          this.drawBolt([rx, 14.5, rz], [rx, 0.1, rz], 0.16, 12, Math.floor(t * 22) + i * 7, '#ffffff', i % 2 ? '#fde047' : '#38bdf8', a, t);
        }
      } else if (skill === 6) {
        const fade = 1 - smooth((st - 4.4) / 1.1);
        const u = smooth(st / 1.2);
        this.pillars.acquire([0, 9.0, 0], [0, t * 2.5, 0], [1.9 * u, 1.3, 1.9 * u], '#f0faff', '#38bdf8', 0.94 * fade, t, 9);
        this.pillars.acquire([0, 9.0, 0], [0, -t * 3.8, 0], [2.5 * u, 1.3, 2.5 * u], '#fde047', '#0ea5e9', 0.52 * fade, t, 6);
        this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, t * 1.1, 0], [8.8 * u, 8.8 * u, 1], '#fde047', '#0ea5e9', 0.95 * fade, t, 2);
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + t * 0.4;
          this.drawBolt([Math.cos(ang) * 5.8, 16, Math.sin(ang) * 5.8], [Math.cos(ang) * 5.8, 0.1, Math.sin(ang) * 5.8], 0.17, 12, Math.floor(t * 18) + i * 7, '#ffffff', i % 2 === 0 ? '#38bdf8' : '#fde047', fade, t);
        }
        if (st >= 2.2) {
          const et = st - 2.2;
          const r = 1.6 + et * 10.6;
          this.spheres.acquire([0, 3.0, 0], [0, t, 0], [r * 0.62, r * 0.62, r * 0.62], '#ffffff', '#38bdf8', Math.max(0, 1 - et / 1.9) * 0.95, t, 7);
          this.quads.acquire([0, 0.12, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#fde047', '#38bdf8', Math.max(0, 1 - et / 2.0), t, 4);
        }
      }
    }

    // =====================================================================
    // 3. CAPTAIN AMERICA — VIBRANIUM STAR TRAILS & MJOLNIR
    // =====================================================================
    else if (id === 'cap') {
      if (skill === 1 && st > 0.34 && st < 1.95) {
        const p = (st - 0.34) / 1.61;
        const x = Math.sin(p * Math.PI * 2) * 3.6;
        const z = 0.8 + Math.sin(p * Math.PI) * 9.8;
        this.flyingShield.visible = true;
        this.flyingShield.position.set(x, 3.1, z);
        this.flyingShield.rotation.set(Math.PI / 2, 0, t * 28);
        this.drawBolt(lHandPos, [x, 3.1, z], 0.1, 8, Math.floor(t * 12), '#ffffff', '#60a5fa', 0.82, t);
        this.rings.acquire([x, 3.1, z], [Math.PI / 2, 0, t * 10], [1.65, 1.65, 1], '#ef4444', '#60a5fa', 0.88, t, 5);
      } else if (skill === 2) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.35) / 0.7));
        this.spheres.acquire([0, 1.8, 1.3], [0, t * 0.4, 0], [2.4, 2.2, 2.4], '#f8fbff', '#60a5fa', 0.85 * a, t, 1);
        this.rings.acquire([0, 1.8, 1.6], [0, 0, t * 2], [1.85, 1.85, 1], '#ef4444', '#ffffff', 0.85 * a, t, 5);
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, 0, 0], [4.2, 4.2, 1], '#ef4444', '#60a5fa', 0.85 * a, t, 4);
      } else if (skill === 3) {
        if (st < 1.12) {
          this.rings.acquire([0, pose.y + 1.8, 0], [Math.PI / 2, 0, t * 10], [2.1, 2.1, 1], '#ef4444', '#60a5fa', 0.9, t, 5);
          this.rings.acquire([0, pose.y + 2.4, 0], [Math.PI / 2, 0, -t * 10], [1.6, 1.6, 1], '#ffffff', '#ef4444', 0.85, t, 5);
        } else {
          const et = st - 1.12;
          const f = Math.max(0, 1 - et / 1.8);
          const r = 1.4 + et * 9.6;
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#ffffff', '#ef4444', f, t, 4);
          this.quads.acquire([0, 0.14, 0], [-Math.PI / 2, t * 0.8, 0], [r * 0.65, r * 0.65, 1], '#60a5fa', '#1d4ed8', f, t, 2);
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            this.drawBeam([0, 0.22, 0], [Math.cos(a) * r * 0.65, 0.22, Math.sin(a) * r * 0.65], 0.14, '#ffffff', i % 2 ? '#ef4444' : '#3b82f6', f * 0.8, t);
          }
        }
      } else if (skill === 4) {
        for (let i = 0; i < 4; i++) {
          const p = clamp((st - 0.22 - i * 0.28) / 0.55);
          if (p > 0 && p < 1) {
            this.slashes.acquire([0, 2.5 + (i % 2) * 0.6, 0.5], [0.25, i * 1.4 + p * 2.5, i % 2 ? 0.65 : -0.65], [1, 1, 1], i % 2 === 0 ? '#ef4444' : '#60a5fa', '#ffffff', 1 - p, t, 3);
          }
        }
      } else if (skill === 5) {
        const a = smooth(st / 0.45) * (1 - smooth((st - 3.4) / 0.78));
        this.pillars.acquire([0, 7.2, 0], [0, t * 2.4, 0], [0.95, 0.9, 0.95], '#ffffff', '#3b82f6', 0.62 * a, t, 6);
        for (let i = 0; i < 3; i++) {
          const ph = (t * 1.2 + i * 0.33) % 1;
          this.rings.acquire([0, 0.4 + ph * 3.2, 0], [Math.PI / 2, 0, 0], [1.4 + ph * 5.4, 1.4 + ph * 5.4, 1], i % 2 ? '#ef4444' : '#60a5fa', '#ffffff', (1 - ph) * a, t, 5);
        }
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, t * 0.8, 0], [6.2, 6.2, 1], '#f8fafc', '#1d4ed8', 0.85 * a, t, 2);
      } else if (skill === 6) {
        if (st < 2.2) {
          const u = smooth(st / 1.5);
          this.drawBolt([0, 15.0, 0], rHandPos, 0.22, 12, Math.floor(t * 24), '#ffffff', '#38bdf8', 0.98 * u, t);
          this.rings.acquire(rHandPos, [0, 0, t * 4], [1.2 + u * 1.6, 1.2 + u * 1.6, 1], '#f0faff', '#3b82f6', 0.9 * u, t, 5);
        } else {
          const et = st - 2.2;
          const fade = 1 - smooth((st - 4.4) / 1.0);
          const r = 1.4 + et * 10.6;
          this.spheres.acquire([0, 3.0, 0], [0, t, 0], [r * 0.62, r * 0.62, r * 0.62], '#ffffff', '#3b82f6', Math.max(0, 1 - et / 1.8) * 0.95, t, 7);
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#f0faff', '#ef4444', Math.max(0, 1 - et / 1.9), t, 4);
          this.quads.acquire([0, 0.14, 0], [-Math.PI / 2, t * 0.8, 0], [r * 0.72, r * 0.72, 1], '#93c5fd', '#1d4ed8', fade * 0.9, t, 4);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + et * 0.2;
            const px = Math.cos(a) * 5.6;
            const pz = Math.sin(a) * 5.6;
            this.drawBolt([px, 14.5, pz], [px, 0.1, pz], 0.16, 12, Math.floor(t * 18) + i * 9, '#ffffff', '#38bdf8', fade, t);
          }
        }
      }
    }

    // =====================================================================
    // 4. SPIDER-MAN — BIO-WEB STRANDS & IRON-SPIDER BLITZ
    // =====================================================================
    else if (id === 'spidey') {
      if (skill === 1 && st > 0.28 && st < 1.65) {
        const p = clamp((st - 0.28) / 0.45);
        const z = lerp(0.9, 11.4, p);
        const a = 1 - smooth((st - 1.15) / 0.5);
        this.drawBolt(rHandPos, [-0.9, 2.4, z], 0.11, 10, t * 6, '#ffffff', '#e2e8f0', a, t);
        this.drawBolt(lHandPos, [0.9, 2.4, z], 0.11, 10, t * 6 + 2, '#ffffff', '#38bdf8', a, t);
        if (st > 0.72) this.quads.acquire([0, 2.4, 11.4], [0, 0, 0], [3.4, 3.4, 1], '#ffffff', '#cbd5e1', a * 0.92, t, 2);
      } else if (skill === 2) {
        const a = smooth(st / 0.3) * (1 - smooth((st - 2.35) / 0.6));
        const hp = this.getJointPos(rig?.head, 0, 0.25, 0, [0, 4.1 + pose.y, 0]);
        for (let i = 0; i < 4; i++) {
          const ph = (t * 2.8 + i * 0.25) % 1.0;
          this.rings.acquire(hp, [0, 0, 0], [0.9 + ph * 3.1, 0.9 + ph * 3.1, 1], i % 2 ? '#facc15' : '#f43f5e', '#ffffff', (1 - ph) * a, t, 5);
        }
        // Iconic zig-zag spider-sense tingle bolts around head!
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + 0.5;
          this.drawBolt(hp, [hp[0] + Math.cos(ang) * 1.9, hp[1] + 1.0, hp[2] + Math.sin(ang) * 0.6], 0.06, 6, Math.floor(t * 20) + i, '#fde047', '#f43f5e', a, t);
        }
      } else if (skill === 3) {
        if (st < 1.12) {
          this.drawBolt([-6.8, 12.5, 0], rHandPos, 0.1, 8, t * 4, '#ffffff', '#bae6fd', 0.95, t);
          this.drawBolt([6.8, 12.5, 0], lHandPos, 0.1, 8, t * 4 + 2, '#ffffff', '#bae6fd', 0.95, t);
        } else {
          const et = st - 1.12;
          const f = Math.max(0, 1 - et / 1.7);
          const r = 1.4 + et * 9.0;
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, t * 0.6, 0], [r, r, 1], '#ffffff', '#94a3b8', f, t, 2);
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            this.drawBeam([0, 0.18, 0], [Math.cos(ang) * r * 0.72, 0.18, Math.sin(ang) * r * 0.72], 0.08, '#ffffff', '#38bdf8', f * 0.85, t);
          }
        }
      } else if (skill === 4) {
        for (let i = 0; i < 6; i++) {
          const p = clamp((st - 0.18 - i * 0.18) / 0.55);
          if (p > 0 && p < 1) {
            this.slashes.acquire([0, 2.5 + (i % 3) * 0.45, 0.4], [0, i * 1.05 + p * 2.6, (i % 2 ? 1 : -1) * 0.72], [1, 1, 1], i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#38bdf8' : '#f43f5e', '#dc2626', 1 - p, t, 3);
          }
        }
      } else if (skill === 5) {
        const a = smooth(st / 0.45) * (1 - smooth((st - 3.3) / 0.8));
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + t * 5.2;
          this.drawBolt([0, 3.0, 0], [Math.cos(ang) * 7.8, 1.2 + Math.sin(t * 3 + i) * 1.8, Math.sin(ang) * 7.8], 0.11, 10, i + t * 8, '#ffffff', i % 2 ? '#38bdf8' : '#f43f5e', a, t);
        }
        this.rings.acquire([0, 3.0, 0], [Math.PI / 2, 0, t * 4], [5.2, 5.2, 1], '#ffffff', '#f43f5e', 0.85 * a, t, 5);
        this.rings.acquire([0, 1.6, 0], [Math.PI / 2, 0, -t * 3], [6.8, 6.8, 1], '#38bdf8', '#ffffff', 0.75 * a, t, 5);
      } else if (skill === 6) {
        const a = smooth(st / 0.4) * (1 - smooth((st - 4.2) / 1.0));
        for (let i = 0; i < 10; i++) {
          const a1 = i * 1.3 + Math.floor(t * 14) * 0.7;
          const a2 = a1 + Math.PI * 0.85;
          this.drawBolt([Math.cos(a1) * 8.2, 0.8 + (i % 4) * 2.2, Math.sin(a1) * 8.2], [Math.cos(a2) * 8.2, 1.2 + ((i + 2) % 4) * 2.2, Math.sin(a2) * 8.2], 0.15, 8, Math.floor(t * 22) + i, i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#38bdf8' : '#f43f5e', '#ffffff', a * 0.95, t);
        }
        if (st >= 2.2) {
          const et = st - 2.2;
          const r = 1.4 + et * 10.0;
          this.spheres.acquire([0, 3.2, 0], [0, t, 0], [r * 0.58, r * 0.58, r * 0.58], '#f43f5e', '#facc15', Math.max(0, 1 - et / 1.8) * 0.92, t, 7);
        }
      }
    }

    // =====================================================================
    // 5. LOKI — TVA TIMELINES & YGGDRASIL WORLD TREE
    // =====================================================================
    else if (id === 'loki') {
      if (skill === 1 && st > 0.25 && st < 1.7) {
        const p = clamp((st - 0.25) / 0.85);
        const z = lerp(1.0, 12.2, p);
        const a = 1 - smooth((st - 1.15) / 0.55);
        for (const ox of [-1.4, 0, 1.4]) {
          this.spears.acquire([ox, 3.3, z], [-Math.PI / 2, 0, 0], [0.85, 0.85, 0.85], '#facc15', '#34d399', a, t, 5);
          this.drawBolt([ox, 3.3, Math.max(0.8, z - 4.0)], [ox, 3.3, z], 0.08, 8, t * 14 + ox, '#fde047', '#10b981', a * 0.9, t);
        }
      } else if (skill === 2) {
        const a = smooth(st / 0.4) * (1 - smooth((st - 2.55) / 0.7));
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, t * 0.5, 0], [6.6, 6.6, 1], '#fde047', '#10b981', 0.92 * a, t, 2);
        this.rings.acquire([0, 2.8, 0], [Math.PI / 2, 0, t * 2.0], [4.2, 4.2, 1], '#34d399', '#facc15', 0.82 * a, t, 5);
        for (const sx of [-3.2, 3.2]) {
          this.spheres.acquire([sx, 2.4, -0.8], [0, t, 0], [0.9, 2.4, 0.7], '#34d399', '#facc15', 0.65 * a, t, 1);
        }
      } else if (skill === 3) {
        const a = smooth(st / 0.3) * (1 - smooth((st - 2.4) / 0.7));
        // TVA golden-green clockwork dial rings!
        this.rings.acquire([0, pose.y + 1.8, 0], [Math.PI / 2, 0, -t * 4.5], [2.8, 2.8, 1], '#fb923c', '#34d399', a * 0.95, t, 5);
        this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, -t * 1.4, 0], [6.0, 6.0, 1], '#facc15', '#ea580c', a * 0.9, t, 2);
        if (st >= 1.12) {
          const et = st - 1.12;
          const r = 1.6 + et * 8.6;
          this.quads.acquire([0, 0.14, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#34d399', '#fde047', Math.max(0, 1 - et / 1.7), t, 4);
        }
      } else if (skill === 4) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.45) / 0.7));
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + t * 2.6;
          this.drawBolt(i % 2 === 0 ? rHandPos : lHandPos, [Math.cos(ang) * 6.2, 1.6 + Math.sin(t * 4 + i) * 2.4, Math.sin(ang) * 6.2], 0.14, 12, i * 7 + Math.floor(t * 12), '#fde047', '#10b981', a, t);
        }
      } else if (skill === 5) {
        const a = smooth(st / 0.55) * (1 - smooth((st - 3.6) / 0.8));
        this.vortexIn.acquire([0, 4.8, 0], [0, t * 3.0, 0], [1.1, 1.15, 1.1], '#34d399', '#eab308', 0.7 * a, t, 6);
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + t * 1.2;
          this.drawBolt([Math.cos(ang) * 5.2, 0.2, Math.sin(ang) * 5.2], [Math.cos(ang + 1.2) * 1.6, 10.5, Math.sin(ang + 1.2) * 1.6], 0.11, 12, i * 9 + Math.floor(t * 10), '#fde047', '#34d399', a * 0.95, t);
        }
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, -t * 0.9, 0], [8.0, 8.0, 1], '#facc15', '#065f46', 0.9 * a, t, 2);
      } else if (skill === 6) {
        const a = smooth(st / 0.7) * (1 - smooth((st - 4.5) / 1.0));
        this.pillars.acquire([0, 8.5, 0], [0, t * 2.8, 0], [1.85, 1.3 * a, 1.85], '#34d399', '#065f46', 0.78 * a, t, 6);
        this.pillars.acquire([0, 8.5, 0], [0, -t * 4.0, 0], [1.1, 1.3 * a, 1.1], '#fde047', '#ca8a04', 0.65 * a, t, 6);
        this.rings.acquire([0, pose.y + 2.5, 0], [0, 0, 0], [3.4, 3.4, 1], '#facc15', '#34d399', 0.92 * a, t, 5);
        this.quads.acquire([0, 0.12, 0], [-Math.PI / 2, t * 0.8, 0], [10.8, 10.8, 1], '#fde047', '#059669', 0.95 * a, t, 2);
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + t * 0.28;
          this.drawBolt([0, 7.2, 0], [Math.cos(ang) * 9.5, 14.8 + Math.sin(t + i) * 1.4, Math.sin(ang) * 9.5], 0.16, 12, i * 11 + Math.floor(t * 8), '#fde047', '#34d399', 0.96 * a, t);
        }
        if (st >= 2.2) {
          const et = st - 2.2;
          const r = 1.5 + et * 10.2;
          this.spheres.acquire([0, 3.2, 0], [0, t, 0], [r * 0.6, r * 0.6, r * 0.6], '#fde047', '#10b981', Math.max(0, 1 - et / 1.9) * 0.92, t, 7);
        }
      }
    }

    // =====================================================================
    // 6. ANT-MAN — PYM PARTICLES, ANTS & QUANTUM REALM
    // =====================================================================
    else if (id === 'antman') {
      if (skill === 1 && st > 0.28 && st < 1.8) {
        const p = clamp((st - 0.28) / 0.85);
        const z = lerp(0.8, 11.0, p);
        const a = 1 - smooth((st - 1.25) / 0.55);
        this.rings.acquire([-0.8, 2.8, z], [Math.PI / 2, 0, t * 14], [0.85, 0.85, 1], '#ef4444', '#ffffff', a, t, 5);
        this.rings.acquire([0.8, 2.8, z * 0.9], [Math.PI / 2, 0, -t * 14], [0.85, 0.85, 1], '#38bdf8', '#ffffff', a, t, 5);
        if (st > 0.9) this.spheres.acquire([0, 2.8, 10.4], [0, t, 0], [2.2 * (st - 0.9), 2.2 * (st - 0.9), 2.2 * (st - 0.9)], '#ef4444', '#38bdf8', a * 0.85, t, 7);
      } else if (skill === 2) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.4) / 0.7));
        for (let i = 0; i < 4; i++) {
          const ph = (t * 2.4 + i * 0.25) % 1;
          this.rings.acquire([0, 0.8 + ph * 2.4, 0], [Math.PI / 2, 0, t * 5], [0.6 + (1 - ph) * 3.0, 0.6 + (1 - ph) * 3.0, 1], i % 2 ? '#ef4444' : '#38bdf8', '#ffffff', (1 - ph) * a, t, 5);
        }
      } else if (skill === 3) {
        if (st < 0.85) {
          this.rings.acquire([0, 0.8, 0], [Math.PI / 2, 0, t * 9], [1.8, 1.8, 1], '#38bdf8', '#ef4444', 0.9, t, 5);
        } else {
          const et = st - 0.85;
          const f = Math.max(0, 1 - et / 1.8);
          this.rings.acquire([0, 2.0 + et * 3.5, 0], [Math.PI / 2, 0, -t * 6], [2.2 + et * 4.5, 2.2 + et * 4.5, 1], '#ef4444', '#38bdf8', f, t, 5);
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [2.0 + et * 8.0, 2.0 + et * 8.0, 1], '#ef4444', '#38bdf8', f, t, 4);
        }
      } else if (skill === 4) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.7) / 0.7));
        this.antSwarm.visible = true;
        this.antSwarm.children.forEach((ant, i) => {
          const ang = t * 3.8 + (i / 12) * Math.PI * 2;
          const rad = 2.6 + (i % 3) * 0.85;
          ant.position.set(Math.cos(ang) * rad, 1.8 + Math.sin(t * 4.5 + i) * 1.1, Math.sin(ang) * rad);
          ant.rotation.y = -ang;
          ant.scale.setScalar(a * 1.15);
        });
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, t * 0.8, 0], [5.4, 5.4, 1], '#ef4444', '#38bdf8', 0.65 * a, t, 2);
      } else if (skill === 5) {
        const a = smooth(st / 0.5) * (1 - smooth((st - 3.5) / 0.8));
        for (let i = 0; i < 8; i++) {
          const ph = (t * 1.2 + i * 0.125) % 1;
          const col = i % 2 === 0 ? '#ef4444' : '#38bdf8';
          this.rings.acquire([0, 0.4 + ph * 8.2, 0], [Math.PI / 2, 0, t * (i % 2 ? 3 : -3)], [1.2 + Math.sin(ph * Math.PI) * 3.8, 1.2 + Math.sin(ph * Math.PI) * 3.8, 1], col, '#ffffff', Math.sin(ph * Math.PI) * a, t, 5);
        }
        this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, -t * 1.6, 0], [7.8, 7.8, 1], '#ef4444', '#38bdf8', 0.9 * a, t, 2);
      } else if (skill === 6) {
        const et = st - 2.2;
        const a = smooth(st / 0.45) * (1 - smooth((st - 4.4) / 0.9));
        this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, t * 0.6, 0], [9.8, 9.8, 1], '#ef4444', '#38bdf8', 0.88 * a, t, 2);
        if (et > 0) {
          const r = 1.6 + et * 11.4;
          this.quads.acquire([0, 0.14, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#ffffff', '#ef4444', Math.max(0, 1 - et / 2.0), t, 4);
          this.quads.acquire([0, 0.18, 0], [-Math.PI / 2, 0, 0], [r * 0.72, r * 0.72, 1], '#38bdf8', '#1d4ed8', Math.max(0, 1 - et / 1.8), t, 4);
        }
      }
    }

    // =====================================================================
    // 7. MISTER FANTASTIC — ELASTIC COILS & F4 HOLOGRAMS
    // =====================================================================
    else if (id === 'reed') {
      if (skill === 1 && st > 0.3 && st < 1.7) {
        const a = 1 - smooth((st - 1.15) / 0.5);
        this.rings.acquire(rHandPos, [0, 0, 0], [1.45, 1.45, 1], '#f0f9ff', '#3b82f6', a, t, 5);
        this.spheres.acquire(rHandPos, [0, t * 4, 0], [0.75, 0.75, 0.75], '#e0f2fe', '#2563eb', a * 0.8, t, 7);
      } else if (skill === 2) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.35) / 0.7));
        for (let i = 0; i < 4; i++) {
          this.rings.acquire([0, 0.9 + i * 0.95, 0], [Math.PI / 2 + Math.sin(t * 3 + i) * 0.18, 0, t * 4], [2.6, 2.6, 1], '#e0f2fe', '#3b82f6', a * 0.85, t, 5);
        }
      } else if (skill === 3) {
        if (st >= 1.12) {
          const et = st - 1.12;
          const f = Math.max(0, 1 - et / 1.8);
          this.rings.acquire([0, 0.35, 0], [Math.PI / 2, 0, t * 5], [1.8 + et * 8.5, 1.8 + et * 8.5, 1], '#bae6fd', '#2563eb', f, t, 5);
          this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, 0, 0], [1.6 + et * 9.0, 1.6 + et * 9.0, 1], '#ffffff', '#3b82f6', f, t, 4);
        }
      } else if (skill === 4) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.4) / 0.7));
        for (let i = 0; i < 4; i++) {
          this.slashes.acquire([0, 2.4 + (i % 2) * 0.8, 0], [0.2, t * 6 + i * 1.57, 0.3], [1.15, 1.15, 1.15], '#e0f2fe', '#2563eb', a, t, 3);
        }
      } else if (skill === 5) {
        const a = smooth(st / 0.45) * (1 - smooth((st - 3.4) / 0.8));
        this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, t * 0.8, 0], [7.4, 7.4, 1], '#bae6fd', '#1d4ed8', a * 0.92, t, 2);
        this.spheres.acquire([0, 3.0, 0], [0, t * 0.6, 0], [3.6, 3.6, 3.6], '#ffffff', '#3b82f6', a * 0.65, t, 1);
      } else if (skill === 6) {
        const a = smooth(st / 0.5) * (1 - smooth((st - 4.4) / 1.0));
        // Unique twin blue-white elastic helix convergence!
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + t * 2.2;
          this.drawBolt([Math.cos(ang) * 5.8, 0.6 + (i % 2) * 5.2, Math.sin(ang) * 5.8], [0, 3.4, 0], 0.14, 10, Math.floor(t * 10) + i, '#ffffff', '#3b82f6', a, t);
        }
        this.spheres.acquire([0, 3.4, 0], [0, t * 1.2, 0], [2.4 + (st > 2.2 ? (st - 2.2) * 3.2 : 0), 2.4 + (st > 2.2 ? (st - 2.2) * 3.2 : 0), 2.4 + (st > 2.2 ? (st - 2.2) * 3.2 : 0)], '#bae6fd', '#1d4ed8', a * 0.72, t, 1);
        this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, t * 0.9, 0], [9.4, 9.4, 1], '#ffffff', '#2563eb', a * 0.9, t, 2);
      }
    }

    // =====================================================================
    // 8. INVISIBLE WOMAN — PRISMATIC PSIONIC CONSTRUCTS
    // =====================================================================
    else if (id === 'sue') {
      if (skill === 1 && st > 0.25 && st < 1.65) {
        const p = clamp((st - 0.25) / 0.85);
        const z = lerp(1.0, 11.8, p);
        const a = 1 - smooth((st - 1.2) / 0.45);
        for (const ox of [-1.4, 0, 1.4]) {
          this.rings.acquire([ox, 3.0, z], [Math.PI / 2, 0, t * 12], [0.95, 0.95, 1], '#ffffff', '#7dd3fc', a, t, 5);
        }
      } else if (skill === 2) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.45) / 0.7));
        this.spheres.acquire([0, 2.5, 0], [0, t * 0.6, 0], [2.2, 2.6, 2.2], '#e0f2fe', '#c4b5fd', a * 0.65, t, 1);
      } else if (skill === 3) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.4) / 0.7));
        const crush = st >= 0.85 ? smooth((st - 0.85) / 0.4) : 0;
        const boxR = lerp(4.2, 1.8, crush);
        // Compressing 4-sided psionic cage walls!
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          this.rings.acquire([Math.cos(ang) * boxR, 2.5, Math.sin(ang) * boxR], [0, ang + Math.PI / 2, 0], [2.2, 2.2, 1], '#ffffff', i % 2 ? '#c4b5fd' : '#7dd3fc', a * 0.9, t, 5);
        }
      } else if (skill === 4) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.5) / 0.7));
        for (let i = 0; i < 3; i++) {
          this.spheres.acquire([0, 2.5, 0], [0, t * (i % 2 ? 0.5 : -0.5), 0], [2.2 + i * 0.95, 2.2 + i * 0.85, 2.2 + i * 0.95], '#ffffff', i === 1 ? '#c4b5fd' : '#7dd3fc', a * 0.78, t, 1);
        }
      } else if (skill === 5) {
        const a = smooth(st / 0.5) * (1 - smooth((st - 3.4) / 0.8));
        this.spheres.acquire([0, 3.2, 0], [0, t * 0.8, 0], [3.6, 3.6, 3.6], '#ffffff', '#7dd3fc', a * 0.8, t, 1);
        this.spheres.acquire([0, 3.2, 0], [0, -t * 1.1, 0], [4.6, 4.6, 4.6], '#c4b5fd', '#38bdf8', a * 0.52, t, 7);
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, t * 0.6, 0], [7.8, 7.8, 1], '#e0f2fe', '#38bdf8', a * 0.85, t, 2);
      } else if (skill === 6) {
        const et = st - 2.2;
        const a = smooth(st / 0.6) * (1 - smooth((st - 4.4) / 0.95));
        this.pillars.acquire([0, 8.8, 0], [0, t * 2.5, 0], [1.6 * a, 1.25, 1.6 * a], '#ffffff', '#7dd3fc', a * 0.75, t, 6);
        this.spheres.acquire([0, 3.2, 0], [0, t * 0.35, 0], [et > 0 ? 3.2 + et * 3.8 : 2.8, et > 0 ? 3.2 + et * 3.8 : 2.8, et > 0 ? 3.2 + et * 3.8 : 2.8], '#e0f2fe', '#c4b5fd', a * 0.88, t, 1);
        this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, -t * 0.7, 0], [10.0, 10.0, 1], '#ffffff', '#0284c7', a * 0.9, t, 2);
      }
    }

    // =====================================================================
    // 9. HUMAN TORCH — SOLAR FLAME & SUPERNOVA
    // =====================================================================
    else if (id === 'torch') {
      if (skill === 1 && st > 0.28 && st < 1.7) {
        const p = clamp((st - 0.28) / 0.85);
        const z = lerp(1.0, 11.6, p);
        const a = 1 - smooth((st - 1.2) / 0.5);
        this.spheres.acquire([0, 3.1, z], [0, t * 5, 0], [0.95, 0.95, 0.95], '#fff9c4', '#ff5722', a, t, 0);
        this.drawBolt(rHandPos, [0, 3.1, z], 0.18, 10, t * 18, '#fef08a', '#ea580c', a * 0.9, t);
      } else if (skill === 2) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.35) / 0.7));
        this.vortexIn.acquire([0, 3.8, 0], [0, t * 4.5, 0], [0.95, 0.9, 0.95], '#fff9c4', '#ff4500', 0.78 * a, t, 6);
        this.quads.acquire([0, 0.08, 0], [-Math.PI / 2, t * 1.4, 0], [5.4, 5.4, 1], '#facc15', '#c2410c', 0.88 * a, t, 2);
      } else if (skill === 3) {
        if (st < 1.12) {
          this.cones.acquire([0, pose.y + 2.2, 0], [Math.PI, t * 8, 0], [1.45, 1.8, 1.45], '#fff9c4', '#ff4500', 0.9, t, 6);
        } else {
          const et = st - 1.12;
          const f = Math.max(0, 1 - et / 1.9);
          this.spheres.acquire([0, 1.0, 0], [0, t * 2, 0], [1.6 + et * 5.8, 1.4 + et * 4.2, 1.6 + et * 5.8], '#fffde7', '#ea580c', f * 0.9, t, 7);
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [1.8 + et * 9.5, 1.8 + et * 9.5, 1], '#fef08a', '#c2410c', f, t, 4);
        }
      } else if (skill === 4) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.4) / 0.7));
        for (let i = 0; i < 4; i++) {
          this.slashes.acquire([0, 2.2 + i * 0.65, 0], [0.25, t * 5.2 + i * 1.57, 0.4], [1.1, 1.1, 1.1], '#fef08a', '#ea580c', a, t, 3);
        }
      } else if (skill === 5) {
        const a = smooth(st / 0.5) * (1 - smooth((st - 3.6) / 0.8));
        this.vortexOut.acquire([0, 4.8, 0], [0, t * 3.8, 0], [1.1, 1.05, 1.1], '#ff4500', '#7c2d12', 0.65 * a, t, 6);
        this.vortexMid.acquire([0, 4.6, 0], [0, -t * 5.2, 0], [0.95, 1.0, 0.95], '#facc15', '#ea580c', 0.72 * a, t, 6);
        this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, t * 1.8, 0], [7.8, 7.8, 1], '#fff59d', '#ea580c', 0.92 * a, t, 2);
      } else if (skill === 6) {
        const fade = 1 - smooth((st - 4.4) / 1.1);
        const u = smooth(st / 2.0);
        if (st < 2.2) {
          this.spheres.acquire([0, pose.y + 3.8, 0], [0, t * 3, 0], [0.8 + u * 2.2, 0.8 + u * 2.2, 0.8 + u * 2.2], '#fffde7', '#ff6b00', 0.96, t, 0);
        } else {
          const et = st - 2.2;
          const r = 1.6 + et * 11.2;
          this.spheres.acquire([0, 3.2, 0], [0, t * 2, 0], [r * 0.65, r * 0.65, r * 0.65], '#fff9c4', '#ff4500', Math.max(0, 1 - et / 2.0) * 0.98, t, 7);
          this.pillars.acquire([0, 9.0, 0], [0, t * 4, 0], [1.9, 1.3 * fade, 1.9], '#fef08a', '#c2410c', 0.82 * fade, t, 6);
          this.quads.acquire([0, 0.12, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#fef08a', '#ea580c', Math.max(0, 1 - et / 2.0), t, 4);
        }
      }
    }

    // =====================================================================
    // 10. THE THING — SEISMIC STONE & THUNDERCLAP
    // =====================================================================
    else if (id === 'thing') {
      if (skill === 1 && st > 0.35 && st < 1.6) {
        const p = clamp((st - 0.35) / 0.65);
        const a = 1 - smooth((st - 1.1) / 0.5);
        this.rings.acquire([0, 2.5, 1.8 + p * 6.5], [0, 0, 0], [1.2 + p * 2.6, 1.2 + p * 2.6, 1], '#ffedd5', '#ea580c', a, t, 5);
        this.quads.acquire([0, 0.08, 2.0 + p * 5.0], [-Math.PI / 2, 0, 0], [3.8, 3.8, 1], '#fbbf24', '#9a3412', a * 0.8, t, 4);
      } else if (skill === 2) {
        const a = smooth(st / 0.3) * (1 - smooth((st - 2.3) / 0.7));
        this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, 0, 0], [5.2, 5.2, 1], '#fb923c', '#7c2d12', a * 0.9, t, 4);
        this.rings.acquire([0, 0.6, 0], [Math.PI / 2, 0, 0], [3.6, 3.6, 1], '#fed7aa', '#ea580c', a * 0.85, t, 5);
      } else if (skill === 3 || skill === 6) {
        const isUlt = skill === 6;
        if (st >= (isUlt ? 2.15 : 1.12)) {
          const et = st - (isUlt ? 2.15 : 1.12);
          const f = Math.max(0, 1 - et / (isUlt ? 2.8 : 1.9));
          this.stonePillars.visible = true;
          const rise = easeOut(clamp(et / 0.35)) * f;
          this.stonePillars.children.forEach((sp, i) => {
            const ang = (i / 8) * Math.PI * 2;
            const rad = isUlt ? 4.8 : 3.2;
            sp.position.set(Math.cos(ang) * rad, rise * (isUlt ? 2.8 : 1.6) - 1.2, Math.sin(ang) * rad);
            sp.rotation.set(Math.sin(ang) * 0.25, ang, Math.cos(ang) * 0.25);
          });
          const r = 1.6 + et * (isUlt ? 11.0 : 8.8);
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#ffedd5', '#ea580c', f, t, 4);
          if (isUlt) this.spheres.acquire([0, 2.8, 0], [0, t, 0], [r * 0.55, r * 0.55, r * 0.55], '#fbbf24', '#9a3412', f * 0.82, t, 7);
        }
      } else if (skill === 4 && st > 0.55 && st < 2.2) {
        const et = st - 0.55;
        const f = Math.max(0, 1 - et / 1.65);
        this.spheres.acquire([0, 2.6, 1.8], [0, 0, 0], [1.2 + et * 5.8, 1.2 + et * 4.5, 1.2 + et * 5.8], '#ffedd5', '#f97316', f * 0.88, t, 7);
        this.rings.acquire([0, 2.6, 2.0 + et * 5.0], [0, 0, 0], [1.5 + et * 3.8, 1.5 + et * 3.8, 1], '#fbbf24', '#ea580c', f, t, 5);
      } else if (skill === 5) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 3.5) / 0.8));
        const ph = (t * 2.2) % 1;
        this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, 0, 0], [2.2 + ph * 8.4, 2.2 + ph * 8.4, 1], '#fed7aa', '#ea580c', (1 - ph) * a, t, 4);
      }
    }

    // =====================================================================
    // 11. WOLVERINE — ADAMANTIUM CLAW SCARS & WEAPON X
    // =====================================================================
    else if (id === 'wolverine') {
      if (skill === 1 && st > 0.25 && st < 1.5) {
        const p = clamp((st - 0.25) / 0.55);
        for (const oy of [-0.35, 0, 0.35]) {
          this.slashes.acquire([0, 2.6 + oy, 0.8], [0.25, -0.5 + p * 1.4, 0.58], [0.95, 0.95, 0.95], '#ffffff', '#facc15', 1 - p, t, 3);
        }
      } else if (skill === 2) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.3) / 0.7));
        this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, t * 0.8, 0], [4.6, 4.6, 1], '#fde047', '#dc2626', a * 0.88, t, 2);
        this.rings.acquire([0, 1.2 + Math.sin(t * 4) * 0.6, 0], [Math.PI / 2, 0, 0], [2.2, 2.2, 1], '#fef08a', '#ef4444', a * 0.85, t, 5);
      } else if (skill === 3) {
        if (st >= 1.12) {
          const et = st - 1.12;
          const f = Math.max(0, 1 - et / 1.7);
          this.slashes.acquire([0, 2.6, 1.2], [Math.PI / 2, 0, 0.78], [1.2, 1.2, 1.2], '#ffffff', '#facc15', f, t, 3);
          this.slashes.acquire([0, 2.6, 1.2], [Math.PI / 2, 0, -0.78], [1.2, 1.2, 1.2], '#ffffff', '#ef4444', f, t, 3);
          this.quads.acquire([0, 0.09, 0], [-Math.PI / 2, 0, 0], [1.5 + et * 8.0, 1.5 + et * 8.0, 1], '#fef08a', '#991b1b', f, t, 4);
        }
      } else if (skill === 4 || skill === 5) {
        const a = smooth(st / 0.3) * (1 - smooth((st - (skill === 5 ? 3.2 : 2.3)) / 0.7));
        const cnt = skill === 5 ? 8 : 5;
        for (let i = 0; i < cnt; i++) {
          this.slashes.acquire([0, 2.0 + (i % 3) * 0.7, 0], [0.2, t * 9.0 + i * ((Math.PI * 2) / cnt), i % 2 ? 0.5 : -0.5], [1.05, 1.05, 1.05], i % 2 === 0 ? '#ffffff' : '#facc15', '#dc2626', a * 0.9, t, 3);
        }
      } else if (skill === 6) {
        const fade = 1 - smooth((st - 4.2) / 0.95);
        if (st >= 2.15) {
          const et = st - 2.15;
          const r = 1.6 + et * 10.5;
          this.slashes.acquire([0, 3.0, 0], [Math.PI / 2, t * 0.8, 0.78], [1.8, 1.8, 1.8], '#ffffff', '#facc15', fade, t, 3);
          this.slashes.acquire([0, 3.0, 0], [Math.PI / 2, -t * 0.8, -0.78], [1.8, 1.8, 1.8], '#ffffff', '#ef4444', fade, t, 3);
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#fde047', '#dc2626', Math.max(0, 1 - et / 1.9), t, 4);
        }
      }
    }

    // =====================================================================
    // 12. CYCLOPS — ACCURATE WORLD-SPACE VISOR OPTIC BLASTS! (T1–T6)
    // =====================================================================
    else if (id === 'cyclops') {
      const origin = this.getJointPos(rig?.head, 0, 0.1, 0.58, [0, 4.5 + pose.y, 0.58]);
      const fwd = this.getJointForward(rig?.head, [0, 0, 1]);

      if (skill === 1 && st > 0.06 && st < 1.95) {
        const a = smooth((st - 0.06) / 0.08) * (1 - smooth((st - 1.55) / 0.4));
        const len = 15.0;
        const target: [number, number, number] = [origin[0] + fwd[0] * len, Math.max(0.3, origin[1] + fwd[1] * len), origin[2] + fwd[2] * len];
        this.drawOpticBlast(origin, target, 0.85, a, t, 4);
      } else if (skill === 2 && st > 0.06 && st < 2.95) {
        const a = smooth((st - 0.06) / 0.1) * (1 - smooth((st - 2.45) / 0.5));
        const len = 16.0;
        const target: [number, number, number] = [origin[0] + fwd[0] * len, Math.max(0.25, origin[1] + fwd[1] * len - 0.4), origin[2] + fwd[2] * len];
        this.drawOpticBlast(origin, target, 0.95, a, t, 5);
        this.quads.acquire([target[0] * 0.65, 0.1, target[2] * 0.65], [-Math.PI / 2, 0, 0], [3.6, 3.6, 1], '#ff5252', '#d50000', a * 0.68, t, 4);
      } else if (skill === 3 && st > 0.08 && st < 2.4) {
        const a = smooth((st - 0.08) / 0.1) * (1 - smooth((st - 1.95) / 0.45));
        const impact: [number, number, number] = [origin[0], 0.18, origin[2] + 3.6];
        const bankEnd: [number, number, number] = [0, 3.8, 12.5];
        this.drawOpticBlast(origin, impact, 0.78, a, t, 3);
        this.drawOpticBlast(impact, bankEnd, 0.62, a * 0.92, t, 3);
        this.quads.acquire([impact[0], 0.09, impact[2]], [-Math.PI / 2, 0, 0], [3.8, 3.8, 1], '#ff5252', '#d50000', a * 0.92, t, 4);
      } else if (skill === 4 && st > 0.08 && st < 2.95) {
        const a = smooth((st - 0.08) / 0.1) * (1 - smooth((st - 2.45) / 0.5));
        const midLen = 8.5;
        const bounce: [number, number, number] = [origin[0] + fwd[0] * midLen, Math.max(0.8, origin[1] + fwd[1] * midLen), origin[2] + fwd[2] * midLen];
        this.drawOpticBlast(origin, bounce, 0.82, a, t, 4);
        this.drawOpticBlast(bounce, [-6.8, 0.4, 11.2], 0.56, a * 0.9, t, 2);
        this.drawOpticBlast(bounce, [6.8, 0.4, 11.2], 0.56, a * 0.9, t, 2);
      } else if (skill === 5 && st > 0.08 && st < 4.0) {
        const a = smooth((st - 0.08) / 0.14) * (1 - smooth((st - 3.45) / 0.55));
        const len = 17.0;
        const target: [number, number, number] = [origin[0] + fwd[0] * len, Math.max(0.6, origin[1] + fwd[1] * len), origin[2] + fwd[2] * len];
        this.drawOpticBlast(origin, target, 1.6, a, t, 6);
        for (let i = 0; i < 4; i++) {
          const ang = t * 14 + (i * Math.PI) / 2;
          this.drawBolt(origin, [origin[0] + Math.cos(ang) * 1.9, origin[1] + Math.sin(ang) * 1.4, origin[2] + 1.2], 0.09, 6, Math.floor(t * 24) + i, '#ff8a80', '#d50000', a * 0.88, t);
        }
      } else if (skill === 6) {
        const fade = 1 - smooth((st - 4.55) / 0.9);
        const charge = smooth(st / 0.28);
        this.spheres.acquire(origin, [0, t * 8, 0], [0.42 + charge * 0.48, 0.2 + charge * 0.2, 0.35 + charge * 0.35], '#ff8a80', '#d50000', charge * fade * 0.95, t, 5);
        this.rings.acquire(origin, [0, 0, t * 12], [0.8 + (1 - charge) * 1.6, 0.8 + (1 - charge) * 1.6, 1], '#ff5252', '#d50000', (1 - smooth((st - 0.45) / 0.35)) * charge, t, 5);
        if (st >= 0.22) {
          const fireA = smooth((st - 0.22) / 0.14) * fade;
          const len = 19.0;
          const target: [number, number, number] = [origin[0] + fwd[0] * len, Math.max(0.8, origin[1] + fwd[1] * len), origin[2] + fwd[2] * len];
          this.drawOpticBlast(origin, target, 2.35, fireA, t, 7);
          const et = Math.max(0, st - 0.5);
          this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [3.0 + et * 4.5, 3.0 + et * 4.5, 1], '#ff5252', '#b71c1c', fireA * 0.78, t, 4);
        }
      }
    }

    // =====================================================================
    // 13. STORM — WEATHER GODDESS SUPERCELL & LIGHTNING
    // =====================================================================
    else if (id === 'storm') {
      if (skill === 1 && st > 0.25 && st < 1.6) {
        const a = 1 - smooth((st - 1.1) / 0.5);
        this.drawBolt([0, 16.0, 2.2], [0, 0.1, 2.2], 0.26, 12, Math.floor(t * 26), '#ffffff', '#facc15', a, t);
        this.drawBolt([0, 16.0, 2.2], [-2.5, 0.1, 3.8], 0.14, 10, Math.floor(t * 26) + 2, '#e0f2fe', '#38bdf8', a * 0.85, t);
        this.quads.acquire([0, 0.1, 2.2], [-Math.PI / 2, 0, 0], [4.2, 4.2, 1], '#ffffff', '#38bdf8', a, t, 4);
      } else if (skill === 2) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.4) / 0.7));
        this.vortexOut.acquire([0, 4.6, 0], [0, t * 3.8, 0], [0.95, 0.92, 0.95], '#e0f2fe', '#475569', 0.6 * a, t, 6);
        this.rings.acquire([0, 8.6, 0], [Math.PI / 2, 0, t * 2], [4.6, 4.6, 1], '#94a3b8', '#e0f2fe', 0.85 * a, t, 5);
      } else if (skill === 3) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.4) / 0.7));
        // Hailstorm ice spears raining down from storm halo!
        this.rings.acquire([0, 9.6, 0], [Math.PI / 2, 0, t * 1.6], [5.2, 5.2, 1], '#e0f2fe', '#475569', a * 0.85, t, 5);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + 0.2;
          const ph = (t * 2.2 + i * 0.13) % 1;
          this.spears.acquire([Math.cos(ang) * 3.4, lerp(9.5, 0.5, ph), Math.sin(ang) * 3.4], [0, ang, 0], [0.45, 0.9, 0.45], '#ffffff', '#7dd3fc', a * 0.92, t, 5);
        }
      } else if (skill === 4) {
        const a = smooth(st / 0.35) * (1 - smooth((st - 2.5) / 0.7));
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + t * 1.4;
          this.drawBolt([Math.cos(ang) * 4.5, 11.0, Math.sin(ang) * 4.5], [Math.cos(ang) * 4.5, 0.1, Math.sin(ang) * 4.5], 0.16, 12, Math.floor(t * 20) + i * 5, '#ffffff', i % 2 ? '#facc15' : '#7dd3fc', a, t);
        }
        this.rings.acquire([0, 10.6, 0], [Math.PI / 2, 0, t], [5.2, 5.2, 1], '#e2e8f0', '#334155', 0.85 * a, t, 5);
      } else if (skill === 5 || skill === 6) {
        const fade = smooth(st / 0.55) * (1 - smooth((st - (skill === 6 ? 4.5 : 3.5)) / 1.0));
        this.vortexOut.acquire([0, 4.9, 0], [0, t * 3.2, 0], [1.15, 1.08, 1.15], '#94a3b8', '#1e293b', 0.56 * fade, t, 6);
        this.vortexIn.acquire([0, 4.8, 0], [0, -t * 5.0, 0], [0.95, 1.05, 0.95], '#e0f2fe', '#0284c7', 0.65 * fade, t, 6);
        this.rings.acquire([0, skill === 6 ? 11.5 : 9.4, 0], [Math.PI / 2, 0, -t * 1.6], [skill === 6 ? 7.8 : 5.6, skill === 6 ? 7.8 : 5.6, 1], '#ffffff', '#facc15', 0.9 * fade, t, 5);
        const cnt = skill === 6 ? 10 : 6;
        for (let i = 0; i < cnt; i++) {
          const ang = (i / cnt) * Math.PI * 2 + t * 0.6;
          const r = skill === 6 ? 6.4 : 4.6;
          this.drawBolt([Math.cos(ang) * r, 15.0, Math.sin(ang) * r], [Math.cos(ang) * r, 0.1, Math.sin(ang) * r], 0.18, 12, Math.floor(t * 22) + i * 7, '#ffffff', i % 2 ? '#facc15' : '#bae6fd', fade, t);
        }
      }
    }

    // =====================================================================
    // 14. MAGNETO — FERROUS GIRDERS & POLARITY FIELDS
    // =====================================================================
    else if (id === 'magneto') {
      if (skill === 1 && st > 0.25 && st < 1.65) {
        const p = clamp((st - 0.25) / 0.85);
        const z = lerp(1.0, 12.2, p);
        const a = 1 - smooth((st - 1.2) / 0.45);
        for (const ox of [-1.8, 0, 1.8]) {
          this.spears.acquire([ox, 3.0, z], [-Math.PI / 2, 0, 0], [1.0, 1.15, 1.0], '#faf5ff', '#a855f7', a, t, 5);
          this.drawBolt([ox, 3.0, Math.max(0.8, z - 4.2)], [ox, 3.0, z], 0.09, 8, t * 14 + ox, '#e879f9', '#ef4444', a * 0.85, t);
        }
      } else if (skill === 2) {
        const a = smooth(st / 0.4) * (1 - smooth((st - 2.5) / 0.7));
        this.spheres.acquire([0, 2.8, 0], [0, t * 0.4, 0], [3.2, 3.0, 3.2], '#f5d0fe', '#a855f7', a * 0.88, t, 1);
        this.rings.acquire([0, 2.8, 0], [0.6, t * 2.4, 0], [3.9, 3.9, 1], '#ef4444', '#a855f7', a * 0.9, t, 5);
        this.rings.acquire([0, 2.8, 0], [-0.6, -t * 2.2, 0.8], [3.9, 3.9, 1], '#e879f9', '#581c87', a * 0.9, t, 5);
      } else if (skill === 3 || skill === 4 || skill === 6) {
        const a = smooth(st / 0.4) * (1 - smooth((st - (skill === 6 ? 4.5 : 2.5)) / 0.8));
        this.steelGirders.visible = true;
        this.steelGirders.children.forEach((beam, i) => {
          const ang = t * (skill === 6 ? 3.4 : 2.0) + (i / 6) * Math.PI * 2;
          const rad = skill === 3 && st > 1.1 ? 2.6 : skill === 6 && st > 2.2 ? 5.6 : 4.2;
          const y = skill === 3 && st > 1.12 ? 1.4 : 4.6 + Math.sin(t * 2 + i) * 1.1;
          beam.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
          beam.rotation.set(t * 2.2 + i, ang, 0.5);
          beam.scale.set(2.4, 24.0 * a, 2.4);
        });
        if (skill === 6) {
          this.rings.acquire([0, 4.0, 0], [Math.PI / 2, 0, t * 2.5], [6.2, 6.2, 1], '#ef4444', '#a855f7', a * 0.9, t, 5);
          this.rings.acquire([0, 4.0, 0], [0.5, -t * 2.0, 0], [6.8, 6.8, 1], '#f5d0fe', '#7e22ce', a * 0.85, t, 5);
          if (st >= 2.2) {
            const et = st - 2.2;
            const r = 1.6 + et * 10.6;
            this.spheres.acquire([0, 3.2, 0], [0, t, 0], [r * 0.58, r * 0.58, r * 0.58], '#f5d0fe', '#ef4444', Math.max(0, 1 - et / 1.9) * 0.92, t, 7);
            this.quads.acquire([0, 0.1, 0], [-Math.PI / 2, 0, 0], [r, r, 1], '#e879f9', '#7e22ce', Math.max(0, 1 - et / 2.0), t, 4);
          }
        } else {
          this.rings.acquire([0, 3.4, 0], [Math.PI / 2, 0, t * 3], [4.6, 4.6, 1], '#f5d0fe', '#a855f7', a * 0.9, t, 5);
        }
      } else if (skill === 5) {
        const a = smooth(st / 0.5) * (1 - smooth((st - 3.5) / 0.8));
        this.rings.acquire([0, 3.6, 0], [Math.PI / 2 + Math.sin(t * 2) * 0.35, 0, t * 4], [4.8, 4.8, 1], '#ef4444', '#a855f7', a * 0.95, t, 5);
        this.rings.acquire([0, 3.6, 0], [Math.sin(t * 2) * 0.35, t * 3.5, 0], [4.8, 4.8, 1], '#e879f9', '#7e22ce', a * 0.95, t, 5);
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + t * 2.0;
          this.drawBolt([Math.cos(ang) * 4.8, 3.6, Math.sin(ang) * 4.8], [0, 3.6, 0], 0.12, 8, Math.floor(t * 18) + i, '#faf5ff', i % 2 ? '#ef4444' : '#a855f7', a, t);
        }
      }
    }

    this.finalize();
  }

  private finalize(): void {
    this.spheres.hideUnused();
    this.quads.hideUnused();
    this.rings.hideUnused();
    this.slashes.hideUnused();
    this.pillars.hideUnused();
    this.cones.hideUnused();
    this.spears.hideUnused();
    this.beams.hideUnused();
    this.vortexOut.hideUnused();
    this.vortexMid.hideUnused();
    this.vortexIn.hideUnused();
    for (let i = this.boltCursor; i < this.bolts.length; i++) {
      this.bolts[i].outer.visible = false;
      this.bolts[i].core.visible = false;
    }
  }

  dispose(): void {
    this.spheres.dispose();
    this.quads.dispose();
    this.rings.dispose();
    this.slashes.dispose();
    this.pillars.dispose();
    this.cones.dispose();
    this.spears.dispose();
    this.beams.dispose();
    this.vortexOut.dispose();
    this.vortexMid.dispose();
    this.vortexIn.dispose();
    for (const b of this.bolts) {
      b.geoOuter.dispose();
      b.geoCore.dispose();
      b.matOuter.dispose();
      b.matCore.dispose();
    }
    for (const m of this.localMats) m.dispose();
  }
}
