"""Excel-KI – Startprogramm mit Fenster.

  python app/main.py                  normal: wartet auf Excel, beobachtet das aktive Blatt
  python app/main.py --demo           ohne Excel, mit eingebautem Beispielblatt
  python app/main.py --demo X.xlsx    ohne Excel, mit eigener Datei
  python app/main.py --pruefen        Einrichtung testen (Excel + KI), ohne Fenster

Grundsatz: Die KI schlägt nur vor. In Excel geschrieben wird ausschließlich nach
einem Klick auf "In Excel eintragen" – und nur in vorher geprüfte Zellen.
"""

from __future__ import annotations

import argparse
import json
import os
import queue
import sys
import threading

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)

from aufgaben import analyse_prompt, antwort_lesen, frage_prompt, kandidaten  # noqa: E402
from excel_quelle import DemoQuelle  # noqa: E402
from ki import STICK, ki_erzeugen  # noqa: E402


def config_laden(pfad: str | None) -> dict:
    with open(pfad or os.path.join(STICK, "config.json"), encoding="utf-8") as f:
        return json.load(f)


def quelle_erzeugen(args, cfg):
    if args.demo is not None:
        return DemoQuelle(args.demo or None, cfg["max_zellen"])
    try:
        from excel_quelle import ExcelLive
        return ExcelLive(cfg["max_zellen"])
    except ImportError:
        sys.exit("pywin32 fehlt oder kein Windows. Zum Ausprobieren: --demo")


