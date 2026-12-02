# Excel-KI vom USB-Stick

Ein kleiner Assistent, der **nur für Microsoft Excel** da ist. Er beobachtet das gerade
offene Blatt und erkennt Aufgaben oder Fragen, die dort stehen. Dann **fragt er kurz nach**
und zeigt die Lösung samt Erklärung. Erst wenn du ausdrücklich zustimmst, trägt er die
Lösung ein.

![Fenster im Demo-Modus](doku/fenster_vorschau.png)

*Links: Aufgaben erkannt, Rückfrage. Rechts: Lösung mit Erklärung, „In Excel eintragen“ ist aktiv.*

Schritt für Schritt am PC: **[CHECKLISTE_PC.md](CHECKLISTE_PC.md)** (mit Fehlerhilfe).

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

## Die KI liegt komplett auf dem Stick

Auf dem Ziel-PC muss **nichts installiert** sein: kein Python, keine KI, kein Claude.
Alles kommt vom Stick:

| Teil | Was es ist | Größe |
|---|---|---|
| `python\` | portables Python (führt das Programm aus) | ~100 MB |
| `llama\` | llama.cpp – Programm, das ein KI-Modell auf der CPU laufen lässt, ohne Grafikkarte | ~50 MB |
| `modelle\modell.gguf` | das KI-Modell selbst (Qwen2.5, kann Deutsch, Excel-Formeln und JSON) | 2–5 GB |
| `app\excel_wissen.md` | Excel-Regeln + Funktionsnamen Deutsch↔Englisch, gehen bei jeder Anfrage mit | klein |

Das Modell hat sein Excel-Wissen aus dem Training: Funktionen, Formeln, Bezüge,
typische Aufgaben. `excel_wissen.md` ergänzt die Regeln, und das Programm prüft jede
Antwort. Schreibt das Modell eine Formel deutsch (`=SUMME(A1;A2)`), übersetzt das
Programm sie vor dem Eintragen ins Englische (`=SUM(A1,A2)`). Excel zeigt sie danach
wieder deutsch an.

**Was der Ziel-PC braucht:** Windows 10/11 64-bit, Excel für Windows und genug freien
Arbeitsspeicher. Mit dem großen Modell (7 Mrd. Parameter) sind das ~8 GB, mit dem kleinen
(3 Mrd.) ~4 GB. Internet braucht er **nicht**. Bei Firmen- oder Schul-PCs kann die
IT-Richtlinie das Starten von Programmen vom USB-Stick verbieten. Das lässt sich nur
vor Ort klären.

**Welches Modell?** `ki_herunterladen.bat` bietet zwei an:

| | Qwen2.5-7B-Instruct (empfohlen) | Qwen2.5-3B-Instruct |
|---|---|---|
| Datei | ~4,7 GB | ~2 GB |
| freier RAM | ~8 GB | ~4 GB |
| Antwortzeit je Analyse | ~20–60 s | ~10–25 s |
| Qualität | löst Standardaufgaben meist richtig | öfter Fehler bei mehrstufigen Aufgaben |
| Lizenz | Apache 2.0 | Qwen Research (nicht-kommerziell) – laut Modellkarte prüfen |

Die Zeiten sind Richtwerte für einen normalen Büro-PC. Beim **ersten** Start lädt das
Modell zusätzlich 0,5–2 Minuten vom Stick in den Arbeitsspeicher. Danach geht es schneller.

*Optional, für später:* Mit `"ki_backend": "claude"` geht die Analyse über das Internet an
Claude. Das ist besser und schneller, braucht aber Internet und einen kostenpflichtigen
API-Schlüssel. Auf dem PC installiert werden muss auch dafür nichts.

## Ordner auf dem Stick

```
excel-ki\
├── start.bat          ← das Programm starten (wartet still auf Excel)
├── demo.bat           ← ohne Excel ausprobieren (mit beispiel.xlsx)
├── pruefen.bat        ← Einrichtung testen, Ausgabe im Konsolenfenster
├── installieren.bat   ← einmalig: Pakete ins portable Python
├── ki_herunterladen.bat ← einmalig: llama.cpp + KI-Modell auf den Stick laden
├── config.json        ← Einstellungen
├── beispiel.xlsx      ← Testmappe mit 6 Aufgaben
├── app\               ← Programmcode + excel_wissen.md (Regeln & Funktionsnamen DE↔EN)
├── python\            ← portables Python  (selbst hinzufügen, Schritt 2)
├── llama\             ← llama-server.exe  (kommt mit ki_herunterladen.bat)
└── modelle\           ← modell.gguf       (kommt mit ki_herunterladen.bat)
```

## Einrichtung (einmalig, an einem PC mit Internet)

1. **Stick vorbereiten:** Formatiere den Stick als **exFAT** oder NTFS. Mit FAT32 geht
   es nicht, weil die Modelldatei über 4 GB groß ist. Ein USB-3-Stick mit mindestens
   8 GB lädt deutlich schneller. Kopiere dann den Ordner `excel-ki` auf den Stick.
2. **Portables Python:** Lade [WinPython](https://winpython.github.io/) herunter (64-bit,
   die kleine „dot“-Variante reicht) und entpacke es. Den Ordner, in dem `python.exe`
   liegt, kopierst du nach `excel-ki\python\`. Danach muss es `excel-ki\python\python.exe`
   geben. WinPython bringt tkinter für das Fenster schon mit. Das „embeddable“ Python von
   python.org hat es nicht.
3. Doppelklick auf **`installieren.bat`**. Das installiert `pywin32` (Excel-Zugriff) und
   `openpyxl` (Demo).
4. Doppelklick auf **`ki_herunterladen.bat`**. Das holt die aktuelle llama.cpp-Version für
   Windows von GitHub und das Modell von Hugging Face. Du wählst 1 (groß) oder 2 (klein).
   Das dauert je nach Internet 5–30 Minuten. Klappt der Download nicht, weil ein
   Schul- oder Firmennetz ihn blockiert: Lade die Dateien von Hand wie in
   `llama\LIESMICH.txt` und `modelle\LIESMICH.txt` beschrieben.

## Benutzen (an jedem Windows-PC mit Excel, ohne Internet)

5. Beim ersten Mal **`demo.bat`** starten. Dann öffnet sich das Fenster mit
   `beispiel.xlsx`, ganz ohne Excel. Klick auf „Ja, ansehen“. Das zeigt, ob die KI
   auf diesem PC läuft.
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
app/ki.py            LokaleKI (llama-server) und ClaudeKI (Anthropic SDK, optional)
app/ki_herunterladen.py  lädt llama.cpp + GGUF-Modell (Dateinamen live über GitHub/HF-API)
app/excel_wissen.md  System-Prompt: Regeln + Funktionsnamen Deutsch ↔ Englisch
```

Tests (ohne Excel, ohne KI): `python -m unittest discover -s tests`.
Neue Testmappe erzeugen: `python tests/beispiel_erzeugen.py`.

Für die Online-Variante zuerst `python -m pip install anthropic` ausführen. Bei
`"ki_backend": "claude"` ist die serverseitige Ausweichlösung (`fallbacks: "default"`)
eingeschaltet. Lehnt ein Sicherheitsfilter eine Anfrage ab, beantwortet ein anderes Modell
sie automatisch. Willst du das nicht, entferne in `app/ki.py` die Zeilen `betas` und
`fallbacks`.
