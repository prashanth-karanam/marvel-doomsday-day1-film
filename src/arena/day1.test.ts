import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createSeededRng } from './day1Textures';
import { computeDoorAngle, computeSnowVelocity, DAY1_FOG_COLOR } from './day1World';
import { computeRadioEmissive } from './day1Props';

test('createSeededRng is deterministic for the same seed', () => {
  const a = createSeededRng(1013);
  const b = createSeededRng(1013);
  const seqA = [a(), a(), a(), a(), a()];
  const seqB = [b(), b(), b(), b(), b()];
  assert.deepEqual(seqA, seqB);
  for (const v of seqA) {
    assert.ok(v >= 0 && v < 1);
  }
});

test('computeSnowVelocity ramps from falling -> stall -> upward drift', () => {
  const fall = computeSnowVelocity(0);
  const stall = computeSnowVelocity(0.5);
  const rise = computeSnowVelocity(1);
  assert.ok(fall < -0.5, `Expected negative fall velocity, got ${fall}`);
  assert.equal(stall, 0);
  assert.ok(rise > 0.5, `Expected positive upward velocity, got ${rise}`);
  // Clamps out-of-range inputs
  assert.equal(computeSnowVelocity(-2), fall);
  assert.equal(computeSnowVelocity(3), rise);
});

test('computeDoorAngle clamps cleanly to [0, 1.48] radians', () => {
  assert.equal(computeDoorAngle(-1), 0);
  assert.equal(computeDoorAngle(0), 0);
  assert.ok(Math.abs(computeDoorAngle(0.5) - 0.74) < 1e-6);
  assert.ok(Math.abs(computeDoorAngle(1) - 1.48) < 1e-6);
  assert.ok(Math.abs(computeDoorAngle(2) - 1.48) < 1e-6);
});

test('computeRadioEmissive turns nearly off when inactive and flickers warm when active', () => {
  assert.equal(computeRadioEmissive(1.2, 0), 0.02);
  const samples = [0, 0.3, 0.7, 1.4].map((t) => computeRadioEmissive(t, 1));
  for (const s of samples) {
    assert.ok(s > 1.0 && s < 1.8, `Expected warm dial range, got ${s}`);
  }
  assert.ok(new Set(samples).size > 1, 'Expected subtle analog micro-flicker');
});

test('day1Sky.ts obeys Windows ANGLE GLSL safety guards', () => {
  const skySrc = fs.readFileSync(path.join(process.cwd(), 'src/arena/day1Sky.ts'), 'utf8');
  // Must NOT call unguarded normalize(
  assert.equal(/\bnormalize\s*\(/.test(skySrc), false, 'Found unguarded normalize() in day1Sky.ts');
  // Every pow( must wrap its first arg with max(
  const powMatches = [...skySrc.matchAll(/\bpow\s*\(([^,]+),/g)];
  assert.ok(powMatches.length > 0, 'Expected at least one pow() call in day1Sky.ts');
  for (const m of powMatches) {
    assert.ok(m[1].includes('max('), `Unguarded pow() first arg: ${m[0]}`);
  }
  // Zero neon green hex in Day 1 sky & fog
  assert.equal(/14ff86|00ff00|10b981/i.test(skySrc), false, 'Found forbidden neon green in day1Sky.ts');
  assert.equal(DAY1_FOG_COLOR, '#0e1726');
});

test('Day 1 modules contain zero forbidden neon green glow or arena combat elements', () => {
  const files = ['day1Textures.ts', 'day1Sky.ts', 'day1World.ts', 'day1Props.ts'];
  for (const file of files) {
    const content = fs.readFileSync(path.join(process.cwd(), 'src/arena', file), 'utf8');
    assert.equal(/14ff86|22c55e|00ff66|monolith|beacon/i.test(content), false, `Found forbidden token in ${file}`);
  }
});
