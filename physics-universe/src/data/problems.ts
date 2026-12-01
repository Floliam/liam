import type { Level, Problem, ProblemGen, Rng, Given } from '../lib/types';
import { texNum as n } from '../lib/format';
const t = String.raw;

/** Physikalische Konstanten */
export const K = {
  g: 9.81, c: 2.998e8, e: 1.602e-19, me: 9.109e-31, mp: 1.673e-27, h: 6.626e-34, kB: 1.381e-23,
  R: 8.314, k: 8.988e9, eps0: 8.854e-12, mu0: 4 * Math.PI * 1e-7, u: 931.5,
};

type Spec = Omit<Problem, 'genId' | 'lesson' | 'level' | 'hints'> & { hints?: string[] };

const G = (sym: string, value: number | string, unit: string): Given => ({ sym, value: typeof value === 'number' ? n(value) : value, unit });

function gen(id: string, lesson: string, level: Level, make: (r: Rng) => Spec): ProblemGen {
  return {
    id, lesson, level,
    make: (r) => {
      const s = make(r);
      const hints = s.hints ?? [
        t`Notiere die gegebenen Größen in SI-Einheiten und überlege, welche Größe gesucht ist: $${s.find}$.`,
        t`Die relevante Beziehung lautet: $${s.formula}$`,
        s.steps[0] ?? '',
      ];
      return { ...s, genId: id, lesson, level, hints };
    },
  };
}

const deg = (x: number) => (x * Math.PI) / 180;
const rad2deg = (x: number) => (x * 180) / Math.PI;

