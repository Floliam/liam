export const RANKS = [
  'Neutrino', 'Elektron', 'Proton', 'Atom', 'Molekül', 'Kristall',
  'Planet', 'Stern', 'Supernova', 'Galaxie', 'Quasar', 'Universum',
];

/** Gesamt-XP, die für das Erreichen von Level L nötig sind (L ≥ 1). */
export function xpForLevel(L: number): number {
  return 50 * (L - 1) * L;
}

export function levelOf(xp: number): { level: number; rank: string; into: number; span: number; pct: number } {
  let L = 1;
  while (xp >= xpForLevel(L + 1)) L++;
  const base = xpForLevel(L);
  const span = xpForLevel(L + 1) - base;
  const into = xp - base;
  return { level: L, rank: RANKS[Math.min(RANKS.length - 1, Math.floor((L - 1) / 2))], into, span, pct: into / span };
}

export const GOAL_XP: Record<number, number> = { 15: 50, 30: 100, 60: 200, 90: 300 };
