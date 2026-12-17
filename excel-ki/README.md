# Excel-KI vom USB-Stick

Ein kleiner Assistent, der **nur für Microsoft Excel** da ist. Er beobachtet das gerade
offene Blatt und erkennt Aufgaben oder Fragen, die dort stehen. Dann **fragt er kurz nach**
und zeigt die Lösung samt Erklärung. Erst wenn du ausdrücklich zustimmst, trägt er die
Lösung ein.

![Fenster im Demo-Modus](doku/fenster_vorschau.png)

*Links: Aufgaben erkannt, Rückfrage. Mitte: Lösung mit Erklärung. Rechts: Erlaubnis vor dem Eintragen.*

## In Kürze

1. Stick als **exFAT** formatieren. ZIP auf dem PC entpacken und darin
   **`AUF_STICK_INSTALLIEREN.bat`** doppelklicken: Es kopiert alles richtig auf den Stick
   (auch als Update – Python und Modell bleiben erhalten) und startet Schritt 2 selbst.
2. **`EINRICHTEN.bat`** auf dem Stick (läuft nach Schritt 1 automatisch, braucht Internet). Das lädt alles
   Nötige auf den Stick, etwa 5 GB, und dauert 10–40 Minuten.
3. An jedem Windows-PC mit Excel: **`start.bat`** doppelklicken. Fertig.

Schritt für Schritt mit Fehlerhilfe: **[CHECKLISTE_PC.md](CHECKLISTE_PC.md)**.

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
| `python\` | portables Python (offizielles Python 3.13 als ZIP, ohne Installation) | ~60 MB |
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

**Welches Modell?** `EINRICHTEN.bat` lädt das große. Das kleine lässt sich mit
`python\python.exe app\ki_herunterladen.py --modell 2` holen (vorher `modelle\modell.gguf` löschen).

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
├── AUF_STICK_INSTALLIEREN.bat ← vom entpackten ZIP aus: kopiert alles richtig auf den Stick (auch Updates)
├── EINRICHTEN.bat     ← einmalig (mit Internet): lädt Python, Pakete, llama.cpp, Modell
├── start.bat          ← das Programm starten (öffnet das Excel-KI-Fenster)
├── demo.bat           ← ohne Excel ausprobieren (mit beispiel.xlsx)
├── pruefen.bat        ← Einrichtung testen, Ausgabe im Konsolenfenster
├── config.json        ← Einstellungen
├── beispiel.xlsx      ← Testmappe mit 6 Aufgaben
├── app\               ← Programmcode + excel_wissen.md (Regeln & Funktionsnamen DE↔EN)
├── python\            ← portables Python  (kommt mit EINRICHTEN.bat)
├── llama\             ← llama-server.exe  (kommt mit EINRICHTEN.bat)
└── modelle\           ← modell.gguf       (kommt mit EINRICHTEN.bat)
```

## Einrichtung (einmalig, an einem PC mit Internet)

1. **Stick vorbereiten:** Formatiere den Stick als **exFAT** oder NTFS. Mit FAT32 geht
   es nicht, weil die Modelldatei über 4 GB groß ist. Ein USB-3-Stick mit mindestens
   8 GB lädt deutlich schneller. Kopiere dann den Ordner `excel-ki` auf den Stick.
2. Doppelklick auf **`EINRICHTEN.bat`**. Das erledigt der Reihe nach:
   1. Es prüft den Stick (Dateisystem, freier Platz).
   2. Es lädt das offizielle Python 3.13 als ZIP von nuget.org, ohne Installation und ohne
      Registry-Einträge.
   3. Es installiert die Pakete `pywin32` (Excel-Zugriff) und `openpyxl` (Demo).
   4. Es lädt die aktuelle llama.cpp-Version für Windows von GitHub und das Modell
      Qwen2.5-7B von Hugging Face.

   Bricht etwas ab, z. B. das Internet: Starte `EINRICHTEN.bat` einfach noch einmal.
   Fertiges wird übersprungen, und der Modell-Download macht dort weiter, wo er
   aufgehört hat. Sperrt ein Schul- oder Firmennetz die Downloads, nimm einen anderen
   Internetzugang oder lade die Dateien von Hand (`llama\LIESMICH.txt`,
   `modelle\LIESMICH.txt`).

