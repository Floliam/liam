"""Oberfläche als kleine lokale Webseite (öffnet sich als eigenes Edge-Fenster).

Warum Browser statt klassischem Fenster: Das portable Python, das EINRICHTEN.bat
automatisch lädt, enthält keine Fenster-Bibliothek (tkinter). Edge ist auf jedem
Windows-PC vorhanden.

Aufbau:
  Excel-Thread  besitzt Excel (COM darf nur aus einem Thread benutzt werden):
                liest das Blatt regelmäßig und führt Schreibaufträge aus.
  KI-Thread     je Anfrage ein Hintergrund-Thread.
  HTTP-Server   nur 127.0.0.1; jede Aktion braucht ein Zufalls-Token aus der Seite,
                damit fremde Webseiten im Browser nichts auslösen können.
"""

from __future__ import annotations

import json
import os
import queue
import re
import secrets
import subprocess
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from aufgaben import (analyse_prompt, antwort_lesen, anzeige_deutsch, bild_prompt, detail_prompt,
                      frage_prompt, kandidaten)

HIER = os.path.dirname(os.path.abspath(__file__))
PORT = 47811


def programm_version() -> str:
    try:
        with open(os.path.join(os.path.dirname(HIER), "VERSION.txt"), encoding="utf-8") as f:
            return f.read().strip()
    except OSError:
        return "?"


def piepen() -> None:
    try:
        import winsound
        winsound.MessageBeep(winsound.MB_ICONASTERISK)
    except Exception:
        pass


