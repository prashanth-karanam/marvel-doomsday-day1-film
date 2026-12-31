/**
 * Deterministic, prestige-cinema syllable & cadence lip-sync engine.
 * Reusable across all 136 scenes — drives articulated jaw drop, lip rounding,
 * bilabial closures (m/b/p), and micro-pauses directly from the spoken line.
 */

export interface LipShape {
  /** Jaw drop amount (0 = closed, 1 = wide open vowel) */
  jawOpen: number;
  /** Lip horizontal stretch (0 = relaxed, 1 = wide e/i smile shape, -1 = rounded o/u) */
  lipSpread: number;
  /** Upper/lower lip forward pucker (0 = neutral, 1 = rounded o/u/w) */
  lipRound: number;
  /** Subtle lip press for m/b/p/f/v stops & silent held tension */
  lipPress: number;
}

const CLOSED: LipShape = { jawOpen: 0, lipSpread: 0, lipRound: 0, lipPress: 0 };

function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Computes natural lip articulation from a spoken subtitle window [t0, t1].
 * Automatically inserts breaths/stops on punctuation and spaces, and keeps
 * mouths cleanly closed before/after dialogue.
 */
export function computeLipShape(
  t: number,
  t0: number,
  t1: number,
  text: string,
  energy = 0.82
): LipShape {
  if (!text || t <= t0 || t >= t1) return CLOSED;

  const dur = Math.max(0.25, t1 - t0);
  const u = (t - t0) / dur;
  // Soft lead-in & trail-out so jaw never snaps violently at line edges
  const env = Math.min(1, u / 0.08) * Math.min(1, (1 - u) / 0.12);
  if (env <= 0.01) return CLOSED;

  const idxF = u * text.length;
  const idx = Math.min(text.length - 1, Math.floor(idxF));
  const frac = idxF - idx;
  const ch = text[idx].toLowerCase();

  // Punctuation pauses create genuine human breathing beats
  if (ch === '.' || ch === ',' || ch === '…' || ch === '—' || ch === '?' || ch === '!') {
    return { jawOpen: 0.04 * env, lipSpread: 0, lipRound: 0, lipPress: 0.18 * env };
  }
  if (ch === ' ') {
    return { jawOpen: 0.06 * env, lipSpread: 0, lipRound: 0, lipPress: 0.05 * env };
  }

  // Smooth syllable bell inside each character slot
  const bell = Math.sin(frac * Math.PI);
  const micro = 0.82 + 0.18 * hash01(idx * 3.7 + text.length);

  if (ch === 'm' || ch === 'b' || ch === 'p') {
    return { jawOpen: 0.02 * env, lipSpread: -0.05 * env, lipRound: 0.12 * env, lipPress: 0.72 * env * bell };
  }
  if (ch === 'f' || ch === 'v') {
    return { jawOpen: 0.14 * env * bell, lipSpread: 0.25 * env, lipRound: 0, lipPress: 0.48 * env * bell };
  }
  if (ch === 'o' || ch === 'u' || ch === 'w') {
    return { jawOpen: 0.56 * energy * env * bell * micro, lipSpread: -0.55 * env, lipRound: 0.85 * env * bell, lipPress: 0 };
  }
  if (ch === 'a') {
    return { jawOpen: 0.78 * energy * env * bell * micro, lipSpread: 0.08 * env, lipRound: 0.06 * env, lipPress: 0 };
  }
  if (ch === 'e' || ch === 'i' || ch === 'y') {
    return { jawOpen: 0.42 * energy * env * bell * micro, lipSpread: 0.58 * env * bell, lipRound: 0, lipPress: 0 };
  }
  // Consonants / neutral bridge
  return { jawOpen: 0.26 * energy * env * bell * micro, lipSpread: 0.08 * env, lipRound: 0.08 * env, lipPress: 0.06 * env };
}

export function blendLipShapes(a: LipShape, b: LipShape, k: number): LipShape {
  return {
    jawOpen: a.jawOpen + (b.jawOpen - a.jawOpen) * k,
    lipSpread: a.lipSpread + (b.lipSpread - a.lipSpread) * k,
    lipRound: a.lipRound + (b.lipRound - a.lipRound) * k,
    lipPress: a.lipPress + (b.lipPress - a.lipPress) * k,
  };
}
