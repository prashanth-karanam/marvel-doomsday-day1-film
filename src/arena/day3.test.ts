import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { createSeededRng } from './day3Textures';
import {
  computeLocationBlend,
  computeOrdinarySnowFallSpeed,
  computePorchLampFlicker,
  computeStrandPulse,
} from './day3World';
import { computePortalScale, computeStrandSeparation } from './day3Props';

const DAY3_DIR = path.resolve(process.cwd(), 'src/arena');
const DAY3_RUNTIME_FILES = [
  'day3Textures.ts',
  'day3Sky.ts',
  'day3World.ts',
  'day3Props.ts',
];

function readArenaFile(name: string): string {
  return fs.readFileSync(path.join(DAY3_DIR, name), 'utf8');
}

test('createSeededRng is deterministic and stays in [0, 1)', () => {
  const a = createSeededRng(3017);
  const b = createSeededRng(3017);
  const c = createSeededRng(3018);

  const seqA = Array.from({ length: 16 }, () => a());
  const seqB = Array.from({ length: 16 }, () => b());
  const seqC = Array.from({ length: 16 }, () => c());

  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  for (const v of seqA) {
    assert.ok(v >= 0 && v < 1, `RNG out of range: ${v}`);
  }
});

test('day3Sky.ts GLSL obeys Windows ANGLE safety guards', () => {
  const skySrc = readArenaFile('day3Sky.ts');

  // Strip comments so we inspect actual shader expressions only
  const codeOnly = skySrc.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

  assert.equal(
    /\bnormalize\s*\(/.test(codeOnly),
    false,
    'day3Sky.ts must not contain unguarded normalize()'
  );

  const powMatches = [...codeOnly.matchAll(/\bpow\s*\(([^,]+),/g)];
  assert.ok(powMatches.length > 0, 'Expected pow() calls in day3Sky.ts shader');
  for (const m of powMatches) {
    assert.ok(
      m[1].includes('max('),
      `pow() first argument must be guarded with max(..., 1e-4): ${m[0]}`
    );
  }
});

test('day3 modules contain zero blinding neon green hexes and zero arena combat tokens', () => {
  const forbiddenHex = /\b(?:14ff86|00ff00|00ff66|22c55e|10b981)\b/i;
  const forbiddenToken = /\b(?:monolith|beacon|shockwave)\b/i;

  for (const file of DAY3_RUNTIME_FILES) {
    const src = readArenaFile(file);
    assert.equal(
      forbiddenHex.test(src),
      false,
      `${file} contains a forbidden blinding neon green hex color`
    );
    assert.equal(
      forbiddenToken.test(src),
      false,
      `${file} contains a forbidden arena combat token`
    );
  }
});

test('day3World pure helpers behave within expected cinematic bounds', () => {
  assert.equal(computeLocationBlend('yggdrasil'), 0);
  assert.equal(computeLocationBlend('porch'), 1);

  // Ordinary winter snow must ALWAYS fall downward (negative Y speed)
  for (let t = 0; t < 20; t += 1.3) {
    for (const f of [0, 0.25, 0.5, 0.8, 1]) {
      const vy = computeOrdinarySnowFallSpeed(t, f);
      assert.ok(vy < 0, `Snow must fall downward, got ${vy} at t=${t}, f=${f}`);
    }
  }

  for (let t = 0; t < 10; t += 0.7) {
    const lamp = computePorchLampFlicker(t);
    assert.ok(lamp > 0.9 && lamp < 1.1, `Lamp flicker out of subtle range: ${lamp}`);

    const pulse = computeStrandPulse(t, 0.5);
    assert.ok(pulse >= 0.65 && pulse <= 1.05, `Strand pulse out of range: ${pulse}`);
  }
});

test('computeStrandSeparation monotonically converges and clamps safely', () => {
  assert.equal(computeStrandSeparation(-0.5), computeStrandSeparation(0));
  assert.equal(computeStrandSeparation(1.5), computeStrandSeparation(1));

  const s0 = computeStrandSeparation(0);
  const sMid = computeStrandSeparation(0.5);
  const s1 = computeStrandSeparation(1);
  assert.ok(s0 > sMid && sMid > s1, `Expected monotonic convergence: ${s0}, ${sMid}, ${s1}`);
  assert.ok(s1 > 0, 'Strands should keep a sliver gap even at full drift');
});

test('computePortalScale smoothly opens from closed to full doorway and clamps safely', () => {
  const closed = computePortalScale(0);
  const mid = computePortalScale(0.5);
  const open = computePortalScale(1);

  assert.deepEqual(computePortalScale(-1), closed);
  assert.deepEqual(computePortalScale(2), open);

  assert.ok(closed.glow === 0 && open.glow === 1);
  assert.ok(closed.scaleX < mid.scaleX && mid.scaleX < open.scaleX);
  assert.ok(closed.scaleY < mid.scaleY && mid.scaleY < open.scaleY);
  assert.equal(open.scaleX, 1);
  assert.equal(open.scaleY, 1);
});
