/**
 * Deterministic pseudo-random helpers for assembling exam forms.
 * The same seed always produces the same exam, which keeps practice forms
 * reproducible and makes the scoring tests deterministic.
 */

/** xmur3-style string hash → 32-bit unsigned integer. */
export function hashSeed(input: string): number {
  let h = 1779033703 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** mulberry32 PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle using a seeded generator. Returns a new array. */
export function seededShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

/** Deterministic shuffle derived from a seed string. */
export function shuffleBySeed<T>(items: readonly T[], seed: string): T[] {
  return seededShuffle(items, mulberry32(hashSeed(seed)));
}

/** Deterministic pick of `count` distinct items, preserving a shuffled order. */
export function pickBySeed<T>(items: readonly T[], count: number, seed: string): T[] {
  return shuffleBySeed(items, seed).slice(0, Math.min(count, items.length));
}
