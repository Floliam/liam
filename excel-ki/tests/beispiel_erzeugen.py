"""Erzeugt beispiel.xlsx mit typischen Aufgaben (zum Testen mit Excel oder --demo)."""
import os
import openpyxl
from openpyxl.comments import Comment

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Umsatz"
ws.append(["Monat", "Filiale Nord", "Filiale Süd", "Gesamt"])
for zeile in [("Jänner", 12000, 9500), ("Februar", 11800, 10200), ("März", 13400, 9900),
              ("April", 12900, 11100), ("Mai", 14100, 11800), ("Juni", 15200, 12500)]:
    ws.append(list(zeile))
ws["A9"] = "Summe"
ws["A10"] = "Durchschnitt"
ws["F1"] = "Aufgaben"
ws["F2"] = "1) Berechne in Spalte D den Gesamtumsatz je Monat."
ws["F3"] = "2) Ermittle in Zeile 9 die Summe je Filiale und gesamt."
ws["F4"] = "3) Wie hoch ist der durchschnittliche Monatsumsatz je Filiale? (Zeile 10)"
ws["F5"] = "4) In welchem Monat war der Gesamtumsatz am höchsten? Ergebnis in G5."
ws["F6"] = "5) Erstelle ein Säulendiagramm der beiden Filialen."
ws["D1"].comment = Comment("Prozentanteil Nord am Gesamtumsatz in Spalte E ergänzen?", "Lehrer")
ziel = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "beispiel.xlsx")
wb.save(ziel)
print("geschrieben:", ziel)
