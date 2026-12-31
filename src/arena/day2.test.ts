import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createSeededRng } from './day2Textures';
import {
  DAY2_FOG_COLOR,
  computeMonorailPosition,
  computeShadowAnomalyAngle,
  computeShadowAnomalyShift,
} from './day2World';
import {
  computeBlockCollapsePose,
  computeDrawerSlideOffset,
  computeRadioCarrierFlicker,
} from './day2Props';

test('Day 2 createSeededRng is deterministic and stays in [0, 1)', () => {
  const a = createSeededRng(82801);
  const b = createSeededRng(82801);
  const seqA = Array.from({ length: 6 }, () => a());
  const seqB = Array.from({ length: 6 }, () => b());
  assert.deepEqual(seqA, seqB);
  for (const v of seqA) {
    assert.ok(v >= 0 && v < 1);
  }
});

test('shadow anomaly bends backward cleanly within expected subtle bounds', () => {
  assert.equal(computeShadowAnomalyAngle(0), 0);
  assert.equal(computeShadowAnomalyShift(0), 0);
  const ang = computeShadowAnomalyAngle(1);
  const shift = computeShadowAnomalyShift(1);
  assert.ok(ang < -0.05 && ang > -0.15, `Unexpected angle ${ang}`);
  assert.ok(shift <= -0.05 && shift >= -0.12, `Unexpected backward shift ${shift}`);
  // Clamps out-of-range inputs
  assert.equal(computeShadowAnomalyAngle(5), ang);
  assert.equal(computeShadowAnomalyShift(-2), 0);
});

test('monorail glides smoothly within horizontal skyline span', () => {
  const positions = [0, 4, 8, 12, 16, 20].map((t) => computeMonorailPosition(t));
  for (const x of positions) {
    assert.ok(x >= -64 && x <= 64, `Monorail out of bounds: ${x}`);
  }
  assert.ok(new Set(positions).size === positions.length);
});

test('block tower collapse keeps every block grounded above floor y = 0', () => {
  for (let i = 0; i < 8; i++) {
    const stacked = computeBlockCollapsePose(i, 0);
    const toppled = computeBlockCollapsePose(i, 1);
    assert.ok(stacked.y > 0.03, `Stacked block ${i} penetrated floor: ${stacked.y}`);
    assert.ok(toppled.y >= 0.03, `Toppled block ${i} penetrated floor: ${toppled.y}`);
    assert.ok(toppled.y <= stacked.y + 1e-6, `Toppled block ${i} rose upward`);
    assert.ok(
      Math.hypot(toppled.x - stacked.x, toppled.z - stacked.z) > 0.05,
      `Expected block ${i} to tumble outward`
    );
  }
});

test('drawer slide offset and radio carrier flicker behave predictably', () => {
  assert.equal(computeDrawerSlideOffset(-1), 0);
  assert.equal(computeDrawerSlideOffset(0), 0);
  assert.ok(Math.abs(computeDrawerSlideOffset(0.5) - 0.17) < 1e-6);
  assert.ok(Math.abs(computeDrawerSlideOffset(2) - 0.34) < 1e-6);

  assert.equal(computeRadioCarrierFlicker(1.5, 0), 0.02);
  const samples = [0, 0.25, 0.6, 1.1].map((t) => computeRadioCarrierFlicker(t, 1));
  for (const s of samples) {
    assert.ok(s > 0.8 && s < 1.5, `Unexpected radio flicker: ${s}`);
  }
  assert.ok(new Set(samples).size > 1);
});

test('day2Sky.ts obeys Windows ANGLE GLSL safety guards', () => {
  const skySrc = fs.readFileSync(path.join(process.cwd(), 'src/arena/day2Sky.ts'), 'utf8');
  assert.equal(/\bnormalize\s*\(/.test(skySrc), false, 'Found unguarded normalize() in day2Sky.ts');
  const powMatches = [...skySrc.matchAll(/\bpow\s*\(([^,]+),/g)];
  assert.ok(powMatches.length > 0, 'Expected at least one pow() call in day2Sky.ts');
  for (const m of powMatches) {
    assert.ok(m[1].includes('max('), `Unguarded pow() first arg: ${m[0]}`);
  }
  assert.equal(DAY2_FOG_COLOR, '#c2dbf0');
});

test('Day 2 modules contain zero forbidden neon green glow or arena combat elements', () => {
  const files = ['day2Textures.ts', 'day2Sky.ts', 'day2World.ts', 'day2Props.ts'];
  for (const file of files) {
    const content = fs.readFileSync(path.join(process.cwd(), 'src/arena', file), 'utf8');
    assert.equal(
      /14ff86|00ff00|00ff66|22c55e|monolith|beacon|shockwave/i.test(content),
      false,
      `Found forbidden token in ${file}`
    );
  }
});
