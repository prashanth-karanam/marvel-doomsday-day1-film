import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HERO_MAP, type GearKey, type HeroDef, type HeroId, getDefaultGear } from './roster';
import { blendPoses, clamp, computeHeroPose, createNeutralPose, damp, type HeroPose } from './animator';
import { createSharedGeometries, type SharedGeometries } from './geometries';
import { createTextureBundle, type TextureBundle } from './textures';
import { createSkyDomeMaterial } from './shaders';
import { buildHeroRig, type HeroRig } from './models';
import { CustomParticleSystem } from './particles';
import { ArenaVfxSystem } from './vfx';
import { ArenaAudio } from './audio';

export interface ArenaCallbacks {
  onSkillProgress: (progress: number) => void;
  onSkillChange: (skill: number) => void;
  onHeroChange: (heroId: HeroId) => void;
  onFlashChange: (alpha: number, color: string) => void;
}

const _colorTmp = new THREE.Color();

export class ArenaEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private geo: SharedGeometries;
  private tex: TextureBundle;
  private skyMat: THREE.ShaderMaterial;
  private floorRingMat: THREE.MeshBasicMaterial;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private dynLight: THREE.PointLight;
  private fog: THREE.FogExp2;
  private contactShadow: THREE.Mesh;
  private particles: CustomParticleSystem;
  private vfx: ArenaVfxSystem;
  private audio = new ArenaAudio();

  private rigs = new Map<HeroId, HeroRig>();
  private activeRig: HeroRig | null = null;
  private currentHero: HeroDef = HERO_MAP.doom;
  private currentPose: HeroPose = createNeutralPose();
  private gear: Record<GearKey, boolean> = getDefaultGear();

  private skill = 0;
  private skillT = 0;
  private impactTriggered = false;
  private auto = false;
  private autoIdx = 1;
  private spin = true;
  private transitionProg = 0;
  private trauma = 0;
  private flashAlpha = 0;
  private hitstop = 0;

  // Camera orbit state
  private yaw = 0.36;
  private pitch = 0.16;
  private dist = 15.0;
  private targetYaw = 0.36;
  private targetPitch = 0.16;
  private targetDist = 15.0;
  private lookY = 2.05;
  private targetLookY = 2.05;

  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private callbacks: ArenaCallbacks;

  private resizeObserver: ResizeObserver;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;

  constructor(container: HTMLElement, callbacks: ArenaCallbacks, initialHero: HeroId = 'doom') {
    this.container = container;
    this.callbacks = callbacks;
    this.currentHero = HERO_MAP[initialHero] ?? HERO_MAP.doom;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(this.currentHero.palette.fog, 0.016);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(this.currentHero.palette.skyHorizon);

    // Zero-dependency procedural Studio Environment Map (RoomEnvironment) for realistic metallic PBR reflections!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 220);

    // Warm/cool balanced studio lighting rig (1 shadow caster)
    this.hemiLight = new THREE.HemisphereLight('#a5d8ff', '#1e1b18', 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff2dc', 2.25);
    this.keyLight.position.set(11, 18, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 48;
    const d = 14;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(this.currentHero.palette.rimLight, 1.35);
    this.rimLight.position.set(-10, 8, -12);
    this.scene.add(this.rimLight);

    this.dynLight = new THREE.PointLight(this.currentHero.palette.fxMain, 1.2, 24, 1.6);
    this.dynLight.position.set(0, 3.2, 2.2);
    this.scene.add(this.dynLight);

    // Shared procedural geometry & texture bundles
    this.geo = createSharedGeometries();
    this.tex = createTextureBundle(this.renderer.capabilities.getMaxAnisotropy());

    // Sky Dome
    this.skyMat = createSkyDomeMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(96, 24, 16), this.skyMat);
    this.scene.add(skyDome);

    // Sculptural Outdoor Citadel Arena Floor & Natural Rock Perimeter!
    const { floorRingMat } = this.buildArenaEnvironment();
    this.floorRingMat = floorRingMat;

    // Grounded Contact Shadow Disc under hero
    const csMat = new THREE.MeshBasicMaterial({
      map: this.tex.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    });
    this.contactShadow = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), csMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.025;
    this.scene.add(this.contactShadow);

    // VFX & Particle engines
    this.particles = new CustomParticleSystem();
    this.particles.setPalette(this.currentHero.palette);
    this.scene.add(this.particles.group);

    this.vfx = new ArenaVfxSystem(this.geo);
    this.scene.add(this.vfx.group);

    // Load initial hero cleanly before first rendered frame
    this.setHero(this.currentHero.id, false);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event listeners
    this.onPointerDownBound = (e: PointerEvent) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.spin = false;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.renderer.domElement.setPointerCapture(e.pointerId);
    };
    this.onPointerMoveBound = (e: PointerEvent) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.targetYaw -= dx * 0.008;
      this.targetPitch = clamp(this.targetPitch + dy * 0.0065, -0.1, 1.05);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };
    this.onPointerUpBound = () => {
      this.dragging = false;
    };
    this.onWheelBound = (e: WheelEvent) => {
      e.preventDefault();
      this.targetDist = clamp(this.targetDist + e.deltaY * 0.012, 6.5, 26.0);
    };

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDownBound);
    el.addEventListener('pointermove', this.onPointerMoveBound);
    el.addEventListener('pointerup', this.onPointerUpBound);
    el.addEventListener('pointercancel', this.onPointerUpBound);
    el.addEventListener('wheel', this.onWheelBound, { passive: false });

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.tick();
  }

  private buildArenaEnvironment(): { floorRingMat: THREE.MeshBasicMaterial } {
    // Extended ground plane fading seamlessly into horizon fog
    const outerGroundMat = new THREE.MeshStandardMaterial({
      color: '#11161c',
      roughness: 0.94,
      metalness: 0.05,
    });
    const outerGround = new THREE.Mesh(new THREE.CircleGeometry(90, 48), outerGroundMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.45;
    outerGround.receiveShadow = true;
    this.scene.add(outerGround);

    // Main carved stone circular battle dais
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.tex.arenaFloor,
      bumpMap: this.tex.arenaFloorBump,
      bumpScale: 0.045,
      roughness: 0.72,
      metalness: 0.16,
    });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 18.2, 0.48, 48), floorMat);
    dais.position.y = -0.24;
    dais.receiveShadow = true;
    this.scene.add(dais);

    // Stepped stone outer trim ring
    const trimMat = new THREE.MeshStandardMaterial({ color: '#27303a', roughness: 0.6, metalness: 0.42 });
    const trim = new THREE.Mesh(new THREE.TorusGeometry(16.3, 0.24, 10, 64), trimMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.0;
    this.scene.add(trim);

    // Glowing hero-tinted inlaid concentric arena ring
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: this.currentHero.palette.floorLine,
      transparent: true,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(4.35, 4.5, 64), floorRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.02;
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(10.8, 11.0, 64), floorRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.02;
    this.scene.add(innerRing, outerRing);

    // Natural perimeter craggy basalt rock outcrops + tall silhouette monoliths (InstancedMesh!)
    const rockGeo = new THREE.DodecahedronGeometry(1.8, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#252c34', roughness: 0.9, metalness: 0.1 });
    const rockCount = 28;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < rockCount; i++) {
      const ang = (i / rockCount) * Math.PI * 2 + (i % 3) * 0.12;
      const rad = 22.5 + (i % 4) * 5.2;
      const sc = 0.9 + (i % 5) * 0.38;
      dummy.position.set(Math.cos(ang) * rad, sc * 0.8 - 0.5, Math.sin(ang) * rad);
      dummy.rotation.set(i * 0.4, ang, i * 0.25);
      dummy.scale.set(sc * 1.15, sc * (0.85 + (i % 3) * 0.3), sc * 0.95);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      const shade = 0.78 + (i % 4) * 0.1;
      tint.setRGB(shade, shade * 1.02, shade * 1.06);
      rocks.setColorAt(i, tint);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.scene.add(rocks);

    // 6 Tall dramatic perimeter monolith spires framing the vista!
    const spireGeo = new THREE.CylinderGeometry(0.65, 1.5, 14.0, 6);
    const spireMat = new THREE.MeshStandardMaterial({ color: '#1b222a', roughness: 0.75, metalness: 0.32 });
    const capGeo = new THREE.OctahedronGeometry(0.55, 0);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.52;
      const r = 21.0;
      const spire = new THREE.Mesh(spireGeo, spireMat);
      spire.position.set(Math.cos(ang) * r, 5.2 + (i % 2) * 1.8, Math.sin(ang) * r);
      spire.rotation.set((i % 2 === 0 ? 1 : -1) * 0.08, ang, (i % 3 === 0 ? -1 : 1) * 0.06);
      this.scene.add(spire);

      const beacon = new THREE.Mesh(capGeo, floorRingMat);
      beacon.position.set(Math.cos(ang) * r, 13.0 + (i % 2) * 1.8, Math.sin(ang) * r);
      this.scene.add(beacon);
    }

    return { floorRingMat };
  }

  public setHero(heroId: HeroId, animateTransition = true): void {
    const hero = HERO_MAP[heroId];
    if (!hero) return;

    if (this.activeRig) {
      this.activeRig.root.visible = false;
    }
    let rig = this.rigs.get(heroId);
    if (!rig) {
      rig = buildHeroRig(heroId, this.geo, this.tex);
      this.rigs.set(heroId, rig);
      this.scene.add(rig.root);
    }
    rig.root.visible = true;
    this.activeRig = rig;
    this.currentHero = hero;
    this.particles.setPalette(hero.palette);

    // Smooth camera/frame framing based on hero scale so boots always clear the bottom dock
    this.targetLookY = heroId === 'thing' ? 2.35 : 2.05;
    if (animateTransition) {
      this.transitionProg = 1.0;
      this.trauma = Math.max(this.trauma, 0.25);
      this.audio.playSwitch();
      if (this.skill > 0) {
        this.skillT = 0;
        this.impactTriggered = false;
      }
    }
    this.callbacks.onHeroChange(heroId);
  }

  public triggerSkill(tier: number): void {
    if (tier < 1 || tier > 6) return;
    this.skill = tier;
    this.skillT = 0;
    this.impactTriggered = false;
    const def = this.currentHero.skills[tier - 1];
    this.audio.playSkill(def.sound, tier);
    this.callbacks.onSkillChange(tier);
    this.callbacks.onSkillProgress(0);
    // Zoom camera slightly out for massive T5/T6 ultimates
    if (tier >= 5) {
      this.targetDist = Math.max(this.targetDist, this.currentHero.id === 'antman' && tier === 6 ? 21.0 : 17.5);
    } else if (tier <= 2 && this.targetDist > 16.0) {
      this.targetDist = 15.0;
    }
  }

  public clearSkill(): void {
    this.skill = 0;
    this.skillT = 0;
    this.callbacks.onSkillChange(0);
    this.callbacks.onSkillProgress(0);
  }

  public setGear(key: GearKey, value: boolean): void {
    this.gear[key] = value;
  }

  public setSpin(on: boolean): void {
    this.spin = on;
  }

  public setAuto(on: boolean): void {
    this.auto = on;
    if (on && this.skill === 0) {
      this.autoIdx = 1;
      this.triggerSkill(1);
    }
  }

  public setMuted(muted: boolean): void {
    this.audio.muted = muted;
  }

  public captureScreenshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;
    const t = this.elapsed;

    // Hitstop micro-freeze on heavy impacts while camera shake & flash still decay!
    let simDt = dt;
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      simDt = 0;
    }

    // Smooth auto-orbit
    if (this.spin && !this.dragging) {
      this.targetYaw += simDt * 0.28;
    }

    // Advance skill timer
    const hero = this.currentHero;
    if (this.skill > 0) {
      this.skillT += simDt;
      const sk = hero.skills[this.skill - 1];
      this.callbacks.onSkillProgress(clamp(this.skillT / sk.duration));

      if (sk.impactTime !== undefined && !this.impactTriggered && this.skillT >= sk.impactTime) {
        this.impactTriggered = true;
        this.trauma = Math.min(1.0, this.trauma + sk.shakePower);
        this.flashAlpha = Math.max(this.flashAlpha, sk.flashAlpha);
        if (sk.tier === 3 || sk.tier === 6) {
          this.hitstop = 0.045;
        }
      }
      if (this.skill === 5 && this.skillT > 0.6 && this.skillT < sk.duration - 0.8) {
        this.trauma = Math.max(this.trauma, 0.16);
      }

      if (this.skillT >= sk.duration) {
        if (this.auto) {
          this.autoIdx = (this.autoIdx % 6) + 1;
          this.triggerSkill(this.autoIdx);
        } else {
          this.clearSkill();
        }
      }
    }

    // Decay transition ring, camera shake, and screen flash
    this.transitionProg = Math.max(0, this.transitionProg - dt * 1.65);
    this.trauma = Math.max(0, this.trauma - dt * 1.45);
    if (this.flashAlpha > 0.005) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.9);
      this.callbacks.onFlashChange(this.flashAlpha, hero.palette.fxCore);
    }

    // Smoothly crossfade sky, fog, floor rings, and rim light to active hero palette!
    const pk = 1 - Math.exp(-4.2 * dt);
    this.skyMat.uniforms.uTime.value = t;
    _colorTmp.set(hero.palette.skyTop);
    this.skyMat.uniforms.uTopColor.value.lerp(_colorTmp, pk);
    _colorTmp.set(hero.palette.skyHorizon);
    this.skyMat.uniforms.uHorizonColor.value.lerp(_colorTmp, pk);
    _colorTmp.set(hero.palette.fxMain);
    this.skyMat.uniforms.uAccentColor.value.lerp(_colorTmp, pk);
    _colorTmp.set(hero.palette.fog);
    this.fog.color.lerp(_colorTmp, pk);
    (this.scene.background as THREE.Color).copy(this.fog.color);
    _colorTmp.set(hero.palette.floorLine);
    this.floorRingMat.color.lerp(_colorTmp, pk);
    _colorTmp.set(hero.palette.rimLight);
    this.rimLight.color.lerp(_colorTmp, pk);

    // Smoothly blend hero pose (eliminates ALL snapping on switch or skill change!)
    const targetPose = computeHeroPose(
      hero.id,
      this.skill,
      this.skillT,
      t,
      this.gear.giantMode
    );
    this.currentPose = blendPoses(this.currentPose, targetPose, 12.0, dt);

    if (this.activeRig) {
      this.activeRig.applyPose(this.currentPose, t, this.skill, this.skillT, this.gear);
      const baseSc = hero.scaleBase * this.currentPose.sizeMult;
      this.activeRig.root.scale.setScalar(baseSc);
      this.activeRig.root.updateMatrixWorld(true);
      this.contactShadow.scale.setScalar(clamp(baseSc * (1 - this.currentPose.y * 0.08), 0.35, 2.2));
      (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.62 - this.currentPose.y * 0.06, 0.14, 0.7);
    }

    // Dynamic hero-colored bounce point light
    this.dynLight.position.set(
      this.currentPose.dynPos[0],
      this.currentPose.dynPos[1],
      this.currentPose.dynPos[2]
    );
    _colorTmp.set(hero.palette.fxMain);
    this.dynLight.color.lerp(_colorTmp, 0.25);
    this.dynLight.intensity = this.currentPose.dynPower * 0.65;

    // Update custom pooled particles & unique VFX (with real rig anchors!)
    this.particles.update(dt, t, this.skill, this.skillT, this.transitionProg);
    this.vfx.update(hero, this.currentPose, this.skill, this.skillT, t, this.transitionProg, this.activeRig);

    // Smooth damped camera orbit + decaying trauma^2 shake
    this.yaw = damp(this.yaw, this.targetYaw, 10, dt);
    this.pitch = damp(this.pitch, this.targetPitch, 10, dt);
    this.dist = damp(this.dist, this.targetDist, 8, dt);
    this.lookY = damp(this.lookY, this.targetLookY, 6, dt);

    const sh = this.trauma * this.trauma;
    const sx = (Math.sin(t * 48) * 0.38) * sh;
    const sy = (Math.cos(t * 53) * 0.32) * sh;

    const cp = Math.cos(this.pitch);
    this.camera.position.set(
      Math.sin(this.yaw) * cp * this.dist + sx,
      this.lookY + Math.sin(this.pitch) * this.dist + sy,
      Math.cos(this.yaw) * cp * this.dist
    );
    this.camera.lookAt(sx * 0.25, this.lookY + (this.skill >= 5 ? 0.6 : 0), 0);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDownBound);
    el.removeEventListener('pointermove', this.onPointerMoveBound);
    el.removeEventListener('pointerup', this.onPointerUpBound);
    el.removeEventListener('pointercancel', this.onPointerUpBound);
    el.removeEventListener('wheel', this.onWheelBound);
    for (const rig of this.rigs.values()) rig.dispose();
    this.particles.dispose();
    this.vfx.dispose();
    this.geo.dispose();
    this.tex.dispose();
    this.skyMat.dispose();
    this.floorRingMat.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }
}
