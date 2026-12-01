/** Zahl mit n signifikanten Stellen, deutsches Dezimalkomma. */
export function sig(x: number, n = 3): string {
  if (!isFinite(x)) return '–';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs >= 1e5 || abs < 1e-3) {
    const e = Math.floor(Math.log10(abs));
    const m = x / Math.pow(10, e);
    return `${(+m.toPrecision(n)).toString().replace('.', ',')}·10^${e}`;
  }
  return (+x.toPrecision(n)).toLocaleString('de-DE', { maximumFractionDigits: 10 });
}

/** Für LaTeX: 3,2 \cdot 10^{-4} */
export function texNum(x: number, n = 3): string {
  if (!isFinite(x)) return '\\text{–}';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs >= 1e5 || abs < 1e-3) {
    const e = Math.floor(Math.log10(abs));
    const m = +(x / Math.pow(10, e)).toPrecision(n);
    return `{${String(m).replace('.', '{,}')} \\cdot 10^{${e}}}`;
  }
  return String(+x.toPrecision(n)).replace('.', '{,}');
}

/** Fester Wert mit d Nachkommastellen, deutsches Komma */
export function fix(x: number, d = 2): string {
  return x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
}

/** Parst Benutzereingaben wie "3,5", "1.2e-3", "2,5·10^-3", "2.5*10^3" */
export function parseNum(input: string): number {
  let s = input.trim().replace(/\s/g, '').replace(/−/g, '-');
  if (!s) return NaN;
  s = s.replace(/[·×x*]10\^\(?([-+]?\d+)\)?/i, 'e$1');
  s = s.replace(/,/g, '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
  return parseFloat(s);
}

export function isClose(user: number, truth: number, rel = 0.02): boolean {
  if (!isFinite(user)) return false;
  if (truth === 0) return Math.abs(user) < 1e-9 + rel;
  return Math.abs(user - truth) / Math.abs(truth) <= rel;
}
