const t = String.raw;

/** Formel vervollständigen: Lücke als \boxed{?} */
export const BLANKS: { name: string; tex: string; options: string[]; correct: number }[] = [
  { name: 'Kinetische Energie', tex: t`E_{\text{kin}} = \tfrac12\,m\,\boxed{?}`, options: [t`v`, t`v^2`, t`a`, t`2v`], correct: 1 },
  { name: 'Newtons 2. Gesetz', tex: t`F = \boxed{?}\cdot a`, options: [t`v`, t`m`, t`p`, t`g`], correct: 1 },
  { name: 'Ohmsches Gesetz', tex: t`U = R\cdot\boxed{?}`, options: [t`P`, t`Q`, t`I`, t`C`], correct: 2 },
  { name: 'Zentripetalkraft', tex: t`F_Z = \frac{m\,v^2}{\boxed{?}}`, options: [t`r`, t`r^2`, t`t`, t`\omega`], correct: 0 },
  { name: 'Fadenpendel', tex: t`T = 2\pi\sqrt{\frac{\boxed{?}}{g}}`, options: [t`m`, t`L`, t`L^2`, t`D`], correct: 1 },
  { name: 'Federpendel', tex: t`T = 2\pi\sqrt{\frac{m}{\boxed{?}}}`, options: [t`g`, t`L`, t`D`, t`v`], correct: 2 },
  { name: 'Ideales Gas', tex: t`pV = n\,\boxed{?}\,T`, options: [t`k_B`, t`R`, t`c`, t`N_A`], correct: 1 },
  { name: 'Coulomb', tex: t`F = \frac{1}{4\pi\varepsilon_0}\frac{q_1q_2}{\boxed{?}}`, options: [t`r`, t`r^2`, t`r^3`, t`\sqrt r`], correct: 1 },
  { name: 'Elektrische Leistung', tex: t`P = \boxed{?}\cdot I`, options: [t`R`, t`U`, t`Q`, t`t`], correct: 1 },
  { name: 'Weg-Zeit-Gesetz', tex: t`s = v_0t + \tfrac12\,a\,\boxed{?}`, options: [t`t`, t`t^2`, t`v`, t`2t`], correct: 1 },
  { name: 'Snellius', tex: t`n_1\sin\alpha_1 = n_2\,\boxed{?}`, options: [t`\cos\alpha_2`, t`\sin\alpha_2`, t`\tan\alpha_2`, t`\alpha_2`], correct: 1 },
  { name: 'Linsengleichung', tex: t`\frac1f = \frac1g + \boxed{?}`, options: [t`b`, t`\frac1b`, t`\frac1{b^2}`, t`\frac{b}{g}`], correct: 1 },
  { name: 'Wellengleichung', tex: t`c = \lambda\cdot\boxed{?}`, options: [t`T`, t`f`, t`\omega`, t`k`], correct: 1 },
  { name: 'Photonenenergie', tex: t`E = h\cdot\boxed{?}`, options: [t`\lambda`, t`f`, t`c`, t`v`], correct: 1 },
  { name: 'Masse-Energie', tex: t`E = m\,\boxed{?}`, options: [t`c`, t`c^2`, t`v^2`, t`g`], correct: 1 },
  { name: 'Impuls', tex: t`p = m\cdot\boxed{?}`, options: [t`a`, t`v`, t`F`, t`t`], correct: 1 },
  { name: 'Potentielle Energie', tex: t`E_{\text{pot}} = m\,g\,\boxed{?}`, options: [t`v`, t`h`, t`t`, t`s^2`], correct: 1 },
  { name: 'Kapazität', tex: t`C = \frac{Q}{\boxed{?}}`, options: [t`I`, t`U`, t`R`, t`E`], correct: 1 },
  { name: 'Lorentzkraft', tex: t`\vec F = q\,\vec v\times\boxed{?}`, options: [t`\vec E`, t`\vec B`, t`\vec r`, t`\vec p`], correct: 1 },
  { name: 'Carnot', tex: t`\eta_C = 1 - \frac{\boxed{?}}{T_H}`, options: [t`T_K`, t`Q_K`, t`W`, t`T_H`], correct: 0 },
  { name: 'Wärmemenge', tex: t`Q = m\,\boxed{?}\,\Delta T`, options: [t`R`, t`c`, t`L`, t`\lambda`], correct: 1 },
  { name: 'Zerfallsgesetz', tex: t`N(t) = N_0\,e^{-\boxed{?}\,t}`, options: [t`\lambda`, t`T_{1/2}`, t`\tau^2`, t`\ln 2`], correct: 0 },
  { name: 'De Broglie', tex: t`\lambda = \frac{h}{\boxed{?}}`, options: [t`E`, t`p`, t`m`, t`f`], correct: 1 },
  { name: 'RC-Glied', tex: t`\tau = R\cdot\boxed{?}`, options: [t`L`, t`C`, t`I`, t`U`], correct: 1 },
];

