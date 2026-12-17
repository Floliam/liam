"""Zugriff auf Excel: lesen, was im Blatt steht, und (nach Erlaubnis) Zellen beschreiben.

Zwei Quellen mit derselben Schnittstelle:
  ExcelLive  – das laufende Microsoft Excel über COM (nur Windows, braucht pywin32)
  DemoQuelle – eine .xlsx-Datei oder ein eingebautes Beispiel, zum Testen ohne Excel

Wichtig zu COM: Alle Aufrufe passieren im Hauptthread des Fensters. Ist Excel gerade
"beschäftigt" (z. B. der Benutzer tippt in einer Zelle), lehnt Excel Aufrufe ab –
dann wird diese Runde einfach übersprungen.
"""

from __future__ import annotations

import hashlib
import json
import re

ADRESSE = re.compile(r"^\$?([A-Z]{1,3})\$?([0-9]{1,7})$")


def spalten_buchstabe(nr: int) -> str:
    s = ""
    while nr > 0:
        nr, rest = divmod(nr - 1, 26)
        s = chr(65 + rest) + s
    return s


def spalten_nummer(buchstaben: str) -> int:
    n = 0
    for ch in buchstaben:
        n = n * 26 + (ord(ch) - 64)
    return n


class Schnappschuss(dict):
    """Was gerade in Excel sichtbar ist.

    Felder: mappe, blatt, auswahl, zellen {Adresse: {"wert":…, "formel":…}},
    notizen {Adresse: Text}, abgeschnitten (bool)
    """

    def fingerabdruck(self) -> str:
        roh = json.dumps(
            [self.get("mappe"), self.get("blatt"), self.get("zellen"), self.get("notizen"),
             self.get("textfelder"), self.get("diagramme")],
            sort_keys=True, default=str, ensure_ascii=False,
        )
        return hashlib.sha1(roh.encode("utf-8")).hexdigest()


def _als_2d(werte):
    """COM liefert bei einer Zelle einen Einzelwert, sonst ein Tupel aus Tupeln."""
    if isinstance(werte, tuple):
        return [list(z) if isinstance(z, tuple) else [z] for z in werte]
    return [[werte]]


RPC_E_CALL_REJECTED = -2147418111  # „Aufruf wurde vom Aufgerufenen abgelehnt“ (Excel beschäftigt)
DATEIENDUNGEN = (".xlsx", ".xlsm", ".xlsb", ".xls", ".csv", ".ods")


def _adresse(bereich) -> str:
    """Zelladresse ohne $ (z. B. "C32").
    Achtung: Bei pywin32 (spätes Binden) ist .Address ein fertiger Text wie "$C$32" –
    ein Aufruf .Address(False, False) scheitert mit „'str' object is not callable“."""
    return str(bereich.Address).replace("$", "")


def _hresult(e: Exception):
    code = getattr(e, "hresult", None)
    if code is None and getattr(e, "args", None) and isinstance(e.args[0], int):
        code = e.args[0]
    return code


DIAGRAMMTYPEN = {51: "Säulen (gruppiert)", 52: "Säulen (gestapelt)", 57: "Balken (gruppiert)",
                 4: "Linie", 65: "Linie mit Punkten", 5: "Kreis", -4120: "Ring", 1: "Fläche",
                 -4169: "Punkt (XY)", -4111: "Verbund"}
PT_PRO_CM = 72 / 2.54


def _formen_lesen(blatt) -> tuple[dict, list]:
    """Textfelder (oft stehen dort die Aufgaben!) und Diagramme auf dem Blatt."""
    textfelder, diagramme = {}, []
    try:
        formen = list(blatt.Shapes)
    except Exception:
        return textfelder, diagramme
    for f in formen[:50]:
        try:
            ort = _adresse(f.TopLeftCell)
        except Exception:
            ort = "?"
        text = ""
        try:
            text = f.TextFrame2.TextRange.Text
        except Exception:
            try:
                text = f.TextFrame.Characters().Text
            except Exception:
                pass
        if text and str(text).strip():
            schluessel = f"{ort} (Textfeld)"
            textfelder[schluessel] = str(text).replace("\r", "\n").strip()[:3000]
        try:
            if f.HasChart:
                d = f.Chart
                titel = d.ChartTitle.Text if d.HasTitle else ""
                diagramme.append({
                    "name": f.Name, "bei": ort,
                    "typ": DIAGRAMMTYPEN.get(d.ChartType, f"Typ {d.ChartType}"),
                    "titel": titel,
                    "breite_cm": round(f.Width / PT_PRO_CM, 1), "hoehe_cm": round(f.Height / PT_PRO_CM, 1),
                })
        except Exception:
            pass
    return textfelder, diagramme


