# Checkliste am PC (großes Modell: Qwen2.5-7B)

## A. Einrichtung (einmalig, PC mit Internet)
- [ ] Stick mit mindestens 8 GB, am besten USB 3, als **exFAT** formatieren
- [ ] Ordner `excel-ki` aus dem Repo auf den Stick kopieren
- [ ] WinPython 64-bit („dot“) entpacken und den Ordner mit `python.exe` als `excel-ki\python\` ablegen
- [ ] `installieren.bat` ausführen. Am Ende muss „Successfully installed … pywin32 … openpyxl“ stehen.
- [ ] `ki_herunterladen.bat` ausführen und bei „Auswahl [1]“ einfach **Enter** drücken (= großes Modell)
- [ ] Prüfen: `modelle\modell.gguf` ist ~4,7 GB groß, und im Ordner `llama\` gibt es `llama-server.exe`

## B. Test (am Ziel-PC, ohne Internet)
- [ ] Im Task-Manager unter Leistung → Arbeitsspeicher nachsehen: mindestens ~8 GB „Verfügbar“
- [ ] `demo.bat` starten, dann auf „Ja, ansehen“ klicken. Nach 0,5–2 Min. Ladezeit erscheinen Aufgaben.
- [ ] Excel mit `beispiel.xlsx` öffnen und `pruefen.bat` starten. Die Konsole zeigt die erkannten Aufgaben und die Lösungen.
- [ ] `start.bat` starten, bei einer Aufgabe auf „In Excel eintragen“ klicken, dann „Rückgängig“ testen
- [ ] Eine eigene Frage ins Fragefeld tippen, z. B. „Wie mache ich eine Rangliste aus Spalte B?“

## Wenn etwas nicht geht
| Meldung / Verhalten | Ursache | Lösung |
|---|---|---|
| „python\python.exe fehlt“ | Python liegt im falschen Ordner | Es muss genau `excel-ki\python\python.exe` geben |
| `ModuleNotFoundError: win32com` | pywin32 fehlt | `installieren.bat` nochmal ausführen |
| `No module named tkinter` | embeddable Python statt WinPython | WinPython verwenden |
| Download bricht ab bzw. „blockiert“ | Netzwerk sperrt GitHub/Hugging Face | Von Hand laden, siehe `llama\LIESMICH.txt` und `modelle\LIESMICH.txt` |
| „llama-server.exe hat sich beendet“ | zu wenig RAM oder Datei kaputt | Andere Programme schließen. Größe von `modell.gguf` prüfen. Notfalls kleines Modell nehmen. |
| „nach 3 Minuten nicht bereit“ | langsamer Stick (USB 2) | Anderen USB-Port (blau = USB 3) oder schnelleren Stick nehmen |
| Status bleibt „Warte auf Excel …“ | Cursor steht in einer Zelle im Bearbeitungsmodus oder es ist keine Mappe offen | Mit Enter die Zelle verlassen bzw. eine Mappe öffnen |
| Windows: „Der Computer wurde durch Windows geschützt“ | SmartScreen bei llama-server.exe | „Weitere Informationen“ → „Trotzdem ausführen“, oder die IT fragen |
| Programm startet am Firmen-/Schul-PC gar nicht | IT-Richtlinie sperrt Programme vom USB-Stick | Nur über die IT lösbar |
| Formel landet als `#NAME?` in der Zelle | KI hat einen unbekannten Funktionsnamen benutzt | Mit „Rückgängig“ zurücknehmen. Den Namen in `app\excel_wissen.md` ergänzen. |

Was bei den Tests auffällt (falsche Lösungen, zu langsam, Fehlermeldungen), notieren und
mitbringen. Daran kann man gezielt weiterbauen.
