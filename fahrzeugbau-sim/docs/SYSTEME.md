# Systemübersicht

Status: ✅ in Phase 1 umgesetzt · 🟡 Grundgerüst vorhanden · ⬜ geplant

Alle Zahlen sind als **Norm**, **Faustregel** oder **Spielwert** gekennzeichnet.
Spielwerte sind vereinfachte Annahmen für das Spiel und keine Herstellerangaben.

## 1. Systeme und Status

| # | System | Status | Phase 1 | Später |
|---|---|---|---|---|
| 1 | Spielfigur, Bewegung, 1st/3rd Person | ✅ | Gehen, Sprinten, Kameraumschaltung (V), Fokus und Interaktion | Animationen, Hocken, Leiter, Hebebühne |
| 2 | Werkstatt-Welt | ✅ | Halle, Rolltor, Hof, Stationen, Licht (Lumen) | Mehrere Hallen, ausbaubar, World Partition |
| 3 | Persönliche Schutzausrüstung | ✅ | Helm (Dunkelstufe), Handschuhe, Schutzbrille, Sicherheitsprotokoll | Gehörschutz, Atemschutz, Unfälle mit Folgen |
| 4 | Werkzeuge | ✅ | Winkelschleifer, Messschieber, Kehlnahtlehre, Drahtbürste | Bohrmaschine, Säge, Plasma, Biegen, Gewinde |
| 5 | MAG-Schweißen | ✅ | Gerätewahl, Kennlinie, Heften, Naht, Fehlerbilder, Einschaltdauer | Pulsen, Positionen PF/PE, Mehrlagen, Stumpfnaht |
| 6 | WIG-, Elektroden-, Punktschweißen | ⬜ | – | eigene Prozessmodelle |
| 7 | Werkstückvorbereitung | ✅ | Walzhaut abschleifen (Sauberkeitsraster), Grat entfernen | Fasen, Zuschnitt, Anreißen |
| 8 | Positionieren/Heften | ✅ | Versatz, Winkel, Spalt einstellen, messen, heften | Spannmittel, Vorrichtungen, Verzug-Vorhalt |
| 9 | Prüfung und Bewertung | ✅ | Sichtprüfung, a-Maß messen, ISO-5817-ähnliche Gruppen B/C/D | Makroschliff, Biegeprobe, Durchstrahlung (Spielwerte) |
| 10 | Aufträge | 🟡 | 1 Auftrag (JSON), Auftragsblatt mit Zeichnung, Abnahme | Generator, Verhandlung, Fristen, Reklamation |
| 11 | Firma/Wirtschaft | 🟡 | Konto, Ruf, Kosten, Gerätekauf, Speichern | Mitarbeiter, Lager, Kredite, Steuern (vereinfacht) |
| 12 | Kunden/Firmen | 🟡 | 7 fiktive Firmen (Daten) | Beziehungen, Stammkunden, Ausschreibungen |
| 13 | Fahrzeugbau | ⬜ | – | Rahmen, Aufbauten, Pritsche, Kipper, Ladekran |
| 14 | Elektrik/Hydraulik | ⬜ | – | Schaltpläne, Kabelbaum, Hydraulikkreis mit Druck |
| 15 | Lackierung | ⬜ | – | Vorbehandlung, Schichtdicke, Lackfehler |
| 16 | Fahren/Physik | ⬜ | – | Chaos Vehicles, Achslasten, Probefahrt, TÜV-artige Abnahme |
| 17 | UI | ✅ | Canvas-HUD, Hauptmenü, Pause, Einstellungen (Grafik, Anzeige, Maus), Checkliste, Technische Zeichnung | UMG/CommonUI, Controller-Menüs, Tablet im Spiel |
| 18 | Audio | ✅ | prozedurales Lichtbogen- und Schleifgeräusch | MetaSounds, Hallen-Akustik |
| 19 | Effekte | ✅ | CPU-Funken, Helmabdunklung, Blitz | Niagara, Rauch, Glühen, Anlauffarben |
| 20 | Speichern | ✅ | `USaveGame` mit Version | Werkstattzustand, mehrere Slots |
| 21 | Grafikoptionen | ✅ | Menü: Qualität, Vollbild/Fenster, Auflösung, VSync, FPS-Limit; Leistungstest beim ersten Start | Einzelregler (Schatten, GI, Upscaler) |
| 22 | Mehrsprachigkeit | 🟡 | Texte deutsch, im Code gebündelt | `FText`/String Tables, Localization Dashboard |
| 23 | Tests | ✅ | 47 Kernprüfungen, Golden-Regression, 2 Engine-Tests | Functional Tests, Performance |