/** Formel nach einer Größe umstellen */
export const REARRANGE: { from: string; target: string; options: string[]; correct: number }[] = [
  { from: t`v = \frac st`, target: 't', options: [t`t = vs`, t`t = \frac sv`, t`t = \frac vs`, t`t = s - v`], correct: 1 },
  { from: t`F = ma`, target: 'a', options: [t`a = Fm`, t`a = \frac mF`, t`a = \frac Fm`, t`a = F - m`], correct: 2 },
  { from: t`E = \tfrac12mv^2`, target: 'v', options: [t`v = \frac{2E}{m}`, t`v = \sqrt{\frac{2E}{m}}`, t`v = \sqrt{\frac{E}{2m}}`, t`v = \frac{E}{2m}`], correct: 1 },
  { from: t`s = \tfrac12gt^2`, target: 't', options: [t`t = \sqrt{\frac{2s}{g}}`, t`t = \frac{2s}{g}`, t`t = \sqrt{\frac{s}{2g}}`, t`t = \sqrt{2sg}`], correct: 0 },
  { from: t`U = RI`, target: 'R', options: [t`R = UI`, t`R = \frac IU`, t`R = \frac UI`, t`R = U - I`], correct: 2 },
  { from: t`P = I^2R`, target: 'I', options: [t`I = \frac PR`, t`I = \sqrt{PR}`, t`I = \sqrt{\frac PR}`, t`I = \frac{P^2}{R}`], correct: 2 },
  { from: t`T = 2\pi\sqrt{\frac Lg}`, target: 'L', options: [t`L = \frac{gT^2}{4\pi^2}`, t`L = \frac{gT}{2\pi}`, t`L = \frac{4\pi^2}{gT^2}`, t`L = gT^2`], correct: 0 },
  { from: t`T = 2\pi\sqrt{\frac Lg}`, target: 'g', options: [t`g = \frac{4\pi^2L}{T^2}`, t`g = \frac{LT^2}{4\pi^2}`, t`g = \frac{2\pi L}{T}`, t`g = \frac{T^2}{4\pi^2L}`], correct: 0 },
  { from: t`pV = nRT`, target: 'T', options: [t`T = \frac{nR}{pV}`, t`T = pVnR`, t`T = \frac{pV}{nR}`, t`T = \frac{pR}{nV}`], correct: 2 },
  { from: t`F = \frac{mv^2}{r}`, target: 'r', options: [t`r = \frac{F}{mv^2}`, t`r = \frac{mv^2}{F}`, t`r = Fmv^2`, t`r = \frac{mv}{F}`], correct: 1 },
  { from: t`\frac1f = \frac1g + \frac1b`, target: 'b', options: [t`b = f - g`, t`b = \frac{fg}{g - f}`, t`b = \frac{fg}{f + g}`, t`b = g - f`], correct: 1 },
  { from: t`E = hf`, target: 'f', options: [t`f = Eh`, t`f = \frac hE`, t`f = \frac Eh`, t`f = E - h`], correct: 2 },
  { from: t`c = \lambda f`, target: '\\lambda', options: [t`\lambda = cf`, t`\lambda = \frac fc`, t`\lambda = \frac cf`, t`\lambda = c - f`], correct: 2 },
  { from: t`Q = mc\Delta T`, target: '\\Delta T', options: [t`\Delta T = Qmc`, t`\Delta T = \frac{Q}{mc}`, t`\Delta T = \frac{mc}{Q}`, t`\Delta T = \frac{Qc}{m}`], correct: 1 },
  { from: t`N = N_0e^{-\lambda t}`, target: 't', options: [t`t = \frac{\ln(N_0/N)}{\lambda}`, t`t = \lambda\ln\frac{N}{N_0}`, t`t = \frac{N_0}{\lambda N}`, t`t = e^{N/N_0}/\lambda`], correct: 0 },
  { from: t`v^2 = v_0^2 + 2as`, target: 's', options: [t`s = \frac{v^2 - v_0^2}{2a}`, t`s = \frac{v - v_0}{2a}`, t`s = 2a(v^2 - v_0^2)`, t`s = \frac{v^2 + v_0^2}{2a}`], correct: 0 },
];