export const GENERATORS: ProblemGen[] = [
  // ───────────── MATHE ─────────────
  gen('lin-eq', 'm-algebra', 1, (r) => {
    const a = r.int(2, 9), x = r.int(-6, 12), b = r.int(-15, 15), c = a * x + b;
    return { title: 'Lineare Gleichung', text: t`Löse die Gleichung $${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c}$ nach $x$ auf.`, given: [], find: 'x', formula: t`ax + b = c \Rightarrow x = \frac{c-b}{a}`,
      steps: [t`$${a}x = ${c} - (${b}) = ${c - b}$`, t`$x = ${c - b}/${a} = ${x}$`], answer: x, unit: '', explanation: 'Erst die Konstante auf die andere Seite bringen, dann durch den Koeffizienten teilen.' };
  }),
  gen('par-r2', 'm-algebra', 3, (r) => {
    const R1 = r.pick([4, 6, 10, 12, 20]), R2 = r.pick([4, 5, 12, 15, 30, 60]); const R = (R1 * R2) / (R1 + R2);
    return { title: 'Bruchgleichung', text: t`Zwei Widerstände sind parallel geschaltet: $R = ${n(R)}\,\Omega$, $R_1 = ${R1}\,\Omega$. Bestimme $R_2$.`, given: [G('R', R, 'Ω'), G('R_1', R1, 'Ω')], find: 'R_2', formula: t`\frac1{R_2} = \frac1R - \frac1{R_1}`,
      steps: [t`$\frac1{R_2} = \frac{1}{${n(R)}} - \frac1{${R1}} = ${n(1 / R - 1 / R1)}\,\Omega^{-1}$`, t`$R_2 = ${n(R2)}\,\Omega$`], answer: R2, unit: 'Ω', explanation: 'Bei Parallelschaltung addieren sich die Kehrwerte. Am Ende den Kehrwert bilden!' };
  }),
  gen('halflife', 'm-potenzen', 2, (r) => {
    const lam = r.pick([0.01, 0.02, 0.05, 0.1, 0.2, 0.5]);
    return { title: 'Exponentialgleichung', text: t`Für welches $t$ gilt $e^{-${n(lam)}\,t} = 0{,}5$? ($t$ in s, $\lambda$ in 1/s)`, given: [G(t`\lambda`, lam, '1/s')], find: 't', formula: t`t = \frac{\ln 2}{\lambda}`,
      steps: [t`Logarithmieren: $-\lambda t = \ln 0{,}5 = -\ln 2$`, t`$t = 0{,}693/${n(lam)} = ${n(Math.LN2 / lam)}$ s`], answer: Math.LN2 / lam, unit: 's', explanation: 'Der Logarithmus holt den Exponenten herunter.' };
  }),
  gen('db-factor', 'm-potenzen', 3, (r) => {
    const dL = r.pick([10, 20, 30, 3, 6, 13]); const f = Math.pow(10, dL / 10);
    return { title: 'Dezibel', text: t`Ein Schallpegel steigt um $${dL}$ dB. Um welchen Faktor steigt die Intensität?`, given: [G(t`\Delta L`, dL, 'dB')], find: t`I_2/I_1`, formula: t`\Delta L = 10\lg\frac{I_2}{I_1}`,
      steps: [t`$\lg(I_2/I_1) = ${dL}/10 = ${n(dL / 10)}$`, t`$I_2/I_1 = 10^{${n(dL / 10)}} = ${n(f)}$`], answer: f, unit: '', explanation: '+10 dB bedeutet Faktor 10, +3 dB etwa Faktor 2.' };
  }),
  gen('ladder', 'm-trig', 1, (r) => {
    const L = r.range(3, 8, 0.5), a = r.pick([30, 40, 50, 60, 70, 75]); const h = L * Math.sin(deg(a));
    return { title: 'Leiter an der Wand', text: t`Eine $${n(L)}$ m lange Leiter lehnt unter $${a}^\circ$ zum Boden an einer Wand. Wie hoch reicht sie?`, given: [G('L', L, 'm'), G(t`\alpha`, a, '°')], find: 'h', formula: t`h = L\sin\alpha`,
      steps: [t`Die Höhe ist die Gegenkathete: $h = ${n(L)}\cdot\sin ${a}^\circ$`, t`$h = ${n(L)}\cdot${n(Math.sin(deg(a)))} = ${n(h)}$ m`], answer: h, unit: 'm', explanation: 'sin = Gegenkathete/Hypotenuse. Taschenrechner auf DEG!' };
  }),
  gen('comp', 'm-trig', 2, (r) => {
    const F = r.int(20, 200), a = r.pick([15, 25, 30, 35, 40, 55, 65]); const Fx = F * Math.cos(deg(a));
    return { title: 'Kraftkomponente', text: t`Eine Kraft $F = ${F}$ N zieht unter $${a}^\circ$ zur Horizontalen. Wie groß ist die horizontale Komponente?`, given: [G('F', F, 'N'), G(t`\alpha`, a, '°')], find: 'F_x', formula: t`F_x = F\cos\alpha`,
      steps: [t`$F_x = ${F}\cdot\cos ${a}^\circ = ${F}\cdot${n(Math.cos(deg(a)))}$`, t`$F_x = ${n(Fx)}$ N`], answer: Fx, unit: 'N', explanation: 'Die Komponente entlang der Achse, an der der Winkel anliegt, ist die Kosinus-Komponente.' };
  }),
  gen('vec-mag', 'm-vektoren', 1, (r) => {
    const [a, b] = r.pick([[3, 4], [5, 12], [8, 6], [7, 24], [2, 5], [6, -8], [-9, 12], [1, 1]]); const m = Math.hypot(a, b);
    return { title: 'Betrag eines Vektors', text: t`Berechne den Betrag von $\vec a = (${a}, ${b})$.`, given: [G('a_x', a, ''), G('a_y', b, '')], find: t`|\vec a|`, formula: t`|\vec a| = \sqrt{a_x^2 + a_y^2}`,
      steps: [t`$|\vec a| = \sqrt{${a * a} + ${b * b}} = \sqrt{${a * a + b * b}}$`, t`$|\vec a| = ${n(m)}$`], answer: m, unit: '', explanation: 'Pythagoras in Komponenten.' };
  }),
  gen('vec-angle', 'm-vektoren', 2, (r) => {
    const a = r.int(1, 9), b = r.int(1, 9); const ang = rad2deg(Math.atan2(b, a));
    return { title: 'Richtung eines Vektors', text: t`Unter welchem Winkel zur x-Achse zeigt $\vec v = (${a}, ${b})$? (in Grad)`, given: [G('v_x', a, ''), G('v_y', b, '')], find: t`\varphi`, formula: t`\varphi = \arctan\frac{v_y}{v_x}`,
      steps: [t`$\varphi = \arctan(${b}/${a}) = \arctan(${n(b / a)})$`, t`$\varphi = ${n(ang)}^\circ$`], answer: ang, unit: '°', tol: 0.01, explanation: 'Im ersten Quadranten reicht arctan; sonst atan2 verwenden.' };
  }),
  gen('dot', 'm-produkte', 2, (r) => {
    const a = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)], b = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)]; const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return { title: 'Skalarprodukt', text: t`Berechne $(${a.join(', ')})\cdot(${b.join(', ')})$.`, given: [], find: t`\vec a\cdot\vec b`, formula: t`\vec a\cdot\vec b = a_xb_x + a_yb_y + a_zb_z`,
      steps: [t`$${a[0]}\cdot(${b[0]}) + ${a[1]}\cdot(${b[1]}) + ${a[2]}\cdot(${b[2]})$`, t`$= ${d}$`], answer: d, unit: '', explanation: 'Komponentenweise multiplizieren und addieren.' };
  }),
  gen('vec-between', 'm-produkte', 3, (r) => {
    const a = [r.int(1, 5), r.int(0, 4), 0], b = [r.int(0, 4), r.int(1, 5), 0];
    if (a[0] * b[1] - a[1] * b[0] === 0) { a[1] = 0; b[0] = 0; } // nicht parallel
    const d = a[0] * b[0] + a[1] * b[1]; const ang = rad2deg(Math.acos(Math.max(-1, Math.min(1, d / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]))))));
    return { title: 'Winkel zwischen Vektoren', text: t`Welchen Winkel schließen $\vec a = (${a[0]}, ${a[1]})$ und $\vec b = (${b[0]}, ${b[1]})$ ein? (in Grad)`, given: [], find: t`\theta`, formula: t`\cos\theta = \frac{\vec a\cdot\vec b}{|\vec a||\vec b|}`,
      steps: [t`$\vec a\cdot\vec b = ${d}$, $|\vec a| = ${n(Math.hypot(a[0], a[1]))}$, $|\vec b| = ${n(Math.hypot(b[0], b[1]))}$`, t`$\cos\theta = ${n(d / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1])))}$ ⇒ $\theta = ${n(ang)}^\circ$`], answer: ang, unit: '°', tol: 0.015, explanation: 'Skalarprodukt geteilt durch das Produkt der Beträge ergibt den Kosinus des Winkels.' };
  }),
  gen('slope', 'm-funktionen', 1, (r) => {
    const x1 = r.int(-3, 3), x2 = x1 + r.int(1, 5), m = r.pick([-3, -2, -1, 0.5, 1, 2, 3, 4]), b = r.int(-5, 5);
    const y1 = m * x1 + b, y2 = m * x2 + b;
    return { title: 'Steigung einer Geraden', text: t`Eine Gerade geht durch $(${x1}, ${n(y1)})$ und $(${x2}, ${n(y2)})$. Bestimme die Steigung $m$.`, given: [], find: 'm', formula: t`m = \frac{y_2 - y_1}{x_2 - x_1}`,
      steps: [t`$m = \frac{${n(y2)} - (${n(y1)})}{${x2} - (${x1})} = \frac{${n(y2 - y1)}}{${x2 - x1}}$`, t`$m = ${n(m)}$`], answer: m, unit: '', explanation: 'Steigungsdreieck: Δy durch Δx.' };
  }),
  gen('deriv-v', 'm-diff', 2, (r) => {
    const A = r.int(1, 6), B = r.int(-5, 8), T = r.int(1, 5); const v = 2 * A * T + B;
    return { title: 'Ableitung: Geschwindigkeit', text: t`Ort $x(t) = ${A}t^2 ${B >= 0 ? '+' : '-'} ${Math.abs(B)}t$ (x in m, t in s). Wie groß ist $v$ bei $t = ${T}$ s?`, given: [G('t', T, 's')], find: 'v', formula: t`v = \dot x`,
      steps: [t`$v(t) = ${2 * A}t ${B >= 0 ? '+' : '-'} ${Math.abs(B)}$`, t`$v(${T}) = ${2 * A * T} ${B >= 0 ? '+' : '-'} ${Math.abs(B)} = ${v}$ m/s`], answer: v, unit: 'm/s', explanation: 'Geschwindigkeit ist die Zeitableitung des Orts (Potenzregel).' };
  }),
  gen('deriv-a', 'm-diff', 3, (r) => {
    const A = r.pick([0.5, 1, 2, 3]), T = r.int(1, 4); const a = 3 * A * T * T;
    return { title: 'Ableitung: Beschleunigung', text: t`Die Geschwindigkeit ist $v(t) = ${n(A)}\,t^3$ (SI). Wie groß ist die Beschleunigung bei $t = ${T}$ s?`, given: [G('t', T, 's')], find: 'a', formula: t`a = \dot v`,
      steps: [t`$a(t) = 3\cdot${n(A)}\,t^2 = ${n(3 * A)}\,t^2$`, t`$a(${T}) = ${n(3 * A)}\cdot${T * T} = ${n(a)}$ m/s²`], answer: a, unit: 'm/s²', explanation: 'Beschleunigung = Ableitung der Geschwindigkeit.' };
  }),
  gen('integral-area', 'm-integral', 2, (r) => {
    const a = r.int(1, 6), T = r.int(2, 8); const s = 0.5 * a * T * T;
    return { title: 'Integral: Weg aus Geschwindigkeit', text: t`Ein Körper startet aus der Ruhe mit $v(t) = ${a}\,t$ (SI). Welchen Weg legt er in den ersten $${T}$ s zurück?`, given: [G('T', T, 's')], find: 's', formula: t`s = \int_0^T v\,dt`,
      steps: [t`$s = \int_0^{${T}} ${a}t\,dt = \left[\tfrac{${a}}{2}t^2\right]_0^{${T}}$`, t`$s = ${n(a / 2)}\cdot${T * T} = ${n(s)}$ m`], answer: s, unit: 'm', explanation: 'Der Weg ist die Fläche unter dem v-t-Graphen.' };
  }),
  gen('iso-work', 'm-integral', 4, (r) => {
    const nm = r.pick([0.5, 1, 2]), T = r.pick([280, 300, 350, 400]), f = r.pick([2, 3, 4, 1.5]); const W = nm * K.R * T * Math.log(f);
    return { title: 'Integral: isotherme Arbeit', text: t`$${n(nm)}$ mol ideales Gas expandiert isotherm bei $${T}$ K auf das $${n(f)}$-fache Volumen. Welche Arbeit verrichtet das Gas?`, given: [G('n', nm, 'mol'), G('T', T, 'K'), G('V_2/V_1', f, '')], find: 'W', formula: t`W = \int p\,dV = nRT\ln\frac{V_2}{V_1}`,
      steps: [t`$W = ${n(nm)}\cdot8{,}314\cdot${T}\cdot\ln ${n(f)}$`, t`$W = ${n(W)}$ J`], answer: W, unit: 'J', explanation: 'p = nRT/V einsetzen, 1/V integriert ergibt ln V.' };
  }),
  gen('decay-y', 'm-dgl', 2, (r) => {
    const y0 = r.pick([5, 10, 50, 100]), tau = r.pick([2, 4, 5, 10]), T = r.pick([1, 2, 3, 5, 8]); const y = y0 * Math.exp(-T / tau);
    return { title: 'DGL 1. Ordnung', text: t`Löse $\dot y = -y/${tau}$ mit $y(0) = ${y0}$ und gib $y(${T})$ an.`, given: [G(t`\tau`, tau, 's'), G('y_0', y0, '')], find: t`y(${T})`, formula: t`y = y_0 e^{-t/\tau}`,
      steps: [t`Lösung: $y(t) = ${y0}e^{-t/${tau}}$`, t`$y(${T}) = ${y0}\cdot e^{-${n(T / tau)}} = ${n(y)}$`], answer: y, unit: '', explanation: 'Exponentieller Zerfall mit Zeitkonstante τ.' };
  }),
  gen('cooling', 'm-dgl', 4, (r) => {
    const T0 = r.int(70, 95), Ta = r.int(15, 25), tau = r.pick([8, 10, 12, 15]), tt = r.pick([5, 10, 15, 20, 30]); const T = Ta + (T0 - Ta) * Math.exp(-tt / tau);
    return { title: 'Abkühlungsgesetz', text: t`Tee ($${T0}$ °C) kühlt im Raum ($${Ta}$ °C) mit $\tau = ${tau}$ min ab. Temperatur nach $${tt}$ min?`, given: [G('T_0', T0, '°C'), G(t`T_\infty`, Ta, '°C'), G(t`\tau`, tau, 'min')], find: 'T', formula: t`T(t) = T_\infty + (T_0 - T_\infty)e^{-t/\tau}`,
      steps: [t`$T = ${Ta} + ${T0 - Ta}\cdot e^{-${n(tt / tau)}}$`, t`$T = ${n(T)}$ °C`], answer: T, unit: '°C', explanation: 'Relaxation zum Gleichgewichtswert.' };
  }),
  gen('cabs', 'm-komplex', 2, (r) => {
    const a = r.int(-9, 9) || 3, b = r.int(-9, 9) || 4; const m = Math.hypot(a, b);
    return { title: 'Betrag komplexer Zahl', text: t`Berechne $|${a} ${b >= 0 ? '+' : '-'} ${Math.abs(b)}i|$.`, given: [], find: '|z|', formula: t`|z| = \sqrt{a^2+b^2}`,
      steps: [t`$|z| = \sqrt{${a * a} + ${b * b}}$`, t`$= ${n(m)}$`], answer: m, unit: '', explanation: 'Abstand vom Ursprung in der Gaußschen Zahlenebene.' };
  }),
  gen('impedance', 'm-komplex', 4, (r) => {
    const R = r.pick([50, 100, 220, 330]), L = r.pick([0.1, 0.2, 0.5, 1]), f = r.pick([50, 60, 100]); const X = 2 * Math.PI * f * L; const Z = Math.hypot(R, X);
    return { title: 'Impedanz', text: t`Berechne $|Z|$ für $Z = R + i\omega L$ mit $R = ${R}\,\Omega$, $L = ${n(L)}$ H, $f = ${f}$ Hz.`, given: [G('R', R, 'Ω'), G('L', L, 'H'), G('f', f, 'Hz')], find: '|Z|', formula: t`|Z| = \sqrt{R^2 + (\omega L)^2}`,
      steps: [t`$\omega L = 2\pi\cdot${f}\cdot${n(L)} = ${n(X)}\,\Omega$`, t`$|Z| = \sqrt{${R}^2 + ${n(X)}^2} = ${n(Z)}\,\Omega$`], answer: Z, unit: 'Ω', explanation: 'Real- und Imaginärteil stehen senkrecht – Pythagoras.' };
  }),
  gen('kmh', 'm-einheiten', 1, (r) => {
    const v = r.pick([18, 36, 54, 72, 90, 108, 126, 144, 50, 100, 130]);
    return { title: 'Einheiten umrechnen', text: t`Rechne $${v}$ km/h in m/s um.`, given: [G('v', v, 'km/h')], find: 'v', formula: t`1\,\tfrac{\text{km}}{\text{h}} = \tfrac{1}{3{,}6}\,\tfrac{\text{m}}{\text{s}}`,
      steps: [t`$v = ${v}/3{,}6 = ${n(v / 3.6)}$ m/s`], answer: v / 3.6, unit: 'm/s', explanation: '1000 m / 3600 s = 1/3,6.' };
  }),
  gen('cm2', 'm-einheiten', 2, (r) => {
    const A = r.pick([1.5, 2.5, 4, 25, 120, 0.8]);
    return { title: 'Flächeneinheiten', text: t`Rechne $${n(A)}\,\text{mm}^2$ in $\text{m}^2$ um.`, given: [G('A', A, 'mm²')], find: 'A', formula: t`1\,\text{mm}^2 = (10^{-3}\,\text{m})^2 = 10^{-6}\,\text{m}^2`,
      steps: [t`$A = ${n(A)}\cdot10^{-6}\,\text{m}^2$`], answer: A * 1e-6, unit: 'm²', explanation: 'Präfix wird mitquadriert!' };
  }),

  // ───────────── MECHANIK ─────────────
  gen('sv', 'k-geschwindigkeit', 1, (r) => {
    const v = r.int(5, 40), tm = r.int(1, 10); const s = v * tm * 60;
    return { title: 'Gleichförmige Bewegung', text: t`Ein Fahrzeug fährt konstant $${v}$ m/s. Welche Strecke legt es in $${tm}$ min zurück?`, given: [G('v', v, 'm/s'), G('t', tm, 'min')], find: 's', formula: t`s = v\,t`,
      steps: [t`$t = ${tm}\cdot60 = ${tm * 60}$ s`, t`$s = ${v}\cdot${tm * 60} = ${s}$ m`], answer: s, unit: 'm', explanation: 'Minuten zuerst in Sekunden umrechnen.' };
  }),
  gen('avg-speed', 'k-geschwindigkeit', 3, (r) => {
    const v1 = r.pick([30, 40, 50, 60, 80, 90]), v2 = r.pick([20, 40, 60, 100, 120]); const va = (2 * v1 * v2) / (v1 + v2);
    return { title: 'Durchschnittsgeschwindigkeit', text: t`Hinweg mit $${v1}$ km/h, Rückweg (gleiche Strecke) mit $${v2}$ km/h. Durchschnittsgeschwindigkeit?`, given: [G('v_1', v1, 'km/h'), G('v_2', v2, 'km/h')], find: t`\bar v`, formula: t`\bar v = \frac{2v_1v_2}{v_1+v_2}`,
      steps: [t`Gesamtstrecke $2d$, Gesamtzeit $d/v_1 + d/v_2$`, t`$\bar v = \frac{2\cdot${v1}\cdot${v2}}{${v1 + v2}} = ${n(va)}$ km/h`], answer: va, unit: 'km/h', explanation: 'Man ist länger mit der langsamen Geschwindigkeit unterwegs – harmonisches Mittel.' };
  }),
  gen('v-at', 'k-beschleunigt', 1, (r) => {
    const v0 = r.int(0, 10), a = r.range(0.5, 5, 0.5), T = r.int(2, 12); const v = v0 + a * T;
    return { title: 'Geschwindigkeit bei Beschleunigung', text: t`Ein Wagen hat $v_0 = ${v0}$ m/s und beschleunigt mit $${n(a)}$ m/s². Wie schnell ist er nach $${T}$ s?`, given: [G('v_0', v0, 'm/s'), G('a', a, 'm/s²'), G('t', T, 's')], find: 'v', formula: t`v = v_0 + at`,
      steps: [t`$v = ${v0} + ${n(a)}\cdot${T} = ${n(v)}$ m/s`], answer: v, unit: 'm/s', explanation: 'Geschwindigkeit wächst linear mit der Zeit.' };
  }),
  gen('fall-time', 'k-beschleunigt', 2, (r) => {
    const h = r.pick([5, 10, 20, 45, 80, 125, 30, 60]); const tt = Math.sqrt((2 * h) / K.g);
    return { title: 'Freier Fall: Fallzeit', text: t`Ein Stein fällt aus $${h}$ m Höhe (ohne Luftwiderstand). Wie lange dauert der Fall?`, given: [G('h', h, 'm'), G('g', 9.81, 'm/s²')], find: 't', formula: t`t = \sqrt{\frac{2h}{g}}`,
      steps: [t`Aus $h = \tfrac12gt^2$ folgt $t = \sqrt{2h/g}$`, t`$t = \sqrt{2\cdot${h}/9{,}81} = ${n(tt)}$ s`], answer: tt, unit: 's', explanation: 'Weg-Zeit-Gesetz nach t umstellen.' };
  }),
  gen('fall-v', 'k-beschleunigt', 2, (r) => {
    const h = r.pick([2, 5, 10, 15, 20, 50]); const v = Math.sqrt(2 * K.g * h);
    return { title: 'Freier Fall: Aufprallgeschwindigkeit', text: t`Mit welcher Geschwindigkeit trifft ein Körper nach $${h}$ m freiem Fall auf?`, given: [G('h', h, 'm')], find: 'v', formula: t`v = \sqrt{2gh}`,
      steps: [t`$v^2 = 2gh = 2\cdot9{,}81\cdot${h}$`, t`$v = ${n(v)}$ m/s`], answer: v, unit: 'm/s', explanation: 'Zeitfreie Gleichung oder Energieerhaltung.' };
  }),
  gen('brake', 'k-beschleunigt', 3, (r) => {
    const vk = r.pick([30, 50, 70, 100, 120]), a = r.pick([4, 5, 6, 7, 8]); const v0 = vk / 3.6; const s = (v0 * v0) / (2 * a);
    return { title: 'Bremsweg', text: t`Ein Auto bremst von $${vk}$ km/h mit $${a}$ m/s² bis zum Stillstand. Wie lang ist der Bremsweg?`, given: [G('v_0', vk, 'km/h'), G('a', -a, 'm/s²')], find: 's', formula: t`s = \frac{v_0^2}{2|a|}`,
      steps: [t`$v_0 = ${vk}/3{,}6 = ${n(v0)}$ m/s`, t`$s = ${n(v0)}^2/(2\cdot${a}) = ${n(s)}$ m`], answer: s, unit: 'm', explanation: 'Doppelte Geschwindigkeit ⇒ vierfacher Bremsweg.' };
  }),
  gen('range', 'k-wurf', 3, (r) => {
    const v0 = r.int(8, 30), a = r.pick([15, 20, 30, 35, 45, 50, 60, 70]); const W = (v0 * v0 * Math.sin(deg(2 * a))) / K.g;
    return { title: 'Wurfweite', text: t`Ein Ball wird vom Boden mit $${v0}$ m/s unter $${a}^\circ$ abgeworfen. Wie weit fliegt er (ohne Luftwiderstand)?`, given: [G('v_0', v0, 'm/s'), G(t`\alpha`, a, '°')], find: 'W', formula: t`W = \frac{v_0^2\sin 2\alpha}{g}`,
      steps: [t`$\sin(2\cdot${a}^\circ) = ${n(Math.sin(deg(2 * a)))}$`, t`$W = ${v0 * v0}\cdot${n(Math.sin(deg(2 * a)))}/9{,}81 = ${n(W)}$ m`], answer: W, unit: 'm', explanation: 'Gilt nur bei gleicher Abwurf- und Landehöhe.' };
  }),
  gen('height', 'k-wurf', 3, (r) => {
    const v0 = r.int(10, 30), a = r.pick([30, 45, 60, 75]); const H = (v0 * Math.sin(deg(a))) ** 2 / (2 * K.g);
    return { title: 'Wurfhöhe', text: t`Maximale Höhe eines Wurfs mit $v_0 = ${v0}$ m/s unter $${a}^\circ$ (Start am Boden)?`, given: [G('v_0', v0, 'm/s'), G(t`\alpha`, a, '°')], find: 'H', formula: t`H = \frac{(v_0\sin\alpha)^2}{2g}`,
      steps: [t`$v_{0y} = ${v0}\cdot\sin${a}^\circ = ${n(v0 * Math.sin(deg(a)))}$ m/s`, t`$H = ${n(v0 * Math.sin(deg(a)))}^2/19{,}62 = ${n(H)}$ m`], answer: H, unit: 'm', explanation: 'Nur die Vertikalkomponente bestimmt die Höhe.' };
  }),
  gen('horiz', 'k-wurf', 4, (r) => {
    const h = r.pick([1.25, 5, 10, 20, 45]), v = r.int(3, 25); const tt = Math.sqrt((2 * h) / K.g); const x = v * tt;
    return { title: 'Waagerechter Wurf', text: t`Ein Ball rollt mit $${v}$ m/s waagerecht von einem $${n(h)}$ m hohen Tisch. In welcher Entfernung landet er?`, given: [G('v_x', v, 'm/s'), G('h', h, 'm')], find: 'x', formula: t`x = v_x\sqrt{\frac{2h}{g}}`,
      steps: [t`Fallzeit $t = \sqrt{2\cdot${n(h)}/9{,}81} = ${n(tt)}$ s`, t`$x = ${v}\cdot${n(tt)} = ${n(x)}$ m`], answer: x, unit: 'm', explanation: 'Horizontal gleichförmig, vertikal freier Fall – unabhängig voneinander.' };
  }),
  gen('fma', 'k-newton', 1, (r) => {
    const m = r.pick([2, 5, 10, 70, 800, 1200, 1500]), a = r.range(0.5, 4, 0.5); const F = m * a;
    return { title: 'Grundgesetz', text: t`Welche resultierende Kraft beschleunigt $${m}$ kg mit $${n(a)}$ m/s²?`, given: [G('m', m, 'kg'), G('a', a, 'm/s²')], find: 'F', formula: t`F = ma`,
      steps: [t`$F = ${m}\cdot${n(a)} = ${n(F)}$ N`], answer: F, unit: 'N', explanation: '2. Newtonsches Gesetz.' };
  }),
  gen('atwood', 'k-newton', 4, (r) => {
    const m1 = r.int(1, 5), m2 = m1 + r.int(1, 5); const a = ((m2 - m1) * K.g) / (m1 + m2);
    return { title: 'Atwood-Maschine', text: t`Über eine masselose Rolle hängen $m_1 = ${m1}$ kg und $m_2 = ${m2}$ kg. Beschleunigung des Systems?`, given: [G('m_1', m1, 'kg'), G('m_2', m2, 'kg')], find: 'a', formula: t`a = \frac{(m_2 - m_1)g}{m_1 + m_2}`,
      steps: [t`Freikörperbilder: $m_2g - S = m_2a$, $S - m_1g = m_1a$`, t`$a = \frac{${m2 - m1}\cdot9{,}81}{${m1 + m2}} = ${n(a)}$ m/s²`], answer: a, unit: 'm/s²', explanation: 'Antreibend wirkt nur die Gewichtsdifferenz, beschleunigt werden beide Massen.' };
  }),
  gen('elevator', 'k-newton', 3, (r) => {
    const m = r.int(50, 90), a = r.range(0.5, 3, 0.5), up = r.next() > 0.5; const N = m * (K.g + (up ? a : -a));
    return { title: 'Aufzug', text: t`Eine Person ($${m}$ kg) steht im Aufzug, der mit $${n(a)}$ m/s² nach ${up ? 'oben' : 'unten'} beschleunigt. Welche Kraft zeigt die Waage an?`, given: [G('m', m, 'kg'), G('a', a, 'm/s²')], find: 'F_N', formula: t`F_N = m(g \pm a)`,
      steps: [t`$F_N - mg = m\cdot(${up ? '+' : '-'}a)$`, t`$F_N = ${m}\cdot(9{,}81 ${up ? '+' : '-'} ${n(a)}) = ${n(N)}$ N`], answer: N, unit: 'N', explanation: 'Die Normalkraft muss Gewicht und Beschleunigung liefern.' };
  }),
  gen('friction', 'k-kraefte', 2, (r) => {
    const m = r.int(5, 80), mu = r.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.6]); const F = mu * m * K.g;
    return { title: 'Gleitreibung', text: t`Eine Kiste ($${m}$ kg) wird mit konstanter Geschwindigkeit über den Boden geschoben, $\mu_G = ${n(mu)}$. Welche Kraft ist nötig?`, given: [G('m', m, 'kg'), G(t`\mu_G`, mu, '')], find: 'F', formula: t`F = \mu_G mg`,
      steps: [t`$F_N = mg = ${n(m * K.g)}$ N`, t`$F = ${n(mu)}\cdot${n(m * K.g)} = ${n(F)}$ N`], answer: F, unit: 'N', explanation: 'Konstante Geschwindigkeit ⇒ Kräftegleichgewicht.' };
  }),
  gen('incline', 'k-kraefte', 4, (r) => {
    const a = r.pick([25, 30, 35, 40, 45]), mu = r.pick([0.1, 0.15, 0.2, 0.25, 0.3]); const acc = K.g * (Math.sin(deg(a)) - mu * Math.cos(deg(a)));
    return { title: 'Schiefe Ebene mit Reibung', text: t`Ein Klotz rutscht eine $${a}^\circ$-Ebene hinunter ($\mu_G = ${n(mu)}$). Beschleunigung?`, given: [G(t`\alpha`, a, '°'), G(t`\mu_G`, mu, '')], find: 'a', formula: t`a = g(\sin\alpha - \mu_G\cos\alpha)`,
      steps: [t`$\sin ${a}^\circ = ${n(Math.sin(deg(a)))}$, $\cos ${a}^\circ = ${n(Math.cos(deg(a)))}$`, t`$a = 9{,}81(${n(Math.sin(deg(a)))} - ${n(mu * Math.cos(deg(a)))}) = ${n(acc)}$ m/s²`], answer: acc, unit: 'm/s²', explanation: 'Hangabtrieb minus Reibung; die Masse kürzt sich.' };
  }),
  gen('centripetal', 'k-kreis', 2, (r) => {
    const m = r.pick([800, 1000, 1200, 1500]), v = r.int(10, 30), R = r.pick([30, 50, 80, 100, 150]); const F = (m * v * v) / R;
    return { title: 'Zentripetalkraft', text: t`Ein Auto ($${m}$ kg) fährt mit $${v}$ m/s durch eine Kurve mit $R = ${R}$ m. Benötigte Zentripetalkraft?`, given: [G('m', m, 'kg'), G('v', v, 'm/s'), G('R', R, 'm')], find: 'F_Z', formula: t`F_Z = \frac{mv^2}{R}`,
      steps: [t`$F_Z = ${m}\cdot${v * v}/${R} = ${n(F)}$ N`], answer: F, unit: 'N', explanation: 'Diese Kraft müssen die Reifen per Haftreibung liefern.' };
  }),
  gen('loop', 'k-kreis', 4, (r) => {
    const R = r.pick([5, 8, 10, 12, 20]); const v = Math.sqrt(K.g * R);
    return { title: 'Looping', text: t`Mindestgeschwindigkeit am höchsten Punkt eines Loopings mit $R = ${R}$ m?`, given: [G('R', R, 'm')], find: t`v_{\min}`, formula: t`v_{\min} = \sqrt{gR}`,
      steps: [t`Grenzfall: Gewichtskraft allein liefert die Zentripetalkraft, $mg = mv^2/R$`, t`$v = \sqrt{9{,}81\cdot${R}} = ${n(v)}$ m/s`], answer: v, unit: 'm/s', explanation: 'Darunter würde der Wagen die Schiene verlassen.' };
  }),
  gen('ekin', 'k-energie', 1, (r) => {
    const m = r.pick([0.5, 2, 10, 75, 1000]), v = r.int(2, 30); const E = 0.5 * m * v * v;
    return { title: 'Kinetische Energie', text: t`Berechne die kinetische Energie von $${n(m)}$ kg bei $${v}$ m/s.`, given: [G('m', m, 'kg'), G('v', v, 'm/s')], find: t`E_{\text{kin}}`, formula: t`E = \tfrac12mv^2`,
      steps: [t`$E = 0{,}5\cdot${n(m)}\cdot${v * v} = ${n(E)}$ J`], answer: E, unit: 'J', explanation: 'Quadrat der Geschwindigkeit nicht vergessen.' };
  }),
  gen('energy-v', 'k-energie', 2, (r) => {
    const h = r.pick([1, 3, 5, 12, 20, 40]); const v = Math.sqrt(2 * K.g * h);
    return { title: 'Energieerhaltung', text: t`Eine reibungsfreie Achterbahn startet aus der Ruhe $${h}$ m über dem tiefsten Punkt. Geschwindigkeit dort?`, given: [G(t`\Delta h`, h, 'm')], find: 'v', formula: t`mg\Delta h = \tfrac12mv^2`,
      steps: [t`Masse kürzt sich: $v = \sqrt{2g\Delta h}$`, t`$v = \sqrt{2\cdot9{,}81\cdot${h}} = ${n(v)}$ m/s`], answer: v, unit: 'm/s', explanation: 'Potentielle wird in kinetische Energie umgewandelt.' };
  }),
  gen('spring-launch', 'k-energie', 4, (r) => {
    const D = r.pick([200, 400, 600, 800, 1000]), x = r.pick([0.05, 0.08, 0.1, 0.12]), m = r.pick([0.01, 0.02, 0.05]); const E = 0.5 * D * x * x; const h = E / (m * K.g);
    return { title: 'Federkanone', text: t`Eine Feder ($D = ${D}$ N/m) wird um $${n(x * 100)}$ cm gestaucht und schießt eine Kugel ($${n(m * 1000)}$ g) senkrecht nach oben. Steighöhe?`, given: [G('D', D, 'N/m'), G('x', x, 'm'), G('m', m, 'kg')], find: 'h', formula: t`\tfrac12Dx^2 = mgh`,
      steps: [t`$E = 0{,}5\cdot${D}\cdot${n(x)}^2 = ${n(E)}$ J`, t`$h = E/(mg) = ${n(E)}/(${n(m)}\cdot9{,}81) = ${n(h)}$ m`], answer: h, unit: 'm', explanation: 'Federenergie wird vollständig zu Lageenergie.' };
  }),
  gen('inelastic', 'k-impuls', 2, (r) => {
    const m1 = r.int(1, 6), m2 = r.int(1, 6), v1 = r.int(1, 8), v2 = r.int(-3, 3); const v = (m1 * v1 + m2 * v2) / (m1 + m2);
    return { title: 'Unelastischer Stoß', text: t`Wagen 1 ($${m1}$ kg, $${v1}$ m/s) stößt auf Wagen 2 ($${m2}$ kg, $${v2}$ m/s); sie koppeln. Gemeinsame Geschwindigkeit?`, given: [G('m_1', m1, 'kg'), G('v_1', v1, 'm/s'), G('m_2', m2, 'kg'), G('v_2', v2, 'm/s')], find: "v'", formula: t`v' = \frac{m_1v_1 + m_2v_2}{m_1+m_2}`,
      steps: [t`Gesamtimpuls $p = ${m1 * v1} + (${m2 * v2}) = ${m1 * v1 + m2 * v2}$ kg m/s`, t`$v' = ${m1 * v1 + m2 * v2}/${m1 + m2} = ${n(v)}$ m/s`], answer: v, unit: 'm/s', explanation: 'Impuls bleibt erhalten, kinetische Energie nicht.' };
  }),
  gen('elastic', 'k-impuls', 4, (r) => {
    const m1 = r.int(1, 6), m2 = r.int(1, 6), v1 = r.int(2, 8); const v1p = ((m1 - m2) * v1) / (m1 + m2);
    return { title: 'Elastischer Stoß', text: t`Kugel 1 ($${m1}$ kg, $${v1}$ m/s) stößt zentral und elastisch auf ruhende Kugel 2 ($${m2}$ kg). Geschwindigkeit von Kugel 1 danach?`, given: [G('m_1', m1, 'kg'), G('m_2', m2, 'kg'), G('v_1', v1, 'm/s')], find: "v_1'", formula: t`v_1' = \frac{(m_1-m_2)v_1}{m_1+m_2}`,
      steps: [t`Impuls- und Energieerhaltung kombiniert`, t`$v_1' = \frac{(${m1}-${m2})\cdot${v1}}{${m1 + m2}} = ${n(v1p)}$ m/s`], answer: v1p, unit: 'm/s', explanation: 'Negatives Ergebnis: Kugel 1 prallt zurück.' };
  }),
  gen('torque', 'k-rotation', 1, (r) => {
    const rr = r.pick([0.15, 0.2, 0.25, 0.3, 0.4]), F = r.int(20, 150), a = r.pick([90, 60, 45, 30]); const M = rr * F * Math.sin(deg(a));
    return { title: 'Drehmoment', text: t`Kraft $${F}$ N greift im Abstand $${n(rr)}$ m an, Winkel zum Hebel $${a}^\circ$. Drehmoment?`, given: [G('r', rr, 'm'), G('F', F, 'N'), G(t`\theta`, a, '°')], find: 'M', formula: t`M = rF\sin\theta`,
      steps: [t`$M = ${n(rr)}\cdot${F}\cdot\sin ${a}^\circ = ${n(M)}$ N m`], answer: M, unit: 'N·m', explanation: 'Nur die Kraftkomponente senkrecht zum Hebel dreht.' };
  }),
  gen('seesaw', 'k-rotation', 2, (r) => {
    const m1 = r.int(20, 40), r1 = r.pick([1.5, 2, 2.5]), m2 = m1 + r.int(5, 30); const r2 = (m1 * r1) / m2;
    return { title: 'Hebelgesetz', text: t`Kind A ($${m1}$ kg) sitzt $${n(r1)}$ m vom Drehpunkt einer Wippe. Wo muss Kind B ($${m2}$ kg) sitzen?`, given: [G('m_A', m1, 'kg'), G('r_A', r1, 'm'), G('m_B', m2, 'kg')], find: 'r_B', formula: t`m_Ar_A = m_Br_B`,
      steps: [t`$r_B = ${m1}\cdot${n(r1)}/${m2} = ${n(r2)}$ m`], answer: r2, unit: 'm', explanation: 'Drehmomente im Gleichgewicht.' };
  }),
  gen('rolling', 'k-traegheit', 4, (r) => {
    const h = r.pick([0.5, 1, 2, 3]); const body = r.pick([['Vollzylinder', 0.5], ['Vollkugel', 0.4], ['Hohlzylinder', 1]] as const); const v = Math.sqrt((2 * K.g * h) / (1 + body[1]));
    return { title: 'Rollen auf der Rampe', text: t`Ein ${body[0]} rollt ohne Schlupf aus $${n(h)}$ m Höhe herab. Endgeschwindigkeit?`, given: [G('h', h, 'm'), G('J', t`${n(body[1])}\,mR^2`, '')], find: 'v', formula: t`v = \sqrt{\frac{2gh}{1 + J/(mR^2)}}`,
      steps: [t`$mgh = \tfrac12mv^2 + \tfrac12J\omega^2$ mit $\omega = v/R$`, t`$v = \sqrt{19{,}62\cdot${n(h)}/${n(1 + body[1])}} = ${n(v)}$ m/s`], answer: v, unit: 'm/s', explanation: 'Ein Teil der Energie steckt in der Rotation.' };
  }),
  gen('erot', 'k-traegheit', 2, (r) => {
    const J = r.pick([0.5, 1, 2, 4, 10]), w = r.int(5, 40); const E = 0.5 * J * w * w;
    return { title: 'Rotationsenergie', text: t`Schwungrad: $J = ${n(J)}$ kg m², $\omega = ${w}$ rad/s. Rotationsenergie?`, given: [G('J', J, 'kg·m²'), G(t`\omega`, w, 'rad/s')], find: t`E_{\text{rot}}`, formula: t`E = \tfrac12J\omega^2`,
      steps: [t`$E = 0{,}5\cdot${n(J)}\cdot${w * w} = ${n(E)}$ J`], answer: E, unit: 'J', explanation: 'Analog zu ½mv².' };
  }),
  gen('spring-T', 'k-schwingung', 2, (r) => {
    const m = r.pick([0.1, 0.2, 0.5, 1, 2]), D = r.pick([10, 20, 50, 100, 200]); const T = 2 * Math.PI * Math.sqrt(m / D);
    return { title: 'Federpendel', text: t`Periodendauer eines Federpendels mit $m = ${n(m)}$ kg und $D = ${D}$ N/m?`, given: [G('m', m, 'kg'), G('D', D, 'N/m')], find: 'T', formula: t`T = 2\pi\sqrt{m/D}`,
      steps: [t`$T = 2\pi\sqrt{${n(m)}/${D}} = 2\pi\cdot${n(Math.sqrt(m / D))}$`, t`$T = ${n(T)}$ s`], answer: T, unit: 's', explanation: 'Schwerere Masse ⇒ langsamer, steifere Feder ⇒ schneller.' };
  }),
  gen('pend-L', 'k-schwingung', 3, (r) => {
    const T = r.pick([1, 1.5, 2, 2.5, 3]); const L = (K.g * T * T) / (4 * Math.PI * Math.PI);
    return { title: 'Fadenpendel', text: t`Welche Länge braucht ein Fadenpendel für $T = ${n(T)}$ s ($g = 9{,}81$ m/s²)?`, given: [G('T', T, 's')], find: 'L', formula: t`L = \frac{gT^2}{4\pi^2}`,
      steps: [t`$T = 2\pi\sqrt{L/g}$ quadrieren und umstellen`, t`$L = 9{,}81\cdot${n(T * T)}/39{,}48 = ${n(L)}$ m`], answer: L, unit: 'm', explanation: 'T² ∝ L.' };
  }),

  // ───────────── ELEKTRO ─────────────
  gen('coulomb', 'e-coulomb', 3, (r) => {
    const q1 = r.pick([1, 2, 3, 5]), q2 = r.pick([1, 2, 4, 6]), d = r.pick([0.05, 0.1, 0.2, 0.3]); const F = (K.k * q1 * 1e-6 * q2 * 1e-6) / (d * d);
    return { title: 'Coulombkraft', text: t`Zwei Ladungen $${q1}\,\mu$C und $${q2}\,\mu$C sind $${n(d * 100)}$ cm voneinander entfernt. Kraft?`, given: [G('q_1', q1 * 1e-6, 'C'), G('q_2', q2 * 1e-6, 'C'), G('r', d, 'm')], find: 'F', formula: t`F = k\frac{q_1q_2}{r^2}`,
      steps: [t`$F = 8{,}99\cdot10^9\cdot\frac{${q1}\cdot10^{-6}\cdot${q2}\cdot10^{-6}}{${n(d)}^2}$`, t`$F = ${n(F)}$ N`], answer: F, unit: 'N', explanation: 'µC = 10⁻⁶ C; Abstand quadrieren.' };
  }),
  gen('E-plate', 'e-feld', 1, (r) => {
    const U = r.pick([50, 100, 200, 500, 1000]), d = r.pick([1, 2, 4, 5, 10]); const E = U / (d * 1e-3);
    return { title: 'Homogenes Feld', text: t`Plattenkondensator: $U = ${U}$ V, Abstand $${d}$ mm. Feldstärke?`, given: [G('U', U, 'V'), G('d', d * 1e-3, 'm')], find: 'E', formula: t`E = U/d`,
      steps: [t`$E = ${U}/${n(d * 1e-3)} = ${n(E)}$ V/m`], answer: E, unit: 'V/m', explanation: 'mm in m umrechnen.' };
  }),
  gen('e-acc', 'e-feld', 4, (r) => {
    const E = r.pick([100, 500, 1000, 5000]); const a = (K.e * E) / K.me;
    return { title: 'Elektron im Feld', text: t`Welche Beschleunigung erfährt ein Elektron im Feld $E = ${E}$ V/m?`, given: [G('E', E, 'V/m')], find: 'a', formula: t`a = \frac{eE}{m_e}`,
      steps: [t`$F = eE = ${n(K.e * E)}$ N`, t`$a = F/m_e = ${n(a)}$ m/s²`], answer: a, unit: 'm/s²', explanation: 'Die winzige Masse führt zu riesigen Beschleunigungen.' };
  }),
  gen('W-qU', 'e-potential', 2, (r) => {
    const q = r.pick([1, 2, 5, 10]), U = r.pick([6, 9, 12, 24, 230]); const W = q * 1e-6 * U;
    return { title: 'Arbeit im Feld', text: t`Welche Energie gewinnt eine Ladung $${q}\,\mu$C beim Durchlaufen von $${U}$ V?`, given: [G('q', q * 1e-6, 'C'), G('U', U, 'V')], find: 'W', formula: t`W = qU`,
      steps: [t`$W = ${q}\cdot10^{-6}\cdot${U} = ${n(W)}$ J`], answer: W, unit: 'J', explanation: 'Spannung = Energie pro Ladung.' };
  }),
  gen('e-speed', 'e-potential', 4, (r) => {
    const U = r.pick([100, 500, 1000, 2000, 5000]); const v = Math.sqrt((2 * K.e * U) / K.me);
    return { title: 'Elektronenkanone', text: t`Elektronen werden aus der Ruhe mit $${U}$ V beschleunigt. Endgeschwindigkeit (klassisch)?`, given: [G('U', U, 'V')], find: 'v', formula: t`eU = \tfrac12m_ev^2`,
      steps: [t`$v = \sqrt{2eU/m_e} = \sqrt{2\cdot1{,}602\cdot10^{-19}\cdot${U}/9{,}109\cdot10^{-31}}$`, t`$v = ${n(v)}$ m/s`], answer: v, unit: 'm/s', explanation: 'Energieerhaltung: elektrische in kinetische Energie.' };
  }),
  gen('ohm', 'e-ohm', 1, (r) => {
    const U = r.pick([4.5, 9, 12, 24, 230]), I = r.pick([0.1, 0.2, 0.5, 1, 2]); const R = U / I;
    return { title: 'Ohmsches Gesetz', text: t`An einem Widerstand liegen $${n(U)}$ V, es fließen $${n(I)}$ A. Widerstand?`, given: [G('U', U, 'V'), G('I', I, 'A')], find: 'R', formula: t`R = U/I`,
      steps: [t`$R = ${n(U)}/${n(I)} = ${n(R)}\,\Omega$`], answer: R, unit: 'Ω', explanation: 'U = R·I nach R umgestellt.' };
  }),
  gen('wire', 'e-ohm', 3, (r) => {
    const mat = r.pick([['Kupfer', 1.7e-8], ['Aluminium', 2.7e-8], ['Konstantan', 4.9e-7]] as const), L = r.pick([10, 25, 50, 100]), A = r.pick([0.5, 1, 1.5, 2.5]); const R = (mat[1] * L) / (A * 1e-6);
    return { title: 'Drahtwiderstand', text: t`${mat[0]}draht ($\rho = ${n(mat[1])}\,\Omega$ m), Länge $${L}$ m, Querschnitt $${n(A)}$ mm². Widerstand?`, given: [G(t`\rho`, mat[1], 'Ω·m'), G(t`\ell`, L, 'm'), G('A', A * 1e-6, 'm²')], find: 'R', formula: t`R = \rho\ell/A`,
      steps: [t`$A = ${n(A)}\cdot10^{-6}$ m²`, t`$R = ${n(mat[1])}\cdot${L}/${n(A * 1e-6)} = ${n(R)}\,\Omega$`], answer: R, unit: 'Ω', explanation: 'mm² → m²: Faktor 10⁻⁶.' };
  }),
  gen('parallel', 'e-schaltungen', 2, (r) => {
    const R1 = r.pick([10, 20, 30, 47, 100]), R2 = r.pick([10, 15, 22, 60, 150]); const R = (R1 * R2) / (R1 + R2);
    return { title: 'Parallelschaltung', text: t`$R_1 = ${R1}\,\Omega$ und $R_2 = ${R2}\,\Omega$ sind parallel geschaltet. Ersatzwiderstand?`, given: [G('R_1', R1, 'Ω'), G('R_2', R2, 'Ω')], find: 'R', formula: t`R = \frac{R_1R_2}{R_1 + R_2}`,
      steps: [t`$R = \frac{${R1}\cdot${R2}}{${R1 + R2}} = ${n(R)}\,\Omega$`], answer: R, unit: 'Ω', explanation: 'Kleiner als der kleinste Einzelwiderstand.' };
  }),
  gen('mixed', 'e-schaltungen', 4, (r) => {
    const Ra = r.pick([2, 4, 5, 10]), R1 = r.pick([6, 12, 20]), R2 = r.pick([3, 6, 12, 30]), U = r.pick([12, 24, 36]);
    const Rp = (R1 * R2) / (R1 + R2), R = Ra + Rp, I = U / R, Up = I * Rp, I2 = Up / R2;
    return { title: 'Gemischte Schaltung', text: t`$R_a = ${Ra}\,\Omega$ in Reihe mit ($R_1 = ${R1}\,\Omega \parallel R_2 = ${R2}\,\Omega$) an $${U}$ V. Strom durch $R_2$?`, given: [G('R_a', Ra, 'Ω'), G('R_1', R1, 'Ω'), G('R_2', R2, 'Ω'), G('U', U, 'V')], find: 'I_2', formula: t`I_2 = \frac{U_p}{R_2}`,
      steps: [t`$R_p = ${n(Rp)}\,\Omega$, $R = ${n(R)}\,\Omega$, $I = ${n(I)}$ A`, t`$U_p = I R_p = ${n(Up)}$ V`, t`$I_2 = ${n(Up)}/${R2} = ${n(I2)}$ A`], answer: I2, unit: 'A', explanation: 'Erst Ersatzwiderstand, dann Gesamtstrom, dann Teilspannung, dann Teilstrom.' };
  }),
  gen('power-I', 'e-leistung', 1, (r) => {
    const P = r.pick([60, 100, 1000, 2000, 2300]), U = r.pick([12, 230]); const I = P / U;
    return { title: 'Elektrische Leistung', text: t`Ein Gerät nimmt $${P}$ W an $${U}$ V auf. Stromstärke?`, given: [G('P', P, 'W'), G('U', U, 'V')], find: 'I', formula: t`P = UI`,
      steps: [t`$I = ${P}/${U} = ${n(I)}$ A`], answer: I, unit: 'A', explanation: 'P = U·I nach I umstellen.' };
  }),
  gen('line-loss', 'e-leistung', 4, (r) => {
    const P = r.pick([0.5, 1, 2, 5]), U = r.pick([10, 20, 110, 220]), R = r.pick([1, 2, 5]); const I = (P * 1e6) / (U * 1e3); const Pv = I * I * R;
    return { title: 'Leitungsverluste', text: t`$${n(P)}$ MW werden bei $${U}$ kV über eine Leitung mit $${R}\,\Omega$ übertragen. Verlustleistung?`, given: [G('P', P * 1e6, 'W'), G('U', U * 1e3, 'V'), G('R', R, 'Ω')], find: 'P_V', formula: t`P_V = I^2R,\; I = P/U`,
      steps: [t`$I = ${n(P * 1e6)}/${n(U * 1e3)} = ${n(I)}$ A`, t`$P_V = ${n(I)}^2\cdot${R} = ${n(Pv)}$ W`], answer: Pv, unit: 'W', explanation: 'Hohe Spannung ⇒ kleiner Strom ⇒ geringe Verluste.' };
  }),
  gen('tau', 'e-kondensator', 2, (r) => {
    const R = r.pick([1, 2.2, 4.7, 10, 47]), C = r.pick([10, 47, 100, 220, 470]); const tau = R * 1e3 * C * 1e-6;
    return { title: 'Zeitkonstante', text: t`RC-Glied: $R = ${n(R)}$ kΩ, $C = ${C}\,\mu$F. Zeitkonstante?`, given: [G('R', R * 1e3, 'Ω'), G('C', C * 1e-6, 'F')], find: t`\tau`, formula: t`\tau = RC`,
      steps: [t`$\tau = ${n(R * 1e3)}\cdot${n(C * 1e-6)} = ${n(tau)}$ s`], answer: tau, unit: 's', explanation: 'kΩ·µF = ms.' };
  }),
  gen('discharge', 'e-kondensator', 4, (r) => {
    const U0 = r.pick([5, 9, 12, 24]), frac = r.pick([0.5, 0.25, 0.1, 0.2]), tau = r.pick([0.1, 0.47, 1, 2.2]); const tt = tau * Math.log(1 / frac);
    return { title: 'Kondensatorentladung', text: t`Ein Kondensator ($${U0}$ V) entlädt sich mit $\tau = ${n(tau)}$ s. Wann ist die Spannung auf $${n(U0 * frac)}$ V gefallen?`, given: [G('U_0', U0, 'V'), G(t`\tau`, tau, 's'), G('U', U0 * frac, 'V')], find: 't', formula: t`t = \tau\ln\frac{U_0}{U}`,
      steps: [t`$U = U_0e^{-t/\tau}$ ⇒ $t = \tau\ln(U_0/U)$`, t`$t = ${n(tau)}\cdot\ln ${n(1 / frac)} = ${n(tt)}$ s`], answer: tt, unit: 's', explanation: 'Logarithmieren der Exponentialfunktion.' };
  }),
  gen('cap-energy', 'e-kondensator', 2, (r) => {
    const C = r.pick([100, 470, 1000, 2200]), U = r.pick([5, 12, 16, 25, 50]); const E = 0.5 * C * 1e-6 * U * U;
    return { title: 'Energie im Kondensator', text: t`Energie in einem $${C}\,\mu$F-Kondensator bei $${U}$ V?`, given: [G('C', C * 1e-6, 'F'), G('U', U, 'V')], find: 'E', formula: t`E = \tfrac12CU^2`,
      steps: [t`$E = 0{,}5\cdot${n(C * 1e-6)}\cdot${U * U} = ${n(E)}$ J`], answer: E, unit: 'J', explanation: 'Energie wächst quadratisch mit der Spannung.' };
  }),
  gen('wire-force', 'e-magnet', 2, (r) => {
    const I = r.pick([1, 2, 5, 10]), L = r.pick([0.1, 0.2, 0.5]), B = r.pick([0.05, 0.1, 0.2, 0.5]); const F = I * L * B;
    return { title: 'Kraft auf Leiter', text: t`Ein Leiter ($${n(L)}$ m, $${I}$ A) steht senkrecht in $B = ${n(B)}$ T. Kraft?`, given: [G('I', I, 'A'), G(t`\ell`, L, 'm'), G('B', B, 'T')], find: 'F', formula: t`F = I\ell B`,
      steps: [t`$F = ${I}\cdot${n(L)}\cdot${n(B)} = ${n(F)}$ N`], answer: F, unit: 'N', explanation: 'Lorentzkraft auf viele bewegte Ladungen.' };
  }),
  gen('radius', 'e-magnet', 4, (r) => {
    const v = r.pick([1e5, 5e5, 1e6, 2e6]), B = r.pick([0.1, 0.2, 0.5, 1]); const R = (K.mp * v) / (K.e * B);
    return { title: 'Teilchen im Magnetfeld', text: t`Ein Proton fliegt mit $${n(v)}$ m/s senkrecht in $B = ${n(B)}$ T. Bahnradius?`, given: [G('v', v, 'm/s'), G('B', B, 'T')], find: 'r', formula: t`r = \frac{mv}{qB}`,
      steps: [t`$qvB = mv^2/r$`, t`$r = \frac{1{,}673\cdot10^{-27}\cdot${n(v)}}{1{,}602\cdot10^{-19}\cdot${n(B)}} = ${n(R)}$ m`], answer: R, unit: 'm', explanation: 'Lorentzkraft wirkt als Zentripetalkraft.' };
  }),
  gen('induct', 'e-induktion', 2, (r) => {
    const N = r.pick([50, 100, 200, 500]), dP = r.pick([0.001, 0.005, 0.01, 0.02]), dt = r.pick([0.01, 0.05, 0.1, 0.2]); const U = (N * dP) / dt;
    return { title: 'Induktionsgesetz', text: t`Der Fluss durch eine Spule ($N = ${N}$) ändert sich in $${n(dt)}$ s um $${n(dP)}$ Wb. Induzierte Spannung (Betrag)?`, given: [G('N', N, ''), G(t`\Delta\Phi`, dP, 'Wb'), G(t`\Delta t`, dt, 's')], find: 'U', formula: t`|U| = N\frac{\Delta\Phi}{\Delta t}`,
      steps: [t`$U = ${N}\cdot${n(dP)}/${n(dt)} = ${n(U)}$ V`], answer: U, unit: 'V', explanation: 'Schnellere Änderung ⇒ höhere Spannung.' };
  }),
  gen('trafo', 'e-induktion', 1, (r) => {
    const N1 = r.pick([500, 1000, 2000]), N2 = r.pick([25, 50, 100, 250]), U1 = 230; const U2 = (U1 * N2) / N1;
    return { title: 'Transformator', text: t`Trafo: $N_1 = ${N1}$, $N_2 = ${N2}$, $U_1 = 230$ V. Sekundärspannung?`, given: [G('N_1', N1, ''), G('N_2', N2, ''), G('U_1', U1, 'V')], find: 'U_2', formula: t`\frac{U_2}{U_1} = \frac{N_2}{N_1}`,
      steps: [t`$U_2 = 230\cdot${N2}/${N1} = ${n(U2)}$ V`], answer: U2, unit: 'V', explanation: 'Idealer Trafo: Spannungen verhalten sich wie Windungszahlen.' };
  }),
  gen('generator', 'e-induktion', 4, (r) => {
    const N = r.pick([50, 100, 200]), A = r.pick([0.01, 0.02, 0.05]), B = r.pick([0.2, 0.5, 1]), f = r.pick([50, 25, 10]); const U = N * B * A * 2 * Math.PI * f;
    return { title: 'Generator', text: t`Generator: $N = ${N}$, $A = ${n(A)}$ m², $B = ${n(B)}$ T, $f = ${f}$ Hz. Scheitelspannung?`, given: [G('N', N, ''), G('A', A, 'm²'), G('B', B, 'T'), G('f', f, 'Hz')], find: t`\hat U`, formula: t`\hat U = NBA\omega`,
      steps: [t`$\omega = 2\pi\cdot${f} = ${n(2 * Math.PI * f)}$ /s`, t`$\hat U = ${N}\cdot${n(B)}\cdot${n(A)}\cdot${n(2 * Math.PI * f)} = ${n(U)}$ V`], answer: U, unit: 'V', explanation: 'Fluss ändert sich sinusförmig.' };
  }),
  gen('em-lambda', 'e-maxwell', 1, (r) => {
    const f = r.pick([[100e6, 'UKW-Radio'], [2.4e9, 'WLAN'], [5e14, 'grünes Licht'], [1e18, 'Röntgen']] as const); const l = K.c / f[0];
    return { title: 'EM-Welle', text: t`Welche Wellenlänge hat eine EM-Welle mit $f = ${n(f[0])}$ Hz (${f[1]})?`, given: [G('f', f[0], 'Hz')], find: t`\lambda`, formula: t`\lambda = c/f`,
      steps: [t`$\lambda = 2{,}998\cdot10^8/${n(f[0])} = ${n(l)}$ m`], answer: l, unit: 'm', explanation: 'Alle EM-Wellen laufen im Vakuum mit c.' };
  }),

  // ───────────── THERMO ─────────────
  gen('ck', 't-temperatur', 1, (r) => {
    const c = r.int(-40, 120);
    return { title: 'Temperaturumrechnung', text: t`Rechne $${c}$ °C in Kelvin um.`, given: [G(t`\vartheta`, c, '°C')], find: 'T', formula: t`T = \vartheta + 273{,}15`,
      steps: [t`$T = ${c} + 273{,}15 = ${n(c + 273.15, 5)}$ K`], answer: c + 273.15, unit: 'K', tol: 0.001, explanation: 'Kelvin-Skala beginnt am absoluten Nullpunkt.' };
  }),
  gen('ekin-gas', 't-temperatur', 4, (r) => {
    const T = r.pick([77, 273, 300, 500, 1000, 6000]); const E = 1.5 * K.kB * T;
    return { title: 'Teilchenenergie', text: t`Mittlere kinetische Energie eines Gasteilchens bei $${T}$ K?`, given: [G('T', T, 'K')], find: t`\langle E\rangle`, formula: t`\langle E\rangle = \tfrac32k_BT`,
      steps: [t`$E = 1{,}5\cdot1{,}381\cdot10^{-23}\cdot${T} = ${n(E)}$ J`], answer: E, unit: 'J', explanation: 'Temperatur ist ein Maß für die mittlere Bewegungsenergie.' };
  }),
  gen('expansion', 't-ausdehnung', 2, (r) => {
    const mat = r.pick([['Stahl', 1.2e-5], ['Aluminium', 2.3e-5], ['Beton', 1.2e-5], ['Kupfer', 1.7e-5]] as const), L = r.pick([10, 20, 30, 50, 100]), dT = r.pick([20, 30, 40, 60]); const dL = mat[1] * L * dT;
    return { title: 'Längenausdehnung', text: t`${mat[0]} ($\alpha = ${n(mat[1])}$ /K), $${L}$ m lang, wird um $${dT}$ K erwärmt. Längenänderung?`, given: [G(t`\alpha`, mat[1], '1/K'), G(t`\ell_0`, L, 'm'), G(t`\Delta T`, dT, 'K')], find: t`\Delta\ell`, formula: t`\Delta\ell = \alpha\ell_0\Delta T`,
      steps: [t`$\Delta\ell = ${n(mat[1])}\cdot${L}\cdot${dT} = ${n(dL)}$ m`], answer: dL, unit: 'm', explanation: 'Lineare Näherung.' };
  }),
  gen('thermal-stress', 't-ausdehnung', 4, (r) => {
    const dT = r.pick([20, 30, 40, 50]); const s = 210e9 * 1.2e-5 * dT;
    return { title: 'Thermische Spannung', text: t`Ein Stahlstab ($E = 210$ GPa, $\alpha = 1{,}2\cdot10^{-5}$ /K) ist zwischen Wänden eingespannt und wird um $${dT}$ K erwärmt. Spannung?`, given: [G('E', 210e9, 'Pa'), G(t`\alpha`, 1.2e-5, '1/K'), G(t`\Delta T`, dT, 'K')], find: t`\sigma`, formula: t`\sigma = E\alpha\Delta T`,
      steps: [t`verhinderte Dehnung $\varepsilon = \alpha\Delta T = ${n(1.2e-5 * dT)}$`, t`$\sigma = E\varepsilon = ${n(s)}$ Pa`], answer: s, unit: 'Pa', explanation: 'Hookesches Gesetz mit verhinderter Wärmedehnung.' };
  }),
  gen('heat', 't-kapazitaet', 1, (r) => {
    const m = r.pick([0.5, 1, 2, 5]), T1 = r.int(10, 25), T2 = r.pick([60, 80, 100]); const Q = m * 4190 * (T2 - T1);
    return { title: 'Wärmemenge', text: t`Wie viel Wärme braucht man, um $${n(m)}$ kg Wasser von $${T1}$ °C auf $${T2}$ °C zu erwärmen? ($c = 4190$ J/(kg K))`, given: [G('m', m, 'kg'), G('c', 4190, 'J/(kg·K)'), G(t`\Delta T`, T2 - T1, 'K')], find: 'Q', formula: t`Q = mc\Delta T`,
      steps: [t`$Q = ${n(m)}\cdot4190\cdot${T2 - T1} = ${n(Q)}$ J`], answer: Q, unit: 'J', explanation: 'ΔT in °C und K ist gleich.' };
  }),
  gen('mixing', 't-kapazitaet', 3, (r) => {
    const m1 = r.pick([0.1, 0.2, 0.3, 0.5]), T1 = r.int(60, 90), m2 = r.pick([0.2, 0.3, 0.5, 1]), T2 = r.int(5, 25); const Tm = (m1 * T1 + m2 * T2) / (m1 + m2);
    return { title: 'Mischtemperatur', text: t`$${n(m1)}$ kg Wasser ($${T1}$ °C) werden mit $${n(m2)}$ kg Wasser ($${T2}$ °C) gemischt. Mischtemperatur?`, given: [G('m_1', m1, 'kg'), G('T_1', T1, '°C'), G('m_2', m2, 'kg'), G('T_2', T2, '°C')], find: 'T_m', formula: t`T_m = \frac{m_1T_1 + m_2T_2}{m_1 + m_2}`,
      steps: [t`Gleiches $c$ kürzt sich`, t`$T_m = \frac{${n(m1 * T1)} + ${n(m2 * T2)}}{${n(m1 + m2)}} = ${n(Tm)}$ °C`], answer: Tm, unit: '°C', explanation: 'Abgegebene Wärme = aufgenommene Wärme.' };
  }),
  gen('gas-V', 't-gas', 2, (r) => {
    const nm = r.pick([0.5, 1, 2, 3]), T = r.pick([273, 300, 350]), p = r.pick([1e5, 2e5, 1.013e5]); const V = (nm * K.R * T) / p;
    return { title: 'Ideales Gas', text: t`Welches Volumen nehmen $${n(nm)}$ mol ideales Gas bei $${T}$ K und $${n(p)}$ Pa ein?`, given: [G('n', nm, 'mol'), G('T', T, 'K'), G('p', p, 'Pa')], find: 'V', formula: t`V = \frac{nRT}{p}`,
      steps: [t`$V = ${n(nm)}\cdot8{,}314\cdot${T}/${n(p)} = ${n(V)}$ m³`], answer: V, unit: 'm³', explanation: '1 m³ = 1000 L.' };
  }),
  gen('tire', 't-gas', 4, (r) => {
    const pu = r.pick([1.8, 2.0, 2.2, 2.5]), T1 = r.int(0, 15), T2 = r.int(30, 50); const p1 = pu + 1; const p2 = (p1 * (T2 + 273.15)) / (T1 + 273.15); const ans = p2 - 1;
    return { title: 'Reifendruck', text: t`Reifenüberdruck $${n(pu)}$ bar bei $${T1}$ °C. Nach der Fahrt hat die Luft $${T2}$ °C (V konst., $p_{\text{atm}} = 1$ bar). Neuer Überdruck?`, given: [G(t`p_{\ddot u,1}`, pu, 'bar'), G('T_1', T1, '°C'), G('T_2', T2, '°C')], find: t`p_{\ddot u,2}`, formula: t`\frac{p_1}{T_1} = \frac{p_2}{T_2}\;(\text{absolut, in K})`,
      steps: [t`absolut $p_1 = ${n(p1)}$ bar, $T_1 = ${n(T1 + 273.15, 5)}$ K, $T_2 = ${n(T2 + 273.15, 5)}$ K`, t`$p_2 = ${n(p1)}\cdot${n((T2 + 273.15) / (T1 + 273.15), 4)} = ${n(p2)}$ bar`, t`Überdruck $= ${n(ans)}$ bar`], answer: ans, unit: 'bar', tol: 0.01, explanation: 'Gasgesetze nur mit absolutem Druck und Kelvin!' };
  }),
  gen('first-law', 't-hauptsatz1', 2, (r) => {
    const Q = r.pick([200, 500, 800, 1200]), W = r.pick([100, 200, 300, 450]); const dU = Q - W;
    return { title: '1. Hauptsatz', text: t`Ein Gas nimmt $${Q}$ J Wärme auf und verrichtet dabei $${W}$ J Arbeit an der Umgebung. Änderung der inneren Energie?`, given: [G('Q', Q, 'J'), G(t`W_{\text{Gas}}`, W, 'J')], find: t`\Delta U`, formula: t`\Delta U = Q + W_{\text{am Gas}} = Q - W_{\text{Gas}}`,
      steps: [t`Am Gas verrichtete Arbeit: $-${W}$ J`, t`$\Delta U = ${Q} - ${W} = ${dU}$ J`], answer: dU, unit: 'J', explanation: 'Vorzeichenkonvention beachten.' };
  }),
  gen('adiabatic', 't-hauptsatz1', 5, (r) => {
    const T1 = r.pick([290, 300, 310]), ratio = r.pick([8, 10, 16, 20]), kap = 1.4; const T2 = T1 * Math.pow(ratio, kap - 1);
    return { title: 'Adiabatische Kompression', text: t`Luft ($\kappa = 1{,}4$, $T_1 = ${T1}$ K) wird adiabatisch auf $1/${ratio}$ ihres Volumens komprimiert. Endtemperatur?`, given: [G('T_1', T1, 'K'), G('V_1/V_2', ratio, ''), G(t`\kappa`, 1.4, '')], find: 'T_2', formula: t`TV^{\kappa-1} = \text{const.}`,
      steps: [t`$T_2 = T_1(V_1/V_2)^{\kappa-1} = ${T1}\cdot${ratio}^{0{,}4}$`, t`$T_2 = ${T1}\cdot${n(Math.pow(ratio, 0.4))} = ${n(T2)}$ K`], answer: T2, unit: 'K', explanation: 'Ohne Wärmeabgabe erhitzt Kompressionsarbeit das Gas (Dieselprinzip).' };
  }),
  gen('melt-S', 't-entropie', 3, (r) => {
    const m = r.pick([0.1, 0.5, 1, 2]); const S = (m * 334000) / 273.15;
    return { title: 'Entropie beim Schmelzen', text: t`$${n(m)}$ kg Eis schmelzen bei 0 °C ($L = 334$ kJ/kg). Entropieänderung?`, given: [G('m', m, 'kg'), G('L', 334000, 'J/kg'), G('T', 273.15, 'K')], find: t`\Delta S`, formula: t`\Delta S = \frac{mL}{T}`,
      steps: [t`$Q = ${n(m * 334000)}$ J`, t`$\Delta S = ${n(m * 334000)}/273{,}15 = ${n(S)}$ J/K`], answer: S, unit: 'J/K', explanation: 'Reversibel bei konstanter Temperatur.' };
  }),
  gen('flow-S', 't-entropie', 4, (r) => {
    const Q = r.pick([500, 1000, 2000]), Th = r.pick([400, 500, 600]), Tc = r.pick([250, 300]); const S = Q / Tc - Q / Th;
    return { title: 'Entropieproduktion', text: t`$${Q}$ J Wärme fließen von einem Reservoir bei $${Th}$ K zu einem bei $${Tc}$ K. Gesamtentropieänderung?`, given: [G('Q', Q, 'J'), G('T_H', Th, 'K'), G('T_K', Tc, 'K')], find: t`\Delta S`, formula: t`\Delta S = \frac{Q}{T_K} - \frac{Q}{T_H}`,
      steps: [t`$\Delta S = ${Q}/${Tc} - ${Q}/${Th} = ${n(Q / Tc)} - ${n(Q / Th)}$`, t`$\Delta S = ${n(S)}$ J/K > 0`], answer: S, unit: 'J/K', explanation: 'Irreversibler Wärmefluss erzeugt Entropie.' };
  }),
  gen('fourier', 't-leitung', 2, (r) => {
    const lam = r.pick([0.04, 0.5, 0.8, 1.5]), A = r.pick([5, 10, 20]), d = r.pick([0.1, 0.2, 0.3]), dT = r.pick([15, 20, 25, 30]); const Q = (lam * A * dT) / d;
    return { title: 'Wärmeleitung', text: t`Wand: $\lambda = ${n(lam)}$ W/(m K), $A = ${A}$ m², $d = ${n(d)}$ m, $\Delta T = ${dT}$ K. Wärmestrom?`, given: [G(t`\lambda`, lam, 'W/(m·K)'), G('A', A, 'm²'), G('d', d, 'm'), G(t`\Delta T`, dT, 'K')], find: t`\dot Q`, formula: t`\dot Q = \lambda A\Delta T/d`,
      steps: [t`$\dot Q = ${n(lam)}\cdot${A}\cdot${dT}/${n(d)} = ${n(Q)}$ W`], answer: Q, unit: 'W', explanation: 'Fourier-Gesetz.' };
  }),
  gen('layers', 't-leitung', 5, (r) => {
    const A = 10, dT = r.pick([20, 25, 30]), d1 = 0.24, l1 = 0.8, d2 = r.pick([0.08, 0.1, 0.16]), l2 = 0.04; const R = d1 / (l1 * A) + d2 / (l2 * A); const Q = dT / R;
    return { title: 'Mehrschichtige Wand', text: t`Wand ($A = 10$ m²): $24$ cm Ziegel ($\lambda = 0{,}8$) + $${n(d2 * 100)}$ cm Dämmung ($\lambda = 0{,}04$), $\Delta T = ${dT}$ K. Wärmestrom?`, given: [G('A', 10, 'm²'), G(t`\Delta T`, dT, 'K')], find: t`\dot Q`, formula: t`\dot Q = \frac{\Delta T}{\sum d_i/(\lambda_iA)}`,
      steps: [t`$R_1 = 0{,}24/(0{,}8\cdot10) = 0{,}03$ K/W, $R_2 = ${n(d2)}/(0{,}04\cdot10) = ${n(d2 / 0.4)}$ K/W`, t`$\dot Q = ${dT}/${n(R)} = ${n(Q)}$ W`], answer: Q, unit: 'W', explanation: 'Wärmewiderstände in Reihe addieren sich.' };
  }),
  gen('carnot', 't-carnot', 2, (r) => {
    const Th = r.pick([500, 600, 800, 900]), Tc = r.pick([280, 300, 320]); const eta = 1 - Tc / Th;
    return { title: 'Carnot-Wirkungsgrad', text: t`Maximaler Wirkungsgrad zwischen $${Th}$ K und $${Tc}$ K? (als Dezimalzahl)`, given: [G('T_H', Th, 'K'), G('T_K', Tc, 'K')], find: t`\eta_C`, formula: t`\eta_C = 1 - T_K/T_H`,
      steps: [t`$\eta = 1 - ${Tc}/${Th} = ${n(eta)}$`], answer: eta, unit: '', explanation: 'Nur Temperaturen in Kelvin!' };
  }),
  gen('cop', 't-carnot', 3, (r) => {
    const Tc = r.pick([-10, 0, 5, 10]), Th = r.pick([35, 45, 55]); const e = (Th + 273.15) / (Th - Tc);
    return { title: 'Wärmepumpe', text: t`Ideale Wärmepumpe: Außen $${Tc}$ °C, Heizwasser $${Th}$ °C. Leistungszahl?`, given: [G('T_K', Tc, '°C'), G('T_H', Th, '°C')], find: t`\varepsilon`, formula: t`\varepsilon = \frac{T_H}{T_H - T_K}`,
      steps: [t`$T_H = ${n(Th + 273.15, 5)}$ K, $\Delta T = ${Th - Tc}$ K`, t`$\varepsilon = ${n(e)}$`], answer: e, unit: '', explanation: 'Kleine Temperaturdifferenz ⇒ hohe Effizienz.' };
  }),

  // ───────────── WELLEN ─────────────
  gen('fT', 'w-periodisch', 1, (r) => {
    const T = r.pick([0.001, 0.002, 0.01, 0.02, 0.5, 2]);
    return { title: 'Frequenz', text: t`Eine Schwingung hat die Periodendauer $${n(T)}$ s. Frequenz?`, given: [G('T', T, 's')], find: 'f', formula: t`f = 1/T`,
      steps: [t`$f = 1/${n(T)} = ${n(1 / T)}$ Hz`], answer: 1 / T, unit: 'Hz', explanation: 'Kehrwert der Periodendauer.' };
  }),
  gen('phase', 'w-periodisch', 3, (r) => {
    const f = r.pick([50, 100, 200, 500]), dt = r.pick([0.5, 1, 1.25, 2.5]); const T = 1000 / f; const ph = (360 * dt) / T;
    return { title: 'Phasendifferenz', text: t`Zwei $${f}$-Hz-Signale sind um $${n(dt)}$ ms verschoben. Phasendifferenz in Grad?`, given: [G('f', f, 'Hz'), G(t`\Delta t`, dt * 1e-3, 's')], find: t`\Delta\varphi`, formula: t`\Delta\varphi = 360^\circ\cdot\frac{\Delta t}{T}`,
      steps: [t`$T = 1/${f} = ${n(T)}$ ms`, t`$\Delta\varphi = 360^\circ\cdot${n(dt)}/${n(T)} = ${n(ph)}^\circ$`], answer: ph, unit: '°', explanation: 'Zeitverschiebung relativ zur Periode.' };
  }),
  gen('half-amp', 'w-harmonisch', 3, (r) => {
    const d = r.pick([0.05, 0.1, 0.2, 0.5, 1]); const tt = Math.LN2 / d;
    return { title: 'Gedämpfte Schwingung', text: t`Abklingkonstante $\delta = ${n(d)}$ /s. Nach welcher Zeit ist die Amplitude halbiert?`, given: [G(t`\delta`, d, '1/s')], find: 't', formula: t`A = A_0e^{-\delta t}`,
      steps: [t`$e^{-\delta t} = 1/2$ ⇒ $t = \ln 2/\delta$`, t`$t = 0{,}693/${n(d)} = ${n(tt)}$ s`], answer: tt, unit: 's', explanation: 'Exponentielles Abklingen.' };
  }),
  gen('crit-damp', 'w-harmonisch', 4, (r) => {
    const m = r.pick([0.5, 1, 2, 4]), D = r.pick([50, 100, 200, 400]); const b = 2 * Math.sqrt(m * D);
    return { title: 'Aperiodischer Grenzfall', text: t`Federpendel $m = ${n(m)}$ kg, $D = ${D}$ N/m. Welche Reibungskonstante $b$ ergibt den aperiodischen Grenzfall?`, given: [G('m', m, 'kg'), G('D', D, 'N/m')], find: 'b', formula: t`\delta = \frac{b}{2m} = \omega_0`,
      steps: [t`$\omega_0 = \sqrt{D/m} = ${n(Math.sqrt(D / m))}$ /s`, t`$b = 2m\omega_0 = ${n(b)}$ kg/s`], answer: b, unit: 'kg/s', explanation: 'Grenzfall: δ = ω₀.' };
  }),
  gen('q-factor', 'w-resonanz', 3, (r) => {
    const w = r.pick([10, 20, 50, 100]), d = r.pick([0.5, 1, 2, 5]); const Q = w / (2 * d);
    return { title: 'Güte', text: t`Oszillator mit $\omega_0 = ${w}$ /s und $\delta = ${n(d)}$ /s. Gütefaktor $Q$?`, given: [G(t`\omega_0`, w, '1/s'), G(t`\delta`, d, '1/s')], find: 'Q', formula: t`Q = \frac{\omega_0}{2\delta}`,
      steps: [t`$Q = ${w}/(2\cdot${n(d)}) = ${n(Q)}$`], answer: Q, unit: '', explanation: 'Hohe Güte ⇒ scharfe, hohe Resonanzspitze.' };
  }),
  gen('lambda', 'w-wellen', 1, (r) => {
    const c = r.pick([343, 1480, 340]), f = r.pick([110, 220, 440, 1000, 2000]);
    return { title: 'Wellenlänge', text: t`Schall ($c = ${c}$ m/s) mit $${f}$ Hz. Wellenlänge?`, given: [G('c', c, 'm/s'), G('f', f, 'Hz')], find: t`\lambda`, formula: t`\lambda = c/f`,
      steps: [t`$\lambda = ${c}/${f} = ${n(c / f)}$ m`], answer: c / f, unit: 'm', explanation: 'Grundgleichung der Wellenlehre.' };
  }),
  gen('string-c', 'w-wellen', 3, (r) => {
    const F = r.pick([50, 70, 100, 150]), mu = r.pick([0.5, 1, 2, 5]); const c = Math.sqrt(F / (mu * 1e-3));
    return { title: 'Seilwelle', text: t`Saite mit Spannkraft $${F}$ N und Massenbelag $${n(mu)}$ g/m. Wellengeschwindigkeit?`, given: [G('F', F, 'N'), G(t`\mu`, mu * 1e-3, 'kg/m')], find: 'c', formula: t`c = \sqrt{F/\mu}`,
      steps: [t`$c = \sqrt{${F}/${n(mu * 1e-3)}} = ${n(c)}$ m/s`], answer: c, unit: 'm/s', explanation: 'g/m in kg/m umrechnen.' };
  }),
  gen('fundamental', 'w-interferenz', 2, (r) => {
    const L = r.pick([0.5, 0.65, 0.7, 1]), c = r.pick([200, 286, 330, 400]), nn = r.pick([1, 2, 3]); const f = (nn * c) / (2 * L);
    return { title: 'Stehende Welle', text: t`Saite der Länge $${n(L)}$ m, Wellengeschwindigkeit $${c}$ m/s. Frequenz der ${nn}. Eigenschwingung?`, given: [G('L', L, 'm'), G('c', c, 'm/s'), G('n', nn, '')], find: t`f_${nn}`, formula: t`f_n = \frac{nc}{2L}`,
      steps: [t`$f_${nn} = ${nn}\cdot${c}/(2\cdot${n(L)}) = ${n(f)}$ Hz`], answer: f, unit: 'Hz', explanation: 'Beide Enden fest: L = nλ/2.' };
  }),
  gen('beat', 'w-interferenz', 1, (r) => {
    const f1 = r.pick([440, 256, 330]), d = r.pick([1, 2, 3, 4, 5]);
    return { title: 'Schwebung', text: t`Zwei Stimmgabeln mit $${f1}$ Hz und $${f1 + d}$ Hz. Schwebungsfrequenz?`, given: [G('f_1', f1, 'Hz'), G('f_2', f1 + d, 'Hz')], find: 'f_S', formula: t`f_S = |f_1 - f_2|`,
      steps: [t`$f_S = ${d}$ Hz`], answer: d, unit: 'Hz', explanation: 'Lautstärke schwankt mit der Differenzfrequenz.' };
  }),
  gen('doppler', 'w-schall', 3, (r) => {
    const f = r.pick([500, 700, 1000]), v = r.pick([15, 20, 25, 30, 40]), toward = r.next() > 0.5; const fp = (f * 343) / (343 + (toward ? -v : v));
    return { title: 'Doppler-Effekt', text: t`Eine Sirene ($${f}$ Hz) ${toward ? 'nähert sich' : 'entfernt sich'} mit $${v}$ m/s von einem ruhenden Beobachter ($c = 343$ m/s). Gehörte Frequenz?`, given: [G('f', f, 'Hz'), G('v_Q', v, 'm/s'), G('c', 343, 'm/s')], find: "f'", formula: t`f' = f\frac{c}{c \mp v_Q}`,
      steps: [t`$f' = ${f}\cdot\frac{343}{343 ${toward ? '-' : '+'} ${v}}$`, t`$f' = ${n(fp)}$ Hz`], answer: fp, unit: 'Hz', explanation: toward ? 'Annäherung ⇒ höhere Frequenz.' : 'Entfernung ⇒ tiefere Frequenz.' };
  }),
  gen('db-dist', 'w-schall', 4, (r) => {
    const k = r.pick([2, 3, 5, 10]); const dL = -20 * Math.log10(k);
    return { title: 'Pegel und Abstand', text: t`Der Abstand zu einer Punktquelle wird ver-${k}-facht. Pegeländerung in dB?`, given: [G('r_2/r_1', k, '')], find: t`\Delta L`, formula: t`\Delta L = 10\lg\frac{I_2}{I_1},\; I\propto\frac1{r^2}`,
      steps: [t`$I_2/I_1 = 1/${k * k}$`, t`$\Delta L = 10\lg(1/${k * k}) = ${n(dL)}$ dB`], answer: dL, unit: 'dB', explanation: 'Abstandsverdopplung: −6 dB.' };
  }),

  // ───────────── OPTIK ─────────────
  gen('mirror', 'o-reflexion', 2, (r) => {
    const R = r.pick([20, 30, 40, 60]), g = r.pick([40, 50, 60, 90, 100]); const f = R / 2; const b = 1 / (1 / f - 1 / g);
    return { title: 'Hohlspiegel', text: t`Hohlspiegel mit $R = ${R}$ cm, Gegenstand bei $g = ${g}$ cm. Bildweite?`, given: [G('R', R, 'cm'), G('g', g, 'cm')], find: 'b', formula: t`\frac1f = \frac1g + \frac1b,\; f = R/2`,
      steps: [t`$f = ${f}$ cm`, t`$1/b = 1/${f} - 1/${g}$ ⇒ $b = ${n(b)}$ cm`], answer: b, unit: 'cm', explanation: 'Gleiche Gleichung wie bei Linsen.' };
  }),
  gen('snell', 'o-brechung', 3, (r) => {
    const n2 = r.pick([1.33, 1.5, 1.6, 2.42]), a = r.pick([20, 30, 40, 45, 60]); const b = rad2deg(Math.asin(Math.sin(deg(a)) / n2));
    return { title: 'Brechungswinkel', text: t`Licht fällt aus Luft unter $${a}^\circ$ auf ein Medium mit $n = ${n(n2)}$. Brechungswinkel?`, given: [G('n_1', 1, ''), G('n_2', n2, ''), G(t`\alpha_1`, a, '°')], find: t`\alpha_2`, formula: t`n_1\sin\alpha_1 = n_2\sin\alpha_2`,
      steps: [t`$\sin\alpha_2 = \sin${a}^\circ/${n(n2)} = ${n(Math.sin(deg(a)) / n2)}$`, t`$\alpha_2 = ${n(b)}^\circ$`], answer: b, unit: '°', tol: 0.01, explanation: 'Ins dichtere Medium: zum Lot hin.' };
  }),
  gen('critical', 'o-brechung', 3, (r) => {
    const n1 = r.pick([1.33, 1.5, 1.6, 2.42]); const a = rad2deg(Math.asin(1 / n1));
    return { title: 'Grenzwinkel', text: t`Grenzwinkel der Totalreflexion beim Übergang von $n = ${n(n1)}$ nach Luft?`, given: [G('n_1', n1, ''), G('n_2', 1, '')], find: t`\alpha_g`, formula: t`\sin\alpha_g = n_2/n_1`,
      steps: [t`$\alpha_g = \arcsin(1/${n(n1)}) = ${n(a)}^\circ$`], answer: a, unit: '°', tol: 0.01, explanation: 'Darüber wird alles Licht reflektiert.' };
  }),
  gen('lens', 'o-linsen', 2, (r) => {
    const f = r.pick([5, 10, 15, 20]), g = f * r.pick([1.5, 2, 3, 4]); const b = 1 / (1 / f - 1 / g);
    return { title: 'Linsengleichung', text: t`Sammellinse $f = ${f}$ cm, Gegenstandsweite $g = ${n(g)}$ cm. Bildweite?`, given: [G('f', f, 'cm'), G('g', g, 'cm')], find: 'b', formula: t`\frac1f = \frac1g + \frac1b`,
      steps: [t`$\frac1b = \frac1{${f}} - \frac1{${n(g)}} = ${n(1 / f - 1 / g)}$ /cm`, t`$b = ${n(b)}$ cm`], answer: b, unit: 'cm', explanation: 'Reelles Bild für g > f.' };
  }),
  gen('diopter', 'o-linsen', 1, (r) => {
    const f = r.pick([0.1, 0.2, 0.25, 0.5, 1, 2]);
    return { title: 'Brechkraft', text: t`Brechkraft einer Linse mit $f = ${n(f * 100)}$ cm?`, given: [G('f', f, 'm')], find: 'D', formula: t`D = 1/f`,
      steps: [t`$D = 1/${n(f)}\,\text{m} = ${n(1 / f)}$ dpt`], answer: 1 / f, unit: 'dpt', explanation: 'f in Meter einsetzen.' };
  }),
  gen('telescope', 'o-instrumente', 1, (r) => {
    const f1 = r.pick([500, 800, 1000, 1200]), f2 = r.pick([10, 20, 25, 40]);
    return { title: 'Fernrohr', text: t`Kepler-Fernrohr: Objektiv $${f1}$ mm, Okular $${f2}$ mm. Vergrößerung?`, given: [G(t`f_{\text{Ob}}`, f1, 'mm'), G(t`f_{\text{Ok}}`, f2, 'mm')], find: 'V', formula: t`V = f_{\text{Ob}}/f_{\text{Ok}}`,
      steps: [t`$V = ${f1}/${f2} = ${n(f1 / f2)}$`], answer: f1 / f2, unit: '', explanation: 'Lange Objektivbrennweite, kurze Okularbrennweite.' };
  }),
  gen('microscope', 'o-instrumente', 3, (r) => {
    const fo = r.pick([2, 4, 5, 10]), fk = r.pick([10, 20, 25]), tt = 160; const V = (tt * 250) / (fo * fk);
    return { title: 'Mikroskop', text: t`Mikroskop: $f_{\text{Ob}} = ${fo}$ mm, $f_{\text{Ok}} = ${fk}$ mm, Tubuslänge 160 mm. Vergrößerung ($s_0 = 250$ mm)?`, given: [G(t`f_{\text{Ob}}`, fo, 'mm'), G(t`f_{\text{Ok}}`, fk, 'mm'), G('t', 160, 'mm')], find: 'V', formula: t`V = \frac{t\,s_0}{f_{\text{Ob}}f_{\text{Ok}}}`,
      steps: [t`$V = \frac{160\cdot250}{${fo}\cdot${fk}} = ${n(V)}$`], answer: V, unit: '', explanation: 'Objektiv- mal Okularvergrößerung.' };
  }),
  gen('grating', 'o-beugung', 3, (r) => {
    const N = r.pick([100, 300, 500, 600]), l = r.pick([450, 532, 589, 633]), m = 1; const d = 1e-3 / N; const a = rad2deg(Math.asin((m * l * 1e-9) / d));
    return { title: 'Gitter', text: t`Gitter mit $${N}$ Linien/mm, Licht $\lambda = ${l}$ nm. Winkel des Maximums 1. Ordnung?`, given: [G('N', N, '1/mm'), G(t`\lambda`, l * 1e-9, 'm')], find: t`\theta_1`, formula: t`d\sin\theta = m\lambda`,
      steps: [t`$d = 1/${N}$ mm $= ${n(d)}$ m`, t`$\sin\theta = ${n((l * 1e-9) / d)}$ ⇒ $\theta = ${n(a)}^\circ$`], answer: a, unit: '°', tol: 0.01, explanation: 'Gitterkonstante ist der Kehrwert der Linienzahl.' };
  }),
  gen('fringes', 'o-beugung', 4, (r) => {
    const dx = r.pick([3, 4, 5, 6]), d = r.pick([0.2, 0.25, 0.5]), L = r.pick([1, 2, 3]); const lam = (dx * 1e-3 * d * 1e-3) / L;
    return { title: 'Doppelspalt', text: t`Doppelspalt $d = ${n(d)}$ mm, Schirm in $${L}$ m, Streifenabstand $${dx}$ mm. Wellenlänge?`, given: [G(t`\Delta x`, dx * 1e-3, 'm'), G('d', d * 1e-3, 'm'), G('L', L, 'm')], find: t`\lambda`, formula: t`\lambda = \frac{\Delta x\,d}{L}`,
      steps: [t`$\lambda = ${n(dx * 1e-3)}\cdot${n(d * 1e-3)}/${L} = ${n(lam)}$ m`], answer: lam, unit: 'm', explanation: 'Kleinwinkelnäherung.' };
  }),
  gen('malus', 'o-polarisation', 2, (r) => {
    const a = r.pick([15, 30, 45, 60, 75]), I0 = r.pick([100, 200, 500]); const I = I0 * Math.cos(deg(a)) ** 2;
    return { title: 'Gesetz von Malus', text: t`Polarisiertes Licht ($${I0}$ W/m²) trifft auf einen Filter, der um $${a}^\circ$ gedreht ist. Durchgelassene Intensität?`, given: [G('I_0', I0, 'W/m²'), G(t`\theta`, a, '°')], find: 'I', formula: t`I = I_0\cos^2\theta`,
      steps: [t`$\cos^2${a}^\circ = ${n(Math.cos(deg(a)) ** 2)}$`, t`$I = ${n(I)}$ W/m²`], answer: I, unit: 'W/m²', explanation: 'Quadrat des Kosinus.' };
  }),
  gen('three-pol', 'o-polarisation', 4, (r) => {
    const a = r.pick([30, 45, 60]), I0 = r.pick([100, 400, 800]); const I = (I0 / 2) * Math.cos(deg(a)) ** 2 * Math.cos(deg(90 - a)) ** 2;
    return { title: 'Drei Polarisatoren', text: t`Unpolarisiertes Licht ($${I0}$ W/m²) durchläuft Filter bei 0°, $${a}^\circ$ und 90°. Endintensität?`, given: [G('I_0', I0, 'W/m²')], find: 'I', formula: t`I = \tfrac{I_0}2\cos^2\theta_1\cos^2\theta_2`,
      steps: [t`nach Filter 1: $${I0 / 2}$ W/m²`, t`$I = ${I0 / 2}\cdot\cos^2${a}^\circ\cdot\cos^2${90 - a}^\circ = ${n(I)}$ W/m²`], answer: I, unit: 'W/m²', explanation: 'Der mittlere Filter dreht die Polarisation „schrittweise“.' };
  }),

  // ───────────── MODERN ─────────────
  gen('gamma', 'mo-srt', 3, (r) => {
    const b = r.pick([0.5, 0.6, 0.8, 0.9, 0.95, 0.99]); const g = 1 / Math.sqrt(1 - b * b);
    return { title: 'Lorentzfaktor', text: t`Berechne $\gamma$ für $v = ${n(b)}\,c$.`, given: [G(t`v/c`, b, '')], find: t`\gamma`, formula: t`\gamma = \frac{1}{\sqrt{1 - v^2/c^2}}`,
      steps: [t`$\gamma = 1/\sqrt{1 - ${n(b * b)}} = ${n(g)}$`], answer: g, unit: '', explanation: 'γ wächst stark für v → c.' };
  }),
  gen('muon', 'mo-srt', 5, (r) => {
    const b = r.pick([0.98, 0.99, 0.995, 0.998]); const g = 1 / Math.sqrt(1 - b * b); const s = b * K.c * 2.2e-6 * g;
    return { title: 'Myonen', text: t`Myonen ($\tau_0 = 2{,}2\,\mu$s) fliegen mit $${n(b, 4)}\,c$. Mittlere Flugstrecke im Erdsystem?`, given: [G(t`\tau_0`, 2.2e-6, 's'), G(t`v/c`, b, '')], find: 's', formula: t`s = v\gamma\tau_0`,
      steps: [t`$\gamma = ${n(g)}$`, t`$s = ${n(b * K.c)}\cdot${n(g)}\cdot2{,}2\cdot10^{-6} = ${n(s)}$ m`], answer: s, unit: 'm', explanation: 'Zeitdilatation verlängert die Lebensdauer im Erdsystem.' };
  }),
  gen('mc2', 'mo-energie', 2, (r) => {
    const m = r.pick([1e-3, 1e-6, 0.01, 1]); const E = m * K.c * K.c;
    return { title: 'Ruheenergie', text: t`Ruheenergie von $${n(m)}$ kg?`, given: [G('m', m, 'kg')], find: 'E', formula: t`E = mc^2`,
      steps: [t`$E = ${n(m)}\cdot(2{,}998\cdot10^8)^2 = ${n(E)}$ J`], answer: E, unit: 'J', explanation: 'c² ≈ 9·10¹⁶ m²/s².' };
  }),
  gen('sun-mass', 'mo-energie', 4, (r) => {
    const P = r.pick([3.8e26, 1e9, 1e12]); const dm = P / (K.c * K.c);
    return { title: 'Massenverlust', text: t`Eine Quelle strahlt $${n(P)}$ W ab. Wie viel Masse verliert sie pro Sekunde?`, given: [G('P', P, 'W')], find: t`\Delta m/\Delta t`, formula: t`\Delta m = E/c^2`,
      steps: [t`$\Delta m = ${n(P)}/(2{,}998\cdot10^8)^2 = ${n(dm)}$ kg/s`], answer: dm, unit: 'kg/s', explanation: 'Abgestrahlte Energie entspricht Masse.' };
  }),
  gen('photon-eV', 'mo-photo', 2, (r) => {
    const l = r.pick([250, 400, 500, 550, 650, 700]); const E = 1239.84 / l;
    return { title: 'Photonenenergie', text: t`Energie eines Photons mit $\lambda = ${l}$ nm in eV?`, given: [G(t`\lambda`, l, 'nm')], find: 'E', formula: t`E = \frac{hc}{\lambda},\; hc \approx 1240\,\text{eV nm}`,
      steps: [t`$E = 1240/${l} = ${n(E)}$ eV`], answer: E, unit: 'eV', explanation: 'Kürzere Wellenlänge ⇒ mehr Energie.' };
  }),
  gen('photo-kin', 'mo-photo', 3, (r) => {
    const met = r.pick([['Cäsium', 1.94], ['Natrium', 2.28], ['Zink', 4.3], ['Kalium', 2.25]] as const), l = r.pick([200, 250, 300]); const E = 1239.84 / l - met[1];
    return { title: 'Photoeffekt', text: t`UV-Licht ($${l}$ nm) trifft auf ${met[0]} ($W_A = ${n(met[1])}$ eV). Maximale kinetische Energie der Elektronen?`, given: [G(t`\lambda`, l, 'nm'), G('W_A', met[1], 'eV')], find: t`E_{\text{kin}}`, formula: t`E_{\text{kin}} = hf - W_A`,
      steps: [t`$hf = 1240/${l} = ${n(1239.84 / l)}$ eV`, t`$E_{\text{kin}} = ${n(1239.84 / l)} - ${n(met[1])} = ${n(E)}$ eV`], answer: E, unit: 'eV', explanation: 'Einsteinsche Gleichung.' };
  }),
  gen('debroglie', 'mo-qm', 4, (r) => {
    const v = r.pick([1e5, 5e5, 1e6, 2e6, 5e6]); const l = K.h / (K.me * v);
    return { title: 'De-Broglie-Wellenlänge', text: t`De-Broglie-Wellenlänge eines Elektrons mit $${n(v)}$ m/s?`, given: [G('v', v, 'm/s')], find: t`\lambda`, formula: t`\lambda = \frac{h}{m_ev}`,
      steps: [t`$\lambda = \frac{6{,}626\cdot10^{-34}}{9{,}109\cdot10^{-31}\cdot${n(v)}} = ${n(l)}$ m`], answer: l, unit: 'm', explanation: 'Materiewellen.' };
  }),
  gen('box', 'mo-qm', 5, (r) => {
    const L = r.pick([0.5, 1, 2]), nn = r.pick([1, 2, 3]); const E = (nn * nn * K.h * K.h) / (8 * K.me * (L * 1e-9) ** 2) / K.e;
    return { title: 'Teilchen im Kasten', text: t`Elektron im eindimensionalen Kasten ($L = ${n(L)}$ nm). Energie des Zustands $n = ${nn}$ in eV?`, given: [G('L', L * 1e-9, 'm'), G('n', nn, '')], find: 'E_n', formula: t`E_n = \frac{n^2h^2}{8mL^2}`,
      steps: [t`$E_${nn} = \frac{${nn * nn}\cdot(6{,}626\cdot10^{-34})^2}{8\cdot9{,}109\cdot10^{-31}\cdot(${n(L * 1e-9)})^2}$ J`, t`$= ${n(E)}$ eV`], answer: E, unit: 'eV', explanation: 'Quantisierung durch Randbedingungen.' };
  }),
  gen('h-level', 'mo-atom', 2, (r) => {
    const nn = r.int(1, 5); const E = -13.6 / (nn * nn);
    return { title: 'Energieniveau', text: t`Energie des Wasserstoffatoms im Zustand $n = ${nn}$ in eV?`, given: [G('n', nn, '')], find: 'E_n', formula: t`E_n = -13{,}6\,\text{eV}/n^2`,
      steps: [t`$E_${nn} = -13{,}6/${nn * nn} = ${n(E)}$ eV`], answer: E, unit: 'eV', explanation: 'Gebundene Zustände haben negative Energie.' };
  }),
  gen('h-line', 'mo-atom', 4, (r) => {
    const [m, k] = r.pick([[3, 2], [4, 2], [5, 2], [2, 1], [3, 1], [4, 3]]); const dE = 13.6 * (1 / (k * k) - 1 / (m * m)); const l = 1239.84 / dE;
    return { title: 'Spektrallinie', text: t`Wellenlänge des Übergangs $n = ${m} \to ${k}$ im Wasserstoff (in nm)?`, given: [G('n_1', m, ''), G('n_2', k, '')], find: t`\lambda`, formula: t`hf = 13{,}6\,\text{eV}\left(\frac1{n_2^2} - \frac1{n_1^2}\right)`,
      steps: [t`$\Delta E = 13{,}6\cdot(1/${k * k} - 1/${m * m}) = ${n(dE)}$ eV`, t`$\lambda = 1240/${n(dE)} = ${n(l)}$ nm`], answer: l, unit: 'nm', explanation: 'Energiedifferenz → Photon.' };
  }),
  gen('decay-frac', 'mo-radio', 2, (r) => {
    const T = r.pick([8, 5, 12, 30]), k = r.int(1, 5); const f = Math.pow(0.5, k) * 100;
    return { title: 'Halbwertszeit', text: t`Halbwertszeit $${T}$ Tage. Wie viel Prozent sind nach $${k * T}$ Tagen noch vorhanden?`, given: [G('T_{1/2}', T, 'd'), G('t', k * T, 'd')], find: 'N/N_0', formula: t`N = N_0(1/2)^{t/T_{1/2}}`,
      steps: [t`$t/T_{1/2} = ${k}$`, t`$(1/2)^${k} = ${n(f)}$ %`], answer: f, unit: '%', explanation: 'Jede Halbwertszeit halbiert.' };
  }),
  gen('c14', 'mo-radio', 4, (r) => {
    const p = r.pick([0.8, 0.5, 0.3, 0.25, 0.1]); const tt = (5730 * Math.log(1 / p)) / Math.LN2;
    return { title: 'C-14-Datierung', text: t`Eine Probe hat noch $${n(p * 100)}$ % der C-14-Aktivität ($T_{1/2} = 5730$ a). Alter?`, given: [G('A/A_0', p, ''), G('T_{1/2}', 5730, 'a')], find: 't', formula: t`t = T_{1/2}\frac{\ln(A_0/A)}{\ln 2}`,
      steps: [t`$t = 5730\cdot\ln(${n(1 / p)})/0{,}693 = ${n(tt)}$ a`], answer: tt, unit: 'a', explanation: 'Zerfallsgesetz nach t auflösen.' };
  }),
  gen('neutrons', 'mo-kern', 1, (r) => {
    const [name, A, Z] = r.pick([['U', 235, 92], ['U', 238, 92], ['C', 14, 6], ['Fe', 56, 26], ['Pb', 208, 82], ['Co', 60, 27]] as const);
    return { title: 'Kernaufbau', text: t`Wie viele Neutronen hat ${'$'}{}^{${A}}_{${Z}}\text{${name}}$?`, given: [G('A', A, ''), G('Z', Z, '')], find: 'N', formula: t`N = A - Z`,
      steps: [t`$N = ${A} - ${Z} = ${A - Z}$`], answer: A - Z, unit: '', explanation: 'Massenzahl = Protonen + Neutronen.' };
  }),
  gen('binding', 'mo-kern', 3, (r) => {
    const dm = r.pick([0.0304, 0.0302, 0.5287, 1.9]); const E = dm * K.u;
    return { title: 'Bindungsenergie', text: t`Ein Kern hat einen Massendefekt von $${n(dm)}$ u. Bindungsenergie in MeV?`, given: [G(t`\Delta m`, dm, 'u')], find: 'E_B', formula: t`E_B = \Delta m\cdot931{,}5\,\text{MeV/u}`,
      steps: [t`$E_B = ${n(dm)}\cdot931{,}5 = ${n(E)}$ MeV`], answer: E, unit: 'MeV', explanation: '1 u entspricht 931,5 MeV.' };
  }),

  // ───────────── EXPERIMENT ─────────────
  gen('rel-unc', 'x-messen', 1, (r) => {
    const x = r.pick([9.81, 2.5, 120, 0.45]), u = x * r.pick([0.01, 0.02, 0.05]); const rel = (u / x) * 100;
    return { title: 'Relative Unsicherheit', text: t`Messwert $${n(x)} \pm ${n(u)}$. Relative Unsicherheit in Prozent?`, given: [G('x', x, ''), G('u', u, '')], find: t`u_{\text{rel}}`, formula: t`u_{\text{rel}} = u/x`,
      steps: [t`$u_{\text{rel}} = ${n(u)}/${n(x)} = ${n(rel)}$ %`], answer: rel, unit: '%', explanation: 'Macht Unsicherheiten verschiedener Größen vergleichbar.' };
  }),
  gen('mean', 'x-unsicherheit', 1, (r) => {
    const base = r.pick([2, 9.8, 1.5]); const xs = Array.from({ length: 5 }, () => +(base + (r.next() - 0.5) * base * 0.1).toFixed(2)); const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    return { title: 'Mittelwert', text: t`Messreihe: $${xs.map((x) => n(x, 3)).join(';\\ ')}$. Mittelwert?`, given: [], find: t`\bar x`, formula: t`\bar x = \frac1n\sum x_i`,
      steps: [t`Summe $= ${n(xs.reduce((a, b) => a + b, 0), 4)}$`, t`$\bar x = ${n(m, 4)}$`], answer: m, unit: '', tol: 0.005, explanation: 'Arithmetisches Mittel.' };
  }),
  gen('u-mean', 'x-unsicherheit', 3, (r) => {
    const s = r.pick([0.1, 0.2, 0.05, 0.3]), N = r.pick([4, 9, 16, 25, 10]); const u = s / Math.sqrt(N);
    return { title: 'Unsicherheit des Mittelwerts', text: t`Standardabweichung $s = ${n(s)}$ bei $n = ${N}$ Messungen. Unsicherheit des Mittelwerts?`, given: [G('s', s, ''), G('n', N, '')], find: t`u_{\bar x}`, formula: t`u_{\bar x} = s/\sqrt n`,
      steps: [t`$u = ${n(s)}/\sqrt{${N}} = ${n(u)}$`], answer: u, unit: '', explanation: 'Mehr Messungen ⇒ genauerer Mittelwert.' };
  }),
  gen('prod-unc', 'x-fortpflanzung', 3, (r) => {
    const a = r.pick([4, 5, 10]), ua = r.pick([0.1, 0.2]), b = r.pick([2, 3, 6]), ub = r.pick([0.1, 0.05]); const A = a * b; const u = A * Math.hypot(ua / a, ub / b);
    return { title: 'Fehlerfortpflanzung Produkt', text: t`$A = a\cdot b$ mit $a = (${a} \pm ${n(ua)})$ m und $b = (${b} \pm ${n(ub)})$ m. Unsicherheit $u_A$?`, given: [G('a', a, 'm'), G('u_a', ua, 'm'), G('b', b, 'm'), G('u_b', ub, 'm')], find: 'u_A', formula: t`\frac{u_A}{A} = \sqrt{\left(\frac{u_a}{a}\right)^2 + \left(\frac{u_b}{b}\right)^2}`,
      steps: [t`relativ: $\sqrt{${n(ua / a)}^2 + ${n(ub / b)}^2} = ${n(u / A)}$`, t`$u_A = ${A}\cdot${n(u / A)} = ${n(u)}$ m²`], answer: u, unit: 'm²', tol: 0.03, explanation: 'Bei Produkten addieren sich relative Unsicherheiten quadratisch.' };
  }),
  gen('g-unc', 'x-fortpflanzung', 5, (r) => {
    const L = 1, uL = r.pick([0.002, 0.005, 0.01]), T = r.pick([2.006, 2.01, 1.998]), uT = r.pick([0.005, 0.01, 0.02]); const g = (4 * Math.PI ** 2 * L) / (T * T); const u = g * Math.hypot(uL / L, (2 * uT) / T);
    return { title: 'Unsicherheit von g', text: t`Pendel: $L = (1{,}000 \pm ${n(uL)})$ m, $T = (${n(T, 4)} \pm ${n(uT)})$ s. Unsicherheit von $g = 4\pi^2L/T^2$?`, given: [G('L', 1, 'm'), G('u_L', uL, 'm'), G('T', T, 's'), G('u_T', uT, 's')], find: 'u_g', formula: t`\frac{u_g}{g} = \sqrt{\left(\frac{u_L}{L}\right)^2 + \left(2\frac{u_T}{T}\right)^2}`,
      steps: [t`$g = ${n(g)}$ m/s²`, t`relativ: $\sqrt{${n(uL)}^2 + (2\cdot${n(uT / T)})^2} = ${n(u / g)}$`, t`$u_g = ${n(u)}$ m/s²`], answer: u, unit: 'm/s²', tol: 0.04, explanation: 'Die Periodendauer geht quadratisch ein.' };
  }),
  gen('regress', 'x-regression', 3, (r) => {
    const m = r.pick([1.5, 2, 2.5, 3]), b = r.pick([0, 0.5, 1]); const xs = [1, 2, 3, 4]; const ys = xs.map((x) => +(m * x + b + (r.next() - 0.5) * 0.4).toFixed(2));
    const xm = 2.5, ym = ys.reduce((a, c) => a + c, 0) / 4; const num = xs.reduce((a, x, i) => a + (x - xm) * (ys[i] - ym), 0); const den = xs.reduce((a, x) => a + (x - xm) ** 2, 0); const slope = num / den;
    return { title: 'Lineare Regression', text: t`Messpunkte $(x, y)$: ${xs.map((x, i) => t`$(${x};\ ${n(ys[i])})$`).join(', ')}. Steigung der Ausgleichsgeraden?`, given: [], find: 'm', formula: t`m = \frac{\sum(x_i - \bar x)(y_i - \bar y)}{\sum(x_i - \bar x)^2}`,
      steps: [t`$\bar x = 2{,}5$, $\bar y = ${n(ym, 4)}$`, t`Zähler $= ${n(num, 4)}$, Nenner $= ${den}$`, t`$m = ${n(slope, 4)}$`], answer: slope, unit: '', tol: 0.02, explanation: 'Methode der kleinsten Quadrate.' };
  }),
  gen('t-test', 'x-auswertung', 3, (r) => {
    const x = r.pick([9.7, 9.75, 9.9, 9.65]), u = r.pick([0.05, 0.08, 0.1]); const tv = Math.abs(x - 9.81) / u;
    return { title: 'Verträglichkeit', text: t`Gemessen $g = (${n(x)} \pm ${n(u)})$ m/s², Literatur $9{,}81$ m/s². Abweichung in Standardunsicherheiten?`, given: [G('g', x, 'm/s²'), G('u', u, 'm/s²')], find: 't', formula: t`t = |x - x_{\text{ref}}|/u`,
      steps: [t`$t = |${n(x)} - 9{,}81|/${n(u)} = ${n(tv)}$`, tv > 3 ? 'signifikante Abweichung' : tv > 2 ? 'grenzwertig' : 'verträglich'], answer: tv, unit: '', explanation: 't < 2: verträglich, t > 3: signifikant.' };
  }),
  gen('wmean', 'x-auswertung', 4, (r) => {
    const x1 = r.pick([10.2, 5.1, 9.8]), u1 = r.pick([0.1, 0.2]), x2 = +(x1 + r.pick([-0.3, 0.2, 0.4])).toFixed(2), u2 = r.pick([0.3, 0.4]);
    const w1 = 1 / u1 ** 2, w2 = 1 / u2 ** 2; const m = (x1 * w1 + x2 * w2) / (w1 + w2);
    return { title: 'Gewichteter Mittelwert', text: t`Zwei Messungen: $${n(x1)} \pm ${n(u1)}$ und $${n(x2)} \pm ${n(u2)}$. Gewichteter Mittelwert?`, given: [], find: t`\bar x`, formula: t`\bar x = \frac{\sum x_i/u_i^2}{\sum1/u_i^2}`,
      steps: [t`Gewichte $${n(w1)}$ und $${n(w2)}$`, t`$\bar x = ${n(m, 4)}$`], answer: m, unit: '', tol: 0.005, explanation: 'Genauere Messung zählt mehr.' };
  }),
];

export const genById = (id: string) => GENERATORS.find((g) => g.id === id);
export const gensForLesson = (lessonId: string) => GENERATORS.filter((g) => g.lesson === lessonId);