## 2. MAG-Schweißmodell (`FzbSimCore/WeldModel`)

Eingaben pro Frame (`TorchSample`): Position entlang der Naht, Lichtbogen an/aus,
seitlicher Versatz, freie Drahtlänge (CTWD), Anstellwinkel, Neigungswinkel.
Die Naht wird in Abschnitte von 5 mm zerlegt. Ein Abschnitt mit weniger als
20 ms Lichtbogenzeit gilt als nicht geschweißt.

| Größe | Formel | Herkunft |
|---|---|---|
| Streckenenergie | Q = k · U · I / v (k = 0,8 für MAG) | **EN 1011-1** (Wirkungsgrad k für MAG) |
| Ideale Spannung | U = 14 + 0,05 · I | **Faustregel** für Kurz-/Übergangslichtbogen |
| Synergische Kennlinie | I = 25 + 30·w − 0,5·w² (w in m/min, Draht 1,0 mm) | **Spielwert** |
| Einfluss der Drahtlänge | Faktor = clamp(1 − 0,012·(d − 12), 0,7 … 1,15) | **Spielwert** (Tendenz real: längerer Draht → weniger Strom) |
| Erforderliche Streckenenergie | Qreq = 0,10 + 0,07 · t (kJ/mm) | **Spielwert** |
| Nahtquerschnitt | A = η · Drahtquerschnitt · Drahtvorschub · Zeit / Länge | Volumenbilanz; η (Abschmelzwirkungsgrad) **Spielwert** |
| a-Maß | a = √A (gleichschenklige Kehlnaht, A = a²) | Geometrie |
| Gasabdeckung | 1,0 bei 10–18 l/min, Abfall darunter, Turbulenz darüber; Abzüge für Drahtlänge > 15 mm, Winkel, Zugluft (−60 % bei vollem Zug) | **Spielwert** |
| Spritzer | 0,12·|ΔU| + 0,03·(d−15)⁺ + 0,2·(1−Sauberkeit) | **Spielwert** |
| Einbrand | Q/Qreq · Winkel · Neigung · Versatz · Kurzlichtbogen · Sauberkeit · Spalt; Bindefehler bei < 0,8 oder Versatz > 2,5 mm | **Spielwert** |
| Poren | 1,3·(1−Gas) + 0,9·(1−Sauberkeit) + 0,06·(ΔU−2)⁺ | **Spielwert** |
| Einbrandkerbe | aus Spannung, zu hoher Geschwindigkeit (> 1,3 · 5 mm/s), Winkel, Strom | **Spielwert** |
| Endkrater | Verweilzeit am Ende ≥ 0,3 s → kein Krater; 0,15 s → 0,4 mm; sonst 0,8 mm | **Spielwert** |
| Einschaltdauer | ED(I) = ED(Imax) · (Imax/I)², Periode 10 min, Wiederanlauf bei 60 % | **Faustregel** (EN 60974-1 definiert die Messung in 10-min-Zyklen) |

Brennerhilfe im Spiel (Sollbereiche): Geschwindigkeit 4–6 mm/s,
Drahtlänge 10–15 mm, Anstellwinkel 40–50°, Neigung 5–20° stechend,
Versatz ±1 mm, Lichtbogenlänge ±1,5 V gegenüber der Kennlinie.

## 3. Bewertung (`FzbSimCore/Evaluation`)

Die Bewertungsgruppen B/C/D sind **an ISO 5817 angelehnt**. Die Grenzwerte sind
**vereinfachte Spielwerte** und keine Normzitate. a = Soll-a-Maß, t = Blechdicke.

