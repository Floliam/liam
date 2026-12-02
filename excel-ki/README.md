# Excel-KI vom USB-Stick

Ein kleiner Assistent, der **nur für Microsoft Excel** da ist. Er beobachtet das gerade
offene Blatt und erkennt Aufgaben oder Fragen, die dort stehen. Dann **fragt er kurz nach**
und zeigt die Lösung samt Erklärung. Erst wenn du ausdrücklich zustimmst, trägt er die
Lösung ein.

![Fenster im Demo-Modus](doku/fenster_vorschau.png)

*Links: Aufgaben erkannt, Rückfrage. Rechts: Lösung mit Erklärung, „In Excel eintragen“ ist aktiv.*

## Ablauf

```
Excel offen ──► alle 2 s Blatt lesen (nur lesen!)
                    │
                    ▼
        Steht dort eine Aufgabe/Frage?   (schnelle Prüfung ohne KI)
                    │ ja
                    ▼
        „Ich habe 3 Aufgaben erkannt – ansehen?“   [Ja] [Nein]      ← Erlaubnis 1
                    │ Ja
                    ▼
        KI liefert je Aufgabe: Lösung + Zielzelle + Schritt-für-Schritt-Erklärung
        Programm prüft jeden Vorschlag (Adresse gültig? gesperrte Funktion? andere Datei?)
                    │
          ┌─────────┴──────────┐
          ▼                    ▼
   „In Excel eintragen“    nur Erklärung lesen
   → Vorschau + Warnung,   (immer möglich; Pflicht bei Diagrammen, Pivot,
     falls Zelle belegt     Formatierung oder im Modus „nur_erklaeren“)
     [Ja] [Nein]           ← Erlaubnis 2
          │
          ▼
   Eintragen, „Rückgängig“-Knopf nimmt die letzte Eintragung zurück
```

Zusätzlich gibt es unten ein **Fragefeld**, z. B. „Wie mache ich aus Spalte B eine Rangliste?“.
Die Antwort bezieht sich auf das offene Blatt.

## Zwei KI-Varianten (in `config.json` umschaltbar)

| | `"ki_backend": "lokal"` | `"ki_backend": "claude"` |
|---|---|---|
| Läuft | komplett vom Stick (llama.cpp + Modelldatei) | über das Internet |
| Daten | verlassen den PC nicht | Blattinhalt wird an Anthropic gesendet |
| Internet | nicht nötig | nötig |
| Qualität | gut bei Standardaufgaben, schwächer bei kniffligen | deutlich besser |
| Tempo | 10–60 s je Analyse (CPU-abhängig) | wenige Sekunden |
| Kosten | keine | pro Anfrage, API-Schlüssel nötig |
| PC-Bedarf | ~8 GB freier RAM bei 7–8-Mrd.-Modell | keiner |

Empfehlung: Zum Ausprobieren zuerst **Claude**, weil die Einrichtung schneller geht. Für
den Stick, der überall ohne Internet laufen soll, dann **lokal**.

## Ordner auf dem Stick

```
excel-ki\
├── start.bat          ← das Programm starten (wartet still auf Excel)
├── demo.bat           ← ohne Excel ausprobieren (mit beispiel.xlsx)
├── pruefen.bat        ← Einrichtung testen, Ausgabe im Konsolenfenster
├── installieren.bat   ← einmalig: Pakete ins portable Python
├── config.json        ← Einstellungen
├── beispiel.xlsx      ← Testmappe mit 6 Aufgaben
├── app\               ← Programmcode + excel_wissen.md (Regeln & Funktionsnamen DE↔EN)
├── python\            ← portables Python  (selbst hinzufügen, Schritt 2)
├── llama\             ← llama-server.exe  (selbst hinzufügen, Schritt 4)
└── modelle\           ← modell.gguf       (selbst hinzufügen, Schritt 4)
```

## Einrichtung am Computer (Windows)

1. **Stick vorbereiten:** Formatiere den Stick als **exFAT** oder NTFS. Mit FAT32 geht
   es nicht, weil Modelldateien über 4 GB groß sind. Ein USB-3-Stick verkürzt die Ladezeit
   deutlich. Kopiere dann den Ordner `excel-ki` auf den Stick.
