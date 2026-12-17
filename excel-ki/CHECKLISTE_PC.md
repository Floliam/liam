# Checkliste am PC (KI: Gemma 3 4B „schnell“ + Gemma 3 12B „gründlich“)

## A. Einrichtung (einmalig, PC mit Internet)
- [ ] Stick (mind. 8 GB, am besten USB 3) als **exFAT** formatieren:
      Explorer → Rechtsklick auf den Stick → Formatieren → Dateisystem „exFAT“ → Starten
- [ ] ZIP auf dem **PC** speichern (z. B. Downloads), Rechtsklick → „Alle extrahieren“
- [ ] Im entpackten Ordner (dort, wo `start.bat` liegt) **`AUF_STICK_INSTALLIEREN.bat`** doppelklicken
      (bei „Herausgeber unbekannt“ → Ausführen; bei „Computer wurde geschützt“ → Weitere Informationen → Trotzdem ausführen)
- [ ] Es öffnet sich von selbst `EINRICHTEN.bat` → warten, bis grün **„FERTIG“** erscheint (20–60 Min., ~12 GB)
- [ ] Kontrolle auf dem Stick in `excel-ki`: `VERSION.txt`, `python\python.exe`, `llama\llama-server.exe`,
      `modelle\klein.gguf` (~2,5 GB), `modelle\gross.gguf` (~7 GB) und je eine `…-mmproj.gguf`
      – und **kein** weiterer Ordner `excel-ki` darin

## B. Test (am Ziel-PC, Internet nicht nötig)
- [ ] Im Task-Manager unter Leistung → Arbeitsspeicher nachsehen: mindestens ~8 GB „Verfügbar“
- [ ] `demo.bat` starten, dann im Fenster „Ja, ansehen“ klicken. Nach 1–3 Min. erscheinen die Aufgaben.
- [ ] Excel mit `beispiel.xlsx` öffnen und `pruefen.bat` starten. Die Konsole zeigt die erkannten Aufgaben und die Lösungen.
- [ ] `start.bat` starten, bei einer Aufgabe auf „In Excel eintragen“ und „Ja, eintragen“ klicken, dann „Rückgängig“ testen
- [ ] Eine eigene Frage unten ins Feld tippen, z. B. „Wie mache ich eine Rangliste aus Spalte B?“
- [ ] Screenshot testen: Win+Umschalt+S, Aufgabe markieren, im Fenster Strg+V → „Schritt für Schritt erklären“
- [ ] Oben von „schnell“ auf „gründlich“ umschalten und eine Frage stellen (erstes Laden bis ~2 Min.)
- [ ] Mit „Beenden“ (oben rechts) das Programm schließen

## Wenn etwas nicht geht
| Meldung / Verhalten | Ursache | Lösung |
|---|---|---|
| „Der Stick ist mit FAT32 formatiert“ | falsches Dateisystem | Als exFAT formatieren, Ordner neu kopieren |
| EINRICHTEN bricht beim Download ab | Internet weg oder Netz sperrt GitHub/Hugging Face | Nochmal starten (wird fortgesetzt) oder anderes Netz. Notfalls von Hand laden, siehe `llama\LIESMICH.txt` und `modelle\LIESMICH.txt` |
| Blaues Fenster „Der Computer wurde durch Windows geschützt“ | SmartScreen | „Weitere Informationen“ → „Trotzdem ausführen“ |
| „Der Stick ist noch nicht eingerichtet“ | `python\` fehlt | `EINRICHTEN.bat` ausführen |
| Fenster zeigt „KI denkt nach“ sehr lange | erster Start: Modell wird vom Stick geladen | Beim ersten Mal 1–3 Min. warten; mit USB 3 geht es schneller |
| „Die KI … hat sich beendet – vermutlich zu wenig freier Arbeitsspeicher“ | „gründlich“ braucht ~10 GB frei | Andere Programme schließen oder oben auf „schnell“ umschalten |
| „Das Modell … kann keine Bilder lesen“ | altes Modell aktiv oder Gemma fehlt | Oben auf „schnell“/„gründlich“ umschalten; sonst EINRICHTEN.bat am PC mit Internet |
| „Auf diesem PC läuft noch ein anderer KI-Server“ | alte Excel-KI läuft noch im Hintergrund | Task-Manager → „llama-server“ beenden |
| Fehler „nach 3 Minuten nicht bereit“ | sehr langsamer Stick (USB 2) | Blauen USB-3-Port oder schnelleren Stick nehmen |
| „Warte auf Excel … Die Datei ist in der Geschützten Ansicht“ | Dateien vom USB-Stick, aus E-Mail oder Internet öffnet Excel schreibgeschützt; dort darf kein Programm lesen | In Excel im gelben Balken auf **„Bearbeitung aktivieren“** klicken |
| „Excel läuft, aber das Programm kommt nicht heran“ | Excel oder start.bat wurde „als Administrator“ gestartet | Beide schließen und normal starten (Doppelklick) |
| „Excel ist beschäftigt“ | Cursor steht in einer Zelle (Bearbeitungsmodus) oder ein Dialog ist offen | Zelle mit Enter verlassen, Dialog schließen |
| „Excel ist offen, aber keine Datei aktiv“ | Nur der Excel-Startbildschirm ist offen | Datei öffnen und ins Excel-Fenster klicken |
| „Das aktive Blatt ist ein Diagrammblatt“ | Ein Diagramm-Blatt ist ausgewählt | Unten ein normales Tabellenblatt anklicken |
| Fenster öffnet sich nicht | Edge fehlt oder ist gesperrt | Im Browser `http://127.0.0.1:47811/` öffnen |
| Programm startet am Firmen-/Schul-PC gar nicht | IT-Richtlinie sperrt Programme vom USB-Stick | Nur über die IT lösbar |
| Formel landet als `#NAME?` in der Zelle | KI hat einen unbekannten Funktionsnamen benutzt | „Rückgängig“ klicken. Namen in `app\excel_wissen.md` ergänzen. |

Was bei den Tests auffällt (falsche Lösungen, zu langsam, Fehlermeldungen), notieren und
mitbringen. Daran kann man gezielt weiterbauen.
