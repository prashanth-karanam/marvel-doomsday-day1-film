/**
 * Smooth, non-flickering syllable-cluster lip-sync engine.
 * Replaces 15 Hz per-letter strobing with natural ~3.8 Hz vowel-grouped syllables
 * plus stateful exponential damping so jaws open, hold, and close fluidly like film animation.
 */

export interface LipShape {
  /** Jaw drop amount (0 = closed, 1 = wide open vowel) */
  jawOpen: number;
  /** Lip horizontal stretch (-1 = rounded o/u, 1 = wide e/i) */
  lipSpread: number;
  /** Upper/lower lip forward pucker (0 = neutral, 1 = rounded o/u/w) */
  lipRound: number;
  /** Subtle lip press for m/b/p stops & silent held tension */
  lipPress: number;
}

export const CLOSED_LIP: LipShape = { jawOpen: 0, lipSpread: 0, lipRound: 0, lipPress: 0 };

interface Syllable {
  start: number;
  end: number;
  kind: 'open' | 'wide' | 'round' | 'press' | 'mid' | 'pause';
  strength: number;
}

const syllableCache = new Map<string, Syllable[]>();

function getSyllables(text: string): Syllable[] {
  const cached = syllableCache.get(text);
  if (cached) return cached;

  const words = text.split(/(\s+)/);
  const raw: { weight: number; kind: Syllable['kind']; strength: number }[] = [];

  for (const w of words) {
    if (!w) continue;
    if (/^\s+$/.test(w)) {
      raw.push({ weight: 0.45, kind: 'pause', strength: 0 });
      continue;
    }
    const clean = w.toLowerCase().replace(/[^a-z']/g, '');
    const hasHardPause = /[.!?…—]/.test(w);
    const hasSoftPause = /[,;:]/.test(w);

    // Group contiguous vowel clusters into real spoken syllables (~1-3 per word)
    const vowelGroups = clean.match(/[aeiouy]+/g) ?? ['e'];
    const startsBilabial = /^[mbp]/.test(clean);

    if (startsBilabial) {
      raw.push({ weight: 0.35, kind: 'press', strength: 0.72 });
    }
    for (let i = 0; i < vowelGroups.length; i++) {
      const vg = vowelGroups[i];
      let kind: Syllable['kind'] = 'mid';
      if (/[ou]/.test(vg)) kind = 'round';
      else if (/[a]/.test(vg)) kind = 'open';
      else if (/[ei]/.test(vg)) kind = 'wide';
      // Stress first syllable slightly more for natural English prosody
      const stress = i === 0 ? 1.0 : 0.72;
      raw.push({ weight: Math.max(0.85, Math.min(1.55, vg.length * 0.65 + 0.65)), kind, strength: stress });
      if (i < vowelGroups.length - 1) {
        // Gentle consonant bridge (never snaps straight to 0!)
        raw.push({ weight: 0.32, kind: 'mid', strength: 0.25 });
      }
    }

    if (hasHardPause) raw.push({ weight: 1.45, kind: 'pause', strength: 0 });
    else if (hasSoftPause) raw.push({ weight: 0.85, kind: 'pause', strength: 0 });
  }

  const totalW = Math.max(0.001, raw.reduce((s, r) => s + r.weight, 0));
  let acc = 0;
  const result: Syllable[] = raw.map((r) => {
    const start = acc / totalW;
    acc += r.weight;
    return { start, end: acc / totalW, kind: r.kind, strength: r.strength };
  });

  syllableCache.set(text, result);
  return result;
}

/**
 * Evaluates a smooth, human-paced target lip shape at time `t` inside `[t0, t1]`.
 * Zero high-frequency letter strobing — syllables glide cleanly between vowels.
 */
export function computeLipShape(
  t: number,
  t0: number,
  t1: number,
  text: string,
  energy = 0.85
): LipShape {
  if (!text || t <= t0 || t >= t1) return CLOSED_LIP;
  const dur = Math.max(0.35, t1 - t0);
  const u = (t - t0) / dur;
  const env = Math.min(1, u / 0.06) * Math.min(1, (1 - u) / 0.1);
  if (env <= 0.01) return CLOSED_LIP;

  const sybs = getSyllables(text);
  const cur = sybs.find((s) => u >= s.start && u <= s.end) ?? sybs[sybs.length - 1];
  if (!cur || cur.kind === 'pause') {
    return { jawOpen: 0.03 * env, lipSpread: 0, lipRound: 0, lipPress: 0.12 * env };
  }

  const localU = (u - cur.start) / Math.max(0.001, cur.end - cur.start);
  // Broad flat-topped cosine arch holds the vowel visibly open before easing closed!
  const arch = Math.pow(Math.sin(localU * Math.PI), 0.65);
  const amp = env * arch * cur.strength * energy;

  switch (cur.kind) {
    case 'press':
      return { jawOpen: 0.02 * env, lipSpread: 0, lipRound: 0.08 * amp, lipPress: 0.78 * amp };
    case 'open':
      return { jawOpen: 0.86 * amp, lipSpread: 0.12 * amp, lipRound: 0.08 * amp, lipPress: 0 };
    case 'round':
      return { jawOpen: 0.64 * amp, lipSpread: -0.45 * amp, lipRound: 0.88 * amp, lipPress: 0 };
    case 'wide':
      return { jawOpen: 0.56 * amp, lipSpread: 0.62 * amp, lipRound: 0, lipPress: 0 };
    default:
      return { jawOpen: 0.42 * amp, lipSpread: 0.1 * amp, lipRound: 0.12 * amp, lipPress: 0 };
  }
}

/**
 * Exponential smoothing filter so lips transition seamlessly frame-to-frame (zero flicker).
 * Deterministic across seeks when called with a fixed warmup step.
 */
export function dampLip(cur: LipShape, target: LipShape, dt: number, lambda = 16): LipShape {
  const k = 1 - Math.exp(-lambda * Math.max(0, Math.min(0.1, dt)));
  return {
    jawOpen: cur.jawOpen + (target.jawOpen - cur.jawOpen) * k,
    lipSpread: cur.lipSpread + (target.lipSpread - cur.lipSpread) * k,
    lipRound: cur.lipRound + (target.lipRound - cur.lipRound) * k,
    lipPress: cur.lipPress + (target.lipPress - cur.lipPress) * k,
  };
}
