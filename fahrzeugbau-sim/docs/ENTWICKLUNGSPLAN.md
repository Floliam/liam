# Entwicklungsplan

Grundsatz: Jede Phase endet mit einem spielbaren Stand und bestandenen Tests.
Bestehende Systeme werden nicht umgebaut, ohne dass ihre Tests vorher und
nachher grün sind.

**Realistischer Rahmen:** Der Gesamtumfang (Fahrzeugbau, Elektrik, Hydraulik,
Wirtschaft, offene Welt, AAA-Grafik) ist ein Vorhaben für ein Team über mehrere
Jahre. Die Aufwände unten gelten für **1–2 erfahrene Entwickler** plus zugekaufte
oder einfache Modelle. Für die Grafik von Phase 7 sind 3D-Artists nötig.

| Phase | Inhalt | Ergebnis / Abnahmetest | Aufwand (Personenmonate) |
|---|---|---|---|
| **1 – Schweiß-Prototyp** *(dieser Stand)* | Simulationskern, Werkstatt (Graybox), MAG-Kehlnaht von der Vorbereitung bis zur Abnahme, Bewertung, Kosten, Speichern | Auftrag AU-0001 spielbar; 47 Kernprüfungen und Golden-Test grün; Engine-Tests grün; ideale Naht → Gruppe B | 2–3 |
| **2 – Werkstattgrundlagen** | Kompilier- und Bedienschliff nach Rückmeldung, UMG/CommonUI, Werkzeuge Bohren/Sägen/Trennen, Stumpfnaht, Positionen PB/PF, Lager und Einkauf | 5 Aufträge mit unterschiedlichen Nahtarten; Controller voll bedienbar; 60 fps auf „Mittel“ (GTX-1660-Klasse, Zielwert) | 4–6 |
| **3 – Firma und Aufträge** | Auftragsgenerator aus Vorlagen, Kundenbeziehungen, Fristen, Reklamationen, Mitarbeiter (einfache KI-Aufgaben), Finanzen | 30 Spielminuten Spielschleife ohne Sackgasse; Wirtschaftssimulation über 100 Spieltage stabil (Test) | 6–8 |
| **4 – Erster Fahrzeugaufbau** | Rahmen und Pritsche auf einem fiktiven Fahrgestell; Baugruppen-System (Teile, Verbindungen, Massen, Schwerpunkt); Chaos Vehicles für Probefahrt | Pritschenaufbau komplett baubar, Achslasten berechnet und geprüft; Probefahrt auf dem Hof | 8–12 |
| **5 – Elektrik und Hydraulik** | Beleuchtung und Kabelbaum nach Schaltplan, Hydraulikkreis (Pumpe, Ventil, Zylinder) für Kipper | Kipper funktionsfähig; Fehlersuche-Aufträge; Kern-Tests für Spannungsabfall und Drücke | 8–12 |
| **6 – Lack und Abnahme** | Vorbehandlung, Lackieren, Schichtdicke; Abnahme ähnlich einer Fahrzeugprüfung (fiktive Prüfstelle) | Fahrzeug von Fahrgestell bis Übergabe | 6–8 |
| **7 – Welt und Grafik** | World Partition, Lieferfahrten, Nanite-Modelle, PBR-Materialien, Niagara, MetaSounds, Lokalisierung EN | Vertical Slice in Zielgrafik, Performance-Budget je Stufe erfüllt | 12+ (mit Art-Team) |

## Phase 1 – Abnahmeprüfung (manuell)

1. Projekt kompiliert ohne Fehler (UE 5.5, Win64, Development Editor).
2. Start im Editor: Spieler steht vor der Halle, das Tor ist offen.
3. Auftragsbrett → Auftragsblatt mit Zeichnung.
4. Spind → Helm, Handschuhe, Brille.
5. Gerätewagen → Gerät wählen, Werte einstellen.
6. Materialregal → Bleche liegen auf der Vorbereitungsbank.
7. Mit dem Winkelschleifer die Walzhaut entfernen; das Sauberkeitsraster wird hell.
8. Schweißtisch → positionieren, messen, bestätigen → 3 Heftpunkte.
9. Naht ziehen. Helm dunkel, Funken, Geräusch, die Hilfsbalken reagieren.
10. Bürsten, a-Maß messen, abgeben → Bericht mit Befunden, Kosten und Entscheidung. Der Kontostand ändert sich und wird gespeichert.
11. N → neuer Versuch ohne Neustart.

## Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| Phase-1-Code wurde ohne Engine geschrieben (kein Kompilierlauf) | Kompilierfehler zurückmelden; Kern ist unabhängig getestet |
| Bedienung des Brenners mit Maus zu schwer/leicht | Empfindlichkeit (Bild↑/Bild↓), Hilfsbalken; Werte tunen nach Spieltests |
| Realismus vs. Spielspaß | Alle Spielwerte zentral im Kern, per Test abgesichert, leicht justierbar |
| Umfang | Strikte Phasen; Erweiterungen nur mit grünen Tests |
