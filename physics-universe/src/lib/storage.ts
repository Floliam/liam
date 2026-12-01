/**
 * Speicher-Abstraktion. Heute: localStorage. Später austauschbar gegen eine
 * Datenbank / Benutzerkonto-API, ohne dass Komponenten geändert werden müssen.
 */
export interface StorageAdapter {
  load<T>(key: string): T | null;
  save<T>(key: string, value: T): void;
  remove(key: string): void;
}

export const localAdapter: StorageAdapter = {
  load<T>(key: string): T | null {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  save<T>(key: string, value: T) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Speicher voll oder blockiert – App läuft ohne Persistenz weiter */
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignorieren */
    }
  },
};