class Steuerung:
    def __init__(self, quelle, ki, cfg: dict, com: bool):
        self.quelle, self.ki, self.cfg, self.com = quelle, ki, cfg, com
        self.sperre = threading.Lock()
        self.auftraege: queue.Queue = queue.Queue()
        self.laeuft = True
        self.schnappschuss = None
        self.letzter_abdruck = None
        self.schon_gefragt: set[str] = set()
        self.verlauf: list[int] = []  # Anzahl Zellen je Eintragung (für Rückgängig)
        self.z = {
            "version": 0, "ki": ki.name, "programm": programm_version(),
            "modelle": ki.modell_info() if hasattr(ki, "modell_info") else [], "nur_erklaeren": bool(cfg["nur_erklaeren"]),
            "status": "Warte auf Excel …", "nachfrage": None, "aufgaben": [],
            "antwort": "", "fehler": "", "beschaeftigt": False, "meldung": "",
        }

    # --- Zustand --------------------------------------------------------------
    def setzen(self, **werte) -> None:
        with self.sperre:
            self.z.update(werte)
            self.z["version"] += 1

    def zustand(self) -> dict:
        with self.sperre:
            return json.loads(json.dumps(self.z, default=str))

    # --- Excel-Thread ---------------------------------------------------------
    def excel_schleife(self) -> None:
        try:
            self._excel_schleife()
        except BaseException as e:  # sonst bliebe nur stumm „Warte auf Excel …“ stehen
            self.setzen(status=f"Fehler im Excel-Teil, bitte Beenden und neu starten: {type(e).__name__}: {e}")
            raise

    def _excel_schleife(self) -> None:
        if self.com:
            import pythoncom
            pythoncom.CoInitialize()
        self.setzen(status="Suche Excel …")
        naechste = 0.0
        while self.laeuft:
            try:
                funktion, argumente, antwort = self.auftraege.get(timeout=0.2)
                try:
                    antwort.put((True, funktion(*argumente)))
                except Exception as e:
                    antwort.put((False, f"{type(e).__name__}: {e}"))
            except queue.Empty:
                pass
            if time.time() >= naechste:
                try:
                    self.beobachten()
                except Exception as e:  # nie die Schleife verlieren
                    self.setzen(status=f"Lesefehler: {e}")
                naechste = time.time() + float(self.cfg["abfrage_intervall_sek"])

    def im_excel(self, funktion, *argumente, timeout: float = 15):
        antwort: queue.Queue = queue.Queue()
        self.auftraege.put((funktion, argumente, antwort))
        try:
            ok, ergebnis = antwort.get(timeout=timeout)
        except queue.Empty:
            raise RuntimeError("Excel antwortet nicht (Zelle im Bearbeitungsmodus? Mit Enter verlassen.)")
        if not ok:
            raise RuntimeError(ergebnis)
        return ergebnis

    def beobachten(self) -> None:
        s = self.quelle.lesen()
        if s is None:
            grund = getattr(self.quelle, "grund", "") or "Excel öffnen und eine Datei laden."
            status = "Warte auf Excel … " + grund
            if self.z["status"] != status:
                self.setzen(status=status)
            return
        self.schnappschuss = s
        extra = [f"{len(s[k])} {name}" for k, name in (("textfelder", "Textfeld(er)"), ("notizen", "Notiz(en)"),
                                                         ("diagramme", "Diagramm(e)")) if s.get(k)]
        if s.get("blaetter"):
            extra.append(f"{len(s['blaetter'])} Blätter")
        status = (f"{s['mappe']} · {s['blatt']} · markiert {s['auswahl']} · {len(s['zellen'])} Zellen"
                  + "".join(" · " + e for e in extra))
        if status != self.z["status"]:
            self.setzen(status=status)
        abdruck = s.fingerabdruck()
        if abdruck == self.letzter_abdruck:
            return
        self.letzter_abdruck = abdruck
        if not self.cfg.get("automatisch_nachfragen", True) or self.z["beschaeftigt"]:
            return
        k = kandidaten(s)
        schluessel = s["mappe"] + "|" + s["blatt"] + "|" + "|".join(t for _, t in k)
        if k and schluessel not in self.schon_gefragt:
            self.schon_gefragt.add(schluessel)
            self.setzen(nachfrage={"anzahl": len(k), "liste": [[a, t[:90]] for a, t in k[:6]]})
            if self.cfg.get("ton_bei_nachfrage", True):
                piepen()  # Hinweis, weil das Fenster oft hinter Excel liegt

    # --- Aktionen (aus dem HTTP-Server) ----------------------------------------
    def _im_hintergrund(self, funktion, ergebnis_feld: str | None) -> None:
        if self.z["beschaeftigt"]:
            raise RuntimeError("Die KI arbeitet noch – bitte kurz warten.")
        self.setzen(beschaeftigt=True, fehler="", meldung="")

        def lauf():
            try:
                ergebnis = funktion()
                felder = {ergebnis_feld: ergebnis} if ergebnis_feld else {}
                self.setzen(**felder, beschaeftigt=False)
            except Exception as e:
                self.setzen(fehler=f"{type(e).__name__}: {e}", beschaeftigt=False)

        threading.Thread(target=lauf, daemon=True).start()

    def analysieren(self, _daten=None) -> None:
        s = self.schnappschuss
        if s is None:
            raise RuntimeError("Noch kein Excel-Blatt gelesen.")
        self.setzen(nachfrage=None)

        def fortschritt(text_bisher: str) -> None:
            n = text_bisher.count('"frage"')
            self.setzen(meldung=f"KI schreibt … {n} Aufgabe(n) bisher" if n else "KI liest das Blatt …")

        def arbeit():
            aufgaben = antwort_lesen(self.ki.analysieren(analyse_prompt(s), live=fortschritt), s["blatt"],
                                     s.get("blaetter"), schnappschuss=s)
            self.setzen(meldung="")
            for a in aufgaben:
                a["darf"] = not a["sperrgrund"] and not self.cfg["nur_erklaeren"]
            if not aufgaben:
                self.setzen(meldung="Die KI hat keine passende Aufgabe gefunden. Tipp: Aufgabe markieren und "
                                    "unten fragen, z. B. „Wie löse ich die Aufgabe im Textfeld?“, "
                                    "oder einen Screenshot davon einfügen.")
            return aufgaben

        self._im_hintergrund(arbeit, "aufgaben")

    def ablehnen(self, _daten=None) -> None:
        self.setzen(nachfrage=None)

    def fragen(self, daten: dict) -> None:
        text = str(daten.get("text", "")).strip()[:1000]
        if not text:
            raise RuntimeError("Bitte eine Frage eingeben.")
        s = self.schnappschuss
        self._antwort_live(lambda live: self.ki.fragen(frage_prompt(s, text), live=live))

    def bild_fragen(self, daten: dict) -> None:
        bild = str(daten.get("bild", ""))
        if not re.match(r"^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$", bild):
            raise RuntimeError("Kein gültiges Bild. Screenshot mit Win+Umschalt+S machen und hier mit Strg+V einfügen.")
        if len(bild) > 12_000_000:
            raise RuntimeError("Das Bild ist zu groß.")
        text = str(daten.get("text", "")).strip()[:1000]
        s = self.schnappschuss
        self._antwort_live(lambda live: self.ki.bild_fragen(bild_prompt(s, text), bild, live=live))

    def detail(self, daten: dict) -> None:
        """„Ausführlich erklären“ zu einer erkannten Aufgabe."""
        try:
            a = self.z["aufgaben"][int(daten.get("nr"))]
        except (TypeError, ValueError, IndexError):
            raise RuntimeError("Unbekannte Aufgabe.")
        s = self.schnappschuss
        self._antwort_live(lambda live: self.ki.fragen(detail_prompt(s, a), live=live))

    def _antwort_live(self, anfrage) -> None:
        """Antwort erscheint schon während die KI schreibt (Wort für Wort)."""
        def live(text_bisher: str) -> None:
            self.setzen(antwort=anzeige_deutsch(text_bisher))

        if self.z["beschaeftigt"]:
            raise RuntimeError("Die KI arbeitet noch – bitte kurz warten.")
        self.setzen(antwort="")  # alte Antwort weg, bevor die neue zu schreiben beginnt
        self._im_hintergrund(lambda: anzeige_deutsch(anfrage(live)), "antwort")

    def modell(self, daten: dict) -> None:
        mid = str(daten.get("id", ""))

        def wechseln():
            self.ki.modell_wechseln(mid)
            self.ki.starten()  # gleich laden, damit die nächste Frage schnell geht
            self.setzen(modelle=self.ki.modell_info(), meldung="KI gewechselt: " +
                        next((m["name"] for m in self.ki.modell_info() if m["aktiv"]), mid))

        self.setzen(meldung="KI wird gewechselt und geladen … (gründlich: bis 2 Minuten)")
        self._im_hintergrund(wechseln, None)

    def _aufgabe(self, daten: dict) -> dict:
        try:
            a = self.z["aufgaben"][int(daten.get("nr"))]
        except (TypeError, ValueError, IndexError):
            raise RuntimeError("Unbekannte Aufgabe.")
        if not a.get("darf"):
            raise RuntimeError("Diese Aufgabe wird nur erklärt, nicht eingetragen.")
        return a

    def vorschau(self, daten: dict) -> dict:
        a = self._aufgabe(daten)
        belegt = self.im_excel(lambda: [(z, self.quelle.zellinhalt(a["blatt"], z)) for z in a["ziel_zellen"]])
        return {"blatt": a["blatt"],
                "eintraege": [[z, i] for z, i in zip(a["ziel_zellen"], a["inhalt_en"])],
                "belegt": [[z, alt] for z, alt in belegt if alt]}

    def eintragen(self, daten: dict) -> None:
        a = self._aufgabe(daten)

        def schreiben():
            geschrieben = 0
            try:
                for z, inhalt in zip(a["ziel_zellen"], a["inhalt_en"]):
                    self.quelle.schreiben(a["blatt"], z, inhalt)
                    geschrieben += 1
            finally:
                if geschrieben:
                    self.verlauf.append(geschrieben)

        self.im_excel(schreiben)
        self.setzen(meldung=f"Eingetragen: {', '.join(a['ziel_zellen'])}")

    def rueckgaengig(self, _daten=None) -> None:
        if not self.verlauf:
            self.setzen(meldung="Nichts zum Zurücksetzen.")
            return
        anzahl = self.verlauf.pop()

        def zurueck():
            ort = None
            for _ in range(anzahl):
                ort = self.quelle.rueckgaengig()
            return ort

        self.setzen(meldung=f"Zurückgesetzt (bis {self.im_excel(zurueck)}).")

    def beenden(self, _daten=None) -> None:
        self.laeuft = False
        self.ki.beenden()


