import * as THREE from 'three';

export interface Day1SkyDome {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  update: (t: number, seamReveal?: number) => void;
  dispose: () => void;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position / max(length(position), 1e-5);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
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
      p = p * 2.03 + vec2(17.1, 11.7);
      a *= 0.5;
    }
    return v;
  }

  // Monochrome distant inverted city skyline hanging upside down directly above the seam
  float invertedCityMask(float sx, float distAbove) {
    if (distAbove <= 0.0 || distAbove > 0.24) return 0.0;

    float colW = floor(sx * 44.0);
    float colM = floor(sx * 24.0 + 7.3);
    float colS = floor(sx * 82.0 + 19.1);

    float hWide = hash12(vec2(colM, 3.1));
    float hMid  = hash12(vec2(colW, 9.7));
    float hSpire = hash12(vec2(colS, 21.4));

    float blockH = 0.018 + 0.068 * hWide * step(0.28, hWide);
    blockH = max(blockH, 0.025 + 0.095 * hMid * step(0.36, hMid));
    float spireH = (0.04 + 0.14 * hSpire) * step(0.84, hSpire);
    float localF = fract(sx * 82.0 + 19.1);
    float spireShape = step(abs(localF - 0.5), mix(0.28, 0.04, clamp(distAbove / max(spireH, 1e-4), 0.0, 1.0)));

    float solid = max(step(distAbove, blockH), step(distAbove, spireH) * spireShape);
    // Faint vertical fade as the ghost city dissolves into upper clouds
    float fade = smoothstep(0.22, 0.01, distAbove);
    return solid * fade;
  }

  void main() {
    vec3 dir = vDir / max(length(vDir), 1e-5);
    float elev = clamp(dir.y, -1.0, 1.0);

    // Pre-dawn slate-navy zenith (#070d18) to pale-blue horizon (#243852)
    float hFactor = pow(max(1.0 - clamp(elev, 0.0, 1.0), 1e-4), 2.35);
    vec3 col = mix(uZenithColor, uHorizonColor, hFactor);

    // Subtle below-horizon slate falloff so valley haze blends cleanly
    if (elev < 0.0) {
      col = mix(uHorizonColor, vec3(0.055, 0.090, 0.149), smoothstep(0.0, -0.35, elev));
    }

    // Drifting pale pre-dawn overcast cloud strata
    vec2 cloudUv = dir.xz / max(abs(elev) + 0.24, 0.24);
    float clouds = fbm(cloudUv * 2.1 + vec2(uTime * 0.008, -uTime * 0.004));
    float cloudBand = smoothstep(-0.02, 0.14, elev) * smoothstep(0.85, 0.18, elev);
    vec3 cloudTint = mix(vec3(0.11, 0.16, 0.24), vec3(0.20, 0.29, 0.42), hFactor);
    col = mix(col, cloudTint, smoothstep(0.36, 0.78, clouds) * cloudBand * 0.48);

    // Crisp distant stars in upper slate-navy sky (faded by clouds and horizon)
    vec2 starCell = floor((dir.xz / max(0.18, abs(elev))) * 58.0);
    float starRnd = hash12(starCell);
    float starMask = step(0.9962, starRnd) * smoothstep(0.14, 0.48, elev);
    float twinkle = 0.65 + 0.35 * sin(uTime * 1.4 + starRnd * 91.0);
    col += vec3(0.76, 0.85, 0.96) * starMask * twinkle * (1.0 - smoothstep(0.45, 0.72, clouds));

    // Hairline horizontal/diagonal sky seam facing north (dir.z < 0)
    float reveal = clamp(uSeamReveal, 0.0, 1.0);
    float northMask = smoothstep(0.05, -0.30, dir.z);
    if (reveal > 0.001 && northMask > 0.001) {
      // Gently angled razor hairline across the north horizon sky above Castle Doom
      float seamJitter = (fbm(vec2(dir.x * 16.0, 2.7)) - 0.5) * 0.0028;
      float seamY = 0.115 + dir.x * 0.042 + seamJitter;
      float dSigned = dir.y - seamY;
      float dAbs = abs(dSigned);

      // Horizontal taper toward far east/west periphery so it parts the sky cleanly
      float spanMask = smoothstep(0.95, 0.16, abs(dir.x)) * northMask;
      float seamActive = reveal * spanMask;

      // Faint monochrome inverted distant city skyline hanging upside down directly ABOVE the seam
      if (dSigned > 0.0) {
        float cityMask = invertedCityMask(dir.x + 0.12, dSigned);
        // Restrained ghost slate-blue silhouette + soft cold mist veil
        vec3 ghostCol = mix(vec3(0.035, 0.058, 0.095), vec3(0.14, 0.21, 0.31), smoothstep(0.0, 0.12, dSigned));
        float mistBand = smoothstep(0.16, 0.0, dSigned) * 0.22;
        col = mix(col, col + vec3(0.07, 0.10, 0.15) * mistBand, seamActive);
        col = mix(col, ghostCol, cityMask * seamActive * 0.72);
      }

      // Ultra-subtle cold-white refraction edge hugging the pitch-black tear (zero neon green!)
      float refractThickness = mix(0.004, 0.013, reveal);
      float refractEdge = smoothstep(refractThickness, 0.0016, dAbs) * smoothstep(0.0005, 0.0022, dAbs);
      float edgeFlicker = 0.90 + 0.10 * sin(dir.x * 48.0 + uTime * 0.9);
      col += vec3(0.72, 0.82, 0.94) * refractEdge * seamActive * 0.52 * edgeFlicker;

      // Razor-thin pitch-black hairline tear parting the pre-dawn clouds
      float coreHalfWidth = mix(0.0006, 0.0038, reveal);
      float seamCore = smoothstep(coreHalfWidth, coreHalfWidth * 0.22, dAbs);
      col = mix(col, vec3(0.002, 0.003, 0.006), seamCore * seamActive);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createDay1SkyDome(): Day1SkyDome {
  const geo = new THREE.SphereGeometry(220, 48, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeamReveal: { value: 0.45 },
      uZenithColor: { value: new THREE.Color('#070d18') },
      uHorizonColor: { value: new THREE.Color('#243852') },
    },
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'day1_sky_dome';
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
