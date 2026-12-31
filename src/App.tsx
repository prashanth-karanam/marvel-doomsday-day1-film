import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSharedGeometries } from './arena/geometries';
import { createDay1Props } from './arena/day1Props';
import { createDay1SkyDome } from './arena/day1Sky';
import { createDay1Textures } from './arena/day1Textures';
import {
  DAY1_FOG_COLOR,
  DAY1_FOG_DENSITY,
  createDay1World,
} from './arena/day1World';
import {
  buildBorisDay1Rig,
  buildVictorDay1Rig,
} from './arena/day1Rigs';
import {
  DAY1_DURATION,
  applyBorisDay1Pose,
  applyVictorDay1Pose,
  computeDay1State,
} from './arena/day1Animator';
import { ChevronDown, ChevronUp, Pause, Play, Radio, RotateCcw, Video } from 'lucide-react';

type ViewMode = 'film' | 'explore';
type CameraPresetKey = 'workshop' | 'balcony' | 'workbench' | 'hearth';

interface CameraPreset {
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  workshop: {
    label: 'Workshop',
    pos: [0.35, 2.25, 3.65],
    target: [0.55, 1.68, -5.2],
  },
  balcony: {
    label: 'Balcony',
    pos: [1.8, 2.15, -5.8],
    target: [-0.8, 3.4, -34.0],
  },
  workbench: {
    label: 'Workbench',
    pos: [2.25, 1.72, -1.35],
    target: [3.35, 1.25, -3.9],
  },
  hearth: {
    label: 'Mask & Hearth',
    pos: [-0.1, 1.82, 1.15],
    target: [-3.95, 1.05, -1.85],
  },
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
    __day1Info?: () => { time: number; beatLabel: string; speaker: string; subtitle: string; mode: string };
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const initialParams = useRef<URLSearchParams | null>(null);
  if (!initialParams.current) {
    initialParams.current = new URLSearchParams(window.location.search);
  }

  const [mode, setMode] = useState<ViewMode>(() =>
    initialParams.current!.get('mode') === 'explore' ? 'explore' : 'film'
  );
  const [playing, setPlaying] = useState<boolean>(() => initialParams.current!.get('seek') === null);
  const [filmTime, setFilmTime] = useState<number>(() => {
    const raw = Number(initialParams.current!.get('seek'));
    return Number.isFinite(raw) && initialParams.current!.get('seek') !== null
      ? THREE.MathUtils.clamp(raw, 0, DAY1_DURATION)
      : 0;
  });

  const [seamReveal, setSeamReveal] = useState<number>(0.65);
  const [snowInvert, setSnowInvert] = useState<number>(0.85);
  const [doorOpen, setDoorOpen] = useState<number>(0.35);
  const [radioActive, setRadioActive] = useState<boolean>(true);
  const [preset, setPreset] = useState<CameraPresetKey>('workshop');
  const [controlsOpen, setControlsOpen] = useState<boolean>(true);

  // Subtle cinema caption state synced from film engine
  const [caption, setCaption] = useState<{ beatLabel: string; speaker: string; subtitle: string }>({
    beatLabel: 'Latveria — The Morning Before',
    speaker: '',
    subtitle: '',
  });

  const stateRef = useRef({
    mode,
    playing,
    filmTime,
    seamReveal,
    snowInvert,
    doorOpen,
    radioActive: radioActive ? 1 : 0,
  });

