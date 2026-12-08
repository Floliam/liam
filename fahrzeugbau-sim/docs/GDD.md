# Game-Design-Dokument – Fahrzeugbau- und Werkstatt-Simulator

Arbeitstitel: **Werkstatt Talbruck** · Engine: Unreal Engine 5 · Plattform: PC (Maus/Tastatur, Controller)
Sprache: Deutsch (Texte über Lokalisierungsschlüssel erweiterbar)

## 1. Vision

Der Spieler arbeitet wie ein echter Fahrzeugbauer: Er liest Zeichnungen,
wählt Werkzeug und Material, schneidet, bohrt, kantet, schweißt, montiert,
prüft und rechnet ab. Jeder Arbeitsschritt ist eine eigene Handlung mit
sichtbarer Wirkung am Werkstück. Fehler entstehen aus der Ausführung,
nicht aus Zufall, und sie zeigen sich später: bei der Passung, bei der
Sichtprüfung, im Prüfbericht oder auf der Testfahrt.

Aus der kleinen Mietwerkstatt wird über Jahre ein Fahrzeugbaubetrieb mit
Hallen, Maschinen, Mitarbeitern und großen Kunden.

## 2. Säulen

1. **Handwerk statt Menü.** Werkzeuge werden gegriffen, angesetzt und geführt. Ein
   Menü dient nur zur Geräteeinstellung, so wie das Bedienfeld am echten Gerät.
2. **Nachvollziehbare Ursache und Wirkung.** Jede Bewertung nennt den Messwert, den
   Grenzwert, den Ort am Werkstück und die Abhilfe.
3. **Wirtschaftlich denken.** Gute Qualität, die zu lange dauert oder zu viel
   Material verbraucht, kostet Geld.
4. **Lernen durch Tun.** Der Ausbildungsmodus orientiert sich an den Inhalten der
   Fahrzeugbauer-Ausbildung im deutschsprachigen Raum. Er ist ein Spielsystem und
   keine offizielle Prüfung.
5. **Ehrliche Daten.** Echte Formeln, wo sie belegt sind; überall sonst sichtbar
   gekennzeichnete Spielwerte. Reale Produkte nur mit geprüften Herstellerdaten.

## 3. Kernschleife

```
Auftrag annehmen → Zeichnung/Fehler verstehen → Material & Werkzeug planen
      ↑                                                     ↓
Ruf, Geld, neue Kunden ← Prüfbericht & Rechnung ← Arbeiten (bearbeiten, schweißen, montieren, prüfen)
      ↓
Werkstatt ausbauen: Werkzeuge, Maschinen, Hallen, Mitarbeiter
```

## 4. Spielwelt

Fiktive Region im Alpenvorland (inspiriert von Tirol/Oberbayern), befahrbar,
mit Tag-Nacht-Zyklus und Wetter. In Phase 1 existiert nur das Firmengelände.

| Ort | Funktion im Spiel |
|---|---|
| Eigenes Firmengelände (Gewerbegebiet Talbruck) | Werkstatt, Außenlager, Kundenparkplatz |
| Fahrzeugbauhalle, Metallbau- und Schweißhalle, Lackiererei | Ausbaustufen des eigenen Betriebs |
| Ersatzteil- und Materiallager, Bürogebäude | Lagerlogistik, Verwaltung, Kundenannahme |
| Stahlhandel Mühlau, Werkzeug-Fachhandel Talbruck (fiktiv) | Einkauf, Lieferzeiten, Preise |
| Fahrzeughändler, Schrottplatz | Basisfahrzeuge, Gebrauchtteile, Verwertung |
| Baustellen, Landwirtschaftliche Betriebe, Bauhöfe, Speditionen | Kunden mit Fahrzeugen vor Ort |
| Ortschaften Talbruck, Wiesing am Bach, Zirlbach, Wipptal, Schönwald | Kunden, Straßen |
| Landstraßen, Teststrecke „Prüfgelände Mühlau“ | Probefahrten, Bremstests, Belastungstests |

Jeder Betrieb ist ein Datensatz mit Name, Logo, Adresse, Ansprechperson, Telefon,
Branche, Beschreibung und Auftragsarten (`Content/Data/companies.json`, derzeit 7 Firmen).

## 5. Spielmodi

- **Kampagne** in zehn Kapiteln:
  1. Die erste Werkstatt
  2. Der erste Schweißauftrag
  3. Der erste Anhänger
  4. Der erste große Kunde
  5. Die erste eigene Halle
  6. Der erste Mitarbeiter
  7. Die erste große Nutzfahrzeugreparatur
  8. Der erste Spezialaufbau
  9. Der erste Großauftrag
  10. Das professionelle Fahrzeugbauunternehmen
