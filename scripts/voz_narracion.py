#!/usr/bin/env python3
"""
Narración medida para videos dirigidos por la voz (Got Five! y siguientes).

1. Sintetiza cada frase del guion con Piper (voz neuronal libre, español de México).
2. Recorta silencios y MIDE cada frase.
3. Ajusta la velocidad de habla del modelo (length_scale, sin acelerar el audio después)
   hasta que la velocidad media quede entre ppm_min y ppm_max palabras por minuto.
4. Construye la línea de tiempo con pausas naturales (y de suspenso) entre frases.
5. Redondea la duración total hacia arriba a la decena (86 s → «menos de 90 segundos»),
   vuelve a grabar el gancho con ese número y repite hasta que todo cuadre.

Uso:  python scripts/voz_narracion.py src/games/gotfive/guion.json public/voz/gotfive
Escribe un WAV por frase y voz.json (lo lee el video para sincronizar escenas, gestos y efectos).
"""
import json
import math
import os
import re
import sys
import urllib.request
import wave
from pathlib import Path

import numpy as np

GUION = Path(sys.argv[1] if len(sys.argv) > 1 else "src/games/gotfive/guion.json")
SALIDA = Path(sys.argv[2] if len(sys.argv) > 2 else "public/voz/gotfive")
CACHE = Path(os.environ.get("PIPER_CACHE", Path.home() / ".cache" / "piper-voices"))
BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main/es"
NUMEROS = {60: "sesenta", 70: "setenta", 80: "ochenta", 90: "noventa", 100: "cien", 110: "ciento diez", 120: "ciento veinte", 130: "ciento treinta"}


def palabras(s: str) -> int:
    return len([w for w in s.split() if re.search(r"[\w\d]", w)])


def descargar(ruta: str):
    CACHE.mkdir(parents=True, exist_ok=True)
    nombre = ruta.split("/")[-1]
    onnx = CACHE / f"{nombre}.onnx"
    cfg = CACHE / f"{nombre}.onnx.json"
    try:
        for destino, url in [(onnx, f"{BASE}/{ruta}.onnx"), (cfg, f"{BASE}/{ruta}.onnx.json")]:
            if not destino.exists() or destino.stat().st_size == 0:
                print(f"Descargando {url}")
                urllib.request.urlretrieve(url, destino)
        return onnx
    except Exception as e:  # noqa: BLE001
        print(f"No se pudo descargar {ruta}: {e}")
        return None


def cargar_voz(candidatas):
    from piper import PiperVoice

    for c in ([os.environ["PIPER_VOZ"]] if os.environ.get("PIPER_VOZ") else []) + candidatas:
        modelo = descargar(c)
        if modelo:
            print(f"Voz: {c}")
            return PiperVoice.load(str(modelo)), c
    return None, None


def sintetizar(voice, texto: str, escala: float):
    """Devuelve (muestras float32, frecuencia)."""
    tmp = CACHE / "tmp.wav"
    with wave.open(str(tmp), "wb") as wf:
        try:
            from piper import SynthesisConfig  # piper-tts >= 1.3

            voice.synthesize_wav(texto, wf, syn_config=SynthesisConfig(length_scale=escala, noise_scale=0.72, noise_w_scale=0.9))
        except ImportError:
            voice.synthesize(texto, wf, length_scale=escala, noise_scale=0.72, noise_w=0.9)
    with wave.open(str(tmp), "rb") as wf:
        sr = wf.getframerate()
        x = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return x, sr


def recortar(x, sr, umbral=0.012, margen=0.03):
    """Quita el silencio inicial y final (deja 30 ms)."""
    env = np.convolve(np.abs(x), np.ones(int(0.01 * sr)) / int(0.01 * sr), mode="same")
    idx = np.where(env > umbral)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - int(margen * sr))
    b = min(len(x), idx[-1] + int(margen * sr))
    y = x[a:b].copy()
    f = int(0.008 * sr)
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    return y