def handler_bauen(st: Steuerung, token: str, port: int):
    with open(os.path.join(HIER, "oberflaeche.html"), encoding="utf-8") as f:
        seite = f.read().replace("{{TOKEN}}", token).encode("utf-8")
    erlaubte_hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
    aktionen = {"analysieren": st.analysieren, "ablehnen": st.ablehnen, "fragen": st.fragen,
                "vorschau": st.vorschau, "eintragen": st.eintragen,
                "rueckgaengig": st.rueckgaengig, "beenden": st.beenden,
                "bild_fragen": st.bild_fragen, "modell": st.modell, "detail": st.detail}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _senden(self, code: int, inhalt: bytes, typ="application/json; charset=utf-8"):
            self.send_response(code)
            self.send_header("Content-Type", typ)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(inhalt)))
            self.end_headers()
            self.wfile.write(inhalt)

        def _json(self, code: int, daten) -> None:
            self._senden(code, json.dumps(daten, ensure_ascii=False, default=str).encode("utf-8"))

        def _host_ok(self) -> bool:  # schützt gegen "DNS-Rebinding"
            return self.headers.get("Host") in erlaubte_hosts

        def do_GET(self):
            if not self._host_ok():
                return self._json(403, {"fehler": "Host nicht erlaubt"})
            if self.path == "/":
                return self._senden(200, seite, "text/html; charset=utf-8")
            if self.path == "/api/zustand":
                return self._json(200, st.zustand())
            self._json(404, {"fehler": "nicht gefunden"})

        def do_POST(self):
            if not self._host_ok() or not secrets.compare_digest(self.headers.get("X-Token", ""), token):
                return self._json(403, {"fehler": "nicht erlaubt"})
            name = self.path.removeprefix("/api/")
            if name not in aktionen:
                return self._json(404, {"fehler": "unbekannte Aktion"})
            try:
                laenge = int(self.headers.get("Content-Length") or 0)
                if laenge > 15_000_000:
                    return self._json(413, {"fehler": "zu groß"})
                daten = json.loads(self.rfile.read(laenge) or b"{}")
                self._json(200, {"ok": True, "ergebnis": aktionen[name](daten)})
            except Exception as e:
                self._json(200, {"ok": False, "fehler": str(e)})
            if name == "beenden":
                def stopp(srv=self.server):
                    srv.shutdown()
                    srv.server_close()  # Port sofort freigeben (für eine neue Version)
                threading.Thread(target=stopp, daemon=True).start()

    return Handler


def fenster_oeffnen(url: str) -> None:
    """Edge im App-Modus = schlichtes eigenes Fenster ohne Adressleiste."""
    for basis in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles"),
                  os.environ.get("LOCALAPPDATA")):
        if not basis:
            continue
        edge = os.path.join(basis, "Microsoft", "Edge", "Application", "msedge.exe")
        if os.path.exists(edge):
            subprocess.Popen([edge, f"--app={url}", "--window-size=560,780"])
            return
    webbrowser.open(url)


def server_starten(quelle, ki, cfg: dict, com: bool, port: int = PORT, browser: bool = True):
    """Gibt (server, steuerung) zurück; blockiert nicht. None, wenn der Port belegt ist."""
    st = Steuerung(quelle, ki, cfg, com)
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), handler_bauen(st, secrets.token_urlsafe(24), port))
    except OSError:
        return None
    server.daemon_threads = True
    threading.Thread(target=st.excel_schleife, daemon=True).start()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    if browser:
        fenster_oeffnen(f"http://127.0.0.1:{port}/")
    return server, st
