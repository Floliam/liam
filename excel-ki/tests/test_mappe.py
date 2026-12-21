"""Mehrere Blätter, Anleitung auf eigenem Blatt, blattübergreifende Formeln, Themenwissen."""

import os
import sys
import types
import unittest
from unittest import mock

STICK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(STICK, "app"))

from aufgaben import antwort_lesen, blatt_als_text, frage_prompt, kandidaten  # noqa: E402
from excel_quelle import DemoQuelle  # noqa: E402
import wissen  # noqa: E402


def kursmappe() -> DemoQuelle:
    """Nachbau einer typischen Übungsmappe: Anleitung als Notiz, Daten auf anderen Blättern."""
    q = DemoQuelle()
    q.mappe = "03_Funktionen.xlsx"
    q.mappen_daten = {
        "Anleitung": {},
        "Statistik": {"B3": "Bezieht sich auf das AB 'Studenten'", "C5": "Anzahl Studierende",
                      "C18": "Mittlere Punkte in der LV 'DBI'. Sonst Fehler 'keine LV DBI' ausgeben"},
        "Noten": {"A1": "Matrikelnummer", "B1": "LV", "C1": "Punkte",
                  **{f"F{i}": f"=RANK.EQ(C{i},$C$2:$C$201,0)" for i in range(2, 202)}},
        "Studenten": {"A1": "Matrikelnummer", "B1": "Vorname", "C1": "Nachname", "A2": 211052349},
    }
    q.mappen_notizen = {"Anleitung": {"A3": "Anleitung: 1) Gesamtstatistik berechnen. Verwenden Sie SUMMEWENN"},
                        "Statistik": {}, "Noten": {"A1": "Aufgabe: hier INDIREKT verwenden"}, "Studenten": {}}
    q.namen = {"Punkte_2021": "=Punkte2021!$C$2:$C$201"}
    q.aktivieren("Statistik")
    return q


class Mappe(unittest.TestCase):
    def test_anleitung_ja_fremde_blattnotizen_nein(self):
        s = kursmappe().lesen()
        adressen = [a for a, _ in kandidaten(s)]
        self.assertIn("Anleitung!A3", adressen)
        self.assertNotIn("Noten!A1", adressen)  # gehört zum Blatt „Noten“, nicht hierher
        text = blatt_als_text(s)
        self.assertIn("Blatt „Studenten“", text)
        self.assertIn("A1: 'Matrikelnummer' | B1: 'Vorname'", text)
        self.assertIn("Punkte_2021 =Punkte2021!$C$2:$C$201", text)
        self.assertIn("Weitere Aufgaben-Notizen gibt es auf: „Noten“ (1)", text)

    def test_kopierte_formeln_nur_einmal(self):
        q = kursmappe()
        q.aktivieren("Noten")
        text = blatt_als_text(q.lesen())
        self.assertIn("F2: =RANK.EQ(C2,$C$2:$C$201,0) (= None) (nach unten kopiert bis Zeile 201)", text)
        self.assertNotIn("F3:", text)

    def test_blattuebergreifende_formel_erlaubt(self):
        import json
        roh = json.dumps({"aufgaben": [{
            "frage": "Nachname holen", "fundstelle": "G30", "aktion": "formel", "ziel_zellen": ["G30"],
            "inhalt_en": ["=SVERWEIS(E30;Studenten!$A$2:$E$101;3;FALSCH)"], "formel_de": "", "erklaerung": ""}]})
        a = antwort_lesen(roh, "Statistik", ["Statistik", "Studenten"])[0]
        self.assertIsNone(a["sperrgrund"])
        self.assertEqual(a["inhalt_en"], ["=VLOOKUP(E30,Studenten!$A$2:$E$101,3,FALSE)"])
        b = antwort_lesen(roh.replace("Studenten!", "Jänner!"), "Statistik", ["Statistik", "Studenten"])[0]
        self.assertIn("unbekanntes Blatt", b["sperrgrund"])


