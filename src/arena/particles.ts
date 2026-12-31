import * as THREE from 'three';
import type { HeroPalette } from './roster';

interface ParticleState {
  angle: number;
  radius: number;
  y: number;
  speed: number;
  phase: number;
  scale: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  kind: 'main' | 'accent' | 'core';
}

const SPARK_COUNT = 220;
const DEBRIS_COUNT = 32;

const _dummy = new THREE.Object3D();
const _colMain = new THREE.Color();
const _colAccent = new THREE.Color();
const _colCore = new THREE.Color();
const _tmpCol = new THREE.Color();

export class CustomParticleSystem {
  public readonly group = new THREE.Group();
  private sparkMesh: THREE.InstancedMesh;
  private shardMesh: THREE.InstancedMesh;
  private debrisMesh: THREE.InstancedMesh;
  private sparks: ParticleState[] = [];
  private debris: ParticleState[] = [];
  private sparkGeo: THREE.BufferGeometry;
  private shardGeo: THREE.BufferGeometry;
  private debrisGeo: THREE.BufferGeometry;
  private sparkTex: THREE.CanvasTexture;
  private sparkMat: THREE.MeshBasicMaterial;
  private shardMat: THREE.MeshBasicMaterial;
  private debrisMat: THREE.MeshStandardMaterial;
  private targetMain = new THREE.Color('#14ff86');
  private targetAccent = new THREE.Color('#7affcb');
  private targetCore = new THREE.Color('#d8ffe8');
  private currentStyle: HeroPalette['particleStyle'] = 'rune';

  constructor() {
    // 0. Soft radial glow sprite texture (eliminates harsh opaque square confetti!)
    const sc = document.createElement('canvas');
    sc.width = 64;
    sc.height = 64;
    const sx = sc.getContext('2d')!;
    const grad = sx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.75)');
    grad.addColorStop(0.65, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    sx.fillStyle = grad;
    sx.fillRect(0, 0, 64, 64);
    this.sparkTex = new THREE.CanvasTexture(sc);

    // 1. Soft glowing additive sparks / embers / energy motes
    this.sparkGeo = new THREE.PlaneGeometry(0.24, 0.24);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.sparkTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sparkMesh = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, SPARK_COUNT);
    this.sparkMesh.frustumCulled = false;

    // 2. Thin sleek speed streaks / storm rain needles
    this.shardGeo = new THREE.PlaneGeometry(0.05, 0.56);
    this.shardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.sparkTex,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shardMesh = new THREE.InstancedMesh(this.shardGeo, this.shardMat, 96);
    this.shardMesh.frustumCulled = false;

    // 3. Sculpted orbiting / flying rock & metal debris
    this.debrisGeo = new THREE.DodecahedronGeometry(0.36, 0);
    this.debrisMat = new THREE.MeshStandardMaterial({
      color: '#343c44',
      roughness: 0.78,
      metalness: 0.25,
    });
    this.debrisMesh = new THREE.InstancedMesh(this.debrisGeo, this.debrisMat, DEBRIS_COUNT);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.castShadow = true;

