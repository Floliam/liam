"""Tests der Browser-Oberfläche (HTTP-Schnittstelle) – ohne Excel, mit Schein-KI."""

import json
import os
import re
import sys
import time
import unittest
import urllib.error
import urllib.request

STICK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(STICK, "app"))

import web  # noqa: E402
from excel_quelle import DemoQuelle  # noqa: E402

ANTWORT = {"aufgaben": [
    {"frage": "Gesamt je Artikel", "fundstelle": "A6", "aktion": "formel",
     "ziel_zellen": ["D2", "D3", "D4"], "inhalt_en": ["=B2*C2", "=B3*C3", "=B4*C4"],
     "formel_de": "=B2*C2", "erklaerung": "D2 anklicken, =B2*C2 eingeben, nach unten ziehen."},
    {"frage": "Summe", "fundstelle": "A7", "aktion": "formel", "ziel_zellen": ["A1"],
     "inhalt_en": ["=SUMME(D2:D4)"], "formel_de": "=SUMME(D2:D4)", "erklaerung": "…"},
    {"frage": "Diagramm", "fundstelle": "A9", "aktion": "nur_erklaerung", "ziel_zellen": [],
     "inhalt_en": [], "formel_de": "", "erklaerung": "Einfügen > Diagramm"},
]}


class ScheinKI:
    name = "Schein-KI"

    def analysieren(self, prompt, live=None):
        assert "BLATTINHALT" in prompt
        if live:
            live('{"aufgaben":[{"frage":"x"')
        return json.dumps(ANTWORT)

    def fragen(self, prompt, live=None):
        antwort = "Antwort auf: " + prompt.split("»")[1].split("«")[0]
        if live:
            live(antwort[:5])  # Teilantwort während des Schreibens
        return antwort

    def bild_fragen(self, prompt, bild, live=None):
        assert "Schritt für Schritt" in prompt and bild.startswith("data:image/")
        return "Auf dem Bild: Aufgabe 1 …"

    def beenden(self):
        pass