- **Freier Karrieremodus**: dieselben Systeme ohne Story und mit frei wählbarem Startkapital.
- **Ausbildungsmodus**: Lernstufen 1–4 mit Lerneinheiten und praktischen Prüfungen.
  Themen: Werkstattorganisation, Arbeitssicherheit, Werkstoffkunde, Metallbearbeitung,
  Messen und Prüfen, Schweißtechnik, technische Zeichnungen, Karosseriebau,
  Fahrwerk, Hydraulik, Pneumatik, Elektrik, Aufbauten, Oberflächenschutz und
  Qualitätskontrolle.

## 6. Kernsystem Schweißen (Phase 1 umgesetzt)

**Ablauf:** Schutzausrüstung → Gerät wählen/einstellen → Fugenvorbereitung → Positionieren →
Heften → Schweißen → Nacharbeit → Sichtprüfung → Abnahme.

**Was der Spieler steuert:**

| Größe | Eingabe | Wirkung (Spielmodell) |
|---|---|---|
| Drahtvorschub | Gerät | Strom (Synergiekennlinie), abgeschmolzenes Volumen |
| Spannung | Gerät (Synergie-Korrektur oder Stufenschalter) | Lichtbogenlänge: zu kurz → Spritzer und Bindefehler, zu lang → Poren, Kerben, Spritzer |
| Schutzgasmenge | Gerät | Gasabdeckung → Poren |
| Schweißgeschwindigkeit | Maus entlang der Naht | a-Maß (Volumen/Länge), Wärmeeinbringung → Einbrand, Verzug |
| Lage zur Nahtwurzel | Maus quer (+ Handzittern) | Ungleichschenkligkeit, Bindefehler |
| Kontaktrohrabstand | Mausrad (+ Abdriften) | Strom, Gasabdeckung, Spritzer |
| Anstell-/Neigungswinkel | R/F, T/G (+ Abdriften) | Einbrand, Kerben, Gasabdeckung |
| Sauberkeit der Fuge | Schleifen in der Vorbereitung | Poren, Bindefehler |
| Spalt, Heftung, Vorstellwinkel | Positionieren/Heften | Durchbrand, Verzug, Winkeltoleranz |
| Zugluft | Rolltor offen/zu | Gasabdeckung → Poren |
| Verweilen am Nahtende | Timing beim Loslassen | Endkrater |

**Rückmeldung während des Schweißens:** Automatik-Schweißhelm (dunkel bei Lichtbogen),
Lichtbogenlicht, Schmelzbad, Funkenflug abhängig von der Spritzerneigung und ein
prozeduraler Lichtbogenklang. Beim Klang gilt: gleichmäßiges Knistern = passend,
hartes Knallen = zu kurz, Zischen = zu lang. Dazu kommen der Thermoschutz des Geräts
(Einschaltdauer) und die abschaltbare Ausbilder-Hilfe mit Sollbereichen.

**Nach dem Schweißen:** Poren, Spritzer, Einbrandkerben und der Endkrater sind
am Werkstück sichtbar. Das a-Maß wird mit der Kehlnahtlehre gemessen.
Bindefehler sind von außen nicht sichtbar; der Meister findet sie per Makroschliff.

**Bewertung:** Bewertungsgruppen B/C/D, angelehnt an ISO 5817 (Spielgrenzwerte).
Bewertet werden:

- Naht (50 %)
- Maßhaltigkeit (15 %)
- Vorbereitung (15 %)
- Arbeitssicherheit (10 %)
- Wirtschaftlichkeit (10 %)

Mögliche Ergebnisse: Abgenommen, Nacharbeit (60 % Zahlung) oder Abgelehnt.

## 7. Weitere Arbeitssysteme (geplant, siehe Entwicklungsplan)

- **Metallbearbeitung:** messen, anreißen, spannen, sägen, bohren, senken, Gewinde,
  kanten, richten, trennen, fräsen. Werkstücke als Volumen-/Konturmodell, Maßfehler
  wirken auf die Passung im Zusammenbau.
- **Mechanik:** Schraubverbindungen mit Anzugsmoment und Drehmomentschlüssel, Lager,
  Achsen, Federung, Bremsen, Zugeinrichtung.
- **Hydraulik/Pneumatik:** Leitungen und Schläuche nach Nenngröße und Druck,
  Verschraubungen, Zylinder, Ventile, Pumpe, Druckprüfung, Entlüften, Leckortung.
- **Elektrik:** Kabel nach Querschnitt, abisolieren, crimpen, Stecker, Sicherungen,
  Beleuchtung (StVZO-nahe Funktionsprüfung als Spielregel), Schaltpläne, Multimeter,
  Fehlersuche.