class ExcelLive:
    name = "Excel"

    def __init__(self, max_zellen: int = 400):
        import win32com.client  # noqa: F401  (Fehler hier = pywin32 fehlt)
        self.max_zellen = max_zellen
        self.app = None
        self.grund = ""  # warum gerade nichts gelesen wird – wird im Fenster angezeigt
        self._rueckgaengig: list[tuple] = []
        self._prozess_geprueft = (0.0, False)

    # --- Excel finden ----------------------------------------------------------
    def verbinden(self) -> bool:
        import win32com.client
        try:
            self.app = win32com.client.GetActiveObject("Excel.Application")
            return True
        except Exception:
            self.app = self._app_ueber_offene_dateien()
            if self.app is not None:
                return True
            if self._excel_prozess_laeuft():
                self.grund = ("Excel läuft, aber das Programm kommt nicht heran. Häufigste Ursache: "
                              "Excel oder start.bat wurde „als Administrator“ gestartet – beide normal starten. "
                              "Oder Excel startet gerade noch.")
            else:
                self.grund = "Excel ist nicht geöffnet."
            return False

    def _excel_prozess_laeuft(self) -> bool:
        """Läuft EXCEL.EXE überhaupt? (höchstens alle 10 s nachsehen)"""
        import subprocess
        import time
        zeit, ergebnis = self._prozess_geprueft
        if time.time() - zeit < 10:
            return ergebnis
        try:
            aus = subprocess.run(["tasklist", "/FI", "IMAGENAME eq EXCEL.EXE", "/NH"], capture_output=True,
                                 text=True, timeout=5, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            ergebnis = "excel.exe" in aus.stdout.lower()
        except Exception:
            ergebnis = False
        self._prozess_geprueft = (time.time(), ergebnis)
        return ergebnis

    def _app_ueber_offene_dateien(self):
        """Laufen mehrere Excel-Instanzen, erwischt GetActiveObject manchmal eine ohne Datei.
        Dann über die Windows-Liste laufender Objekte (ROT) die Instanz mit offener Mappe suchen."""
        try:
            import pythoncom
            import win32com.client
            rot = pythoncom.GetRunningObjectTable()
            ctx = pythoncom.CreateBindCtx(0)
            for moniker in rot.EnumRunning():
                try:
                    name = moniker.GetDisplayName(ctx, None)
                except Exception:
                    continue
                if not str(name).lower().endswith(DATEIENDUNGEN):
                    continue
                try:
                    obj = rot.GetObject(moniker).QueryInterface(pythoncom.IID_IDispatch)
                    app = win32com.client.Dispatch(obj).Application
                    if app.ActiveWorkbook is not None:
                        return app
                except Exception:
                    continue
        except Exception:
            pass
        return None

    # --- Lesen -------------------------------------------------------------------
    def lesen(self) -> Schnappschuss | None:
        """None = gerade nichts lesbar; der Grund steht dann in self.grund."""
        if self.app is None and not self.verbinden():
            return None
        try:
            mappe = self.app.ActiveWorkbook
            if mappe is None:
                andere = self._app_ueber_offene_dateien()
                if andere is not None:
                    self.app, mappe = andere, andere.ActiveWorkbook
            if mappe is None:
                try:
                    geschuetzt = self.app.ProtectedViewWindows.Count
                except Exception:
                    geschuetzt = 0
                if geschuetzt:
                    self.grund = ("Die Datei ist in der „Geschützten Ansicht“ – dort darf kein Programm lesen. "
                                  "In Excel oben im gelben Balken auf „Bearbeitung aktivieren“ klicken.")
                else:
                    self.grund = "Excel ist offen, aber keine Datei aktiv. Datei öffnen bzw. ins Excel-Fenster klicken."
                self.app = None  # beim nächsten Mal neu suchen (evtl. andere Excel-Instanz)
                return None
            blatt = self.app.ActiveSheet
            try:
                mappe.Worksheets(blatt.Name)  # Diagrammblätter sind keine Worksheets
            except Exception as e:
                if _hresult(e) == RPC_E_CALL_REJECTED:
                    raise
                self.grund = "Das aktive Blatt ist ein Diagrammblatt. Ein normales Tabellenblatt anklicken."
                return None
            bereich = blatt.UsedRange
            start_z, start_s = bereich.Row, bereich.Column
            formeln = _als_2d(bereich.Formula)
            werte = _als_2d(bereich.Value2)
            auswahl = _adresse(self.app.Selection)
        except Exception as e:
            if _hresult(e) == RPC_E_CALL_REJECTED or "abgelehnt" in str(e) or "rejected" in str(e):
                self.grund = "Excel ist beschäftigt – z. B. steht der Cursor in einer Zelle. Mit Enter verlassen."
                return None
            self.grund = f"Verbindung zu Excel unterbrochen, versuche erneut … ({e})"
            self.app = None  # Excel wurde vermutlich geschlossen
            return None
        self.grund = ""

        zellen, abgeschnitten = {}, False
        for i, zeile in enumerate(formeln):
            for j, f in enumerate(zeile):
                if f in (None, ""):
                    continue
                if len(zellen) >= self.max_zellen:
                    abgeschnitten = True
                    break
                adr = f"{spalten_buchstabe(start_s + j)}{start_z + i}"
                w = werte[i][j]
                eintrag = {"wert": w}
                if isinstance(f, str) and f.startswith("="):
                    eintrag["formel"] = f
                zellen[adr] = eintrag

        notizen = {}
        try:
            for k in blatt.Comments:  # klassische Notizen
                notizen[_adresse(k.Parent)] = k.Text()
        except Exception:
            pass
        try:
            for k in blatt.CommentsThreaded:  # neue Kommentare (Excel 365)
                notizen[_adresse(k.Parent)] = k.Text()
        except Exception:
            pass

        textfelder, diagramme = _formen_lesen(blatt)
        return Schnappschuss(
            mappe=mappe.Name, blatt=blatt.Name, auswahl=auswahl,
            zellen=zellen, notizen=notizen, textfelder=textfelder, diagramme=diagramme,
            abgeschnitten=abgeschnitten,
        )

    def _zelle(self, blatt: str, adresse: str):
        # Immer das Blatt der Analyse verwenden, nicht das gerade aktive.
        return self.app.ActiveWorkbook.Worksheets(blatt).Range(adresse)

    def zellinhalt(self, blatt: str, adresse: str) -> str:
        f = self._zelle(blatt, adresse).Formula
        return "" if f is None else str(f)

    def schreiben(self, blatt: str, adresse: str, inhalt: str) -> None:
        zelle = self._zelle(blatt, adresse)
        self._rueckgaengig.append((blatt, adresse, zelle.Formula))
        try:
            zelle.Formula2 = inhalt  # Excel 365: dynamische Arrays ohne @
        except Exception:
            zelle.Formula = inhalt  # ältere Versionen

    def rueckgaengig(self) -> str | None:
        if not self._rueckgaengig:
            return None
        blatt, adresse, alt = self._rueckgaengig.pop()
        self._zelle(blatt, adresse).Formula = alt
        return f"{blatt}!{adresse}"


class DemoQuelle:
    """Testquelle ohne Excel. Schreibt nur in den Arbeitsspeicher."""

    name = "Demo"

    BEISPIEL = {
        "A1": "Artikel", "B1": "Menge", "C1": "Preis", "D1": "Gesamt",
        "A2": "Stift", "B2": 10, "C2": 1.5,
        "A3": "Heft", "B3": 4, "C3": 2.2,
        "A4": "Lineal", "B4": 2, "C4": 3.9,
        "A6": "Aufgabe 1: Berechne in D2:D4 jeweils Menge mal Preis.",
        "A7": "Aufgabe 2: Wie hoch ist die Summe aller Gesamtpreise? (Ergebnis in D8)",
        "A8": "Summe",
    }

    def __init__(self, datei: str | None = None, max_zellen: int = 400):
        self.max_zellen = max_zellen
        self.grund = ""
        self.mappe = "Beispiel (eingebaut)"
        self.blatt = "Tabelle1"
        self.daten: dict[str, object] = dict(self.BEISPIEL)
        self.notizen: dict[str, str] = {}
        self._rueckgaengig: list[tuple] = []
        if datei:
            self._laden(datei)

    def _laden(self, datei: str) -> None:
        import os
        import openpyxl
        wb = openpyxl.load_workbook(datei)  # Formeln bleiben Formeln
        ws = wb.active
        self.mappe, self.blatt, self.daten = os.path.basename(datei), ws.title, {}
        for zeile in ws.iter_rows():
            for z in zeile:
                if z.value not in (None, ""):
                    self.daten[z.coordinate] = z.value
                if z.comment is not None:
                    self.notizen[z.coordinate] = z.comment.text

    def verbinden(self) -> bool:
        return True

    def lesen(self) -> Schnappschuss:
        zellen = {}
        for adr, inhalt in list(self.daten.items())[: self.max_zellen]:
            if isinstance(inhalt, str) and inhalt.startswith("="):
                zellen[adr] = {"wert": None, "formel": inhalt}
            else:
                zellen[adr] = {"wert": inhalt}
        return Schnappschuss(
            mappe=self.mappe, blatt=self.blatt, auswahl="A1", zellen=zellen,
            notizen=dict(self.notizen),
            abgeschnitten=len(self.daten) > self.max_zellen,
        )

    def zellinhalt(self, blatt: str, adresse: str) -> str:
        v = self.daten.get(adresse)
        return "" if v is None else str(v)

    def schreiben(self, blatt: str, adresse: str, inhalt: str) -> None:
        self._rueckgaengig.append((blatt, adresse, self.daten.get(adresse)))
        self.daten[adresse] = inhalt

    def rueckgaengig(self) -> str | None:
        if not self._rueckgaengig:
            return None
        blatt, adresse, alt = self._rueckgaengig.pop()
        if alt is None:
            self.daten.pop(adresse, None)
        else:
            self.daten[adresse] = alt
        return f"{blatt}!{adresse}"