  const cameraGoalRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.workshop.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.workshop.target),
  });

  useEffect(() => {
    stateRef.current.mode = mode;
    stateRef.current.playing = playing;
    stateRef.current.seamReveal = seamReveal;
    stateRef.current.snowInvert = snowInvert;
    stateRef.current.doorOpen = doorOpen;
    stateRef.current.radioActive = radioActive ? 1 : 0;
  }, [mode, playing, seamReveal, snowInvert, doorOpen, radioActive]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h') setControlsOpen((p) => !p);
      if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
      if (e.key.toLowerCase() === 'c') {
        setMode((m) => (m === 'film' ? 'explore' : 'film'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    document.body.dataset.state = 'ready';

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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070d18');
    scene.fog = new THREE.FogExp2(DAY1_FOG_COLOR, DAY1_FOG_DENSITY);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.24;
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
      cameraGoalRef.current.active = false;
      if (stateRef.current.mode === 'film') {
        setMode('explore');
        stateRef.current.mode = 'explore';
      }
    };
    controls.addEventListener('start', onControlsStart);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const sharedGeo = createSharedGeometries();
    const tex = createDay1Textures(maxAniso);
    const sky = createDay1SkyDome();
    const world = createDay1World(maxAniso, tex);
    const props = createDay1Props(maxAniso, tex, world.anchors);
    world.lights.moonKey.castShadow = !isSoftwareGl;

    // Build grounded Day 1 characters (pre-mask Victor & Boris caretaker)
    const victor = buildVictorDay1Rig(sharedGeo);
    const boris = buildBorisDay1Rig(sharedGeo);

    scene.add(sky.mesh);
    scene.add(world.group);
    scene.add(props.group);
    scene.add(victor.root);
    scene.add(boris.root);

    // Subtle warm 2900K amber spill washing outside the arched balcony doors & window onto cold snow
    const balconySpill = new THREE.PointLight('#ffb35c', 16.0, 14, 1.8);
    balconySpill.position.set(0.0, 2.3, -5.85);
    scene.add(balconySpill);

    // Subtle upward-drifting breath vapor plume on Victor's balcony exhale
    const vaporCount = 26;
    const vaporPos = new Float32Array(vaporCount * 3);
    const vaporGeo = new THREE.BufferGeometry();
    vaporGeo.setAttribute('position', new THREE.BufferAttribute(vaporPos, 3));
    const vaporMat = new THREE.PointsMaterial({
      color: 0xdbe8f7,
      map: tex.smokePuff,
      size: 0.36,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const vaporPoints = new THREE.Points(vaporGeo, vaporMat);
    vaporPoints.name = 'victor_breath_vapor';
    scene.add(vaporPoints);

    // Track resting local transforms of real AI Studio mug & kindling props for clean detach/reattach
    const mugRestPos = props.props.mugMesh.position.clone();
    const kindlingRestPos = props.props.kindlingMesh.position.clone();
    const kindlingRestRot = props.props.kindlingMesh.rotation.clone();
    const worldTmp = new THREE.Vector3();
    const quatTmp = new THREE.Quaternion();

    // Initialize exact frame
    let lastCaptionKey = '';
    const applySceneAtTime = (t: number, dt: number, forceCam: boolean) => {
      const beat = computeDay1State(t);

      // Update characters first so mouth & hand anchors are fresh in world space
      applyVictorDay1Pose(victor, beat);
      applyBorisDay1Pose(boris, beat);
      victor.root.updateMatrixWorld(true);
      boris.root.updateMatrixWorld(true);

      // Parent-switch real mug & kindling cleanly between Boris's hands and exact world anchors
      if (!beat.kindlingPlaced) {
        boris.bundleAnchor.getWorldPosition(worldTmp);
        boris.bundleAnchor.getWorldQuaternion(quatTmp);
        props.props.kindlingMesh.position.copy(worldTmp);
        props.props.kindlingMesh.quaternion.copy(quatTmp);
        props.props.kindlingMesh.scale.setScalar(0.82);
      } else {
        props.props.kindlingMesh.position.copy(kindlingRestPos);
        props.props.kindlingMesh.rotation.copy(kindlingRestRot);
        props.props.kindlingMesh.scale.setScalar(1.0);
      }

      if (!beat.mugPlaced) {
        boris.mugHandAnchor.getWorldPosition(worldTmp);
        props.props.mugMesh.position.copy(worldTmp);
        props.props.mugMesh.rotation.set(0, boris.root.rotation.y, 0);
      } else {
        props.props.mugMesh.position.copy(mugRestPos);
        props.props.mugMesh.rotation.set(0, 0, 0);
      }

      // World state comes from timeline in Film mode or manual sliders in Explore mode
      const ws =
        stateRef.current.mode === 'film'
          ? {
              seamReveal: beat.seamReveal,
              snowInvert: beat.snowInvert,
              doorOpen: beat.doorOpen,
              radioActive: beat.radioActive,
              windFactor: beat.windFactor,
            }
          : {
              seamReveal: stateRef.current.seamReveal,
              snowInvert: stateRef.current.snowInvert,
              doorOpen: stateRef.current.doorOpen,
              radioActive: stateRef.current.radioActive,
              windFactor: THREE.MathUtils.lerp(0.55, 0.02, stateRef.current.seamReveal),
            };

      sky.update(t + 1.2, ws.seamReveal);
      world.update(t, dt, ws);
      props.update(t, dt, { ...ws, watchOpen: 0.78 });

      // Freeze bell completely after single muffled toll
      if (stateRef.current.mode === 'film' && beat.bellAlive < 0.1) {
        world.anchors.bellPivot.rotation.z *= beat.bellAlive;
      }

      // Balcony breath vapor plume drifting slowly upward from Victor's mouth
      vaporMat.opacity = beat.vaporIntensity * 0.34;
      if (beat.vaporIntensity > 0.01) {
        victor.face.mouthAnchor.getWorldPosition(worldTmp);
        for (let i = 0; i < vaporCount; i++) {
          const ph = ((t * 0.65 + i / vaporCount) % 1);
          const idx = i * 3;
          vaporPos[idx] = worldTmp.x + Math.sin(i * 1.9 + t * 1.2) * ph * 0.16;
          vaporPos[idx + 1] = worldTmp.y + ph * 0.68;
          vaporPos[idx + 2] = worldTmp.z - ph * 0.28 + Math.cos(i * 1.3 + t) * ph * 0.12;
        }
        (vaporGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }

      // Dynamic exposure grade between cold exterior and warm amber workshop
      if (Math.abs(renderer.toneMappingExposure - beat.exposure) > 0.004) {
        renderer.toneMappingExposure = beat.exposure;
      }

      // Camera: smooth film curve in Film mode, user OrbitControls in Explore mode
      if (forceCam || stateRef.current.mode === 'film') {
        camera.position.set(...beat.camPos);
        controls.target.set(...beat.camTarget);
        if (Math.abs(camera.fov - beat.camFov) > 0.05) {
          camera.fov = beat.camFov;
          camera.updateProjectionMatrix();
        }
      } else if (cameraGoalRef.current.active) {
        const g = cameraGoalRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, g.pos.x, 5.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, g.pos.y, 5.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, g.pos.z, 5.2, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, g.target.x, 5.2, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, g.target.y, 5.2, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, g.target.z, 5.2, dt);
        if (
          camera.position.distanceToSquared(g.pos) < 0.002 &&
          controls.target.distanceToSquared(g.target) < 0.002
        ) {
          camera.position.copy(g.pos);
          controls.target.copy(g.target);
          g.active = false;
        }
      }

      controls.update();

      const cKey = `${beat.beatLabel}|${beat.speaker}|${beat.subtitle}`;
      if (cKey !== lastCaptionKey) {
        lastCaptionKey = cKey;
        setCaption({ beatLabel: beat.beatLabel, speaker: beat.speaker, subtitle: beat.subtitle });
      }
      return beat;
    };

    // Initial synchronous draw & deterministic seek hook for inspection
    applySceneAtTime(stateRef.current.filmTime, 0.016, true);
    if (!isSoftwareGl) renderer.compile(scene, camera);

    window.__day1Seek = (sec: number) => {
      const clamped = THREE.MathUtils.clamp(sec, 0, DAY1_DURATION);
      stateRef.current.filmTime = clamped;
      stateRef.current.playing = false;
      stateRef.current.mode = 'film';
      setPlaying(false);
      setMode('film');
      setFilmTime(clamped);
      // Warm up door damping so seeking lands directly on exact door angle
      for (let k = 0; k < 24; k++) applySceneAtTime(clamped, 0.08, true);
      renderer.render(scene, camera);
    };

    window.__day1Info = () => {
      const beat = computeDay1State(stateRef.current.filmTime);
      return {
        time: beat.time,
        beatLabel: beat.beatLabel,
        speaker: beat.speaker,
        subtitle: beat.subtitle,
        mode: stateRef.current.mode,
      };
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

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick(now: number) {
      if (disposed) return;
      const dt = lastNow === null ? 0.016 : Math.min(Math.max((now - lastNow) / 1000, 0), 0.05);
      lastNow = now;

      if (stateRef.current.playing) {
        let next = stateRef.current.filmTime + dt;
        if (next > DAY1_DURATION) next = DAY1_DURATION;
        stateRef.current.filmTime = next;
        if (next >= DAY1_DURATION) {
          stateRef.current.playing = false;
          setPlaying(false);
        }
        if (now - lastUiSync > 120) {
          lastUiSync = now;
          setFilmTime(next);
        }
      }

      applySceneAtTime(stateRef.current.filmTime, dt, false);
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(() => tick(performance.now()));
      else frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      delete window.__day1Seek;
      delete window.__day1Info;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      vaporGeo.dispose();
      vaporMat.dispose();
      victor.dispose();
      boris.dispose();
      props.dispose();
      world.dispose();
      sky.dispose();
      tex.dispose();
      sharedGeo.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPreset = (key: CameraPresetKey) => {
    setMode('explore');
    stateRef.current.mode = 'explore';
    setPreset(key);
    const p = CAMERA_PRESETS[key];
    cameraGoalRef.current.pos.set(...p.pos);
    cameraGoalRef.current.target.set(...p.target);
    cameraGoalRef.current.active = true;
  };

  const handleScrub = (val: number) => {
    stateRef.current.filmTime = val;
    setFilmTime(val);
    setMode('film');
    stateRef.current.mode = 'film';
  };

  const handleRestart = () => {
    stateRef.current.filmTime = 0;
    stateRef.current.mode = 'film';
    stateRef.current.playing = true;
    setFilmTime(0);
    setMode('film');
    setPlaying(true);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#070d18]">
      <div
        ref={mountRef}
        data-testid="day1-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {/* Subtle Cinema Vignette & Anamorphic Widescreen Framing (zero WebGL / backdrop-filter overhead) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5]"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 58%, rgba(4, 7, 13, 0.56) 100%)',
        }}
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

      {/* Minimal Top-Left Cinema Plate */}
      <header className="pointer-events-none fixed left-6 top-[6.8vh] z-10 flex flex-col gap-0.5 transition-all duration-500">
        <span className="font-display text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-300/75">
          Day 1 · {caption.beatLabel}
        </span>
        <h1 className="font-display text-lg font-bold tracking-[0.06em] text-slate-100">
          Latveria: The Morning Before
        </h1>
      </header>

      {/* Prestige-Cinema Subtitles */}
      {caption.subtitle && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-36 left-1/2 z-10 w-[min(780px,90vw)] -translate-x-1/2 text-center"
        >
          {caption.speaker && (
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-amber-200/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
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

        <section
          aria-label="Day 1 Director Controls"
          className="w-full rounded-lg border border-slate-500/35 bg-[#070d18]/92 px-4 py-2.5 text-slate-100 shadow-2xl"
        >
          {/* Film Timeline Bar */}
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
              onClick={handleRestart}
              aria-label="Restart Day 1"
              className="flex h-7 w-7 items-center justify-center rounded border border-slate-600/40 bg-slate-800/60 text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={DAY1_DURATION}
              step={0.05}
              value={filmTime}
              onChange={(e) => handleScrub(Number(e.target.value))}
              aria-label="Day 1 Timeline"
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

          {/* Explore Presets & Environment Overrides */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Camera Presets" className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => {
                const active = mode === 'explore' && preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPreset(key)}
                    aria-pressed={active}
                    className={`rounded border px-2 py-0.5 text-[11px] font-medium tracking-wide transition-colors ${
                      active
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border-slate-600/40 bg-slate-800/60 text-slate-300 hover:border-slate-400/60 hover:text-white'
                    }`}
                  >
                    {CAMERA_PRESETS[key].label}
                  </button>
                );
              })}
            </nav>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span>Seam</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={seamReveal}
                  onChange={(e) => {
                    setMode('explore');
                    setSeamReveal(Number(e.target.value));
                  }}
                  aria-label="Seam Reveal"
                  className="h-1.5 w-20 cursor-pointer accent-slate-200"
                />
              </label>

              <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span>Snow</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={snowInvert}
                  onChange={(e) => {
                    setMode('explore');
                    setSnowInvert(Number(e.target.value));
                  }}
                  aria-label="Snow Inversion"
                  className="h-1.5 w-20 cursor-pointer accent-sky-300"
                />
              </label>

              <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span>Doors</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={doorOpen}
                  onChange={(e) => {
                    setMode('explore');
                    setDoorOpen(Number(e.target.value));
                  }}
                  aria-label="Balcony Doors"
                  className="h-1.5 w-20 cursor-pointer accent-amber-400"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setMode('explore');
                  setRadioActive((prev) => !prev);
                }}
                aria-pressed={radioActive}
                className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  radioActive
                    ? 'border-amber-500/70 bg-amber-600/20 text-amber-200'
                    : 'border-slate-600/40 bg-slate-800/60 text-slate-400'
                }`}
              >
                <Radio className="h-3 w-3" />
                Radio
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