- **Karosserie/Oberfläche:** richten, Rost entfernen, Bleche ersetzen, spachteln,
  schleifen, grundieren, lackieren (Schichtdicke, Läufer, Einschlüsse), polieren,
  Korrosionsschutz.
- **Konstruktion:** 2D-Zeichnungen mit Ansichten, Maßen, Toleranzen, Schweißsymbolen,
  Stücklisten und Explosionsdarstellungen. Ein einfaches Baugruppen-CAD setzt Teile
  aus dem Katalog zusammen.

## 8. Fahrzeuge und Testfahrten

Fahrzeuge bestehen aus Baugruppen (Rahmen, Achsen, Federung, Bremsen, Aufbau,
Hydraulik, Elektrik). Die Fahrphysik nutzt Chaos Vehicles mit Masse, Schwerpunkt
und Achslasten aus der tatsächlichen Konstruktion. Prüfungen auf der Teststrecke:
Bremsweg und Abweichung, Lenkung, Beleuchtung, Hydraulikfunktion, Belastung und
Stabilität (Ausweichtest). Daraus entsteht ein Prüfbericht.

## 9. Unternehmen

Startausstattung: kleine Halle, Schweißtisch, Werkzeugwagen, Einsteiger-Schweißgerät,
4.500 € Startkapital, alter Kastenwagen.

Ausbau: Hallen, Hebebühnen, Schweiß- und Lackierkabinen, CNC, Abkantpresse,
Plasmaschneider, Bandsäge, Lager, Büro, Kundenannahme. Jede Erweiterung kostet Platz,
Strom und Wartung; manche brauchen geschultes Personal.

Mitarbeiter haben:

- Name, Alter, Beruf
- Fähigkeiten je Arbeitsgebiet, Erfahrung, Spezialisierungen
- Arbeitstempo, Qualität, Motivation, Potenzial
- Gehaltsvorstellung

Lehrlinge lernen über zugewiesene Aufgaben und Anleitung.

Wirtschaft:

- Einnahmen: Rechnungen
- Ausgaben: Material, Werkzeug, Strom, Miete, Versicherung, Löhne, Wartung,
  vereinfachte Steuern, Kredite
- Kundenbewertungen bestimmen die Auftragslage.

## 10. Aufträge

Jeder Auftrag hat:

- Auftragsnummer, Kunde, Firma, Fahrzeug
- Beschreibung, Fehlerbeschreibung (auch unvollständig), Arbeitsumfang
- Materialbedarf, Richtzeit, Termin, Budget
- Schwierigkeit, Qualitätsanforderung, Kundenwünsche, Hinweise

Aufträge kommen über Telefon, E-Mail, Kundenbesuch und das Auftragssystem. Der
Spieler erstellt Angebote, nimmt Aufträge an oder lehnt sie ab und schreibt
Rechnungen. Kunden können während der Arbeit Wünsche nachreichen.

Hunderte Aufträge entstehen aus Vorlagen (Fahrzeugtyp × Schaden × Kunde × Anforderung)
und werden mit handgeschriebenen Story-Aufträgen kombiniert.

## 11. Interface

Menüs:

- Karte, Aufträge, Werkstatt, Werkzeugkatalog, Maschinen
- Materiallager, Mitarbeiter, Firmenverwaltung, Finanzen, Fahrzeuge
- Technische Zeichnungen, Kunden, Nachrichten, Karriere, Einstellungen

Optik: technisches Dunkelgrau mit Werkstatt-Orange; Zeichnungen auf hellem Papier.

Phase 1 zeichnet das HUD direkt auf das Canvas. Ab Phase 7 kommt UMG/CommonUI
(Controller-Navigation, Lokalisierung).

## 12. Audio

Lichtbogen (abhängig von den Parametern), Winkelschleifer, Kompressor,
Druckluft, Rolltor, Motoren, Hallenakustik. In Phase 1 sind die Geräusche
prozedural erzeugt; ab Phase 7 kommen Aufnahmen über MetaSounds.

## 13. Reale Marken

Werkzeuge und Geräte dürfen echte Hersteller und Produktnamen tragen, wenn die
technischen Daten aus Herstellerquellen belegt sind (`bRealProductVerified`,
`source`). Bewertungen im Spiel werden aus den Datenfeldern berechnet und sind als
spielinterne Einschätzung gekennzeichnet. Es gibt keine erfundenen Testergebnisse,
keine angeblichen Partnerschaften und keine echten Kundenaufträge. Vor einer
Veröffentlichung sind die Marken- und Lizenzfragen rechtlich zu klären.
