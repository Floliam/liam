import type { Rng } from './types';

/** Mulberry32 – kleiner deterministischer Zufallsgenerator (reproduzierbare Aufgaben). */
export function makeRng(seed = Date.now() ^ Math.floor(Math.random() * 1e9)): Rng {
  let s = seed >>> 0;
  const next = () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    range: (a, b, step = 1) => {
      const n = Math.round((b - a) / step);
      return +(a + Math.floor(next() * (n + 1)) * step).toFixed(6);
    },
  };
}

export function shuffle<T>(arr: readonly T[], r: Rng = makeRng()): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
