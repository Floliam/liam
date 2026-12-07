"""Lädt die lokale KI auf den Stick: llama.cpp (Programm) + ein Sprachmodell (GGUF).

Einmal an einem PC MIT Internet ausführen (ki_herunterladen.bat). Danach läuft
alles offline vom Stick.

Die genauen Dateinamen werden zur Laufzeit über die öffentlichen Schnittstellen von
GitHub und Hugging Face ermittelt. Neue Versionen werden so automatisch gefunden.
"""

from __future__ import annotations

import json
import os
import shutil
import sys
import urllib.request
import zipfile

HIER = os.path.dirname(os.path.abspath(__file__))
STICK = os.path.dirname(HIER)
CONFIG = os.path.join(STICK, "config.json")
KENNUNG = {"User-Agent": "excel-ki-setup"}

MODELLE = {
    "1": ("bartowski/Qwen2.5-7B-Instruct-GGUF", "~4,7 GB, braucht ~8 GB freien RAM – beste Qualität (empfohlen)"),
    "2": ("bartowski/Qwen2.5-3B-Instruct-GGUF", "~2 GB, für schwache PCs mit 4–8 GB RAM – schneller, schwächer"),
}


def json_holen(url: str):
    with urllib.request.urlopen(urllib.request.Request(url, headers=KENNUNG), timeout=30) as r:
        return json.load(r)


def laden(url: str, ziel: str) -> None:
    """Mit Fortschritt und Fortsetzen: bricht das Internet ab, einfach erneut starten –
    der Download macht dort weiter, wo er aufgehört hat (Datei *.teil)."""
    teil = ziel + ".teil"
    schon = os.path.getsize(teil) if os.path.exists(teil) else 0
    kopf = dict(KENNUNG)
    if schon:
        kopf["Range"] = f"bytes={schon}-"
        print(f"  setze Download fort bei {schon/1e9:.2f} GB")
    with urllib.request.urlopen(urllib.request.Request(url, headers=kopf), timeout=60) as r:
        if schon and r.status != 206:  # Server kann nicht fortsetzen → von vorn
            schon = 0
        rest = int(r.headers.get("Content-Length") or 0)
        gesamt = schon + rest
        frei = shutil.disk_usage(os.path.dirname(ziel)).free
        if rest and rest > frei:
            raise SystemExit(f"Zu wenig Platz auf dem Stick: braucht {rest/1e9:.1f} GB, frei {frei/1e9:.1f} GB")
        with open(teil, "ab" if schon else "wb") as f:
            geladen = schon
            while block := r.read(1 << 20):
                f.write(block)
                geladen += len(block)
                if gesamt:
                    print(f"\r  {geladen/1e9:5.2f} / {gesamt/1e9:.2f} GB  ({geladen*100//gesamt} %)",
                          end="", flush=True)
    print()
    os.replace(teil, ziel)


def config_setzen(**werte) -> None:
    with open(CONFIG, encoding="utf-8") as f:
        cfg = json.load(f)
    cfg["ki_backend"] = "lokal"
    cfg["lokal"].update(werte)
    with open(CONFIG, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def windows_cpu_zip(name: str) -> bool:
    """z. B. llama-b13045-bin-win-cpu-x64.zip – nicht cuda/vulkan/arm64 und keine cudart-Pakete."""
    n = name.lower()
    return n.startswith("llama-") and n.endswith(".zip") and all(t in n for t in ("-win-", "cpu", "x64"))


def llama_laden() -> None:
    ordner = os.path.join(STICK, "llama")
    vorhanden = [os.path.join(w, "llama-server.exe") for w, _, d in os.walk(ordner) if "llama-server.exe" in d]
    if vorhanden:
        print(f"llama.cpp ist schon da: {vorhanden[0]}")
        return
    print("Suche aktuelle llama.cpp-Version für Windows (CPU, 64 bit) …")
    # Achtung: "releases/latest" zeigt bei llama.cpp auf eine Version OHNE Programmdateien.
    # Die fertigen Windows-Dateien hängen an den Build-Versionen (b12345, als "Pre-release"
    # markiert). Darum die neuesten Versionen durchgehen und die erste mit passender Datei nehmen.
    versionen = json_holen("https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=30")
    gefunden = None
    for rel in versionen:
        passend = [a for a in rel.get("assets", []) if windows_cpu_zip(a["name"])]
        if passend:
            gefunden = (rel, passend[0])
            break
    if not gefunden:
        raise SystemExit("Keine passende Datei gefunden. Bitte von Hand laden (siehe llama/LIESMICH.txt).")
    rel, asset = gefunden
    print(f"  {rel.get('tag_name')}: {asset['name']}")
    zip_pfad = os.path.join(ordner, asset["name"])
    laden(asset["browser_download_url"], zip_pfad)
    with zipfile.ZipFile(zip_pfad) as z:
        z.extractall(ordner)
    os.remove(zip_pfad)
    for wurzel, _, dateien in os.walk(ordner):
        if "llama-server.exe" in dateien:
            rel_pfad = os.path.relpath(os.path.join(wurzel, "llama-server.exe"), STICK).replace("\\", "/")
            config_setzen(llama_server_exe=rel_pfad)
            print(f"  OK: {rel_pfad}")
            return
    raise SystemExit("Im ZIP war keine llama-server.exe – bitte von Hand prüfen.")


def modell_laden(wahl: str | None = None) -> None:
    ziel = os.path.join(STICK, "modelle", "modell.gguf")
    if os.path.exists(ziel):
        print(f"Modell ist schon da: {ziel} ({os.path.getsize(ziel)/1e9:.1f} GB)")
        return
    if wahl is None:
        print("\nWelches Modell?")
        for k, (repo, info) in MODELLE.items():
            print(f"  {k}) {repo.split('/')[1]}  –  {info}")
        print("  oder eigenes Hugging-Face-Repo eingeben (z. B. name/xyz-GGUF)")
        wahl = input("Auswahl [1]: ").strip() or "1"
    repo = MODELLE[wahl][0] if wahl in MODELLE else wahl
    info = json_holen(f"https://huggingface.co/api/models/{repo}")
    dateien = [s["rfilename"] for s in info.get("siblings", [])]
    # Einzeldatei in Q4_K_M (gutes Verhältnis Größe/Qualität), keine aufgeteilten Teile
    kandidaten = [d for d in dateien if d.lower().endswith("q4_k_m.gguf") and "-of-" not in d]
    if not kandidaten:
        raise SystemExit(f"Keine einzelne Q4_K_M-GGUF-Datei in {repo} gefunden.\nVorhanden: {dateien}")
    datei = kandidaten[0]
    lizenz = (info.get("cardData") or {}).get("license", "siehe Modellkarte")
    print(f"  {repo}/{datei}   Lizenz: {lizenz}")
    laden(f"https://huggingface.co/{repo}/resolve/main/{datei}", ziel)
    config_setzen(modell_datei="modelle/modell.gguf")
    print("  OK: modelle/modell.gguf")


def main() -> None:
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("--modell", help="1 = groß, 2 = klein, oder Hugging-Face-Repo; ohne = nachfragen")
    args = p.parse_args()
    try:
        llama_laden()
        modell_laden(args.modell)
    except OSError as e:
        sys.exit(f"Download fehlgeschlagen: {e}\nInternet da? Firmen-/Schulnetz blockiert evtl. GitHub/Hugging Face.")
    print("\nFertig. Jetzt demo.bat starten (beim ersten Mal dauert das Laden des Modells etwas).")


if __name__ == "__main__":
    main()