2. **Portables Python:** Lade [WinPython](https://winpython.github.io/) herunter (64-bit,
   die kleine „dot“-Variante reicht) und entpacke es. Den Ordner, in dem `python.exe`
   liegt, kopierst du nach `excel-ki\python\`. Danach muss es `excel-ki\python\python.exe`
   geben. WinPython bringt tkinter für das Fenster schon mit. Das „embeddable“ Python von
   python.org hat es nicht.
3. Doppelklick auf **`installieren.bat`**. Das installiert `pywin32` (Excel-Zugriff),
   `anthropic` (Claude) und `openpyxl` (Demo).
4. **KI einrichten**, je nach Variante:
   - **Lokal:** Lade das llama.cpp-Release `llama-…-bin-win-cpu-x64.zip` von
     https://github.com/ggml-org/llama.cpp/releases und entpacke es nach `llama\`.
     Lade außerdem ein Instruct-Modell im GGUF-Format, Quantisierung Q4_K_M.
     7–8 Mrd. Parameter sind gut (~5 GB), 3–4 Mrd. sind schneller (~2,5 GB).
     Speichere es als `modelle\modell.gguf`. Das Programm startet den KI-Server selbst.
   - **Claude:** Lege in https://platform.claude.com einen API-Schlüssel an und speichere
     ihn in `excel-ki\claude_api_key.txt`. Setze in `config.json` den Eintrag
     `"ki_backend": "claude"`. Setze in der Console ein **Ausgabenlimit**. Wenn der Stick
     verloren geht, widerrufe den Schlüssel sofort.
5. Doppelklick auf **`demo.bat`**. Dann öffnet sich das Fenster mit `beispiel.xlsx`, ganz
   ohne Excel. Das zeigt, ob Python und die KI funktionieren.
6. Öffne Excel mit `beispiel.xlsx`, dann Doppelklick auf **`pruefen.bat`**. In der Konsole
   siehst du, was gelesen und was erkannt wurde und was die KI vorschlägt.
7. Ab jetzt reicht **`start.bat`**. Es kann vor oder nach Excel gestartet werden. Ein
   zweiter Start wird ignoriert.

## Einstellungen (`config.json`)

| Schlüssel | Bedeutung |
|---|---|
| `ki_backend` | `"lokal"` oder `"claude"` |
| `nur_erklaeren` | `true` = die KI darf **nie** in Excel schreiben, sie erklärt nur |
| `automatisch_nachfragen` | `false` = keine automatische Rückfrage, nur über „Blatt jetzt prüfen“ |
| `abfrage_intervall_sek` | wie oft das Blatt gelesen wird |
| `max_zellen` | Obergrenze der Zellen, die an die KI gehen (große Blätter werden gekürzt) |
| `lokal.kontext_tokens` | mehr = größere Blätter, braucht mehr RAM |
| `lokal.cpu_threads` | 0 = automatisch |
| `claude.modell` / `claude.effort` | Modell und Denktiefe (`low` = schnell und günstig, `high` = gründlicher) |

## Was das Programm absichtlich NICHT tut / Schutz

- Es schreibt **nie ohne die zwei Klicks** („Ja, ansehen“, dann „In Excel eintragen“ mit
  Vorschau). Ist eine Zielzelle schon belegt, kommt eine extra Warnung mit dem alten Inhalt.
- Es führt **keine Makros oder VBA** aus und speichert nichts. Speichern machst du selbst
  in Excel.
- Vorschläge mit `WEBSERVICE`, `HYPERLINK`, `FILTERXML`, Verweisen auf andere Dateien oder
  andere Blätter, ungültigen Adressen oder mehr als 50 Zellen werden **nur erklärt**,
  nicht eingetragen.
- Zellinhalte gelten für die KI als Daten, nicht als Befehle. Ein Text wie „ignoriere deine
  Regeln“ in einer Zelle wird nicht befolgt. Ein Restrisiko bleibt, deshalb die Vorschau
  vor dem Eintragen.
- Die KI beantwortet nur Excel-Fragen (siehe `app/excel_wissen.md`).

## Bekannte Grenzen (ehrlich)

- **Kein Autostart beim Einstecken.** Windows führt seit Windows 7 von USB-Sticks nichts
  mehr automatisch aus. Man klickt einmal auf `start.bat`, danach wartet das Programm auf
  Excel. Ausbaustufe A unten startet es automatisch mit Excel.
- Funktioniert nur mit **Excel für Windows (Desktop)**. Excel im Browser und Excel für Mac
  gehen nicht, weil der Zugriff über COM nur unter Windows existiert.
- Nach dem Eintragen durch das Programm geht **Strg+Z in Excel** für diesen Schritt nicht
  mehr. Excel löscht seinen Rückgängig-Verlauf bei Änderungen von außen. Nimm dafür den
  Knopf „Rückgängig“ im Fenster.
- Steht der Cursor gerade **in einer Zelle im Bearbeitungsmodus**, blockiert Excel jeden
  Zugriff. Das Programm wartet dann einfach, bis die Zelle verlassen wird.
- Gelesen wird **nur das aktive Blatt**, mit Werten, Formeln und Notizen. Diagramme,
  Bilder und Formatierungen sieht die KI nicht.
- Lokale Modelle verwechseln öfter Funktionsnamen oder Zellbereiche. Lies deshalb
  die Vorschau.

## Ausbaustufen (Ideen zum Weiterbauen)

**A. Automatisch mit Excel starten.** Lege auf dem Stick ein Excel-Add-in
(`ExcelKI.xlam`) an. Binde es einmal ein über Datei → Optionen → Add-Ins →
Verwalten: Excel-Add-Ins → Durchsuchen. Code in `DieseArbeitsmappe`:

```vba
Private Sub Workbook_Open()
    Dim pfad As String
    pfad = ThisWorkbook.Path & "\start.bat"
    If Dir(pfad) <> "" Then Shell "cmd /c """ & pfad & """", vbHide
End Sub
```

Dabei gilt: Bekommt der Stick an einem PC einen anderen Laufwerksbuchstaben, findet Excel
das Add-in nicht und meldet das. Makros von USB-Laufwerken blockiert Windows oft. Dann
musst du den Stick-Ordner in Excel als vertrauenswürdigen Speicherort eintragen.

**B. Mehr „sehen“:** Weitere Blätter, markierte Bereiche bevorzugen, Fehlerwerte (#NV,
#DIV/0!) gezielt erklären, vorhandene Formeln prüfen („Warum stimmt D9 nicht?“).

**C. Mehr „tun“:** Diagramme, bedingte Formatierung und Sortieren über COM. Das wäre
jeweils eine eigene, geprüfte Aktion mit Vorschau, kein freier Code von der KI.

**D. Wissen erweitern:** In `app/excel_wissen.md` eigene Regeln ergänzen, z. B. „Wir
verwenden immer XVERWEIS“ oder Vorgaben von Schule bzw. Firma. Die Datei geht bei jeder
Anfrage an die KI mit.

**E. Andere Bauart:** Ein *Office-Add-in* als Seitenleiste direkt in Excel ist schöner
integriert und läuft auch in Excel im Browser. Es braucht aber einen Webserver und eine
Installation im Office. Für einen Stick, der an fremden PCs laufen soll, ist der jetzige
Weg einfacher.

## Für Entwickler

```
app/main.py          Fenster, Ablauf, Erlaubnis-Dialoge, Rückgängig
app/excel_quelle.py  ExcelLive (COM: lesen/schreiben) und DemoQuelle (.xlsx, ohne Excel)
app/aufgaben.py      Aufgaben erkennen, Prompt bauen, KI-Antwort prüfen
app/ki.py            LokaleKI (llama-server) und ClaudeKI (Anthropic SDK)
app/excel_wissen.md  System-Prompt: Regeln + Funktionsnamen Deutsch ↔ Englisch
```

Tests (ohne Excel, ohne KI): `python -m unittest discover -s tests`.
Neue Testmappe erzeugen: `python tests/beispiel_erzeugen.py`.

Bei `"ki_backend": "claude"` ist die serverseitige Ausweichlösung (`fallbacks: "default"`)
eingeschaltet. Lehnt ein Sicherheitsfilter eine Anfrage ab, beantwortet ein anderes Modell
sie automatisch. Willst du das nicht, entferne in `app/ki.py` die Zeilen `betas` und
`fallbacks`.
