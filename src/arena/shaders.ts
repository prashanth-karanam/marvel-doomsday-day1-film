import * as THREE from 'three';

export const VFX_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const VFX_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform float uTime;
  uniform float uAlpha;
  uniform float uMode;
  uniform vec3 uColA;
  uniform vec3 uColB;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  float hexDist(vec2 p) {
    p = abs(p);
    return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
  }

  void main() {
    vec3 n = length(vWorldNormal) > 0.0001 ? normalize(vWorldNormal) : vec3(0.0, 1.0, 0.0);
    vec3 dv = cameraPosition - vWorldPos;
    vec3 v = length(dv) > 0.0001 ? normalize(dv) : vec3(0.0, 0.0, 1.0);
    float fres = pow(clamp(1.0 - abs(dot(n, v)), 0.0001, 1.0), 2.2);

    // Mode 0: Swirling FBM Plasma / Fire / Energy Spear
    if (uMode < 0.5) {
      float e = clamp(
        fbm(vUv * 5.0 + vec2(uTime * 2.5, -uTime * 3.8)) * 0.65 +
        fbm(vUv * 9.0 - vec2(uTime * 1.9, uTime * 4.4)) * 0.65,
        0.0, 1.0
      );
      vec3 col = mix(uColB, uColA, smoothstep(0.28, 0.84, e + fres * 0.45));
      gl_FragColor = vec4(col * (1.3 + e * 1.15), (0.28 + 0.72 * e + fres * 0.45) * uAlpha);
      return;
    }

    // Mode 1: Geodesic Hex Fresnel Shield Dome
    if (uMode < 1.5) {
      vec2 hp = vLocalPos.xz * 2.4 + vec2(0.0, vLocalPos.y * 2.0);
      vec2 r = vec2(1.0, 1.73205);
      vec2 h = r * 0.5;
      vec2 a = mod(hp, r) - h;
      vec2 b = mod(hp - h, r) - h;
      float hd = hexDist(length(a) < length(b) ? a : b);
      float edge = smoothstep(0.41, 0.49, hd);
      float scan = smoothstep(0.76, 1.0, sin(vLocalPos.y * 7.0 - uTime * 8.0));
      float seam = edge * (0.5 + 0.85 * scan) + fres * 0.78;
      vec3 col = mix(uColB, uColA, clamp(edge + scan * 0.5 + fres * 0.4, 0.0, 1.0));
      gl_FragColor = vec4(col * 1.5, clamp(seam, 0.05, 1.0) * uAlpha);
      return;
    }

    // Mode 2: Rotating Rune / Quantum / Tech Ground Sigil
    if (uMode < 2.5) {
      vec2 p = vUv * 2.0 - 1.0;
      float d = length(p);
      if (d > 1.0) discard;
      float ang = atan(p.y, p.x);
      float r1 = smoothstep(0.028, 0.0, abs(d - 0.92));
      float r2 = smoothstep(0.024, 0.0, abs(d - 0.74));
      float r3 = smoothstep(0.020, 0.0, abs(d - 0.46));
      float star = smoothstep(0.030, 0.0, abs(d - (0.58 + 0.16 * cos(ang * 6.0 + uTime * 2.0))));
      float tick = smoothstep(0.84, 0.98, cos(ang * 24.0 - uTime * 1.3)) * smoothstep(0.05, 0.0, abs(d - 0.83));
      float glyph = smoothstep(0.60, 0.95, sin(ang * 12.0 + uTime * 2.2) * cos(d * 28.0)) * smoothstep(0.08, 0.0, abs(d - 0.60));
      float e = clamp(r1 + r2 + r3 + star + tick + glyph * 0.75 + (1.0 - d) * 0.14, 0.0, 1.0);
      vec3 col = mix(uColB, uColA, e) * (1.2 + fbm(p * 4.5 + uTime * 0.9) * 0.65);
      gl_FragColor = vec4(col, e * uAlpha);
      return;
    }

    // Mode 3: Curved Slash / Claw / Optic Ribbon
    if (uMode < 3.5) {
      float edge = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
      float tail = smoothstep(0.0, 0.24, vUv.x) * smoothstep(1.0, 0.14, vUv.x);
      float streak = fbm(vec2(vUv.x * 11.0 - uTime * 12.0, vUv.y * 4.5));
      float coreLine = smoothstep(0.28, 0.0, abs(vUv.y - 0.68));
      vec3 col = mix(uColB, uColA, clamp(smoothstep(0.2, 0.85, vUv.y + streak * 0.35) + coreLine * 0.5, 0.0, 1.0));
      gl_FragColor = vec4(col * 2.0, edge * tail * (0.45 + 0.95 * streak + coreLine * 0.5) * uAlpha);
      return;
    }

    // Mode 4: Shockwave Ripple Ring
    if (uMode < 4.5) {
      vec2 p = vUv * 2.0 - 1.0;
      float d = length(p);
      float ring = smoothstep(0.20, 0.0, abs(d - 0.78));
      float inner = smoothstep(0.08, 0.0, abs(d - 0.55)) * 0.45;
      float n2 = fbm(p * 6.5 - vec2(uTime * 3.5));
      vec3 col = mix(uColB, uColA, clamp(ring * 0.85 + n2 * 0.35, 0.0, 1.0));
      gl_FragColor = vec4(col * 1.75, (ring + inner) * (0.55 + 0.65 * n2) * uAlpha);
      return;
    }

    // Mode 5: Solid Glow Core / Ring / Beam
    if (uMode < 5.5) {
      float pulse = 0.90 + 0.10 * sin(uTime * 14.0);
      gl_FragColor = vec4(mix(uColB, uColA, 0.42) * (1.45 * pulse), uAlpha);
      return;
    }

    // Mode 6: Twisting Vortex Tornado / Pillar / Fire Column
    if (uMode < 6.5) {
      float tw = vUv.x * 6.0 + vUv.y * 10.0 - uTime * 10.0;
      float n2 = fbm(vec2(tw, vUv.y * 5.2 - uTime * 5.6));
      float fadeY = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
      vec3 col = mix(uColB, uColA, smoothstep(0.24, 0.82, n2));
      gl_FragColor = vec4(col * 1.65, (n2 * 0.78 + fres * 0.45) * fadeY * uAlpha);
      return;
    }

    // Mode 7: Transparent-Center Fresnel Blast Shell (hero stays 100% visible!)
    if (uMode < 7.5) {
      float e = fbm(vUv * 8.0 + vec2(uTime * 3.2, -uTime * 2.2));
      float rim = pow(clamp(fres, 0.0001, 1.0), 1.55);
      vec3 col = mix(uColB, uColA, clamp(rim + e * 0.35, 0.0, 1.0));
      gl_FragColor = vec4(col * 1.85, (rim * 0.92 + e * 0.09) * uAlpha);
      return;
    }

    // Mode 8: Dark Void Singularity Core with burning corona rim
    if (uMode < 8.5) {
      float corona = pow(clamp(fres, 0.0001, 1.0), 1.75);
      vec3 c = mix(vec3(0.01, 0.015, 0.02), uColA * 2.2, smoothstep(0.26, 0.92, corona));
      gl_FragColor = vec4(c, uAlpha);
      return;
    }

    // Mode 9: Rainbow Bifrost Prism Beam!
    float bands = sin(vUv.x * 18.849 + uTime * 5.0) * 0.5 + 0.5;
    vec3 rainbow = 0.55 + 0.45 * cos(6.28318 * (vUv.x * 1.4 - uTime * 0.35 + vec3(0.0, 0.33, 0.67)));
    float fadeB = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
    gl_FragColor = vec4(mix(uColA, rainbow, 0.72) * (1.2 + bands * 0.7), (0.45 + fres * 0.55) * fadeB * uAlpha);
  }