/** Größen mit SI-Basiseinheiten (Exponenten von kg, m, s, A, K) */
export const QUANTITIES: { name: string; sym: string; unit: string; base: [number, number, number, number, number] }[] = [
  { name: 'Geschwindigkeit', sym: 'v', unit: 'm/s', base: [0, 1, -1, 0, 0] },
  { name: 'Beschleunigung', sym: 'a', unit: 'm/s²', base: [0, 1, -2, 0, 0] },
  { name: 'Kraft', sym: 'F', unit: 'N', base: [1, 1, -2, 0, 0] },
  { name: 'Energie', sym: 'E', unit: 'J', base: [1, 2, -2, 0, 0] },
  { name: 'Leistung', sym: 'P', unit: 'W', base: [1, 2, -3, 0, 0] },
  { name: 'Druck', sym: 'p', unit: 'Pa', base: [1, -1, -2, 0, 0] },
  { name: 'Impuls', sym: 'p', unit: 'N·s', base: [1, 1, -1, 0, 0] },
  { name: 'Frequenz', sym: 'f', unit: 'Hz', base: [0, 0, -1, 0, 0] },
  { name: 'Drehmoment', sym: 'M', unit: 'N·m', base: [1, 2, -2, 0, 0] },
  { name: 'Ladung', sym: 'Q', unit: 'C', base: [0, 0, 1, 1, 0] },
  { name: 'Spannung', sym: 'U', unit: 'V', base: [1, 2, -3, -1, 0] },
  { name: 'Widerstand', sym: 'R', unit: 'Ω', base: [1, 2, -3, -2, 0] },
  { name: 'Kapazität', sym: 'C', unit: 'F', base: [-1, -2, 4, 2, 0] },
  { name: 'Magn. Flussdichte', sym: 'B', unit: 'T', base: [1, 0, -2, -1, 0] },
  { name: 'Federkonstante', sym: 'D', unit: 'N/m', base: [1, 0, -2, 0, 0] },
  { name: 'Spez. Wärmekapazität', sym: 'c', unit: 'J/(kg·K)', base: [0, 2, -2, 0, -1] },
  { name: 'Entropie', sym: 'S', unit: 'J/K', base: [1, 2, -2, 0, -1] },
  { name: 'Trägheitsmoment', sym: 'J', unit: 'kg·m²', base: [1, 2, 0, 0, 0] },
  { name: 'Winkelgeschwindigkeit', sym: 'ω', unit: 'rad/s', base: [0, 0, -1, 0, 0] },
  { name: 'Elektrische Feldstärke', sym: 'E', unit: 'V/m', base: [1, 1, -3, -1, 0] },
];
export const BASE_UNITS = ['kg', 'm', 's', 'A', 'K'];

