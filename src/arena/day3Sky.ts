import * as THREE from 'three';

export interface Day3SkyDome {
  mesh: THREE.Mesh;
  update: (t: number, modeBlend: number) => void;
  dispose: () => void;
}

const VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = position;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

// Windows ANGLE-safe GLSL: ZERO unguarded normalize(), every pow() wraps first arg in max(..., 1e-4)
const FRAG = /* glsl */ `
uniform float uTime;
uniform float uModeBlend;
varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  float dirLen = max(length(vWorldDir), 1e-5);
  vec3 d = vWorldDir / dirLen;
  float h = clamp(d.y, -0.25, 1.0);
  float up = clamp(d.y, 0.0, 1.0);
  float az = atan(d.z, d.x);

  // -------------------------------------------------------------------------
  // MODE 0: YGGDRASIL CATHEDRAL MIST (deep indigo-slate + restrained amber/emerald)
  // -------------------------------------------------------------------------
  vec3 yggZenith = vec3(0.032, 0.048, 0.088);   // deep ancient indigo-slate
  vec3 yggMid    = vec3(0.068, 0.118, 0.128);   // quiet muted slate-emerald hint
  vec3 yggHoriz  = vec3(0.205, 0.162, 0.105);   // tired warm cathedral amber haze

  float hMix1 = pow(max(up, 1e-4), 0.55);
  float hMix2 = pow(max(up, 1e-4), 1.45);
  vec3 yggSky = mix(yggHoriz, yggMid, hMix1);
  yggSky = mix(yggSky, yggZenith, hMix2);

  // Towering distant gnarled root silhouettes fading into mist around the circumference
  float trunkWave = sin(az * 7.0 + sin(up * 5.0 + 0.6) * 0.45)
                  + 0.5 * sin(az * 13.0 - up * 3.2)
                  + 0.35 * sin(az * 21.0 + 1.4);
  float rootHeight = 0.24 + 0.18 * clamp(trunkWave * 0.5 + 0.5, 0.0, 1.0);
  float rootSil = smoothstep(rootHeight + 0.06, rootHeight - 0.04, up)
                * smoothstep(-0.18, -0.02, h);
  vec3 rootColor = vec3(0.038, 0.034, 0.032);
  yggSky = mix(yggSky, rootColor, rootSil * 0.72);

  // Subtle pulsing cathedral amber lantern mist ribbons
  float mistBand = noise2(vec2(az * 2.4 + uTime * 0.015, up * 6.0 - uTime * 0.008));
  float mistMask = exp(-pow(max(abs(up - 0.12) * 4.5, 1e-4), 1.6));
  float breath = 0.85 + 0.15 * sin(uTime * 0.42 + az * 1.5);
  yggSky += vec3(0.22, 0.16, 0.085) * mistBand * mistMask * breath * 0.45;

  // Faint overhead golden filament aurora shimmer (zero blinding neon green!)
  float rib = exp(-pow(max(abs(sin(az * 3.0 + up * 4.2 + uTime * 0.05)), 1e-4), 2.2) * 5.0);
  yggSky += vec3(0.16, 0.13, 0.075) * rib * smoothstep(0.15, 0.72, up) * 0.24;

  // -------------------------------------------------------------------------
  // MODE 1: STEVE'S RURAL PORCH — DUSK (twilight cobalt + warm amber horizon + stars)
  // -------------------------------------------------------------------------
  vec3 porchZenith = vec3(0.048, 0.095, 0.205); // peaceful deep winter indigo
  vec3 porchMid    = vec3(0.165, 0.285, 0.455); // soft dusk cobalt blue
  vec3 porchHoriz  = vec3(0.72, 0.50, 0.31);    // quiet warm twilight amber band

  float pBand1 = pow(max(up, 1e-4), 0.38);
  float pBand2 = pow(max(up, 1e-4), 1.35);
  vec3 porchSky = mix(porchHoriz, porchMid, pBand1);
  porchSky = mix(porchSky, porchZenith, pBand2);

  // Subtle low winter dusk cloud wisps
  float wisp = noise2(vec2(az * 3.2 + uTime * 0.008, up * 11.0));
  float wispMask = exp(-pow(max(abs(up - 0.14) * 5.2, 1e-4), 1.4));
  porchSky += vec3(0.18, 0.12, 0.08) * (wisp - 0.35) * wispMask * 0.45;

  // Gentle crisp winter horizon stars above twilight band
  vec2 starGrid = vec2(az * 24.0, up * 46.0);
  vec2 sCell = floor(starGrid);
  vec2 sF = fract(starGrid) - 0.5;
  float sRand = hash21(sCell);
  if (sRand > 0.94) {
    float sDist = length(sF);
    float twinkle = 0.75 + 0.25 * sin(uTime * (1.2 + sRand * 2.5) + sRand * 40.0);
    float star = smoothstep(0.14, 0.02, sDist) * twinkle;
    float starFade = smoothstep(0.08, 0.34, up);
    porchSky += vec3(0.92, 0.95, 1.0) * star * starFade * 0.85;
  }

  // Slight cooling darken beneath horizon for grounded snow reflection
  float below = smoothstep(0.02, -0.2, h);
  porchSky = mix(porchSky, vec3(0.11, 0.15, 0.22), below * 0.78);

  vec3 col = mix(yggSky, porchSky, clamp(uModeBlend, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createDay3SkyDome(): Day3SkyDome {
  const geo = new THREE.SphereGeometry(165, 40, 28);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uModeBlend: { value: 0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'day3_sky_dome';
  mesh.renderOrder = -10;

  return {
    mesh,
    update: (t: number, modeBlend: number) => {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uModeBlend.value = THREE.MathUtils.clamp(modeBlend, 0, 1);
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