def guardar(destino: Path, x, sr):
    # normalización suave de cada frase al mismo nivel (−3 dBFS de pico, RMS parecido)
    rms = np.sqrt(np.mean(x**2)) + 1e-9
    x = x * min(0.708 / (np.max(np.abs(x)) + 1e-9), 0.11 / rms)
    with wave.open(str(destino), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


def main():
    g = json.loads(GUION.read_text(encoding="utf-8"))
    voice, nombre = cargar_voz(g.get("voces", []))
    if not voice:
        print("No hay voz disponible: el video se renderizará solo con subtítulos.")
        sys.exit(1)
    clips = g["clips"]
    objetivo, pmin, pmax = g.get("ppm_objetivo", 143), g.get("ppm_min", 136), g.get("ppm_max", 149)
    anunciado = 90
    escala = float(os.environ.get("PIPER_LENGTH_SCALE", "1.0"))
    audios = {}

    def grabar_todo():
        for c in clips:
            x, sr = sintetizar(voice, c["tts"].replace("{N}", NUMEROS.get(anunciado, str(anunciado))), escala)
            audios[c["id"]] = (recortar(x, sr), sr)

    def medir():
        habla = sum(len(a) / sr for a, sr in audios.values())
        # pausas normales (las de suspenso > 1 s no cuentan para la velocidad)
        pausas = sum(min(c["pausa"], 1.0) for c in clips[1:])
        n = sum(palabras(c["texto"].replace("{N}", str(anunciado))) for c in clips)
        return n / ((habla + pausas) / 60), n / (habla / 60), habla

    # 1) velocidad natural dentro del rango
    for it in range(5):
        grabar_todo()
        ppm, ppm_habla, habla = medir()
        print(f"  pasada {it + 1}: length_scale={escala:.3f} → {ppm:.0f} ppm (con pausas) · {ppm_habla:.0f} ppm (solo habla)")
        if pmin <= ppm <= pmax:
            break
        escala = float(np.clip(escala * ppm / objetivo, 0.8, 1.35))

    def linea():
        t = g.get("inicio", 0.25)
        tiempos = {}
        for c in clips:
            t += c["pausa"]
            a, sr = audios[c["id"]]
            tiempos[c["id"]] = (t, len(a) / sr)
            t += len(a) / sr
        return tiempos, t + g.get("cola", 2.4)

    # 2) duración total → número anunciado en el gancho (se vuelve a grabar el gancho)
    for it in range(4):
        tiempos, total = linea()
        nuevo = math.ceil((total + 0.25) / 10) * 10
        print(f"  duración total {total:.2f} s → «en menos de {nuevo} segundos»")
        if nuevo == anunciado:
            break
        anunciado = nuevo
        c0 = clips[0]
        x, sr = sintetizar(voice, c0["tts"].replace("{N}", NUMEROS.get(anunciado, str(anunciado))), escala)
        audios[c0["id"]] = (recortar(x, sr), sr)

    tiempos, total = linea()
    SALIDA.mkdir(parents=True, exist_ok=True)
    rel = SALIDA.relative_to("public") if SALIDA.parts[0] == "public" else SALIDA
    ppm, ppm_habla, habla = medir()
    info = {"voz": nombre, "ppm": round(ppm, 1), "ppm_habla": round(ppm_habla, 1), "length_scale": round(escala, 3), "anunciado": anunciado, "total": round(total, 3), "clips": {}}
    for c in clips:
        a, sr = audios[c["id"]]
        guardar(SALIDA / f"{c['id']}.wav", a, sr)
        start, sec = tiempos[c["id"]]
        info["clips"][c["id"]] = {"file": f"{rel.as_posix()}/{c['id']}.wav", "start": round(start, 3), "seconds": round(sec, 3)}
        print(f"  {c['id']}  {start:6.2f}s  +{sec:4.2f}s  {c['texto'].replace('{N}', str(anunciado))}")
    (SALIDA / "voz.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Narración: {habla:.1f} s de habla · {ppm:.0f} ppm · video de {total:.2f} s · gancho «en menos de {anunciado} segundos»")
    if total >= anunciado:
        print("ERROR: la duración no coincide con el número anunciado")
        sys.exit(2)


if __name__ == "__main__":
    main()
