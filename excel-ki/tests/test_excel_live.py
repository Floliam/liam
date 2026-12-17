"""ExcelLive mit nachgebautem Excel (ohne Windows): findet es die Datei, und sagt es, warum nicht?"""

import os
import sys
import types
import unittest
from unittest import mock

STICK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(STICK, "app"))


class Notiz:
    Parent = types.SimpleNamespace(Address="$D$1")

    def Text(self):
        return "Wie hoch ist der Anteil?"


class Bereich:
    Row, Column = 1, 1
    Formula = (("Aufgabe: Berechne die Summe von B2 bis B3", None), ("x", 5), ("y", "=B2*2"))
    Value2 = (("Aufgabe: Berechne die Summe von B2 bis B3", None), ("x", 5), ("y", 10))


class Textfeld:
    TopLeftCell = types.SimpleNamespace(Address="$H$4")
    TextFrame2 = types.SimpleNamespace(TextRange=types.SimpleNamespace(
        Text="1) Erstelle ein Säulendiagramm welches die Bevölkerung pro Land zeigt.\r"
             "2) Ändere die Höhe auf 8cm und Breite auf 18cm."))
    HasChart = False


class DiagrammForm:
    Name = "Diagramm 1"
    TopLeftCell = types.SimpleNamespace(Address="$H$22")
    HasChart = True
    Width, Height = 18 * 72 / 2.54, 8 * 72 / 2.54
    Chart = types.SimpleNamespace(ChartType=51, HasTitle=True,
                                  ChartTitle=types.SimpleNamespace(Text="Bevölkerung 2018 [Mio.]"))

    @property
    def TextFrame2(self):
        raise Exception("Diagramm hat kein Textfeld")

    @property
    def TextFrame(self):
        raise Exception("Diagramm hat kein Textfeld")


class Blatt:
    Name = "Tabelle1"
    UsedRange = Bereich()
    Comments = [Notiz()]
    Shapes = [Textfeld(), DiagrammForm()]
    CommentsThreaded = []


class Mappe:
    Name = "Hausübung.xlsx"

    def Worksheets(self, name):
        if name != "Tabelle1":
            raise Exception("kein Worksheet")
        return Blatt()


class Auswahl:
    # wie pywin32 mit spätem Binden: Address ist ein Text, kein Aufruf
    Address = "$C$32"


class App:
    def __init__(self, mappe=None, geschuetzt=0):
        self.ActiveWorkbook = mappe
        self.ActiveSheet = Blatt()
        self.Selection = Auswahl()
        self.ProtectedViewWindows = types.SimpleNamespace(Count=geschuetzt)


def module(get_active, rot_apps=()):
    """Nachbau von win32com.client und pythoncom."""
    client = types.ModuleType("win32com.client")
    client.GetActiveObject = get_active
    client.Dispatch = lambda obj: types.SimpleNamespace(Application=obj)
    win32com = types.ModuleType("win32com")
    win32com.client = client

    class Moniker:
        def __init__(self, name, app):
            self.name, self.app = name, app

        def GetDisplayName(self, ctx, links):
            return self.name

    class ROT:
        def EnumRunning(self):
            return [Moniker(n, a) for n, a in rot_apps]

        def GetObject(self, m):
            return types.SimpleNamespace(QueryInterface=lambda iid: m.app)

    pythoncom = types.ModuleType("pythoncom")
    pythoncom.GetRunningObjectTable = lambda: ROT()
    pythoncom.CreateBindCtx = lambda n: None
    pythoncom.IID_IDispatch = "IDispatch"
    return {"win32com": win32com, "win32com.client": client, "pythoncom": pythoncom}


def nicht_gefunden(name):
    raise Exception("Vorgang nicht verfügbar")


class ExcelLiveTest(unittest.TestCase):
    def quelle(self, mods, excel_prozess=False):
        self.patch = mock.patch.dict(sys.modules, mods)
        self.patch.start()
        self.addCleanup(self.patch.stop)
        import excel_quelle
        q = excel_quelle.ExcelLive()
        q._excel_prozess_laeuft = lambda: excel_prozess
        return q

    def test_normal(self):
        q = self.quelle(module(lambda n: App(Mappe())))
        s = q.lesen()
        self.assertEqual(s["mappe"], "Hausübung.xlsx")
        self.assertEqual(s["zellen"]["B3"], {"wert": 10, "formel": "=B2*2"})
        self.assertEqual(s["auswahl"], "C32")
        self.assertEqual(s["notizen"], {"D1": "Wie hoch ist der Anteil?"})
        self.assertIn("2) Ändere die Höhe", s["textfelder"]["H4 (Textfeld)"])
        self.assertEqual(s["diagramme"], [{"name": "Diagramm 1", "bei": "H22", "typ": "Säulen (gruppiert)",
                                           "titel": "Bevölkerung 2018 [Mio.]", "breite_cm": 18.0, "hoehe_cm": 8.0}])
        # Aufgaben im Textfeld werden einzeln erkannt, Diagramm landet im Text für die KI
        from aufgaben import blatt_als_text, kandidaten
        k = [t for a, t in kandidaten(s) if a == "H4 (Textfeld)"]
        self.assertEqual(len(k), 2)
        self.assertIn("Breite 18.0 cm, Höhe 8.0 cm", blatt_als_text(s))
        self.assertEqual(q.grund, "")

    def test_geschuetzte_ansicht(self):
        q = self.quelle(module(lambda n: App(None, geschuetzt=1)))
        self.assertIsNone(q.lesen())
        self.assertIn("Bearbeitung aktivieren", q.grund)

    def test_zweite_excel_instanz_mit_datei(self):
        # GetActiveObject liefert ein Excel ohne Datei, die Datei ist in einer zweiten Instanz offen
        q = self.quelle(module(lambda n: App(None), rot_apps=[("C:\\x\\Hausübung.xlsx", App(Mappe()))]))
        s = q.lesen()
        self.assertIsNotNone(s)
        self.assertEqual(s["mappe"], "Hausübung.xlsx")

    def test_excel_nicht_offen(self):
        q = self.quelle(module(nicht_gefunden))
        self.assertIsNone(q.lesen())
        self.assertEqual(q.grund, "Excel ist nicht geöffnet.")

    def test_excel_laeuft_aber_kein_zugriff(self):
        q = self.quelle(module(nicht_gefunden), excel_prozess=True)
        self.assertIsNone(q.lesen())
        self.assertIn("Administrator", q.grund)

    def test_excel_ohne_datei(self):
        q = self.quelle(module(lambda n: App(None)))
        self.assertIsNone(q.lesen())
        self.assertIn("keine Datei aktiv", q.grund)

    def test_diagrammblatt(self):
        app = App(Mappe())
        app.ActiveSheet = types.SimpleNamespace(Name="Diagramm1")
        q = self.quelle(module(lambda n: app))
        self.assertIsNone(q.lesen())
        self.assertIn("Diagrammblatt", q.grund)


if __name__ == "__main__":
    unittest.main()
