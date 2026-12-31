import * as THREE from 'three';

export interface Day2SkyDome {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  update: (t: number, seamReveal?: number) => void;
  dispose: () => void;
}

const DAY2_SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position / max(length(position), 1e-5);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DAY2_SKY_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform float uTime;
  uniform float uSeamReveal;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;

  varying vec3 vDir;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = p * 2.04 + vec2(13.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = vDir / max(length(vDir), 1e-5);
    float elev = clamp(dir.y, -1.0, 1.0);

    // Crisp optimistic retro-blue midday sky (#4f8ec9 zenith -> #c8e2f6 horizon)
    float hFactor = pow(max(1.0 - clamp(elev, 0.0, 1.0), 1e-4), 1.85);
    vec3 col = mix(uZenithColor, uHorizonColor, hFactor);

    // Soft pale sunlit haze below horizon so skyline base dissolves warmly
    if (elev < 0.0) {
      col = mix(uHorizonColor, vec3(0.68, 0.79, 0.89), smoothstep(0.0, -0.35, elev));
    }

    // Subtle soft sunlit cirrus wisps drifting lazily across the bright blue sky
    vec2 cloudUv = dir.xz / max(abs(elev) + 0.28, 0.28);
    float cirrusA = fbm(cloudUv * vec2(1.8, 3.1) + vec2(uTime * 0.005, -uTime * 0.002));
    float cirrusB = fbm(cloudUv * vec2(3.4, 2.2) - vec2(uTime * 0.003, 0.0));
    float cloudDensity = smoothstep(0.42, 0.82, cirrusA * 0.65 + cirrusB * 0.45);
    float cloudBand = smoothstep(0.01, 0.16, elev) * smoothstep(0.92, 0.22, elev);
    col = mix(col, vec3(0.95, 0.97, 1.0), cloudDensity * cloudBand * 0.52);

    // Warm subtle solar glow tucked high northwest (off-axis daylight source)
    vec3 sunDir = vec3(-0.34, 0.56, -0.75);
    sunDir = sunDir / max(length(sunDir), 1e-5);
    float sunDot = clamp(dot(dir, sunDir), 0.0, 1.0);
    col += vec3(1.0, 0.94, 0.82) * pow(max(sunDot, 1e-4), 38.0) * 0.24;
    col += vec3(1.0, 0.95, 0.86) * pow(max(sunDot, 1e-4), 6.0) * 0.08;

    // Quiet chilling contrast: razor-thin pitch-black hairline tear slicing pale clouds as seamReveal ramps 0->1
    // ZERO neon green, ZERO storm clouds
    float reveal = clamp(uSeamReveal, 0.0, 1.0);
    float northMask = smoothstep(0.08, -0.28, dir.z);
    if (reveal > 0.001 && northMask > 0.001) {
      float jitter = (fbm(vec2(dir.x * 18.0, 4.1)) - 0.5) * 0.0024;
      float seamY = 0.20 + dir.x * 0.055 + jitter;
      float dAbs = abs(dir.y - seamY);
      float spanMask = smoothstep(0.86, 0.16, abs(dir.x)) * northMask;
      float seamActive = reveal * spanMask;

      // Ultra-subtle cold-white refraction sliver bordering the hairline cut
      float refract = smoothstep(0.0055, 0.0016, dAbs) * smoothstep(0.0005, 0.0018, dAbs);
      col += vec3(0.92, 0.95, 0.99) * refract * seamActive * 0.26;

      // Barely-there razor-thin pitch-black tear
      float halfW = mix(0.00035, 0.0024, reveal);
      float core = smoothstep(halfW, halfW * 0.25, dAbs);
      col = mix(col, vec3(0.004, 0.006, 0.010), core * seamActive);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createDay2SkyDome(): Day2SkyDome {
  const geo = new THREE.SphereGeometry(240, 48, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeamReveal: { value: 0 },
      uZenithColor: { value: new THREE.Color('#4f8ec9') },
      uHorizonColor: { value: new THREE.Color('#c8e2f6') },
    },
    vertexShader: DAY2_SKY_VERTEX_SHADER,
    fragmentShader: DAY2_SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'day2_sky_dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return {
    mesh,
    update: (t: number, seamReveal = 0) => {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uSeamReveal.value = THREE.MathUtils.clamp(seamReveal, 0, 1);
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
