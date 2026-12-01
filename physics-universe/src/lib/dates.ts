export function today(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return today(dt);
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/** Aktuelle Lernserie: aufeinanderfolgende aktive Tage bis heute (oder gestern). */
export function streakOf(activeDays: string[]): number {
  const set = new Set(activeDays);
  let day = today();
  if (!set.has(day)) day = addDays(day, -1);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function longestStreak(activeDays: string[]): number {
  const sorted = [...new Set(activeDays)].sort();
  let best = 0, cur = 0;
  for (let i = 0; i < sorted.length; i++) {
    cur = i > 0 && daysBetween(sorted[i - 1], sorted[i]) === 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
  }
  return best;
}
