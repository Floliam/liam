"""Lädt die lokale KI auf den Stick: llama.cpp (Programm) + ein Sprachmodell (GGUF).

Einmal an einem PC MIT Internet ausführen (über EINRICHTEN.bat). Danach läuft
alles offline vom Stick.

Die genauen Dateinamen werden zur Laufzeit über die öffentlichen Schnittstellen von
GitHub und Hugging Face ermittelt. Neue Versionen werden so automatisch gefunden.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import sys
import urllib.error
import urllib.request
import zipfile

HIER = os.path.dirname(os.path.abspath(__file__))
STICK = os.path.dirname(HIER)
CONFIG = os.path.join(STICK, "config.json")
KENNUNG = {"User-Agent": "excel-ki-setup"}

# Beide Modelle können Bilder lesen (Bild-Teil = "mmproj"-Datei). Mehrere Quellen, falls eine
# gesperrt (Anmeldung nötig) oder umbenannt ist – genommen wird die erste, die passt.
MODELLE = {
    "schnell": {"name": "Gemma 3 4B", "ca_gb": 3.4, "datei": "klein.gguf", "mmproj": "klein-mmproj.gguf",
                "quellen": ["ggml-org/gemma-3-4b-it-GGUF", "bartowski/google_gemma-3-4b-it-GGUF",
                            "unsloth/gemma-3-4b-it-GGUF"]},
    "gruendlich": {"name": "Gemma 3 12B", "ca_gb": 8.3, "datei": "gross.gguf", "mmproj": "gross-mmproj.gguf",
                   "quellen": ["ggml-org/gemma-3-12b-it-GGUF", "bartowski/google_gemma-3-12b-it-GGUF",
                               "unsloth/gemma-3-12b-it-GGUF"]},
}
ALTES_MODELL = "modell.gguf"  # früher Qwen2.5-7B (ohne Bilder) – wird bei Platzmangel gelöscht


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


def dateien_waehlen(info: dict) -> tuple[str, str] | None:
    """(Modelldatei Q4_K_M, Bild-Datei mmproj) aus einem Hugging-Face-Repo – oder None."""
    dateien = [x["rfilename"] for x in info.get("siblings", [])]
    modell = [d for d in dateien if d.lower().endswith("q4_k_m.gguf") and "mmproj" not in d.lower()
              and "-of-" not in d]
    mmproj = [d for d in dateien if "mmproj" in d.lower() and d.lower().endswith(".gguf")]
    # f16 bevorzugt (nicht bf16 – das verwechselt ein einfacher Textvergleich leicht)
    mmproj.sort(key=lambda d: (0 if re.search(r"(?<!b)f16", d.lower()) else 1, d))
    if not modell or not mmproj:
        return None
    return modell[0], mmproj[0]


def platz_schaffen(benoetigt_gb: float) -> None:
    ordner = os.path.join(STICK, "modelle")
    frei = shutil.disk_usage(ordner).free / 1e9
    alt = os.path.join(ordner, ALTES_MODELL)
    if frei < benoetigt_gb + 0.3 and os.path.exists(alt):
        os.remove(alt)
        print(f"  Altes Modell ({ALTES_MODELL}, ohne Bilder) gelöscht, um Platz zu schaffen.")


def modell_laden(mid: str) -> bool:
    m = MODELLE[mid]
    ordner = os.path.join(STICK, "modelle")
    ziel, ziel_bild = os.path.join(ordner, m["datei"]), os.path.join(ordner, m["mmproj"])
    print(f"\nModell „{mid}“: {m['name']} (ca. {m['ca_gb']} GB)")
    if os.path.exists(ziel) and os.path.exists(ziel_bild):
        print(f"  schon da ({os.path.getsize(ziel)/1e9:.1f} GB)")
        return True
    platz_schaffen(m["ca_gb"])
    for repo in m["quellen"]:
        try:
            info = json_holen(f"https://huggingface.co/api/models/{repo}")
        except Exception as e:
            print(f"  {repo}: nicht erreichbar ({e})")
            continue
        if info.get("gated"):
            print(f"  {repo}: braucht Anmeldung – nächste Quelle")
            continue
        gewaehlt = dateien_waehlen(info)
        if not gewaehlt:
            print(f"  {repo}: passende Dateien fehlen – nächste Quelle")
            continue
        datei, bild = gewaehlt
        lizenz = (info.get("cardData") or {}).get("license", "siehe Modellkarte")
        print(f"  Quelle: {repo}  (Lizenz: {lizenz})")
        try:
            if not os.path.exists(ziel_bild):
                print(f"  Bild-Teil: {bild}")
                laden(f"https://huggingface.co/{repo}/resolve/main/{bild}", ziel_bild)
            if not os.path.exists(ziel):
                print(f"  Modell: {datei}")
                laden(f"https://huggingface.co/{repo}/resolve/main/{datei}", ziel)
        except urllib.error.HTTPError as e:
            print(f"  {repo}: Download abgelehnt ({e.code}) – nächste Quelle")
            continue
        print(f"  OK: modelle/{m['datei']} + modelle/{m['mmproj']}")
        return True
    print(f"  FEHLER: {m['name']} konnte von keiner Quelle geladen werden.")
    return False


def main() -> None:
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("--modelle", nargs="+", default=["schnell", "gruendlich"],
                   help="welche Modelle laden: schnell gruendlich (auch mit Komma; Standard: beide)")
    p.add_argument("--modell", help=argparse.SUPPRESS)  # alte Aufrufe (EINRICHTEN.bat bis 17.8)
    args = p.parse_args()
    # PowerShell zerlegt „schnell,gruendlich“ am Komma – beide Schreibweisen annehmen
    gewuenscht = [x.strip() for teil in args.modelle for x in teil.split(",") if x.strip() in MODELLE]
    try:
        import ssl  # noqa: F401  (ohne SSL kein https-Download)
    except ImportError:
        sys.exit("Python auf dem Stick ist unvollständig (SSL fehlt). Ordner python löschen und EINRICHTEN.bat neu starten.")
    try:
        llama_laden()
        ok = [mid for mid in gewuenscht if modell_laden(mid)]
    except SystemExit as e:
        # z. B. Stick voll: was schon da ist, bleibt nutzbar
        print(f"\n{e}")
        ok = [mid for mid in MODELLE if os.path.exists(os.path.join(STICK, "modelle", MODELLE[mid]["datei"]))
              and os.path.exists(os.path.join(STICK, "modelle", MODELLE[mid]["mmproj"]))]
    except OSError as e:
        sys.exit(f"Download fehlgeschlagen: {e}\nInternet da? Firmen-/Schulnetz blockiert evtl. GitHub/Hugging Face.")
    if not ok:
        sys.exit("Kein KI-Modell geladen. EINRICHTEN.bat nochmal starten (Download wird fortgesetzt).")
    fehlt = [MODELLE[m]["name"] for m in gewuenscht if m not in ok]
    if fehlt:
        print(f"\nHINWEIS: Nicht geladen: {', '.join(fehlt)}. Die anderen Modelle funktionieren trotzdem.")
    print("\nFertig. Zum Testen demo.bat starten (beim ersten Mal dauert das Laden des Modells etwas).")


if __name__ == "__main__":
    main()