# ------------------------------------------------------------------------------
# Fenster
# ------------------------------------------------------------------------------
def fenster_starten(quelle, ki, cfg):
    import tkinter as tk
    from tkinter import messagebox, scrolledtext

    class App(tk.Tk):
        def __init__(self):
            super().__init__()
            self.title(f"Excel-KI  ·  {ki.name}" + ("  ·  nur erklären" if cfg["nur_erklaeren"] else ""))
            self.geometry("520x640")
            self.attributes("-topmost", bool(cfg.get("fenster_immer_oben", True)))
            self.ergebnisse: queue.Queue = queue.Queue()
            self.schnappschuss = None
            self.letzter_abdruck = None
            self.schon_gefragt: set[str] = set()
            self.aufgaben: list[dict] = []
            self.beschaeftigt = False
            self.verlauf: list[int] = []  # Anzahl Zellen je Eintragung, für Rückgängig

            self.status = tk.Label(self, text="Warte auf Excel …", anchor="w", fg="#555")
            self.status.pack(fill="x", padx=8, pady=(8, 2))

            # Nachfrage-Leiste (nur sichtbar, wenn Aufgaben erkannt wurden)
            self.leiste = tk.Frame(self, bg="#fff4cc", padx=6, pady=6)
            self.leiste_text = tk.Label(self.leiste, bg="#fff4cc", justify="left", wraplength=480)
            self.leiste_text.pack(anchor="w")
            knoepfe = tk.Frame(self.leiste, bg="#fff4cc")
            knoepfe.pack(anchor="e", pady=(4, 0))
            tk.Button(knoepfe, text="Ja, ansehen", command=self.analyse_starten).pack(side="left", padx=2)
            tk.Button(knoepfe, text="Nein", command=self.leiste_ablehnen).pack(side="left", padx=2)

            tk.Label(self, text="Erkannte Aufgaben:", anchor="w").pack(fill="x", padx=8, pady=(6, 0))
            self.liste = tk.Listbox(self, height=6, activestyle="none")
            self.liste.pack(fill="x", padx=8)
            self.liste.bind("<<ListboxSelect>>", lambda e: self.aufgabe_zeigen())

            self.text = scrolledtext.ScrolledText(self, wrap="word", height=16, font=("Segoe UI", 10))

            # Untere Leisten zuerst unten anheften, damit sie nie abgeschnitten werden
            frage = tk.Frame(self)
            frage.pack(side="bottom", fill="x", padx=8, pady=8)
            reihe = tk.Frame(self)
            reihe.pack(side="bottom", fill="x", padx=8)
            self.knopf_eintragen = tk.Button(reihe, text="In Excel eintragen", state="disabled",
                                             command=self.eintragen)
            self.knopf_eintragen.pack(side="left")
            tk.Button(reihe, text="Rückgängig", command=self.rueckgaengig).pack(side="left", padx=4)
            tk.Button(reihe, text="Blatt jetzt prüfen", command=self.analyse_starten).pack(side="right")

            self.text.pack(fill="both", expand=True, padx=8, pady=6)
            self.eingabe = tk.Entry(frage)
            self.eingabe.pack(side="left", fill="x", expand=True)
            self.eingabe.bind("<Return>", lambda e: self.frage_stellen())
            tk.Button(frage, text="Fragen", command=self.frage_stellen).pack(side="left", padx=(4, 0))

            self.protocol("WM_DELETE_WINDOW", self.schliessen)
            self.after(300, self.beobachten)
            self.after(200, self.ergebnisse_abholen)

        # --- Excel beobachten (Hauptthread, wegen COM) -----------------------
        def beobachten(self):
            s = quelle.lesen()
            if s is None:
                self.status.config(text="Warte auf Excel … (Excel öffnen oder Zelle verlassen)")
            else:
                self.schnappschuss = s
                self.status.config(text=f"{s['mappe']} · {s['blatt']} · markiert {s['auswahl']}"
                                        f" · {len(s['zellen'])} Zellen")
                abdruck = s.fingerabdruck()
                if abdruck != self.letzter_abdruck:
                    self.letzter_abdruck = abdruck
                    self.nachfrage_pruefen(s)
            self.after(int(cfg["abfrage_intervall_sek"] * 1000), self.beobachten)

        def nachfrage_pruefen(self, s):
            if not cfg.get("automatisch_nachfragen", True) or self.beschaeftigt:
                return
            k = kandidaten(s)
            schluessel = s["mappe"] + "|" + s["blatt"] + "|" + "|".join(t for _, t in k)
            if not k or schluessel in self.schon_gefragt:
                return
            self.schon_gefragt.add(schluessel)
            vorschau = "\n".join(f"• {a}: {t[:70]}" for a, t in k[:4])
            mehr = f"\n… und {len(k) - 4} weitere" if len(k) > 4 else ""
            self.leiste_text.config(text=f"Ich habe {len(k)} mögliche Aufgabe(n) erkannt:\n"
                                         f"{vorschau}{mehr}\n\nSoll ich sie mir ansehen?")
            self.leiste.pack(fill="x", padx=8, pady=4, after=self.status)
            self.lift()

        def leiste_ablehnen(self):
            self.leiste.pack_forget()

        # --- KI im Hintergrund ---------------------------------------------
        def im_hintergrund(self, art, funktion, *argumente):
            if self.beschaeftigt:
                return
            self.beschaeftigt = True
            self.status.config(text="KI denkt nach … (lokal kann das 10–60 s dauern)")

            def lauf():
                try:
                    self.ergebnisse.put((art, funktion(*argumente)))
                except Exception as e:  # Fehler im Fenster zeigen statt abzustürzen
                    self.ergebnisse.put(("fehler", f"{type(e).__name__}: {e}"))

            threading.Thread(target=lauf, daemon=True).start()

        def analyse_starten(self):
            self.leiste.pack_forget()
            if self.schnappschuss is None:
                return
            s = self.schnappschuss
            self.im_hintergrund("analyse", lambda: antwort_lesen(ki.analysieren(analyse_prompt(s)), s["blatt"]))

        def frage_stellen(self):
            frage = self.eingabe.get().strip()
            if not frage or self.schnappschuss is None:
                return
            self.im_hintergrund("antwort", ki.fragen, frage_prompt(self.schnappschuss, frage))

        def ergebnisse_abholen(self):
            try:
                while True:
                    art, inhalt = self.ergebnisse.get_nowait()
                    self.beschaeftigt = False
                    if art == "analyse":
                        self.aufgaben_anzeigen(inhalt)
                    elif art == "antwort":
                        self.text_setzen(inhalt)
                    else:
                        self.text_setzen("Fehler:\n" + inhalt)
                    if self.schnappschuss:
                        self.status.config(text=f"{self.schnappschuss['mappe']} · fertig")
            except queue.Empty:
                pass
            self.after(200, self.ergebnisse_abholen)

        # --- Anzeige ---------------------------------------------------------
        def text_setzen(self, inhalt):
            self.text.delete("1.0", "end")
            self.text.insert("1.0", inhalt)

        def aufgaben_anzeigen(self, aufgaben):
            self.aufgaben = aufgaben
            self.liste.delete(0, "end")
            for a in aufgaben:
                ziel = ",".join(a["ziel_zellen"][:3]) + ("…" if len(a["ziel_zellen"]) > 3 else "")
                zeichen = "✎" if not a["sperrgrund"] and not cfg["nur_erklaeren"] else "ⓘ"
                self.liste.insert("end", f"{zeichen} {a['fundstelle']} → {ziel or '–'}: {a['frage']}")
            if aufgaben:
                self.liste.selection_set(0)
                self.aufgabe_zeigen()
            else:
                self.text_setzen("Keine Aufgabe im Blatt gefunden.")

        def gewaehlte(self):
            sel = self.liste.curselection()
            return self.aufgaben[sel[0]] if sel else None

        def aufgabe_zeigen(self):
            a = self.gewaehlte()
            if not a:
                return
            teile = [f"AUFGABE ({a['fundstelle']}):\n{a['frage']}\n"]
            if a["formel_de"]:
                teile.append(f"LÖSUNG:\n{a['formel_de']}\n")
            if a["ziel_zellen"]:
                teile.append("ZIELZELLE(N): " + ", ".join(a["ziel_zellen"]) + "\n")
            teile.append(f"SO GEHT'S:\n{a['erklaerung']}\n")
            darf = not a["sperrgrund"] and not cfg["nur_erklaeren"]
            if a["sperrgrund"] and a["sperrgrund"] != "nur Erklärung":
                teile.append(f"\n(Nicht automatisch eintragbar: {a['sperrgrund']})")
            self.text_setzen("\n".join(teile))
            self.knopf_eintragen.config(state="normal" if darf else "disabled")

        # --- Schreiben nur nach ausdrücklicher Erlaubnis -------------------
        def eintragen(self):
            a = self.gewaehlte()
            if not a or a["sperrgrund"] or cfg["nur_erklaeren"]:
                return
            try:
                belegt = [(z, quelle.zellinhalt(a["blatt"], z)) for z in a["ziel_zellen"]]
            except Exception as e:
                messagebox.showerror("Excel-KI", f"Excel ist gerade nicht erreichbar:\n{e}")
                return
            belegt = [(z, alt) for z, alt in belegt if alt]
            vorschau = "\n".join(f"{z}  ←  {i}" for z, i in zip(a["ziel_zellen"], a["inhalt_en"]))
            frage = f"Folgendes in Blatt „{a['blatt']}“ eintragen?\n\n{vorschau[:800]}"
            if belegt:
                frage += "\n\nACHTUNG, diese Zellen sind nicht leer und werden überschrieben:\n" + \
                         "\n".join(f"{z}: {alt}" for z, alt in belegt[:10])
            frage += "\n\nHinweis: Excels eigenes Rückgängig (Strg+Z) funktioniert danach nicht – " \
                     "nutze den Knopf „Rückgängig“ in diesem Fenster."
            if not messagebox.askyesno("Excel-KI – Erlaubnis", frage, icon="warning" if belegt else "question"):
                return
            geschrieben = 0
            try:
                for z, inhalt in zip(a["ziel_zellen"], a["inhalt_en"]):
                    quelle.schreiben(a["blatt"], z, inhalt)
                    geschrieben += 1
                self.status.config(text=f"Eingetragen: {', '.join(a['ziel_zellen'])}")
            except Exception as e:
                messagebox.showerror("Excel-KI", f"Eintragen fehlgeschlagen (Zelle im Bearbeitungsmodus?):\n{e}")
            finally:
                if geschrieben:
                    self.verlauf.append(geschrieben)

        def rueckgaengig(self):
            if not self.verlauf:
                self.status.config(text="Nichts zum Zurücksetzen.")
                return
            try:
                for _ in range(self.verlauf.pop()):  # alle Zellen der letzten Eintragung
                    ort = quelle.rueckgaengig()
                self.status.config(text=f"Zurückgesetzt (zuletzt {ort}).")
            except Exception as e:
                messagebox.showerror("Excel-KI", f"Rückgängig fehlgeschlagen:\n{e}")

        def schliessen(self):
            ki.beenden()
            self.destroy()

    App().mainloop()