## Benutzen (an jedem Windows-PC mit Excel, ohne Internet)

3. Beim ersten Mal **`demo.bat`** starten. Es öffnet das Excel-KI-Fenster mit
   `beispiel.xlsx`, ganz ohne Excel. Klick auf „Ja, ansehen“. Das zeigt, ob die KI auf
   diesem PC läuft. Beim ersten Mal dauert es 1–3 Minuten, bis das Modell vom Stick
   geladen ist.
4. Öffne Excel mit `beispiel.xlsx`, dann Doppelklick auf **`pruefen.bat`**. In der Konsole
   siehst du, was gelesen und was erkannt wurde und was die KI vorschlägt.
5. Ab jetzt reicht **`start.bat`**. Es kann vor oder nach Excel gestartet werden.

**Das Fenster:** Es öffnet sich als eigenes, schlichtes Microsoft-Edge-Fenster. Edge ist
auf jedem Windows-PC vorhanden, Internet braucht es dafür nicht. Das Programm läuft im
Hintergrund weiter, auch wenn du das Fenster schließt. Ein erneuter Klick auf
`start.bat` öffnet das Fenster wieder. **„Beenden“** oben rechts beendet das Programm
ganz und gibt den Arbeitsspeicher der KI wieder frei. Erkennt das Programm Aufgaben,
zeigt der Fenstertitel „● Aufgaben erkannt“. Einen zusätzlichen Piepton schaltest du in
`config.json` mit `"ton_bei_nachfrage": true` ein.

## Einstellungen (`config.json`)

| Schlüssel | Bedeutung |
|---|---|
| `ki_backend` | `"lokal"` oder `"claude"` |
| `nur_erklaeren` | `true` = die KI darf **nie** in Excel schreiben, sie erklärt nur |
| `automatisch_nachfragen` | `false` = keine automatische Rückfrage, nur über „Blatt jetzt prüfen“ |
| `ton_bei_nachfrage` | `true` = kurzer Piepton, wenn Aufgaben erkannt werden (Standard: aus) |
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
- Das Fenster bleibt nicht automatisch über Excel im Vordergrund. Ordne es am besten
  neben Excel an (Windows-Taste + Pfeil links/rechts).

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
app/main.py          Start, Einzelinstanz, Konsolen-Prüfung (--pruefen), Demo (--demo)
app/web.py           lokaler Webserver (nur 127.0.0.1, Token-Schutz), Excel-Thread, KI-Thread
app/oberflaeche.html das Fenster (HTML/JS, Texte nur per textContent)
app/einrichten.ps1   von EINRICHTEN.bat: Python (NuGet), pip-Pakete, dann ki_herunterladen.py
app/excel_quelle.py  ExcelLive (COM: lesen/schreiben) und DemoQuelle (.xlsx, ohne Excel)
app/aufgaben.py      Aufgaben erkennen, Prompt bauen, KI-Antwort prüfen
app/ki.py            LokaleKI (llama-server) und ClaudeKI (Anthropic SDK, optional)
app/ki_herunterladen.py  lädt llama.cpp + GGUF-Modell (Dateinamen live über GitHub/HF-API)
app/excel_wissen.md  System-Prompt: Regeln + Funktionsnamen Deutsch ↔ Englisch
```

Tests (ohne Excel, ohne KI, auch unter Linux/Mac): `python -m unittest discover -s tests`.
Neue Testmappe erzeugen: `python tests/beispiel_erzeugen.py`.

Für die Online-Variante zuerst `python -m pip install anthropic` ausführen. Bei
`"ki_backend": "claude"` ist die serverseitige Ausweichlösung (`fallbacks: "default"`)
eingeschaltet. Lehnt ein Sicherheitsfilter eine Anfrage ab, beantwortet ein anderes Modell
sie automatisch. Willst du das nicht, entferne in `app/ki.py` die Zeilen `betas` und
`fallbacks`.