`;

export function createVfxMaterial(mode: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 1 },
      uMode: { value: mode },
      uColA: { value: new THREE.Color('#ffffff') },
      uColB: { value: new THREE.Color('#14ff86') },
    },
    vertexShader: VFX_VERTEX_SHADER,
    fragmentShader: VFX_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: { value: new THREE.Color('#040a08') },
      uHorizonColor: { value: new THREE.Color('#0b2218') },
      uAccentColor: { value: new THREE.Color('#14ff86') },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uAccentColor;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        float band = pow(1.0 - abs(vDir.y + 0.04), 3.4);
        vec3 col = mix(uHorizonColor, uTopColor, smoothstep(0.45, 0.92, h));
        // Subtle atmospheric glow behind horizon
        float aura = sin(atan(vDir.z, vDir.x) * 3.0 + uTime * 0.12) * 0.5 + 0.5;
        col += uAccentColor * band * (0.09 + 0.06 * aura);
        // Crisp distant stars near zenith
        vec2 starCell = floor(vDir.xz / max(0.18, abs(vDir.y)) * 42.0);
        float star = step(0.9965, hash(starCell)) * smoothstep(0.18, 0.55, vDir.y);
        col += vec3(0.85, 0.92, 1.0) * star * (0.55 + 0.35 * sin(uTime * 2.0 + starCell.x));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}