| Befund | B | C | D | darüber |
|---|---|---|---|---|
| a-Maß zu klein (Unterschreitung) | 0,3 mm | 0,6 mm | 1,0 mm | n. zul. |
| a-Maß zu groß (Überschreitung) | 1 + 0,15a | 1 + 0,2a | 1 + 0,3a | n. zul. |
| Einbrandkerbe | min(0,05t; 0,5) | min(0,1t; 0,5) | min(0,2t; 1,0) | n. zul. |
| Ungleichschenkligkeit | 1,5 + 0,15a | 2 + 0,15a | 2 + 0,2a | n. zul. |
| Unregelmäßigkeit (Streuung a) | 8 % | 15 % | – | – |
| Poren (Abschnitte je 100 mm) | 0 | 1 | 3 | n. zul.; Porennest höchstens D |
| Bindefehler | – | – | 1 Abschnitt | n. zul. |
| Endkrater | 0 | 0,1t | 0,2t | n. zul. |
| Fehlende Nahtlänge, Durchbrand | – | – | – | n. zul. |
| Spritzer (nicht entfernt) | Hinweis, kosmetisch | | | |

Nahtpunkte: 100 minus Abzug je Befund (B 0, C 6, D 15, nicht zulässig 35).

**Zusammenbau:** Versatz oder Winkel außerhalb der Toleranz → nicht zulässig (−40).
Spalt über dem Höchstwert → D. Der Winkelverzug durch die Wärme wird aus der
Streckenenergie und der Blechdicke abgeschätzt (**Spielwert**).

**Vorbereitung:** 100 · (0,6 · mittlere + 0,4 · kleinste Sauberkeit); Hinweis unter 90 %.

**Sicherheit:** −60 bei Lichtbogen ohne Helm, −20 ohne Handschuhe, −30 beim Schleifen ohne Brille.

**Gesamtpunkte:** 50 % Naht, 15 % Zusammenbau, 15 % Vorbereitung, 10 % Sicherheit, 10 % Wirtschaftlichkeit.
Wirtschaftlichkeit = clamp((1,2 − Kosten/Budget) / 0,7 · 100).

**Entscheidung:**
- Naht nicht zulässig oder Zusammenbau außerhalb der Toleranz → **Abgelehnt**: 0 €, Ruf −3
- Gruppe erfüllt die Forderung → **Abgenommen**: volles Budget, Ruf +1 (+1 ab 70 Punkten, +2 ab 85)
- sonst **Nacharbeit**: 60 % des Budgets, Ruf −1

## 4. Kostenmodell (alle Sätze **Spielwerte**)

| Posten | Berechnung | Satz |
|---|---|---|
| Stahl S235JR | Plattenmasse (Dichte 7,85 g/cm³) | 1,60 €/kg |
| Draht G3Si1 1,0 mm | Querschnitt · Vorschub · Lichtbogenzeit · Dichte | 4,50 €/kg |
| Schutzgas M21 | Durchfluss · (Lichtbogenzeit + Vor-/Nachströmen) | 0,012 €/l |
| Strom | U · I · t / Wirkungsgrad | 0,28 €/kWh |
| Trennscheibe/Schleifscheibe | Verschleiß anteilig | 3,20 €/Scheibe |
| Arbeitszeit | Spielminuten (1 reale s = 6 Spiel-s) | 48 €/h |

## 5. Gerätebewertung im Spiel

Die Bewertungen sind **im Spiel berechnet**. Es sind keine Testberichte oder
Kundenbewertungen echter Produkte. Alle Geräte in Phase 1 sind fiktiv
(`bRealProductVerified = false`).

| Kriterium (0–10) | Formel |
|---|---|
| Leistung | Imax / 35 |
| Zuverlässigkeit | ED bei Imax [%] / 6 |
| Bedienbarkeit | synergisch 8 · stufenlos 6 · Stufenschalter 4 |
| Wartung | Wartungsintervall [h] / 40 |
| Preis-Leistung | Mittel(Leistung, Zuverlässigkeit, Bedienbarkeit) / √(Preis/1000 €) · 2 |