/** Fehlerdetektiv: Lösungswege mit genau einem fehlerhaften Schritt */
export const DETECTIVE: { title: string; task: string; steps: string[]; wrong: number; why: string }[] = [
  { title: 'Freier Fall', task: t`Ein Stein fällt 20 m tief. Wie lange dauert der Fall?`, steps: [t`$h = \tfrac12gt^2$`, t`$t = \frac{2h}{g}$`, t`$t = 40/9{,}81 = 4{,}08$ s`], wrong: 1, why: t`Beim Umstellen fehlt die Wurzel: $t = \sqrt{2h/g} = 2{,}02$ s.` },
  { title: 'Kinetische Energie', task: t`Ein Auto (1000 kg) fährt 72 km/h. $E_{\text{kin}}$?`, steps: [t`$E = \tfrac12mv^2$`, t`$E = 0{,}5\cdot1000\cdot72^2$`, t`$E = 2{,}59$ MJ`], wrong: 1, why: t`km/h muss erst in m/s umgerechnet werden: $v = 20$ m/s ⇒ $E = 200$ kJ.` },
  { title: 'Parallelschaltung', task: t`$R_1 = 6\,\Omega$, $R_2 = 3\,\Omega$ parallel. $R_{\text{ges}}$?`, steps: [t`$\frac1R = \frac16 + \frac13$`, t`$\frac1R = \frac36 = 0{,}5\,\Omega^{-1}$`, t`$R = 0{,}5\,\Omega$`], wrong: 2, why: t`Kehrwert vergessen: $R = 1/0{,}5 = 2\,\Omega$.` },
  { title: 'Schiefe Ebene', task: t`10 kg auf 30°-Ebene. Normalkraft?`, steps: [t`$F_G = mg = 98{,}1$ N`, t`$F_N = F_G\sin 30^\circ$`, t`$F_N = 49{,}1$ N`], wrong: 1, why: t`Die Normalkraft ist die Kosinus-Komponente: $F_N = mg\cos30^\circ = 85$ N.` },
  { title: 'Gasgesetz', task: t`Gas bei 20 °C wird auf 40 °C erwärmt (V konst.). Druckverhältnis?`, steps: [t`$\frac{p_2}{p_1} = \frac{T_2}{T_1}$`, t`$\frac{p_2}{p_1} = \frac{40}{20} = 2$`, t`Der Druck verdoppelt sich.`], wrong: 1, why: t`Temperaturen in Kelvin: $313/293 = 1{,}07$ – nur +7 %.` },
  { title: 'Impulserhaltung', task: t`2 kg mit 3 m/s trifft frontal auf 1 kg mit −3 m/s; beide koppeln.`, steps: [t`$p = 2\cdot3 + 1\cdot3 = 9$ kg m/s`, t`$v' = 9/3 = 3$ m/s`, t`Beide bewegen sich mit 3 m/s weiter.`], wrong: 0, why: t`Vorzeichen: $p = 6 + 1\cdot(-3) = 3$ kg m/s ⇒ $v' = 1$ m/s.` },
  { title: 'Coulombkraft', task: t`Abstand zweier Ladungen wird verdoppelt. Kraft?`, steps: [t`$F \propto \frac{1}{r^2}$`, t`$r \to 2r$`, t`$F \to F/2$`], wrong: 2, why: t`$(2r)^2 = 4r^2$ ⇒ die Kraft sinkt auf ein Viertel.` },
  { title: 'Linse', task: t`$f = 10$ cm, $g = 15$ cm. Bildweite?`, steps: [t`$\frac1b = \frac1f - \frac1g$`, t`$\frac1b = \frac1{10} - \frac1{15} = \frac1{30}$`, t`$b = 15 - 10 = 5$ cm`], wrong: 2, why: t`Kehrwert bilden: $b = 30$ cm.` },
  { title: 'Wurf', task: t`Waagerechter Wurf aus 5 m, $v_x = 10$ m/s. Weite?`, steps: [t`Fallzeit $t = \sqrt{2\cdot5/9{,}81} = 1{,}01$ s`, t`Horizontal: $x = v_x t$`, t`$x = 10\cdot1{,}01 + \tfrac12\cdot9{,}81\cdot1{,}01^2 = 15$ m`], wrong: 2, why: t`Horizontal wirkt keine Beschleunigung: $x = 10{,}1$ m.` },
  { title: 'Arbeit', task: t`Kiste wird mit 50 N unter 60° zur Horizontalen 4 m gezogen.`, steps: [t`$W = Fs\cos\theta$`, t`$W = 50\cdot4\cdot\sin60^\circ$`, t`$W = 173$ J`], wrong: 1, why: t`$\cos60^\circ = 0{,}5$ ⇒ $W = 100$ J.` },
  { title: 'Kondensator', task: t`Nach welcher Zeit ist ein Kondensator ($\tau = 2$ s) zu 63 % geladen?`, steps: [t`$U = U_0(1 - e^{-t/\tau})$`, t`$0{,}63 = 1 - e^{-t/2}$`, t`$t = 0{,}63\cdot2 = 1{,}26$ s`], wrong: 2, why: t`$e^{-t/2} = 0{,}37 \Rightarrow t = \tau = 2$ s.` },
  { title: 'Carnot', task: t`Wirkungsgrad zwischen 100 °C und 20 °C?`, steps: [t`$\eta = 1 - \frac{T_K}{T_H}$`, t`$\eta = 1 - \frac{20}{100}$`, t`$\eta = 80\,\%$`], wrong: 1, why: t`Kelvin! $\eta = 1 - 293/373 = 21\,\%$.` },
  { title: 'Doppler', task: t`Quelle (500 Hz) nähert sich mit 34 m/s ($c = 340$ m/s).`, steps: [t`$f' = f\frac{c}{c - v_Q}$`, t`$f' = 500\cdot\frac{340}{340 + 34}$`, t`$f' = 455$ Hz`], wrong: 1, why: t`Annäherung ⇒ Minus im Nenner: $f' = 556$ Hz.` },
  { title: 'Zentripetalkraft', task: t`Doppelte Geschwindigkeit in derselben Kurve – nötige Kraft?`, steps: [t`$F = \frac{mv^2}{r}$`, t`$v \to 2v$`, t`$F \to 2F$`], wrong: 2, why: t`$v^2$ ⇒ vierfache Kraft.` },
  { title: 'Halbwertszeit', task: t`$T_{1/2} = 5$ a. Anteil nach 15 a?`, steps: [t`$15/5 = 3$ Halbwertszeiten`, t`Anteil $= 1 - 3\cdot\frac12$`, t`Es ist nichts mehr übrig.`], wrong: 1, why: t`Exponentiell: $(1/2)^3 = 12{,}5\,\%$.` },
  { title: 'Fehlerfortpflanzung', task: t`$A = a^2$ mit $a = (10{,}0 \pm 0{,}1)$ cm.`, steps: [t`$A = 100$ cm²`, t`relativ: $u_A/A = u_a/a = 1\,\%$`, t`$A = (100 \pm 1)$ cm²`], wrong: 1, why: t`Exponent 2 verdoppelt die relative Unsicherheit: 2 % ⇒ $A = (100 \pm 2)$ cm².` },
  { title: 'Energieerhaltung', task: t`Ball (0,5 kg) fällt 10 m. Geschwindigkeit unten?`, steps: [t`$mgh = \tfrac12mv^2$`, t`$v = \sqrt{2gh}$`, t`$v = \sqrt{2\cdot9{,}81\cdot10\cdot0{,}5} = 9{,}9$ m/s`], wrong: 2, why: t`Die Masse kürzt sich: $v = \sqrt{196{,}2} = 14$ m/s.` },
  { title: 'Snellius', task: t`Licht von Glas ($n = 1{,}5$) nach Luft unter 30°.`, steps: [t`$n_1\sin\alpha_1 = n_2\sin\alpha_2$`, t`$\sin\alpha_2 = \frac{1}{1{,}5}\sin30^\circ$`, t`$\alpha_2 = 19{,}5^\circ$`], wrong: 1, why: t`$\sin\alpha_2 = 1{,}5\cdot0{,}5 = 0{,}75$ ⇒ $\alpha_2 = 48{,}6^\circ$ (vom Lot weg).` },
];

/** Zuordnungspaare (Physics Puzzle) */
export const PAIRS_CONCEPT: [string, string][] = [
  ['Trägheitsprinzip', '1. Newtonsches Gesetz'],
  ['actio = reactio', '3. Newtonsches Gesetz'],
  ['ΔU = Q + W', '1. Hauptsatz'],
  ['Entropie nimmt nie ab', '2. Hauptsatz'],
  ['Σ I = 0 im Knoten', 'Ladungserhaltung'],
  ['Σ U = 0 in der Masche', 'Energieerhaltung'],
  ['Induzierter Strom wirkt seiner Ursache entgegen', 'Lenzsche Regel'],
  ['Licht nimmt den Weg kürzester Laufzeit', 'Fermat-Prinzip'],
  ['Δx·Δp ≥ ħ/2', 'Heisenberg'],
  ['Bewegte Uhren gehen langsamer', 'Zeitdilatation'],
  ['Energie kommt in Paketen hf', 'Photonen'],
  ['Kreisbahn braucht Kraft zum Zentrum', 'Zentripetalkraft'],
];
