import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createDay1Props } from './arena/day1Props';
import { createDay1SkyDome } from './arena/day1Sky';
import { createDay1Textures } from './arena/day1Textures';
import {
  DAY1_FOG_COLOR,
  DAY1_FOG_DENSITY,
  createDay1World,
} from './arena/day1World';
import { ChevronDown, ChevronUp, Radio } from 'lucide-react';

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
    target: [0.55, 1.88, -5.8],
  },
  balcony: {
    label: 'Balcony',
    pos: [1.8, 2.55, -6.4],
    target: [-1.8, 3.8, -48.0],
  },
  workbench: {
    label: 'Workbench',
    pos: [2.75, 1.92, -1.95],
    target: [3.08, 1.15, -3.95],
  },
  hearth: {
    label: 'Mask & Hearth',
    pos: [-0.1, 1.82, 0.85],
    target: [-4.45, 1.05, -1.85],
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

function readNumParam(params: URLSearchParams, key: string, fallback: number): number {
  const raw = params.get(key);
  if (raw === null) return fallback;
  const val = Number(raw);
  return Number.isFinite(val) ? THREE.MathUtils.clamp(val, 0, 1) : fallback;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const initialParams = useRef<URLSearchParams | null>(null);
  if (!initialParams.current) {
    initialParams.current = new URLSearchParams(window.location.search);
  }

  const [seamReveal, setSeamReveal] = useState<number>(() =>
    readNumParam(initialParams.current!, 'seam', 0.65)
  );
  const [snowInvert, setSnowInvert] = useState<number>(() =>
    readNumParam(initialParams.current!, 'snow', 0.85)
  );
  const [doorOpen, setDoorOpen] = useState<number>(() =>
    readNumParam(initialParams.current!, 'door', 0.35)
  );
  const [radioActive, setRadioActive] = useState<boolean>(() => {
    const raw = initialParams.current!.get('radio');
    return raw === null ? true : raw !== '0' && raw !== 'false';
  });
  const [preset, setPreset] = useState<CameraPresetKey>(() => {
    const p = initialParams.current!.get('preset') as CameraPresetKey | null;
    return p && p in CAMERA_PRESETS ? p : 'workshop';
  });
  const [controlsOpen, setControlsOpen] = useState<boolean>(true);

  const sceneStateRef = useRef({
    seamReveal,
    snowInvert,
    doorOpen,
    radioActive: radioActive ? 1 : 0,
    windFactor: 0.08,
    watchOpen: 0.85,
  });

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS[preset].pos),
    target: new THREE.Vector3(...CAMERA_PRESETS[preset].target),
  });

  useEffect(() => {
    sceneStateRef.current.seamReveal = seamReveal;
    sceneStateRef.current.snowInvert = snowInvert;
    sceneStateRef.current.doorOpen = doorOpen;
    sceneStateRef.current.radioActive = radioActive ? 1 : 0;
    // Wind dies gently as the sky seam widens
    sceneStateRef.current.windFactor = THREE.MathUtils.lerp(0.55, 0.02, seamReveal);

    document.body.dataset.seam = seamReveal.toFixed(2);
    document.body.dataset.snow = snowInvert.toFixed(2);
    document.body.dataset.door = doorOpen.toFixed(2);
    document.body.dataset.radio = radioActive ? 'on' : 'off';
  }, [seamReveal, snowInvert, doorOpen, radioActive]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h') {
        setControlsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    document.body.dataset.state = 'playing';

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070d18');
    scene.fog = new THREE.FogExp2(DAY1_FOG_COLOR, DAY1_FOG_DENSITY);

    // Procedural RoomEnvironment reflections kept subtle so pre-dawn shadows stay deep
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.22;
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 360);
    const initialCam = CAMERA_PRESETS[preset];
    camera.position.set(...initialCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxDistance = 42;
    controls.minDistance = 0.7;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();

    const onControlsStart = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener('start', onControlsStart);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const tex = createDay1Textures(maxAniso);
    const sky = createDay1SkyDome();
    const world = createDay1World(maxAniso, tex);
    const props = createDay1Props(maxAniso, tex, world.anchors);

    // Only cast directional moonlight shadow on real GPUs
    world.lights.moonKey.castShadow = !isSoftwareGl;

    scene.add(sky.mesh);
    scene.add(world.group);
    scene.add(props.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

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
    let lastTime = performance.now();
    let elapsed = 0;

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
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick(now?: number) {
      if (disposed) return;
      const tNow = now ?? performance.now();
      const dt = Math.min(Math.max((tNow - lastTime) / 1000, 0.001), 0.1);
      lastTime = tNow;
      elapsed += dt;

      const s = sceneStateRef.current;
      sky.update(elapsed, s.seamReveal);
      world.update(elapsed, dt, s);
      props.update(elapsed, dt, s);

      if (cameraGoalRef.current.active) {
        const g = cameraGoalRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, g.pos.x, 5.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, g.pos.y, 5.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, g.pos.z, 5.2, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, g.target.x, 5.2, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, g.target.y, 5.2, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, g.target.z, 5.2, dt);
        if (
          camera.position.distanceToSquared(g.pos) < 0.0015 &&
          controls.target.distanceToSquared(g.target) < 0.0015
        ) {
          camera.position.copy(g.pos);
          controls.target.copy(g.target);
          g.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => tick());
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick(performance.now());

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      props.dispose();
      world.dispose();
      sky.dispose();
      tex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Mount WebGL renderer once; state changes stream through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPreset = (key: CameraPresetKey) => {
    setPreset(key);
    const p = CAMERA_PRESETS[key];
    cameraGoalRef.current.pos.set(...p.pos);
    cameraGoalRef.current.target.set(...p.target);
    cameraGoalRef.current.active = true;
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#070d18]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="day1-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {/* Minimal Top-Left Cinema Title Plate */}
      <header className="pointer-events-none fixed left-5 top-4 z-10 flex flex-col gap-0.5">
        <span className="font-display text-xs font-semibold uppercase tracking-[0.26em] text-slate-300/80">
          Day 1 · 04:18
        </span>
        <h1 className="font-display text-lg font-bold tracking-[0.06em] text-slate-100">
          Latveria: The Morning Before
        </h1>
      </header>

      {/* Collapsible Bottom Control Dock (no backdrop-filter over WebGL) */}
      <div
        className="fixed bottom-5 left-1/2 z-20 flex w-[min(920px,94vw)] flex-col items-center transition-transform duration-300"
        style={{ transform: controlsOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 32px))' }}
      >
        <button
          type="button"
          onClick={() => setControlsOpen((prev) => !prev)}
          aria-expanded={controlsOpen}
          className="mb-1 flex items-center gap-1.5 rounded-t-md border border-b-0 border-slate-500/35 bg-[#09111f]/90 px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-200 hover:bg-[#101c31]"
        >
          {controlsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {controlsOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        <section
          aria-label="Scene Controls"
          className="w-full rounded-lg border border-slate-500/35 bg-[#070d18]/92 px-4 py-3 text-slate-100 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Camera Framing Presets */}
            <nav aria-label="Camera Presets" className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => {
                const active = preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPreset(key)}
                    aria-pressed={active}
                    className={`rounded border px-2.5 py-1 text-xs font-medium tracking-wide transition-colors ${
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

            {/* Primary Cinema State Sliders */}
            <div className="flex flex-1 flex-wrap items-center justify-end gap-4">
              <label className="flex items-center gap-2 text-xs text-slate-200">
                <span className="whitespace-nowrap uppercase tracking-wider text-slate-300">
                  Seam
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={seamReveal}
                  onChange={(e) => setSeamReveal(Number(e.target.value))}
                  aria-label="Seam Reveal"
                  className="h-1.5 w-24 cursor-pointer accent-slate-200"
                />
                <span className="w-8 text-right font-mono text-[11px] text-slate-400">
                  {Math.round(seamReveal * 100)}%
                </span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-200">
                <span className="whitespace-nowrap uppercase tracking-wider text-slate-300">
                  Snow Lift
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={snowInvert}
                  onChange={(e) => setSnowInvert(Number(e.target.value))}
                  aria-label="Snow Inversion"
                  className="h-1.5 w-24 cursor-pointer accent-sky-300"
                />
                <span className="w-8 text-right font-mono text-[11px] text-slate-400">
                  {Math.round(snowInvert * 100)}%
                </span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-200">
                <span className="whitespace-nowrap uppercase tracking-wider text-slate-300">
                  Doors
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={doorOpen}
                  onChange={(e) => setDoorOpen(Number(e.target.value))}
                  aria-label="Balcony Doors"
                  className="h-1.5 w-24 cursor-pointer accent-amber-400"
                />
                <span className="w-8 text-right font-mono text-[11px] text-slate-400">
                  {Math.round(doorOpen * 100)}%
                </span>
              </label>

              <button
                type="button"
                onClick={() => setRadioActive((prev) => !prev)}
                aria-pressed={radioActive}
                aria-label="Toggle Shortwave Radio"
                className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium tracking-wide transition-colors ${
                  radioActive
                    ? 'border-amber-500/70 bg-amber-600/20 text-amber-200'
                    : 'border-slate-600/40 bg-slate-800/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                Radio {radioActive ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
