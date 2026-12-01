import type { ModuleInfo } from '../lib/types';

export const MODULES: ModuleInfo[] = [
  { id: 'mathe', title: 'Mathematische Grundlagen', short: 'Mathe', icon: '∑', color: '#3ee0ff',
    description: 'Algebra, Trigonometrie, Vektoren, Analysis, DGL, komplexe Zahlen und Einheiten – das Werkzeug für alles Weitere.', prerequisites: [] },
  { id: 'mechanik', title: 'Mechanik', short: 'Mechanik', icon: '⚙', color: '#5b8cff',
    description: 'Kinematik, Newtonsche Gesetze, Energie, Impuls, Rotation und Schwingungen.', prerequisites: ['mathe'] },
  { id: 'elektro', title: 'Elektrizität & Magnetismus', short: 'E-Lehre', icon: '⚡', color: '#ffc14d',
    description: 'Ladung, Felder, Potential, Stromkreise, Kondensatoren, Magnetismus und Induktion.', prerequisites: ['mathe', 'mechanik'] },
  { id: 'thermo', title: 'Thermodynamik', short: 'Thermo', icon: '🔥', color: '#ff6b81',
    description: 'Temperatur, Wärme, ideales Gas, Hauptsätze, Entropie und Wärmekraftmaschinen.', prerequisites: ['mathe', 'mechanik'] },
  { id: 'wellen', title: 'Wellen & Schwingungen', short: 'Wellen', icon: '〰', color: '#3ef0a8',
    description: 'Harmonische, gedämpfte und erzwungene Schwingungen, Wellen, Interferenz, Schall und Doppler.', prerequisites: ['mathe', 'mechanik'] },
  { id: 'optik', title: 'Optik', short: 'Optik', icon: '◐', color: '#9b6bff',
    description: 'Reflexion, Brechung, Linsen, Spiegel, optische Instrumente, Interferenz, Beugung, Polarisation.', prerequisites: ['wellen'] },
  { id: 'modern', title: 'Moderne Physik', short: 'Modern', icon: '⚛', color: '#ff5fd2',
    description: 'Spezielle Relativität, Photonen, Quantenmechanik, Atome und Kerne.', prerequisites: ['mechanik', 'elektro', 'optik'] },
  { id: 'experiment', title: 'Experimentelle Physik', short: 'Labor', icon: '⚗', color: '#a3e635',
    description: 'Messen, Unsicherheiten, Fehlerfortpflanzung, Regression, Auswertung und Protokolle.', prerequisites: ['mathe'] },
];

export const moduleById = (id: string) => MODULES.find((m) => m.id === id)!;

export const LEVEL_NAMES = ['', 'Anfänger', 'Grundlagen', 'Fortgeschritten', 'Universitätsniveau', 'Prüfungsniveau'];
