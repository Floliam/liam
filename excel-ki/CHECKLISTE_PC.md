# Checkliste am PC (großes Modell: Qwen2.5-7B)

## A. Einrichtung (einmalig, PC mit Internet)
- [ ] Stick mit mindestens 8 GB, am besten USB 3, als **exFAT** formatieren:
      im Explorer Rechtsklick auf den Stick → Formatieren → Dateisystem „exFAT“
- [ ] Ordner `excel-ki` auf den Stick kopieren
- [ ] **`EINRICHTEN.bat`** doppelklicken und warten, bis grün **„FERTIG“** erscheint (10–40 Min.)
- [ ] Kontrolle: `modelle\modell.gguf` ist ~4,7 GB groß, und `python\python.exe` existiert

## B. Test (am Ziel-PC, Internet nicht nötig)
- [ ] Im Task-Manager unter Leistung → Arbeitsspeicher nachsehen: mindestens ~8 GB „Verfügbar“
- [ ] `demo.bat` starten, dann im Fenster „Ja, ansehen“ klicken. Nach 1–3 Min. erscheinen die Aufgaben.
- [ ] Excel mit `beispiel.xlsx` öffnen und `pruefen.bat` starten. Die Konsole zeigt die erkannten Aufgaben und die Lösungen.
- [ ] `start.bat` starten, bei einer Aufgabe auf „In Excel eintragen“ und „Ja, eintragen“ klicken, dann „Rückgängig“ testen
- [ ] Eine eigene Frage unten ins Feld tippen, z. B. „Wie mache ich eine Rangliste aus Spalte B?“
- [ ] Mit „Beenden“ (oben rechts) das Programm schließen

## Wenn etwas nicht geht
| Meldung / Verhalten | Ursache | Lösung |
|---|---|---|
| „Der Stick ist mit FAT32 formatiert“ | falsches Dateisystem | Als exFAT formatieren, Ordner neu kopieren |
| EINRICHTEN bricht beim Download ab | Internet weg oder Netz sperrt GitHub/Hugging Face | Nochmal starten (wird fortgesetzt) oder anderes Netz. Notfalls von Hand laden, siehe `llama\LIESMICH.txt` und `modelle\LIESMICH.txt` |
| Blaues Fenster „Der Computer wurde durch Windows geschützt“ | SmartScreen | „Weitere Informationen“ → „Trotzdem ausführen“ |
| „Der Stick ist noch nicht eingerichtet“ | `python\` fehlt | `EINRICHTEN.bat` ausführen |
| Fenster zeigt „KI denkt nach“ sehr lange | erster Start: Modell wird vom Stick geladen | Beim ersten Mal 1–3 Min. warten; mit USB 3 geht es schneller |
| Fehler „llama-server.exe hat sich beendet“ | zu wenig RAM | Andere Programme schließen. Notfalls kleines Modell nehmen (README, „Welches Modell?“) |
| Fehler „nach 3 Minuten nicht bereit“ | sehr langsamer Stick (USB 2) | Blauen USB-3-Port oder schnelleren Stick nehmen |
| Status bleibt „Warte auf Excel …“ | Cursor steht in einer Zelle im Bearbeitungsmodus oder es ist keine Mappe offen | Zelle mit Enter verlassen bzw. eine Mappe öffnen |
| Fenster öffnet sich nicht | Edge fehlt oder ist gesperrt | Im Browser `http://127.0.0.1:47811/` öffnen |
| Programm startet am Firmen-/Schul-PC gar nicht | IT-Richtlinie sperrt Programme vom USB-Stick | Nur über die IT lösbar |
| Formel landet als `#NAME?` in der Zelle | KI hat einen unbekannten Funktionsnamen benutzt | „Rückgängig“ klicken. Namen in `app\excel_wissen.md` ergänzen. |

Was bei den Tests auffällt (falsche Lösungen, zu langsam, Fehlermeldungen), notieren und
mitbringen. Daran kann man gezielt weiterbauen.