# ------------------------------------------------------------------------------
# Einrichtung prüfen (ohne Fenster)
# ------------------------------------------------------------------------------
def pruefen(quelle, ki):
    print("1) Excel lesen …")
    s = quelle.lesen()
    if s is None:
        print("   Kein Excel mit offener Mappe gefunden. Excel öffnen und erneut starten.")
        return 1
    print(f"   OK: {s['mappe']} / {s['blatt']}, {len(s['zellen'])} Zellen")
    k = kandidaten(s)
    print(f"2) Mögliche Aufgaben ohne KI erkannt: {len(k)}")
    for adr, t in k:
        print(f"   {adr}: {t[:80]}")
    print(f"3) KI ({ki.name}) analysiert das Blatt …")
    try:
        for a in antwort_lesen(ki.analysieren(analyse_prompt(s)), s["blatt"]):
            print(f"\n   [{a['fundstelle']}] {a['frage']}")
            print(f"   Lösung: {a['formel_de']}  →  {a['ziel_zellen']}  {a['inhalt_en']}")
            print(f"   Eintragbar: {'ja' if not a['sperrgrund'] else 'nein (' + a['sperrgrund'] + ')'}")
    finally:
        ki.beenden()
    return 0


_SPERRE = None


def nur_einmal_starten() -> bool:
    """Belegt einen lokalen Port als Sperre – zweiter Start beendet sich still."""
    import socket
    global _SPERRE
    _SPERRE = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        _SPERRE.bind(("127.0.0.1", 47811))
        return True
    except OSError:
        return False


def main():
    p = argparse.ArgumentParser(description="Excel-KI vom USB-Stick")
    p.add_argument("--demo", nargs="?", const="", default=None, metavar="DATEI.xlsx",
                   help="ohne Excel testen (optional mit eigener .xlsx)")
    p.add_argument("--pruefen", action="store_true", help="Einrichtung ohne Fenster testen")
    p.add_argument("--config", help="anderer Pfad zur config.json")
    args = p.parse_args()

    cfg = config_laden(args.config)
    if not args.pruefen and args.demo is None and not nur_einmal_starten():
        sys.exit(0)  # läuft schon (z. B. start.bat doppelt geklickt)
    quelle = quelle_erzeugen(args, cfg)
    ki = ki_erzeugen(cfg)
    if args.pruefen:
        sys.exit(pruefen(quelle, ki))
    fenster_starten(quelle, ki, cfg)


if __name__ == "__main__":
    main()
