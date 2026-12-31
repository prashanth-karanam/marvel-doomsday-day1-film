import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES, HERO_MAP, getHeroesByTeam, getDefaultGear } from './roster';
import {
  blendPoses,
  clamp,
  computeHeroPose,
  createNeutralPose,
  damp,
  easeOutBack,
  smooth,
} from './animator';

test('roster contains all 14 requested heroes across all 4 teams', () => {
  assert.equal(HEROES.length, 14);
  const ids = new Set(HEROES.map((h) => h.id));
  for (const required of [
    'doom',
    'thor',
    'cap',
    'spidey',
    'loki',
    'antman',
    'reed',
    'sue',
    'torch',
    'thing',
    'wolverine',
    'cyclops',
    'storm',
    'magneto',
  ] as const) {
    assert.ok(ids.has(required), `Missing hero: ${required}`);
    assert.ok(HERO_MAP[required]);
  }
  assert.equal(getHeroesByTeam('doomsday').length, 5);
  assert.equal(getHeroesByTeam('antman').length, 1);
  assert.equal(getHeroesByTeam('f4').length, 4);
  assert.equal(getHeroesByTeam('xmen').length, 4);
});

test('every hero has 6 unique tier-ordered skills with valid durations and hex colors', () => {
  const hexRe = /^#[0-9a-fA-F]{6}$/;
  for (const hero of HEROES) {
    assert.equal(hero.skills.length, 6);
    const names = new Set(hero.skills.map((s) => s.name));
    assert.equal(names.size, 6, `${hero.id} should have 6 unique skill names`);
    hero.skills.forEach((s, idx) => {
      assert.equal(s.tier, idx + 1);
      assert.ok(s.duration >= 1.5 && s.duration <= 7.0);
    });
    for (const c of [
      hero.palette.skyTop,
      hero.palette.skyHorizon,
      hero.palette.fog,
      hero.palette.fxCore,
      hero.palette.fxMain,
      hero.palette.fxDeep,
      hero.palette.fxAccent,
    ]) {
      assert.match(c, hexRe, `Invalid hex color ${c} for ${hero.id}`);
    }
  }
});

test('computeHeroPose never produces NaN across all heroes and all 6 tiers', () => {
  for (const hero of HEROES) {
    for (let skill = 0; skill <= 6; skill++) {
      for (const st of [0, 0.2, 0.6, 1.12, 1.8, 2.25, 3.2, 4.5]) {
        const pose = computeHeroPose(hero.id, skill, st, st + 1.2, false);
        for (const [k, v] of Object.entries(pose)) {
          if (typeof v === 'number') {
            assert.ok(Number.isFinite(v), `${hero.id} skill ${skill} st ${st} field ${k} is not finite`);
          }
        }
        pose.dynPos.forEach((coord) => {
          assert.ok(Number.isFinite(coord), `${hero.id} dynPos not finite`);
        });
      }
    }
  }
});

test('special hero mechanics behave distinctly', () => {
  const antShrink = computeHeroPose('antman', 2, 1.2, 1.2, false);
  const antGiant = computeHeroPose('antman', 6, 2.0, 2.0, false);
  assert.ok(antShrink.sizeMult < 0.4, 'Ant-Man T2 should shrink');
  assert.ok(antGiant.sizeMult > 2.0, 'Ant-Man T6 should grow into Giant-Man');

  const sueVanish = computeHeroPose('sue', 2, 1.2, 1.2, false);
  assert.ok(sueVanish.visibility < 0.35, 'Invisible Woman T2 should turn translucent');

  const reedStretch = computeHeroPose('reed', 1, 0.9, 0.9, false);
  assert.ok(reedStretch.armStretch > 3.0, 'Mister Fantastic T1 should stretch arms');

  const gear = getDefaultGear();
  assert.equal(gear.stormbreaker, true);
  assert.equal(gear.shield, true);
  assert.equal(gear.claws, true);
  assert.equal(gear.mjolnir, false);
});

test('easing, damp, and pose blending converge smoothly without snapping', () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(smooth(0), 0);
  assert.equal(smooth(1), 1);
  assert.ok(easeOutBack(0.7) > 0.95);

  const a = createNeutralPose();
  const b = computeHeroPose('thor', 5, 1.5, 1.5);
  const mid = blendPoses(a, b, 10, 0.05);
  assert.ok(mid.y > a.y && mid.y < b.y);
  assert.ok(damp(0, 10, 12, 0.016) > 1 && damp(0, 10, 12, 0.016) < 10);
});

test('all 14 heroes have distinct poses across T1, T3, T5, and T6 (no copy-paste)', () => {
  for (const [skill, st] of [
    [1, 0.9],
    [2, 1.2],
    [3, 0.98],
    [4, 1.1],
    [5, 1.6],
    [6, 2.7],
  ] as const) {
    const signatures = new Set<string>();
    for (const hero of HEROES) {
      const p = computeHeroPose(hero.id, skill, st, st + 0.5, false);
      const sig = [
        p.y.toFixed(2),
        p.leanX.toFixed(2),
        p.bodyY.toFixed(2),
        p.rArmX.toFixed(2),
        p.rArmZ.toFixed(2),
        p.lArmX.toFixed(2),
        p.lArmZ.toFixed(2),
        p.rLegX.toFixed(2),
        p.armStretch.toFixed(2),
        p.sizeMult.toFixed(2),
        p.visibility.toFixed(2),
      ].join('|');
      assert.ok(!signatures.has(sig), `Duplicate pose detected for ${hero.id} at skill ${skill}`);
      signatures.add(sig);
    }
    assert.equal(signatures.size, 14, `Expected 14 unique poses for skill ${skill}`);
  }
});

test('Cyclops keeps visor-trigger arm pose and forward aim on optic blasts', () => {
  for (const [skill, st] of [
    [1, 0.8],
    [2, 1.2],
    [5, 1.6],
    [6, 2.8],
  ] as const) {
    const p = computeHeroPose('cyclops', skill, st, st + 0.4, false);
    assert.ok(p.rElbowX < -1.0, `Cyclops skill ${skill} should hold hand to visor`);
    assert.ok(Math.abs(p.headX) < 0.25, `Cyclops skill ${skill} headX should keep visor aimed forward`);
  }
});

