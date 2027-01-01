import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSharedGeometries } from './arena/geometries';
import { createTextureBundle } from './arena/textures';
import { CLOSED_LIP, dampLip } from './arena/lipSync';
import { createDay1Props } from './arena/day1Props';
import { createDay1SkyDome } from './arena/day1Sky';
import { createDay1Textures } from './arena/day1Textures';
import { DAY1_FOG_COLOR, DAY1_FOG_DENSITY, createDay1World } from './arena/day1World';
import { buildBorisDay1Rig, buildVictorDay1Rig } from './arena/day1Rigs';
import { DAY1_DURATION, applyBorisDay1Pose, applyVictorDay1Pose, computeDay1State } from './arena/day1Animator';
import { createDay2Props } from './arena/day2Props';
import { createDay2SkyDome } from './arena/day2Sky';
import { createDay2Textures } from './arena/day2Textures';
import { createDay2World } from './arena/day2World';
import {
  buildBen828Rig,
  buildFranklin828Rig,
  buildJohnny828Rig,
  buildReed828Rig,
  buildSue828Rig,
} from './arena/day2Rigs';
import { DAY2_DURATION, applyDay2CastPoses, computeDay2State } from './arena/day2Animator';
import { createDay3Props } from './arena/day3Props';
import { createDay3SkyDome } from './arena/day3Sky';
import { createDay3Textures } from './arena/day3Textures';
import {
  DAY3_PORCH_FOG_COLOR,
  DAY3_PORCH_FOG_DENSITY,
  DAY3_YGG_FOG_COLOR,
  DAY3_YGG_FOG_DENSITY,
  createDay3World,
} from './arena/day3World';
import { buildLokiWardenRig, buildPeggyPorchRig, buildStevePorchRig } from './arena/day3Rigs';
import { DAY3_DURATION, applyDay3CastPoses, computeDay3State } from './arena/day3Animator';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, Video } from 'lucide-react';

type SeqId = 'seq1' | 'seq2' | 'seq3';
type ViewMode = 'film' | 'explore';

const SEQ_META: Record<SeqId, { label: string; title: string; duration: number }> = {
  seq1: { label: 'Seq 1 · Latveria', title: 'Latveria: The Morning Before', duration: DAY1_DURATION },
  seq2: { label: 'Seq 2 · Earth-828', title: 'Earth-828: The House That Already Won', duration: DAY2_DURATION },
  seq3: { label: 'Seq 3 · Yggdrasil & Porch', title: 'The End of Time & The Quiet Porch', duration: DAY3_DURATION },
};