class ErfundeneAufgaben(unittest.TestCase):
    """Echter Fehler am Uni-PC: Die KI hat das Beispiel aus ihrer Anleitung („Übersicht!B2 …
    Januar, Februar, März“) als Aufgabe ausgegeben. So etwas wird jetzt verworfen."""

    def test_abgeschriebenes_beispiel_wird_verworfen(self):
        import json
        q = DemoQuelle()
        q.mappe, q.mappen_daten = "Klausur.xlsx", {"Aufgabe1": {"A1": "Projektstart", "B1": "01.08.2021",
                                                               "A2": "Projektende"}}
        q.mappen_notizen = {"Aufgabe1": {}}
        q.aktivieren("Aufgabe1")
        s = q.lesen()
        s["textfelder"] = {"D3 (Textfeld)": "Sie planen 90 Arbeitstage, Sonntag und Dienstag geschlossen.\n"
                                            "Auf welches Datum fällt das geplante Projektende?"}
        roh = json.dumps({"aufgaben": [
            {"frage": "Was gebe ich in Übersicht!B2 ein, um B2 aus Januar, Februar und März zu addieren?",
             "fundstelle": "Übersicht!B2", "aktion": "formel", "ziel_zellen": ["B2"],
             "inhalt_en": ["=SUM(Januar!B2,Februar!B2,März!B2)"], "formel_de": "", "erklaerung": ""},
            {"frage": "Auf welches Datum fällt das Projektende nach 90 Arbeitstagen?", "fundstelle": "D3",
             "aktion": "formel", "ziel_zellen": ["B2"], "inhalt_en": ['=WORKDAY.INTL(B1,90,"0100001")'],
             "formel_de": "", "erklaerung": ""}]})
        aufgaben = antwort_lesen(roh, "Aufgabe1", ["Aufgabe1"], schnappschuss=s)
        self.assertEqual([a["fundstelle"] for a in aufgaben], ["D3"])
        self.assertIsNone(aufgaben[0]["sperrgrund"])

    def test_analyse_ohne_beispiele_aber_mit_aufgabenliste(self):
        import ki
        from aufgaben import analyse_prompt
        self.assertNotIn("Übersicht!B2", ki.system_prompt(analyse=True))
        s = kursmappe().lesen()
        self.assertIn("DIESE AUFGABEN STEHEN WIRKLICH IN DER DATEI", analyse_prompt(s))
        self.assertIn("[Anleitung!A3]", analyse_prompt(s))


class Themenwissen(unittest.TestCase):
    def test_passende_themen(self):
        self.assertEqual(wissen.themen_namen("Wie ändere ich die Wertfeldeinstellungen?")[0], "PivotTable")
        self.assertEqual(wissen.themen_namen("Dropdown mit Ja/Nein")[0], "Datenüberprüfung")
        self.assertEqual(wissen.themen_namen("Wochenenden grau hinterlegen")[0], "Bedingte Formatierung")
        self.assertEqual(wissen.themen_namen("Daten aus einem Ordner mit Power Query laden")[0], "Power Query")
        self.assertEqual(wissen.themen_namen("Measure mit CALCULATE")[0], "Power Pivot und DAX")
        self.assertEqual(wissen.themen_namen("Hallo"), [])

    def test_kurze_stichworte_nur_als_ganzes_wort(self):
        # „min“ darf nicht in „Mindesttemperatur“ anschlagen
        self.assertNotIn("Statistik- und Verweisfunktionen", wissen.themen_namen("Mindesttemperatur weiß"))

    def test_wissen_landet_im_prompt(self):
        p = frage_prompt(None, "Wie gruppiere ich in der Pivot nach 500er-Schritten?")
        self.assertIn("PASSENDES EXCEL-WISSEN", p)
        self.assertIn("Nach 500", p)

    def test_basis_ohne_themen(self):
        import ki
        self.assertNotIn("## Thema:", ki.system_prompt())
        self.assertIn("Beispiele für den Antwortstil", ki.system_prompt())


class ExcelLiveMappe(unittest.TestCase):
    """_mappen_kontext mit nachgebautem Excel-COM."""

    def test_kontext(self):
        import excel_quelle as eq

        class Zelle:
            def __init__(self, z, s):
                self.z, self.s = z, s

        class Ber:
            Row, Column = 1, 1
            Rows = types.SimpleNamespace(Count=101)
            Columns = types.SimpleNamespace(Count=3)
            Address = "$A$1:$C$101"

        class Blatt:
            def __init__(self, name, notiz=None):
                self.Name, self.UsedRange = name, Ber()
                self.Comments = [types.SimpleNamespace(Parent=types.SimpleNamespace(Address="$A$3"),
                                                      Text=lambda: notiz)] if notiz else []
                self.ListObjects = []

            def Cells(self, z, s):
                return (z, s)

            def Range(self, a, b=None):
                if b is None:
                    return types.SimpleNamespace(Value2=None)
                return types.SimpleNamespace(Value2=(("Matrikelnummer", "LV", "Punkte"), (1, "DBI", 80.5), (2, "DBI", 60)))

        mappe = types.SimpleNamespace(
            Worksheets=[Blatt("Anleitung", "Anleitung: Schritt 1 …"), Blatt("Statistik"), Blatt("Punkte2021")],
            Names=[types.SimpleNamespace(Name="Punkte_2021", RefersTo="=Punkte2021!$C$2:$C$201"),
                   types.SimpleNamespace(Name="_xlnm._FilterDatabase", RefersTo="=x")])
        k = eq._mappen_kontext(mappe, "Statistik")
        self.assertEqual(k["blaetter"], ["Anleitung", "Statistik", "Punkte2021"])
        self.assertEqual(k["notizen_mappe"], {"Anleitung!A3": "Anleitung: Schritt 1 …"})
        self.assertEqual(k["namen"], {"Punkte_2021": "=Punkte2021!$C$2:$C$201"})
        punkte = [b for b in k["andere_blaetter"] if b["name"] == "Punkte2021"][0]
        self.assertIn(["A1", "Matrikelnummer"], punkte["kopf"])
        self.assertIn(["C2", 80.5], punkte["kopf"])


if __name__ == "__main__":
    unittest.main()
