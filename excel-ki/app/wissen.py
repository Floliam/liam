"""Excel-Wissen für die KI aus excel_wissen.md.

Die Datei hat zwei Teile:
  - Basis (alles vor „# THEMEN“): Regeln, Antwortstil, Beispiele, Funktionsnamen –
    geht als System-Prompt bei JEDER Anfrage mit (und wird zwischengespeichert).
  - Themen („## Thema: …“ mit einer Zeile „Stichworte: …“): Pivot, Power Query,
    bedingte Formatierung usw. Je Anfrage kommen nur die passenden Themen dazu –
    so bleibt die Anfrage klein und die KI auf dem PC schnell.
"""

from __future__ import annotations

import os
import re
from functools import lru_cache

DATEI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "excel_wissen.md")


@lru_cache(maxsize=1)
def _text() -> str:
    with open(DATEI, encoding="utf-8") as f:
        return f.read()


def basis(ohne_beispiele: bool = False) -> str:
    """ohne_beispiele=True für die Blatt-Analyse: Beispiele würde ein kleines Modell
    sonst als „Aufgabe“ abschreiben (passiert wirklich)."""
    text = _text().split("\n# THEMEN", 1)[0].strip()
    if ohne_beispiele:
        text = re.sub(r"\n## Beispiele.*?(?=\n## )", "\n", text, flags=re.DOTALL)
    return text


@lru_cache(maxsize=1)
def themen() -> list[tuple[str, list[str], str]]:
    """[(Name, Stichworte, Text)]"""
    teile = re.split(r"\n(?=## Thema: )", _text())
    liste = []
    for t in teile:
        if not t.startswith("## Thema: "):
            continue
        kopf, _, rest = t.partition("\n")
        name = kopf.removeprefix("## Thema: ").strip()
        stichworte = []
        m = re.match(r"Stichworte:\s*(.*)\n", rest)
        if m:
            stichworte = [w.strip().lower() for w in m.group(1).split(",") if w.strip()]
            rest = rest[m.end():]
        liste.append((name, stichworte, f"### {name}\n{rest.strip()}"))
    return liste


def _kommt_vor(wort: str, text: str) -> bool:
    """Stichwort am Wortanfang; kurze Stichworte (≤ 4 Zeichen, z. B. „min“) nur als ganzes Wort."""
    if len(wort) <= 4:
        muster = r"(?<![\wäöüß])" + re.escape(wort) + r"(?![\wäöüß])"
    else:
        muster = r"(?<![\wäöüß])" + re.escape(wort)
    return re.search(muster, text) is not None


def passend(frage: str, umfeld: str = "", max_themen: int = 3, max_zeichen: int = 6500) -> str:
    """Themen, deren Stichworte in der Frage (zählt doppelt) oder im Umfeld (Aufgabentexte
    im Blatt) vorkommen. Leerer Text, wenn nichts passt."""
    f, u = frage.lower(), umfeld.lower()
    wertung = []
    for name, stichworte, text in themen():
        punkte = sum(2 for w in stichworte if _kommt_vor(w, f)) + sum(1 for w in stichworte if _kommt_vor(w, u))
        if punkte:
            wertung.append((punkte, name, text))
    wertung.sort(key=lambda x: -x[0])
    gewaehlt, laenge = [], 0
    for _, _, text in wertung[:max_themen]:
        if laenge + len(text) > max_zeichen and gewaehlt:
            break
        gewaehlt.append(text)
        laenge += len(text)
    return "\n\n".join(gewaehlt)


def themen_namen(frage: str, umfeld: str = "") -> list[str]:
    """Nur für Tests/Anzeige: welche Themen würden gewählt?"""
    text = passend(frage, umfeld)
    return re.findall(r"^### (.+)$", text, flags=re.MULTILINE)
