export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ease = (v) => v * v * (3 - 2 * v);
export const range = (v, a, b) => clamp01((v - a) / (b - a));

/** Lit une piste d'images clés [[t, valeur], …] avec un lissage entre chaque. */
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t < t1) { const [t0, v0] = keys[i - 1]; return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0)); }
  }
  return keys[keys.length - 1][1];
}

/** Hasard reproductible : la composition est la même à chaque visite. */
export function seeded(seed) {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