function detectSoftwareGl(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

declare global {
  interface Window {
    __day1Seek?: (sec: number) => void;
    __seqSeek?: (seq: SeqId, sec: number) => void;
    __day1Info?: () => { seq: SeqId; time: number; beatLabel: string; speaker: string; subtitle: string; mode: string };
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const initParams = useRef<URLSearchParams | null>(null);
  if (!initParams.current) initParams.current = new URLSearchParams(window.location.search);

  const [seq, setSeq] = useState<SeqId>(() => {
    const q = initParams.current!.get('seq');
    return q === 'seq3' ? 'seq3' : q === 'seq2' ? 'seq2' : 'seq1';
  });
  const [mode, setMode] = useState<ViewMode>(() => (initParams.current!.get('mode') === 'explore' ? 'explore' : 'film'));
  const [playing, setPlaying] = useState<boolean>(() => initParams.current!.get('seek') === null);
  const [filmTime, setFilmTime] = useState<number>(() => {
    const raw = Number(initParams.current!.get('seek'));
    return Number.isFinite(raw) && initParams.current!.get('seek') !== null ? Math.max(0, raw) : 0;
  });
  const [controlsOpen, setControlsOpen] = useState<boolean>(true);
  const [caption, setCaption] = useState({ beatLabel: 'Latveria — The Morning Before', speaker: '', subtitle: '' });

  const stateRef = useRef({ seq, mode, playing, filmTime });
  useEffect(() => {
    stateRef.current.seq = seq;
    stateRef.current.mode = mode;
    stateRef.current.playing = playing;
  }, [seq, mode, playing]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h') setControlsOpen((p) => !p);
      if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
      if (e.key.toLowerCase() === 'c') setMode((m) => (m === 'film' ? 'explore' : 'film'));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 360);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxDistance = 42;
    controls.minDistance = 0.65;
    controls.maxPolarAngle = Math.PI * 0.56;
    const onControlsStart = () => {
      if (stateRef.current.mode === 'film') {
        setMode('explore');
        stateRef.current.mode = 'explore';
      }
    };
    controls.addEventListener('start', onControlsStart);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const sharedGeo = createSharedGeometries();
    const baseTex = createTextureBundle(maxAniso);

    // --- SCENE 1: LATVERIA (Sequence 1, Scenes 1–8) ---
    const scene1 = new THREE.Scene();
    scene1.background = new THREE.Color('#070d18');
    scene1.fog = new THREE.FogExp2(DAY1_FOG_COLOR, DAY1_FOG_DENSITY);
    scene1.environment = envTarget.texture;
    scene1.environmentIntensity = 0.24;

    const tex1 = createDay1Textures(maxAniso);
    const sky1 = createDay1SkyDome();
    const world1 = createDay1World(maxAniso, tex1);
    const props1 = createDay1Props(maxAniso, tex1, world1.anchors);
    world1.lights.moonKey.castShadow = !isSoftwareGl;
    const victor = buildVictorDay1Rig(sharedGeo);
    const boris = buildBorisDay1Rig(sharedGeo);

    const balconySpill = new THREE.PointLight('#ffb35c', 16.0, 14, 1.8);
    balconySpill.position.set(0.0, 2.3, -5.85);
    scene1.add(sky1.mesh, world1.group, props1.group, victor.root, boris.root, balconySpill);

    const vaporCount = 26;
    const vaporPos = new Float32Array(vaporCount * 3);
    const vaporGeo = new THREE.BufferGeometry();
    vaporGeo.setAttribute('position', new THREE.BufferAttribute(vaporPos, 3));
    const vaporMat = new THREE.PointsMaterial({ color: 0xdbe8f7, map: tex1.smokePuff, size: 0.36, transparent: true, opacity: 0, depthWrite: false });
    const vaporPoints = new THREE.Points(vaporGeo, vaporMat);
    scene1.add(vaporPoints);

    const mugRestPos = props1.props.mugMesh.position.clone();
    const kindlingRestPos = props1.props.kindlingMesh.position.clone();
    const kindlingRestRot = props1.props.kindlingMesh.rotation.clone();
    const tmpV = new THREE.Vector3();
    const tmpQ = new THREE.Quaternion();

    // --- SCENE 2: EARTH-828 (Sequence 2, Scenes 9–16) ---
    const scene2 = new THREE.Scene();
    scene2.background = new THREE.Color('#a4c8e6');
    scene2.fog = new THREE.FogExp2('#c2dcf2', 0.008);
    scene2.environment = envTarget.texture;
    scene2.environmentIntensity = 0.32;

    const tex2 = createDay2Textures(maxAniso);
    const sky2 = createDay2SkyDome();
    const world2 = createDay2World(maxAniso, tex2);
    const props2 = createDay2Props(maxAniso, tex2, world2.anchors);
    const cast2 = {
      reed: buildReed828Rig(sharedGeo),
      sue: buildSue828Rig(sharedGeo),
      ben: buildBen828Rig(sharedGeo, baseTex),
      johnny: buildJohnny828Rig(sharedGeo),
      franklin: buildFranklin828Rig(sharedGeo),
    };
    // Stateful damped lip shapes (zero flicker across every character!)
    const lipState = {
      victor: { ...CLOSED_LIP },
      boris: { ...CLOSED_LIP },
      reed: { ...CLOSED_LIP },
      sue: { ...CLOSED_LIP },
      ben: { ...CLOSED_LIP },
      johnny: { ...CLOSED_LIP },
      franklin: { ...CLOSED_LIP },
      loki: { ...CLOSED_LIP },
      steve: { ...CLOSED_LIP },
      peggy: { ...CLOSED_LIP },
    };
    scene2.add(sky2.mesh, world2.group, props2.group, cast2.reed.root, cast2.sue.root, cast2.ben.root, cast2.johnny.root, cast2.franklin.root);

    // --- SCENE 3: YGGDRASIL & QUIET PORCH (Sequence 3, Scenes 17–23) ---
    const scene3 = new THREE.Scene();
    scene3.background = new THREE.Color(DAY3_YGG_FOG_COLOR);
    const fog3 = new THREE.FogExp2(DAY3_YGG_FOG_COLOR, DAY3_YGG_FOG_DENSITY);
    scene3.fog = fog3;
    scene3.environment = envTarget.texture;
    scene3.environmentIntensity = 0.28;

    const tex3 = createDay3Textures(maxAniso);
    const sky3 = createDay3SkyDome();
    const world3 = createDay3World(maxAniso, tex3);
    world3.lights.yggKey.castShadow = !isSoftwareGl;
    world3.lights.porchMoonKey.castShadow = !isSoftwareGl;
    const props3 = createDay3Props(maxAniso, tex3, world3.anchors);
    const cast3 = {
      loki: buildLokiWardenRig(sharedGeo, baseTex),
      steve: buildStevePorchRig(sharedGeo),
      peggy: buildPeggyPorchRig(sharedGeo),
    };
    scene3.add(sky3.mesh, world3.group, props3.group, cast3.loki.root, cast3.steve.root, cast3.peggy.root);

    let lastCaptionKey = '';
    const applyFrame = (activeSeq: SeqId, t: number, dt: number, forceCam: boolean) => {
      if (activeSeq === 'seq1') {
        const beat = computeDay1State(t);
        applyVictorDay1Pose(victor, beat);
        applyBorisDay1Pose(boris, beat);
        lipState.victor = dampLip(lipState.victor, beat.victorLip, dt, 15);
        lipState.boris = dampLip(lipState.boris, beat.borisLip, dt, 15);
        const b1 = (seed: number) => {
          const p = (t + seed) % 4.2;
          return p > 3.98 ? Math.sin(((p - 3.98) / 0.22) * Math.PI) : 0;
        };
        victor.robloxFace.update({
          lip: lipState.victor,
          blink: b1(0.3),
          mood: t >= 82.8 ? 'grief' : 'weary',
          lookX: Math.sin(t * 0.45) * 0.12,
          lookY: 0,
          shadowTop: t >= 82.8 ? 0.28 : 0.08,
          eyeGlow: t >= 82.8 ? 0.22 : 0.0,
        });
        boris.robloxFace.update({
          lip: lipState.boris,
          blink: b1(2.1),
          mood: t >= 29.0 ? 'weary' : 'warm',
          lookX: 0,
          lookY: 0,
        });
        victor.root.updateMatrixWorld(true);
        boris.root.updateMatrixWorld(true);

        if (!beat.kindlingPlaced) {
          boris.bundleAnchor.getWorldPosition(tmpV);
          boris.bundleAnchor.getWorldQuaternion(tmpQ);
          props1.props.kindlingMesh.position.copy(tmpV);
          props1.props.kindlingMesh.quaternion.copy(tmpQ);
          props1.props.kindlingMesh.scale.setScalar(0.82);
        } else {
          props1.props.kindlingMesh.position.copy(kindlingRestPos);
          props1.props.kindlingMesh.rotation.copy(kindlingRestRot);
          props1.props.kindlingMesh.scale.setScalar(1.0);
        }

        if (!beat.mugPlaced) {
          boris.mugHandAnchor.getWorldPosition(tmpV);
          props1.props.mugMesh.position.copy(tmpV);
          props1.props.mugMesh.rotation.set(0, boris.root.rotation.y, 0);
        } else {
          props1.props.mugMesh.position.copy(mugRestPos);
          props1.props.mugMesh.rotation.set(0, 0, 0);
        }

        sky1.update(t + 1.2, beat.seamReveal);
        world1.update(t, dt, {
          seamReveal: beat.seamReveal,
          snowInvert: beat.snowInvert,
          doorOpen: beat.doorOpen,
          radioActive: beat.radioActive,
          windFactor: beat.windFactor,
        });
        props1.update(t, dt, {
          seamReveal: beat.seamReveal,
          snowInvert: beat.snowInvert,
          doorOpen: beat.doorOpen,
          radioActive: beat.radioActive,
          windFactor: beat.windFactor,
          watchOpen: 0.78,
        });
        if (beat.bellAlive < 0.1) world1.anchors.bellPivot.rotation.z *= beat.bellAlive;

        vaporMat.opacity = beat.vaporIntensity * 0.34;
        if (beat.vaporIntensity > 0.01) {
          victor.face.mouthAnchor.getWorldPosition(tmpV);
          for (let i = 0; i < vaporCount; i++) {
            const ph = (t * 0.65 + i / vaporCount) % 1;
            const idx = i * 3;
            vaporPos[idx] = tmpV.x + Math.sin(i * 1.9 + t * 1.2) * ph * 0.16;
            vaporPos[idx + 1] = tmpV.y + ph * 0.68;
            vaporPos[idx + 2] = tmpV.z - ph * 0.28 + Math.cos(i * 1.3 + t) * ph * 0.12;
          }
          (vaporGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        }

        if (Math.abs(renderer.toneMappingExposure - beat.exposure) > 0.004) renderer.toneMappingExposure = beat.exposure;
        if (forceCam || stateRef.current.mode === 'film') {
          camera.position.set(...beat.camPos);
          controls.target.set(...beat.camTarget);
          if (Math.abs(camera.fov - beat.camFov) > 0.05) {
            camera.fov = beat.camFov;
            camera.updateProjectionMatrix();
          }
        }
        controls.update();

        const cKey = `s1|${beat.beatLabel}|${beat.speaker}|${beat.subtitle}`;
        if (cKey !== lastCaptionKey) {
          lastCaptionKey = cKey;
          setCaption({ beatLabel: beat.beatLabel, speaker: beat.speaker, subtitle: beat.subtitle });
        }
        renderer.render(scene1, camera);
      } else if (activeSeq === 'seq2') {
        const beat = computeDay2State(t);
        applyDay2CastPoses(cast2, beat);
        lipState.reed = dampLip(lipState.reed, beat.reedLip, dt, 15);
        lipState.sue = dampLip(lipState.sue, beat.sueLip, dt, 15);
        lipState.ben = dampLip(lipState.ben, beat.benLip, dt, 15);
        lipState.johnny = dampLip(lipState.johnny, beat.johnnyLip, dt, 15);
        lipState.franklin = dampLip(lipState.franklin, beat.franklinLip, dt, 15);
        const b2 = (seed: number) => {
          const p = (t + seed) % 4.0;
          return p > 3.78 ? Math.sin(((p - 3.78) / 0.22) * Math.PI) : 0;
        };
        cast2.reed.robloxFace.update({ lip: lipState.reed, blink: b2(0.2), mood: t >= 59.5 ? 'grief' : 'weary', lookX: 0, lookY: 0 });
        cast2.sue.robloxFace.update({ lip: lipState.sue, blink: b2(1.1), mood: t >= 52.5 ? 'guarded' : 'warm', lookX: 0, lookY: 0 });
        cast2.ben.robloxFace.update({ lip: lipState.ben, blink: b2(2.0), mood: t >= 43.0 ? 'weary' : 'warm', lookX: 0, lookY: 0 });
        cast2.johnny.robloxFace.update({ lip: lipState.johnny, blink: b2(2.9), mood: t >= 43.0 ? 'guarded' : 'warm', lookX: 0, lookY: 0 });
        cast2.franklin.robloxFace.update({ lip: lipState.franklin, blink: b2(3.5), mood: t >= 68.0 ? 'awe' : 'warm', lookX: 0, lookY: 0 });
        sky2.update(t, beat.seamReveal);
        world2.update(t, dt, { seamReveal: beat.seamReveal, shadowAnomaly: beat.shadowAnomaly, radioActive: beat.radioActive });
        props2.update(t, dt, { radioActive: beat.radioActive, collapseAmt: beat.collapseAmt, drawerOpen: beat.drawerOpen });

        if (Math.abs(renderer.toneMappingExposure - beat.exposure) > 0.004) renderer.toneMappingExposure = beat.exposure;
        if (forceCam || stateRef.current.mode === 'film') {
          camera.position.set(...beat.camPos);
          controls.target.set(...beat.camTarget);
          if (Math.abs(camera.fov - beat.camFov) > 0.05) {
            camera.fov = beat.camFov;
            camera.updateProjectionMatrix();
          }
        }
        controls.update();

        const cKey = `s2|${beat.beatLabel}|${beat.speaker}|${beat.subtitle}`;
        if (cKey !== lastCaptionKey) {
          lastCaptionKey = cKey;
          setCaption({ beatLabel: beat.beatLabel, speaker: beat.speaker, subtitle: beat.subtitle });
        }
        renderer.render(scene2, camera);
      } else {
        const beat = computeDay3State(t);
        applyDay3CastPoses(cast3, beat);
        lipState.loki = dampLip(lipState.loki, beat.lokiLip, dt, 15);
        lipState.steve = dampLip(lipState.steve, beat.steveLip, dt, 15);
        lipState.peggy = dampLip(lipState.peggy, beat.peggyLip, dt, 15);
        const blinkAt = (seed: number) => {
          const p = (t + seed) % 4.1;
          return p > 3.88 ? Math.sin(((p - 3.88) / 0.22) * Math.PI) : 0;
        };
        cast3.loki.robloxFace.update({
          lip: lipState.loki,
          blink: blinkAt(0.4),
          mood: t >= 102.6 ? 'grief' : t >= 48.0 ? 'guarded' : 'weary',
          lookX: Math.sin(t * 0.4) * 0.12,
          lookY: t < 14.5 ? 0.08 : -0.05,
          shadowTop: beat.lokiShadowTop,
          eyeGlow: beat.lokiEyeGlow,
        });
        cast3.steve.robloxFace.update({
          lip: lipState.steve,
          blink: blinkAt(1.8),
          mood: t < 45.0 ? 'warm' : 'guarded',
          lookX: 0,
          lookY: 0,
        });
        cast3.peggy.robloxFace.update({
          lip: lipState.peggy,
          blink: blinkAt(3.1),
          mood: 'warm',
          lookX: 0,
          lookY: 0,
        });

        props3.props.keycardMesh.visible = beat.showStandaloneKeycard;
        sky3.update(t, beat.modeBlend);
        world3.update(t, dt, {
          location: beat.location,
          strandDrift: beat.strandDrift,
          portalOpen: beat.portalOpen,
          snowSpeed: beat.snowSpeed,
        });
        props3.update(t, dt, {
          location: beat.location,
          strandDrift: beat.strandDrift,
          portalOpen: beat.portalOpen,
        });
        const fogHex = beat.location === 'porch' ? DAY3_PORCH_FOG_COLOR : DAY3_YGG_FOG_COLOR;
        fog3.color.setHex(fogHex);
        fog3.density = beat.location === 'porch' ? DAY3_PORCH_FOG_DENSITY : DAY3_YGG_FOG_DENSITY;
        (scene3.background as THREE.Color).setHex(fogHex);

        if (Math.abs(renderer.toneMappingExposure - beat.exposure) > 0.004) renderer.toneMappingExposure = beat.exposure;
        if (forceCam || stateRef.current.mode === 'film') {
          camera.position.set(...beat.camPos);
          controls.target.set(...beat.camTarget);
          if (Math.abs(camera.fov - beat.camFov) > 0.05) {
            camera.fov = beat.camFov;
            camera.updateProjectionMatrix();
          }
        }
        controls.update();

        const cKey = `s3|${beat.beatLabel}|${beat.speaker}|${beat.subtitle}`;
        if (cKey !== lastCaptionKey) {
          lastCaptionKey = cKey;
          setCaption({ beatLabel: beat.beatLabel, speaker: beat.speaker, subtitle: beat.subtitle });
        }
        renderer.render(scene3, camera);
      }
    };

    applyFrame(stateRef.current.seq, stateRef.current.filmTime, 0.016, true);

    const seekImpl = (targetSeq: SeqId, sec: number) => {
      const clamped = THREE.MathUtils.clamp(sec, 0, SEQ_META[targetSeq].duration);
      stateRef.current.seq = targetSeq;
      stateRef.current.filmTime = clamped;
      stateRef.current.playing = false;
      stateRef.current.mode = 'film';
      setSeq(targetSeq);
      setFilmTime(clamped);
      setPlaying(false);
      setMode('film');
      for (let k = 0; k < 24; k++) applyFrame(targetSeq, clamped, 0.08, true);
    };
    window.__seqSeek = seekImpl;
    window.__day1Seek = (sec: number) => seekImpl('seq1', sec);
    window.__day1Info = () => {
      if (stateRef.current.seq === 'seq3') {
        const b = computeDay3State(stateRef.current.filmTime);
        return { seq: 'seq3', time: b.time, beatLabel: b.beatLabel, speaker: b.speaker, subtitle: b.subtitle, mode: stateRef.current.mode };
      }
      if (stateRef.current.seq === 'seq2') {
        const b = computeDay2State(stateRef.current.filmTime);
        return { seq: 'seq2', time: b.time, beatLabel: b.beatLabel, speaker: b.speaker, subtitle: b.subtitle, mode: stateRef.current.mode };
      }
      const b = computeDay1State(stateRef.current.filmTime);
      return { seq: 'seq1', time: b.time, beatLabel: b.beatLabel, speaker: b.speaker, subtitle: b.subtitle, mode: stateRef.current.mode };
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let lastNow: number | null = null;
    let lastUiSync = 0;

    function tick(now: number) {
      if (disposed) return;
      const dt = lastNow === null ? 0.016 : Math.min(Math.max((now - lastNow) / 1000, 0), 0.05);
      lastNow = now;

      if (stateRef.current.playing) {
        const curDur = SEQ_META[stateRef.current.seq].duration;
        let next = stateRef.current.filmTime + dt;
        if (next >= curDur) {
          if (stateRef.current.seq === 'seq1') {
            stateRef.current.seq = 'seq2';
            stateRef.current.filmTime = 0;
            setSeq('seq2');
            setFilmTime(0);
          } else if (stateRef.current.seq === 'seq2') {
            stateRef.current.seq = 'seq3';
            stateRef.current.filmTime = 0;
            setSeq('seq3');
            setFilmTime(0);
          } else {
            stateRef.current.filmTime = curDur;
            stateRef.current.playing = false;
            setPlaying(false);
            setFilmTime(curDur);
          }
        } else {
          stateRef.current.filmTime = next;
          if (now - lastUiSync > 120) {
            lastUiSync = now;
            setFilmTime(next);
          }
        }
      }

      applyFrame(stateRef.current.seq, stateRef.current.filmTime, dt, false);
      frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      delete window.__day1Seek;
      delete window.__seqSeek;
      delete window.__day1Info;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      vaporGeo.dispose();
      vaporMat.dispose();
      victor.dispose();
      boris.dispose();
      props1.dispose();
      world1.dispose();
      sky1.dispose();
      tex1.dispose();
      cast2.reed.dispose();
      cast2.sue.dispose();
      cast2.ben.dispose();
      cast2.johnny.dispose();
      cast2.franklin.dispose();
      props2.dispose();
      world2.dispose();
      sky2.dispose();
      tex2.dispose();
      cast3.loki.dispose();
      cast3.steve.dispose();
      cast3.peggy.dispose();
      props3.dispose();
      world3.dispose();
      sky3.dispose();
      tex3.dispose();
      baseTex.dispose();
      sharedGeo.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchSeq = (nextSeq: SeqId) => {
    stateRef.current.seq = nextSeq;
    stateRef.current.filmTime = 0;
    stateRef.current.mode = 'film';
    stateRef.current.playing = true;
    setSeq(nextSeq);
    setFilmTime(0);
    setMode('film');
    setPlaying(true);
  };

  const activeMeta = SEQ_META[seq];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#070d18]">
      <div ref={mountRef} data-testid="film-canvas-mount" className="absolute inset-0 h-full w-full" />

      {/* Cinema vignette & 2.39:1 anamorphic letterbox */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5]"
        style={{ background: 'radial-gradient(ellipse at center, transparent 58%, rgba(4, 7, 13, 0.48) 100%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 top-0 z-[6] bg-black transition-[height] duration-500"
        style={{ height: mode === 'film' ? '5.2vh' : '0vh' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 right-0 z-[6] bg-black transition-[height] duration-500"
        style={{ height: mode === 'film' ? '5.2vh' : '0vh' }}
      />

      {/* Top-Left Cinema Plate */}
      <header className="pointer-events-none fixed left-6 top-[6.8vh] z-10 flex flex-col gap-0.5">
        <span className="font-display text-[11px] font-semibold uppercase tracking-[0.26em] text-slate-100/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
          Act I · {caption.beatLabel}
        </span>
        <h1 className="font-display text-lg font-bold tracking-[0.06em] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
          {activeMeta.title}
        </h1>
      </header>

      {/* Prestige-Cinema Subtitles */}
      {caption.subtitle && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-36 left-1/2 z-10 w-[min(780px,90vw)] -translate-x-1/2 text-center"
        >
          {caption.speaker && (
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-amber-200/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
              {caption.speaker}
            </div>
          )}
          <p className="text-[17px] font-medium leading-snug text-slate-100 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-[19px]">
            {caption.subtitle}
          </p>
        </div>
      )}

      {/* Collapsible Bottom Director Dock */}
      <div
        className="fixed bottom-4 left-1/2 z-20 flex w-[min(980px,95vw)] flex-col items-center transition-transform duration-300"
        style={{ transform: controlsOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 30px))' }}
      >
        <button
          type="button"
          onClick={() => setControlsOpen((prev) => !prev)}
          aria-expanded={controlsOpen}
          className="mb-1 flex items-center gap-1.5 rounded-t-md border border-b-0 border-slate-500/35 bg-[#09111f]/90 px-3.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-200 hover:bg-[#101c31]"
        >
          {controlsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {controlsOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        <section className="w-full rounded-lg border border-slate-500/35 bg-[#070d18]/92 px-4 py-2.5 text-slate-100 shadow-2xl">
          <div className="mb-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause Film' : 'Play Film'}
              className="flex h-7 w-7 items-center justify-center rounded border border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => switchSeq(seq)}
              aria-label="Restart Sequence"
              className="flex h-7 w-7 items-center justify-center rounded border border-slate-600/40 bg-slate-800/60 text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={activeMeta.duration}
              step={0.05}
              value={Math.min(filmTime, activeMeta.duration)}
              onChange={(e) => {
                const v = Number(e.target.value);
                stateRef.current.filmTime = v;
                stateRef.current.mode = 'film';
                setFilmTime(v);
                setMode('film');
              }}
              aria-label="Film Timeline"
              className="h-1.5 flex-1 cursor-pointer accent-amber-400"
            />
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'film' ? 'explore' : 'film'))}
              className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors ${
                mode === 'film'
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-sky-400/60 bg-sky-500/15 text-sky-200'
              }`}
            >
              <Video className="h-3 w-3" />
              {mode === 'film' ? 'Film Cam' : 'Free Orbit'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['seq1', 'seq2', 'seq3'] as SeqId[]).map((id) => {
                const active = seq === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchSeq(id)}
                    aria-pressed={active}
                    className={`rounded border px-3 py-1 text-[11px] font-semibold tracking-wide transition-colors ${
                      active
                        ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                        : 'border-slate-600/40 bg-slate-800/60 text-slate-300 hover:text-white'
                    }`}
                  >
                    {SEQ_META[id].label}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] text-slate-400">
              Scenes 1–23 of 136 · Press <kbd className="rounded bg-slate-800 px-1">Space</kbd> Play/Pause · <kbd className="rounded bg-slate-800 px-1">C</kbd> Orbit · <kbd className="rounded bg-slate-800 px-1">H</kbd> HUD
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
