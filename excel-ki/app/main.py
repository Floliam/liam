"""Excel-KI – Startprogramm.

  pythonw app/main.py                 normal: wartet auf Excel, öffnet das Excel-KI-Fenster
  python  app/main.py --demo          ohne Excel, mit eingebautem Beispielblatt
  python  app/main.py --demo X.xlsx   ohne Excel, mit eigener Datei
  python  app/main.py --pruefen       Einrichtung testen (Excel + KI), Ausgabe in der Konsole

Grundsatz: Die KI schlägt nur vor. In Excel geschrieben wird ausschließlich nach
„In Excel eintragen“ und der Bestätigung mit Vorschau – und nur in geprüfte Zellen.
"""

from __future__ import annotations

import argparse
import atexit
import json
import os
import sys
import time

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)

from aufgaben import analyse_prompt, antwort_lesen, kandidaten  # noqa: E402
from excel_quelle import DemoQuelle  # noqa: E402
from ki import STICK, ki_erzeugen  # noqa: E402
import web  # noqa: E402


def config_laden(pfad: str | None) -> dict:
    with open(pfad or os.path.join(STICK, "config.json"), encoding="utf-8") as f:
        return json.load(f)


def quelle_erzeugen(args, cfg):
    if args.demo is not None:
        return DemoQuelle(args.demo or None, cfg["max_zellen"]), False
    try:
        from excel_quelle import ExcelLive
        return ExcelLive(cfg["max_zellen"]), True
    except ImportError:
        sys.exit("pywin32 fehlt oder kein Windows. Zum Ausprobieren: --demo")


def pruefen(quelle, ki):
    print(f"Excel-KI Version {web.programm_version()}")
    for m in getattr(ki, "modell_info", lambda: [])():
        print(f"KI-Modell: {m['name']}{' (aktiv)' if m['aktiv'] else ''}"
              f"{'' if m['bilder'] else ' – kann keine Bilder lesen'}")
    print("1) Excel lesen …")
    s = quelle.lesen()
    if s is None:
        print("   Keine Excel-Datei lesbar.")
        print("   Grund:", getattr(quelle, "grund", "") or "unbekannt")
        return 1
    print(f"   OK: {s['mappe']} / {s['blatt']}, {len(s['zellen'])} Zellen")
    k = kandidaten(s)
    print(f"2) Mögliche Aufgaben ohne KI erkannt: {len(k)}")
    for adr, t in k:
        print(f"   {adr}: {t[:80]}")
    print(f"3) KI ({ki.name}) analysiert das Blatt … (beim ersten Mal 1–3 Minuten)")
    try:
        for a in antwort_lesen(ki.analysieren(analyse_prompt(s)), s["blatt"], s.get("blaetter"), schnappschuss=s):
            print(f"\n   [{a['fundstelle']}] {a['frage']}")
            print(f"   Lösung: {a['formel_de']}  →  {a['ziel_zellen']}  {a['inhalt_en']}")
            print(f"   Eintragbar: {'ja' if not a['sperrgrund'] else 'nein (' + a['sperrgrund'] + ')'}")
    finally:
        ki.beenden()
    return 0


def alte_version_beenden(port: int) -> bool:
    """Läuft im Hintergrund noch eine ANDERE Version (Fenster nur mit X geschlossen),
    wird sie beendet. True = beendet, Port ist frei."""
    import re
    import urllib.request
    basis = f"http://127.0.0.1:{port}"
    try:
        with urllib.request.urlopen(basis + "/api/zustand", timeout=3) as r:
            laufend = json.load(r).get("programm", "alt")
        if laufend == web.programm_version():
            return False
        with urllib.request.urlopen(basis + "/", timeout=3) as r:
            token = re.search(r'const TOKEN = "([^"]+)"', r.read().decode("utf-8")).group(1)
        anfrage = urllib.request.Request(basis + "/api/beenden", data=b"{}", method="POST",
                                         headers={"Content-Type": "application/json", "X-Token": token})
        urllib.request.urlopen(anfrage, timeout=5).read()
    except Exception:
        return False
    for _ in range(40):  # bis zu 20 s warten, bis die alte Version weg ist
        time.sleep(0.5)
        try:
            urllib.request.urlopen(basis + "/api/zustand", timeout=1)
        except Exception:
            time.sleep(1.5)  # KI-Server der alten Version Zeit zum Beenden geben
            return True
    return False


def main():
    p = argparse.ArgumentParser(description="Excel-KI vom USB-Stick")
    p.add_argument("--demo", nargs="?", const="", default=None, metavar="DATEI.xlsx",
                   help="ohne Excel testen (optional mit eigener .xlsx)")
    p.add_argument("--pruefen", action="store_true", help="Einrichtung in der Konsole testen")
    p.add_argument("--config", help="anderer Pfad zur config.json")
    p.add_argument("--port", type=int, default=web.PORT, help=argparse.SUPPRESS)
    p.add_argument("--kein-fenster", action="store_true", help=argparse.SUPPRESS)  # für Tests
    args = p.parse_args()

    cfg = config_laden(args.config)
    if args.demo is not None and args.port == web.PORT:
        args.port += 1  # Demo stört ein laufendes echtes Excel-KI nicht
    quelle, com = quelle_erzeugen(args, cfg)
    ki = ki_erzeugen(cfg)
    if args.pruefen:
        sys.exit(pruefen(quelle, ki))

    gestartet = web.server_starten(quelle, ki, cfg, com, args.port, browser=not args.kein_fenster)
    if gestartet is None and alte_version_beenden(args.port):
        # Eine ältere Excel-KI lief noch im Hintergrund – sie wurde beendet, jetzt die neue starten
        gestartet = web.server_starten(quelle, ki, cfg, com, args.port, browser=not args.kein_fenster)
    if gestartet is None:
        # Dieselbe Version läuft schon (z. B. start.bat doppelt geklickt) → nur das Fenster öffnen
        web.fenster_oeffnen(f"http://127.0.0.1:{args.port}/")
        return
    _, steuerung = gestartet
    atexit.register(ki.beenden)  # KI-Server nie verwaist zurücklassen
    ki.vorwaermen()
    try:
        while steuerung.laeuft:
            time.sleep(0.5)
    except KeyboardInterrupt:
        steuerung.beenden()
    time.sleep(0.5)  # Antwort auf „Beenden“ noch ausliefern


if __name__ == "__main__":
    main()
