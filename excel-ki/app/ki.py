"""Anbindung der KI. Zwei Varianten mit gleicher Schnittstelle:

  LokaleKI  – läuft komplett vom USB-Stick (llama.cpp "llama-server.exe" + GGUF-Modelle,
              z. B. Gemma 3 4B „schnell“ und 12B „gründlich“, beide mit Bildverständnis).
              Keine Daten verlassen den PC, kein Internet nötig.
  ClaudeKI  – Claude über das Internet (API-Schlüssel nötig, kostet pro Anfrage).
              Deutlich besser bei schwierigen Aufgaben. Blattinhalt wird übertragen.

Beide Methoden laufen in einem Hintergrund-Thread, nie im Fenster-Thread.
"""

from __future__ import annotations

import json
import os
import subprocess
import threading
import time
import urllib.error
import urllib.request

from aufgaben import ANTWORT_SCHEMA

HIER = os.path.dirname(os.path.abspath(__file__))
STICK = os.path.dirname(HIER)  # Ordner excel-ki auf dem USB-Stick


def system_prompt(analyse: bool = False) -> str:
    # nur der feste Basisteil; passende Themen hängen die Prompts aus aufgaben.py an
    from wissen import basis
    return basis(ohne_beispiele=analyse)


class LokaleKI:
    """Startet llama-server.exe vom Stick. Mehrere Modelle (z. B. „schnell“ und „gründlich“) –
    es läuft immer nur eines, damit der Arbeitsspeicher reicht. Modelle mit mmproj-Datei
    können zusätzlich Bilder (Screenshots) lesen."""

    name = "lokal (USB)"

    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.url = cfg["server_url"].rstrip("/")
        self.prozess = None
        self._start_sperre = threading.Lock()  # nie zwei Server gleichzeitig starten
        verfuegbar = self.modelle()
        # zuletzt gewählte KI merken (Datei bleibt bei Updates erhalten)
        self._auswahl_datei = os.path.join(STICK, "modelle", "auswahl.txt")
        try:
            with open(self._auswahl_datei, encoding="utf-8") as f:
                standard = f.read().strip()
        except OSError:
            standard = cfg.get("standard_modell", "schnell")
        self.aktuell = standard if standard in verfuegbar else next(iter(verfuegbar), None)

    # --- Modelle ----------------------------------------------------------------
    def modelle(self) -> dict:
        """Nur Modelle, deren Datei wirklich auf dem Stick liegt: {id: {name, datei, mmproj|None}}"""
        liste = {}
        for mid, m in (self.cfg.get("modelle") or {}).items():
            datei = os.path.join(STICK, m["datei"])
            if os.path.exists(datei):
                mmproj = os.path.join(STICK, m["mmproj"]) if m.get("mmproj") else None
                liste[mid] = {"name": m.get("name", mid), "datei": datei,
                              "mmproj": mmproj if mmproj and os.path.exists(mmproj) else None}
        alt = os.path.join(STICK, self.cfg.get("modell_datei", "modelle/modell.gguf"))
        if os.path.exists(alt):  # älteres Einzelmodell (Qwen2.5), kann keine Bilder
            liste["alt"] = {"name": "älteres Modell (ohne Bilder)", "datei": alt, "mmproj": None}
        return liste

    def modell_info(self) -> list:
        return [{"id": mid, "name": m["name"], "bilder": bool(m["mmproj"]), "aktiv": mid == self.aktuell}
                for mid, m in self.modelle().items()]

    def kann_bilder(self) -> bool:
        m = self.modelle().get(self.aktuell)
        return bool(m and m["mmproj"])

    def modell_wechseln(self, mid: str) -> None:
        if mid not in self.modelle():
            raise RuntimeError(f"Modell „{mid}“ ist nicht auf dem Stick (EINRICHTEN.bat ausführen).")
        with self._start_sperre:
            if mid == self.aktuell:
                return
            self._stoppen()
            self.aktuell = mid
        try:
            with open(self._auswahl_datei, "w", encoding="utf-8") as f:
                f.write(mid)
        except OSError:
            pass
        self.vorwaermen()

    # --- Server ---------------------------------------------------------------
    def bereit(self) -> bool:
        try:
            with urllib.request.urlopen(self.url + "/health", timeout=2) as r:
                return r.status == 200
        except Exception:
            return False

    def _geladenes_modell(self) -> str | None:
        try:
            with urllib.request.urlopen(self.url + "/v1/models", timeout=3) as r:
                return json.load(r)["data"][0]["id"]
        except Exception:
            return None

    def vorwaermen(self) -> None:
        """Im Hintergrund schon beim Programmstart laden – spart Wartezeit beim ersten Klick."""
        threading.Thread(target=lambda: self._still(self.starten), daemon=True).start()

    @staticmethod
    def _still(f):
        try:
            f()
        except Exception:
            pass  # Fehler wird beim ersten echten Aufruf angezeigt

    def starten(self, warte_sek: int = 900) -> None:
        with self._start_sperre:
            self._starten(warte_sek)

    def _stoppen(self) -> None:
        if self.prozess and self.prozess.poll() is None:
            self.prozess.terminate()
            try:
                self.prozess.wait(timeout=15)
            except Exception:
                self.prozess.kill()
        self.prozess = None

    def _starten(self, warte_sek: int) -> None:
        if self.aktuell is None:
            raise RuntimeError("Kein KI-Modell auf dem Stick. Bitte an einem PC mit Internet EINRICHTEN.bat ausführen.")
        if self.bereit():
            geladen = self._geladenes_modell()
            if geladen == self.aktuell:
                return
            if self.prozess is None:
                raise RuntimeError("Auf diesem PC läuft noch ein anderer KI-Server (alte Excel-KI?). "
                                   "Im Task-Manager „llama-server“ beenden und nochmal versuchen.")
            self._stoppen()
        if not self.cfg.get("server_automatisch_starten", True):
            raise RuntimeError(f"Lokaler KI-Server unter {self.url} antwortet nicht.")
        exe = os.path.join(STICK, self.cfg["llama_server_exe"])
        if not os.path.exists(exe):  # z. B. config.json beim Aktualisieren überschrieben
            for wurzel, _, dateien in os.walk(os.path.join(STICK, "llama")):
                if "llama-server.exe" in dateien:
                    exe = os.path.join(wurzel, "llama-server.exe")
                    break
        if not os.path.exists(exe):
            raise RuntimeError(f"llama-server.exe fehlt: {exe} (EINRICHTEN.bat ausführen)")
        m = self.modelle()[self.aktuell]
        port = self.url.rsplit(":", 1)[-1]
        befehl = [exe, "-m", m["datei"], "--alias", self.aktuell, "--host", "127.0.0.1", "--port", port,
                  "-c", str(self.cfg.get("kontext_tokens", 8192))]
        if m["mmproj"]:
            befehl += ["--mmproj", m["mmproj"]]
        if self.cfg.get("cpu_threads"):
            befehl += ["-t", str(self.cfg["cpu_threads"])]
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        self.prozess = subprocess.Popen(befehl, cwd=os.path.dirname(exe), creationflags=flags,
                                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ende = time.time() + warte_sek  # großes Modell vom Stick in den RAM laden dauert
        while time.time() < ende:
            if self.prozess.poll() is not None:
                self.prozess = None
                raise RuntimeError(f"Die KI „{m['name']}“ hat sich beendet – vermutlich zu wenig freier "
                                   "Arbeitsspeicher. Andere Programme schließen oder auf „schnell“ umschalten.")
            if self.bereit():
                return
            time.sleep(1)
        raise RuntimeError("Die KI ist nach 15 Minuten noch nicht geladen – sehr langsamer Stick? Blauen USB-3-Anschluss verwenden.")

    def beenden(self) -> None:
        if self.prozess and self.prozess.poll() is None:
            self.prozess.terminate()

    # --- Anfragen ---------------------------------------------------------------
    def _chat(self, inhalt, json_modus: bool, live=None, max_tokens: int = 2500) -> str:
        """live: Funktion, die den bisherigen Text bekommt, während die KI noch schreibt
        (Antwort erscheint Wort für Wort im Fenster)."""
        self.starten()
        nutzlast = {
            "messages": [{"role": "system", "content": system_prompt(analyse=json_modus)},
                         {"role": "user", "content": inhalt}],
            "temperature": 0.1,
            "max_tokens": max_tokens,
            # gleicher Anfang (Regeln, Blatt) wird nur einmal gelesen und dann wiederverwendet
            "cache_prompt": True,
            "stream": live is not None,
        }
        if json_modus:
            # llama.cpp erzwingt damit gültiges JSON nach dem Schema
            nutzlast["response_format"] = {"type": "json_object", "schema": ANTWORT_SCHEMA}
        anfrage = urllib.request.Request(
            self.url + "/v1/chat/completions", data=json.dumps(nutzlast).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(anfrage, timeout=900) as r:
            if live is None:
                return json.load(r)["choices"][0]["message"]["content"]
            teile, zuletzt = [], 0.0
            for zeile in r:  # Server-Sent Events: "data: {...}"
                zeile = zeile.decode("utf-8", "replace").strip()
                if not zeile.startswith("data:"):
                    continue
                daten = zeile[5:].strip()
                if daten == "[DONE]":
                    break
                try:
                    stueck = json.loads(daten)["choices"][0].get("delta", {}).get("content") or ""
                except (ValueError, KeyError, IndexError):
                    continue
                teile.append(stueck)
                if time.time() - zuletzt > 0.25:  # Fenster nicht mit Updates fluten
                    zuletzt = time.time()
                    live("".join(teile))
            text = "".join(teile)
            live(text)
            return text

    def analysieren(self, prompt: str, live=None) -> str:
        return self._chat(prompt, json_modus=True, live=live, max_tokens=3500)

    def fragen(self, prompt: str, live=None) -> str:
        return self._chat(prompt, json_modus=False, live=live, max_tokens=1500)

    def bild_fragen(self, prompt: str, bild_dataurl: str, live=None) -> str:
        if not self.kann_bilder():
            name = (self.modelle().get(self.aktuell) or {}).get("name", "?")
            raise RuntimeError(f"Das Modell „{name}“ kann keine Bilder lesen. Oben auf ein Gemma-Modell "
                               "umschalten (bzw. EINRICHTEN.bat am PC mit Internet ausführen).")
        return self._chat([{"type": "text", "text": prompt},
                           {"type": "image_url", "image_url": {"url": bild_dataurl}}],
                          json_modus=False, live=live, max_tokens=1500)


class ClaudeKI:
    name = "Claude (online)"

    def __init__(self, cfg: dict):
        try:
            import anthropic
        except ImportError:
            raise SystemExit("Für \"ki_backend\": \"claude\" fehlt das Paket anthropic "
                             "(python -m pip install anthropic). Ohne Internet: \"lokal\" verwenden.")
        self.cfg = cfg
        schluessel = None
        datei = os.path.join(STICK, cfg.get("api_key_datei", ""))
        if cfg.get("api_key_datei") and os.path.isfile(datei):
            with open(datei, encoding="utf-8") as f:
                schluessel = f.read().strip() or None
        # Ohne Datei: ANTHROPIC_API_KEY aus der Umgebung
        self.client = anthropic.Anthropic(api_key=schluessel) if schluessel else anthropic.Anthropic()

    def beenden(self) -> None:
        pass

    def vorwaermen(self) -> None:
        pass

    def modell_info(self) -> list:
        return []

    def modell_wechseln(self, mid: str) -> None:
        raise RuntimeError("Bei Claude gibt es keine Modellauswahl im Fenster.")

    def _anfrage(self, text, schema: dict | None) -> str:
        output_config = {"effort": self.cfg.get("effort", "low")}
        if schema:
            output_config["format"] = {"type": "json_schema", "schema": schema}
        antwort = self.client.beta.messages.create(
            model=self.cfg.get("modell", "claude-opus-5-5"),
            max_tokens=16000,
            system=system_prompt(analyse=schema is not None),
            messages=[{"role": "user", "content": text}],
            output_config=output_config,
            # Falls ein Sicherheitsfilter ablehnt, übernimmt automatisch ein anderes Modell
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
        if antwort.stop_reason == "refusal":
            raise RuntimeError("Claude hat die Anfrage abgelehnt.")
        return "".join(b.text for b in antwort.content if b.type == "text")

    def analysieren(self, prompt: str, live=None) -> str:
        return self._anfrage(prompt, ANTWORT_SCHEMA)

    def fragen(self, prompt: str, live=None) -> str:
        return self._anfrage(prompt, None)

    def bild_fragen(self, prompt: str, bild_dataurl: str, live=None) -> str:
        kopf, daten = bild_dataurl.split(",", 1)
        typ = kopf.split(";")[0].removeprefix("data:")
        return self._anfrage([{"type": "image", "source": {"type": "base64", "media_type": typ, "data": daten}},
                              {"type": "text", "text": prompt}], None)


def ki_erzeugen(config: dict):
    if config.get("ki_backend") == "claude":
        return ClaudeKI(config["claude"])
    return LokaleKI(config["lokal"])