    this.group.add(this.sparkMesh, this.shardMesh, this.debrisMesh);

    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparks.push({
        angle: (i / SPARK_COUNT) * Math.PI * 2 + (i % 7) * 0.29,
        radius: 1.0 + (i % 13) * 0.46,
        y: (i % 11) * 0.72,
        speed: 0.65 + (i % 5) * 0.34,
        phase: i * 0.73,
        scale: 0.55 + (i % 4) * 0.32,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        kind: i % 5 === 0 ? 'core' : i % 2 === 0 ? 'main' : 'accent',
      });
    }

    for (let i = 0; i < DEBRIS_COUNT; i++) {
      this.debris.push({
        angle: (i / DEBRIS_COUNT) * Math.PI * 2,
        radius: 2.2 + (i % 6) * 0.78,
        y: 0.3 + (i % 5) * 0.8,
        speed: 0.8 + (i % 4) * 0.45,
        phase: i * 1.1,
        scale: 0.55 + (i % 4) * 0.28,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        kind: 'main',
      });
    }
  }

  setPalette(palette: HeroPalette): void {
    this.targetMain.set(palette.fxMain);
    this.targetAccent.set(palette.fxAccent);
    this.targetCore.set(palette.fxCore);
    this.currentStyle = palette.particleStyle;
  }

  update(dt: number, t: number, skill: number, st: number, transitionBurst: number): void {
    const k = 1 - Math.exp(-5.0 * dt);
    _colMain.lerp(this.targetMain, k);
    _colAccent.lerp(this.targetAccent, k);
    _colCore.lerp(this.targetCore, k);

    const activeBoost = skill > 0 ? 1 + skill * 0.24 : 1;
    const isBurst = (skill === 3 && st >= 1.05 && st < 2.2) || (skill === 6 && st >= 2.15 && st < 3.6);
    const isImplode = skill === 6 && st < 2.2;
    const isVortex = skill === 5 || skill === 4;
    const visibleSparks = skill >= 5 ? SPARK_COUNT : skill > 0 ? 120 : 34;

    const style = this.currentStyle;

    // Tint debris material based on hero (metallic steel for Magneto/Wolverine, orange stone for Thing)
    if (style === 'magnetic' || style === 'claw') {
      this.debrisMat.metalness = 0.92;
      this.debrisMat.roughness = 0.2;
      this.debrisMat.color.set('#b8c4d4');
    } else if (style === 'stone') {
      this.debrisMat.metalness = 0.05;
      this.debrisMat.roughness = 0.92;
      this.debrisMat.color.set('#b86024');
    } else if (style === 'flame') {
      this.debrisMat.metalness = 0.1;
      this.debrisMat.roughness = 0.72;
      this.debrisMat.color.set('#3f1e14');
    } else {
      this.debrisMat.metalness = 0.22;
      this.debrisMat.roughness = 0.8;
      this.debrisMat.color.set('#2c3540');
    }

    // Update main additive sparks
    for (let i = 0; i < SPARK_COUNT; i++) {
      if (i >= visibleSparks && transitionBurst < 0.05) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const p = this.sparks[i];
      let r = p.radius * (skill >= 5 ? 1.55 : skill > 0 ? 1.15 : 1.05);
      if (skill === 0) r = Math.max(r, 2.35);
      let y = ((t * p.speed * activeBoost * 1.15 + p.phase) % (skill >= 5 ? 10.5 : 5.6)) + 0.2;
      let a = p.angle + t * p.speed * (isVortex ? 2.4 : 0.65);
      let sc = p.scale * (skill > 0 ? 1.25 : 0.82);

      // Unique hero-specific particle motion physics!
      if (style === 'flame') {
        y = ((t * p.speed * 2.4 + p.phase) % 9.5) + 0.1;
        r *= 0.65 + (y / 9.5) * 0.5;
        a += Math.sin(t * 4 + p.phase) * 0.35;
      } else if (style === 'quantum') {
        r = 0.8 + ((t * 2.8 + p.phase) % 4.5);
        a = p.angle + Math.floor(t * 3 + i) * 0.4;
      } else if (style === 'tempest' || style === 'storm') {
        a = p.angle + t * (skill >= 4 ? 3.4 : 1.4);
        y = (skill > 0 ? 8.5 : 5.8) - ((t * p.speed * 2.8 + p.phase) % (skill > 0 ? 8.2 : 5.4));
      } else if (style === 'psionic' || style === 'timeline') {
        y = 1.6 + Math.sin(t * 1.8 + p.phase) * 2.2 + (i % 4) * 0.8;
        a = p.angle + t * 0.9;
      } else if (style === 'magnetic') {
        y = 2.8 + Math.sin(a * 2 + t * 2) * 1.6;
        r = 2.0 + Math.cos(t * 1.6 + p.phase) * 1.8;
      } else if (style === 'web' && skill > 0) {
        r = 1.2 + (st * 2.6 + p.phase) % 5.8;
      }

      if (isImplode) {
        const pull = 1 - Math.min(1, st / 2.2);
        r = (0.4 + p.radius * 1.8) * (0.25 + pull * 0.95);
        y = 4.2 + Math.sin(p.phase + t * 3) * (1.2 + pull * 3.8);
        a += t * 3.2;
      } else if (isBurst) {
        const et = skill === 3 ? st - 1.05 : st - 2.15;
        r = 1.2 + et * (5.2 + p.speed * 2.5);
        y = Math.max(0.15, 1.5 + Math.sin(p.phase) * 4.2 + et * 1.8);
        sc *= Math.max(0.2, 1.5 - et * 0.55);
      }

      if (transitionBurst > 0.05) {
        r = 0.6 + (1 - transitionBurst) * 4.6 + (i % 5) * 0.4;
        y = 0.5 + (i % 10) * 0.55 + Math.sin(t * 8 + i) * 0.25;
        a += transitionBurst * 5.0;
        sc *= 1.35;
      }

      _dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      _dummy.rotation.set(t * 2.5 + i, t * 1.7 + p.phase, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, _dummy.matrix);

      _tmpCol.copy(p.kind === 'core' ? _colCore : p.kind === 'main' ? _colMain : _colAccent);
      this.sparkMesh.setColorAt(i, _tmpCol);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;

    // Update elongated speed / storm / claw / optic streaks
    const activeShards = skill > 0 ? 96 : style === 'tempest' || style === 'storm' ? 18 : 0;
    for (let i = 0; i < 96; i++) {
      if (i >= activeShards && transitionBurst < 0.08) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.shardMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const p = this.sparks[i];
      const ang = p.angle + t * (skill >= 4 ? 3.8 : 1.9);
      const rad = 1.4 + (i % 9) * 0.65 + (isBurst ? 2.4 : 0);
      const yy = ((t * 5.2 * p.speed + p.phase * 2) % 9.0) + 0.3;

      _dummy.position.set(Math.cos(ang) * rad, style === 'storm' || style === 'tempest' ? 9.3 - yy : yy, Math.sin(ang) * rad);
      if (style === 'claw' || style === 'kinetic' || style === 'optic') {
        _dummy.rotation.set(Math.PI / 2, ang + 0.4, 0.3);
        _dummy.scale.set(0.85, 2.2, 0.85);
      } else {
        _dummy.rotation.set(0, -ang, 0.14);
        _dummy.scale.set(0.7, 1.3 + (skill >= 5 ? 0.9 : 0), 0.7);
      }
      _dummy.updateMatrix();
      this.shardMesh.setMatrixAt(i, _dummy.matrix);
      _tmpCol.copy(i % 2 === 0 ? _colCore : _colAccent);
      this.shardMesh.setColorAt(i, _tmpCol);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;

    // Update orbiting sculpted debris boulders / steel shards
    const showDebris =
      skill === 3 || skill === 5 || skill === 6 || style === 'magnetic' || (style === 'stone' && skill > 0);
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      if (!showDebris || (skill === 0 && style === 'magnetic' && i >= 12)) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const d = this.debris[i];
      const ang = d.angle + t * (skill >= 5 ? 1.85 : 0.75) * d.speed;
      let r = d.radius;
      let y = d.y;
      let sc = d.scale;

      if (skill === 3 && st >= 1.12) {
        const et = st - 1.12;
        r = 1.6 + et * 5.2 + (i % 4) * 0.5;
        y = Math.max(0.2, 3.6 * et - 2.9 * et * et + 0.35);
        sc *= Math.max(0, 1 - et / 1.9);
      } else if (skill === 5 || skill === 6) {
        r = 5.0 + (i % 5) * 1.2;
        y = 0.6 + ((t * 1.6 * d.speed + d.phase) % 7.0);
        sc *= 0.68;
      } else if (style === 'magnetic') {
        r = 2.8 + (i % 4) * 0.65;
        y = 1.8 + Math.sin(t * 2.0 + d.phase) * 1.3;
        sc *= 0.75;
      }

      _dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      _dummy.rotation.set(t * 2.2 + i, t * 1.6 + i * 0.7, t * 0.9);
      _dummy.scale.set(sc, sc * 0.72, sc * 1.1);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.sparkGeo.dispose();
    this.shardGeo.dispose();
    this.debrisGeo.dispose();
    this.sparkTex.dispose();
    this.sparkMat.dispose();
    this.shardMat.dispose();
    this.debrisMat.dispose();
  }
}