class WebTest(unittest.TestCase):
    PORT = 47899

    @classmethod
    def setUpClass(cls):
        cfg = {"nur_erklaeren": False, "abfrage_intervall_sek": 0.2, "automatisch_nachfragen": True}
        cls.quelle = DemoQuelle()
        cls.server, cls.st = web.server_starten(cls.quelle, ScheinKI(), cfg, com=False,
                                                port=cls.PORT, browser=False)
        cls.basis = f"http://127.0.0.1:{cls.PORT}"
        seite = urllib.request.urlopen(cls.basis + "/").read().decode()
        cls.token = re.search(r'const TOKEN = "([^"]+)"', seite).group(1)

    @classmethod
    def tearDownClass(cls):
        cls.st.beenden()
        cls.server.shutdown()

    def get(self, pfad):
        return json.load(urllib.request.urlopen(self.basis + pfad))

    def post(self, name, daten=None, token=None, host=None):
        kopf = {"Content-Type": "application/json", "X-Token": self.token if token is None else token}
        if host:
            kopf["Host"] = host
        r = urllib.request.Request(self.basis + "/api/" + name, data=json.dumps(daten or {}).encode(),
                                   headers=kopf, method="POST")
        try:
            return json.load(urllib.request.urlopen(r))
        except urllib.error.HTTPError as e:
            return {"http": e.code}

    def warten(self, bedingung, sek=5):
        ende = time.time() + sek
        while time.time() < ende:
            z = self.get("/api/zustand")
            if bedingung(z):
                return z
            time.sleep(0.1)
        self.fail("Zeitüberschreitung, Zustand: " + json.dumps(z, ensure_ascii=False)[:500])

    def test_ablauf(self):
        # 1. Nachfrage erscheint von selbst
        z = self.warten(lambda z: z["nachfrage"])
        self.assertEqual(z["nachfrage"]["anzahl"], 2)
        # 2. Analyse
        self.assertTrue(self.post("analysieren")["ok"])
        z = self.warten(lambda z: z["aufgaben"] and not z["beschaeftigt"])
        self.assertIsNone(z["nachfrage"])
        self.assertEqual([a["darf"] for a in z["aufgaben"]], [True, True, False])
        self.assertEqual(z["aufgaben"][1]["inhalt_en"], ["=SUM(D2:D4)"])  # deutsch → englisch
        # 3. Vorschau zeigt belegte Zelle A1 ("Artikel")
        v = self.post("vorschau", {"nr": 1})["ergebnis"]
        self.assertEqual(v["belegt"], [["A1", "Artikel"]])
        # 4. Eintragen + Rückgängig (3 Zellen als eine Eintragung)
        self.assertTrue(self.post("eintragen", {"nr": 0})["ok"])
        self.assertEqual(self.quelle.zellinhalt("Tabelle1", "D4"), "=B4*C4")
        self.assertTrue(self.post("rueckgaengig")["ok"])
        self.assertEqual([self.quelle.zellinhalt("Tabelle1", z) for z in ("D2", "D3", "D4")], ["", "", ""])
        # 5. Nur-Erklärung darf nicht eingetragen werden
        self.assertFalse(self.post("eintragen", {"nr": 2})["ok"])
        # 6. Eigene Frage
        self.post("fragen", {"text": "Wie runde ich?"})
        self.warten(lambda z: z["antwort"] == "Antwort auf: Wie runde ich?" and not z["beschaeftigt"])
        # 7. Ausführlich erklären zu Aufgabe 3 (Diagramm)
        self.assertTrue(self.post("detail", {"nr": 2})["ok"])
        self.warten(lambda z: z["antwort"].startswith("Antwort auf: Erkläre ausführlich") and not z["beschaeftigt"])

    def test_schutz(self):
        self.assertEqual(self.post("rueckgaengig", token="falsch"), {"http": 403})
        self.assertEqual(self.post("rueckgaengig", token=""), {"http": 403})
        self.assertEqual(self.post("rueckgaengig", host="boese.example:47899"), {"http": 403})
        self.assertEqual(self.post("gibtsnicht"), {"http": 404})

    def test_bild(self):
        self.assertFalse(self.post("bild_fragen", {"bild": "javascript:alert(1)"})["ok"])
        self.warten(lambda z: not z["beschaeftigt"])
        self.assertTrue(self.post("bild_fragen", {"bild": "data:image/png;base64,iVBORw0KGgo=", "text": "Aufgabe 2?"})["ok"])
        self.warten(lambda z: z["antwort"] == "Auf dem Bild: Aufgabe 1 …")

    def test_frage_ohne_blatt(self):
        from aufgaben import frage_prompt
        p = frage_prompt(None, "Wie erstelle ich ein Diagramm?")
        self.assertIn("»Wie erstelle ich ein Diagramm?«", p)
        self.assertNotIn("BLATTINHALT", p)

    def test_zweiter_start_belegt(self):
        self.assertIsNone(web.server_starten(DemoQuelle(), ScheinKI(), {"nur_erklaeren": False,
                          "abfrage_intervall_sek": 1}, com=False, port=self.PORT, browser=False))


class AlteVersionAbloesen(unittest.TestCase):
    """start.bat einer neuen Version beendet eine im Hintergrund weiterlaufende alte Version."""

    def test_alte_version_wird_beendet(self):
        from unittest import mock
        import main
        port = 47898
        with mock.patch.object(web, "programm_version", return_value="2026-12-17.4"):
            server, st = web.server_starten(DemoQuelle(), ScheinKI(), {"nur_erklaeren": False,
                                            "abfrage_intervall_sek": 1}, com=False, port=port, browser=False)
        self.assertTrue(main.alte_version_beenden(port))
        self.assertFalse(st.laeuft)
        # gleiche Version läuft → nicht beenden, nur Fenster öffnen
        server2, st2 = web.server_starten(DemoQuelle(), ScheinKI(), {"nur_erklaeren": False,
                                          "abfrage_intervall_sek": 1}, com=False, port=port, browser=False)
        try:
            self.assertFalse(main.alte_version_beenden(port))
            self.assertTrue(st2.laeuft)
        finally:
            st2.beenden()
            server2.shutdown()

if __name__ == "__main__":
    unittest.main()
