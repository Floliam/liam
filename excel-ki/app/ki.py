"""Anbindung der KI. Zwei Varianten mit gleicher Schnittstelle:

  LokaleKI  – läuft komplett vom USB-Stick (llama.cpp "llama-server.exe" + GGUF-Modell).
              Keine Daten verlassen den PC, kein Internet nötig. Langsamer, schwächer.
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


def system_prompt() -> str:
    with open(os.path.join(HIER, "excel_wissen.md"), encoding="utf-8") as f:
        return f.read()


class LokaleKI:
    name = "lokal (USB)"

    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.url = cfg["server_url"].rstrip("/")
        self.prozess = None
        self._start_sperre = threading.Lock()  # nie zwei Server gleichzeitig starten

    # --- Server ---------------------------------------------------------------
    def bereit(self) -> bool:
        try:
            with urllib.request.urlopen(self.url + "/health", timeout=2) as r:
                return r.status == 200
        except Exception:
            return False

    def vorwaermen(self) -> None:
        """Im Hintergrund schon beim Programmstart laden – spart Wartezeit beim ersten Klick."""
        threading.Thread(target=lambda: self._still(self.starten), daemon=True).start()

    @staticmethod
    def _still(f):
        try:
            f()
        except Exception:
            pass  # Fehler wird beim ersten echten Aufruf angezeigt

    def starten(self, warte_sek: int = 180) -> None:
        with self._start_sperre:
            self._starten(warte_sek)

    def _starten(self, warte_sek: int) -> None:
        if self.bereit():
            return
        if not self.cfg.get("server_automatisch_starten", True):
            raise RuntimeError(f"Lokaler KI-Server unter {self.url} antwortet nicht.")
        exe = os.path.join(STICK, self.cfg["llama_server_exe"])
        if not os.path.exists(exe):  # z. B. config.json beim Aktualisieren überschrieben
            for wurzel, _, dateien in os.walk(os.path.join(STICK, "llama")):
                if "llama-server.exe" in dateien:
                    exe = os.path.join(wurzel, "llama-server.exe")
                    break
        modell = os.path.join(STICK, self.cfg["modell_datei"])
        for pfad, was in ((exe, "llama-server.exe"), (modell, "Modelldatei")):
            if not os.path.exists(pfad):
                raise RuntimeError(f"{was} fehlt: {pfad} (siehe LIESMICH.txt im Ordner)")
        port = self.url.rsplit(":", 1)[-1]
        befehl = [exe, "-m", modell, "--host", "127.0.0.1", "--port", port,
                  "-c", str(self.cfg.get("kontext_tokens", 8192))]
        if self.cfg.get("cpu_threads"):
            befehl += ["-t", str(self.cfg["cpu_threads"])]
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        self.prozess = subprocess.Popen(befehl, cwd=os.path.dirname(exe), creationflags=flags,
                                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ende = time.time() + warte_sek  # Modell vom Stick in den RAM laden dauert
        while time.time() < ende:
            if self.prozess.poll() is not None:
                raise RuntimeError("llama-server.exe hat sich beendet (zu wenig RAM? falsche Datei?)")
            if self.bereit():
                return
            time.sleep(1)
        raise RuntimeError("Lokaler KI-Server ist nach 3 Minuten nicht bereit.")

    def beenden(self) -> None:
        if self.prozess and self.prozess.poll() is None:
            self.prozess.terminate()

    # --- Anfragen ---------------------------------------------------------------
    def _chat(self, text: str, json_modus: bool) -> str:
        self.starten()
        nutzlast = {
            "messages": [{"role": "system", "content": system_prompt()},
                         {"role": "user", "content": text}],
            "temperature": 0.1,
            "max_tokens": 2500,
        }
        if json_modus:
            # llama.cpp erzwingt damit gültiges JSON nach dem Schema
            nutzlast["response_format"] = {"type": "json_object", "schema": ANTWORT_SCHEMA}
        anfrage = urllib.request.Request(
            self.url + "/v1/chat/completions", data=json.dumps(nutzlast).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(anfrage, timeout=600) as r:
            antwort = json.load(r)
        return antwort["choices"][0]["message"]["content"]

    def analysieren(self, prompt: str) -> str:
        return self._chat(prompt, json_modus=True)

    def fragen(self, prompt: str) -> str:
        return self._chat(prompt, json_modus=False)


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

    def _anfrage(self, text: str, schema: dict | None) -> str:
        output_config = {"effort": self.cfg.get("effort", "low")}
        if schema:
            output_config["format"] = {"type": "json_schema", "schema": schema}
        antwort = self.client.beta.messages.create(
            model=self.cfg.get("modell", "claude-opus-5-5"),
            max_tokens=16000,
            system=system_prompt(),
            messages=[{"role": "user", "content": text}],
            output_config=output_config,
            # Falls ein Sicherheitsfilter ablehnt, übernimmt automatisch ein anderes Modell
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
        if antwort.stop_reason == "refusal":
            raise RuntimeError("Claude hat die Anfrage abgelehnt.")
        return "".join(b.text for b in antwort.content if b.type == "text")

    def analysieren(self, prompt: str) -> str:
        return self._anfrage(prompt, ANTWORT_SCHEMA)

    def fragen(self, prompt: str) -> str:
        return self._anfrage(prompt, None)


def ki_erzeugen(config: dict):
    if config.get("ki_backend") == "claude":
        return ClaudeKI(config["claude"])
    return LokaleKI(config["lokal"])
