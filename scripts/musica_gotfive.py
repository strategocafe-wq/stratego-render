#!/usr/bin/env python3
"""
Música instrumental ORIGINAL + ambiente de cafetería para «Aprende a jugar Got Five!».
Compuesta por código (numpy): marimba y pizzicato juguetones, bajo, batería suave y un
pad de misterio. Sigue la estructura de la narración y se agacha (ducking) bajo la voz
para no competir nunca con ella.

Uso:  python scripts/musica_gotfive.py src/games/gotfive/guion.json public/voz/gotfive
Lee public/voz/gotfive/voz.json (si no existe, estima los tiempos) y escribe musica.wav.
"""
import json
import math
import re
import sys
import wave
from pathlib import Path

import numpy as np

SR = 44100
GUION = Path(sys.argv[1] if len(sys.argv) > 1 else "src/games/gotfive/guion.json")
CARPETA = Path(sys.argv[2] if len(sys.argv) > 2 else "public/voz/gotfive")
rng = np.random.default_rng(7)


def palabras(s):
    return len([w for w in s.split() if re.search(r"[\w\d]", w)])


def tiempos():
    g = json.loads(GUION.read_text(encoding="utf-8"))
    vj = CARPETA / "voz.json"
    if vj.exists():
        v = json.loads(vj.read_text(encoding="utf-8"))
        clips = {k: (c["start"], c["start"] + c["seconds"]) for k, c in v["clips"].items()}
        return g, clips, v["total"]
    # estimación (mismas reglas que timeline.ts)
    pps = g["ppm_objetivo"] / 60
    t = g["inicio"]
    clips = {}
    for c in g["clips"]:
        t += c["pausa"]
        d = palabras(c["tts"].replace("{N}", "noventa")) / pps * 0.86 + 0.1
        clips[c["id"]] = (t, t + d)
        t += d
    return g, clips, t + g["cola"]


def midi(n):
    return 440 * 2 ** ((n - 69) / 12)


def adsr(n, a=0.005, d=0.3, s=0.0, r=0.05):
    t = np.arange(n) / SR
    e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / d))
    rel = int(r * SR)
    if rel and n > rel:
        e[-rel:] *= np.linspace(1, 0, rel)
    return e


def marimba(f, d=0.45):
    n = int(d * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.28) + 0.35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / 0.05) + 0.15 * np.sin(2 * np.pi * f * 10 * t) * np.exp(-t / 0.01)
    return x * np.minimum(1, t / 0.002)


def pizz(f, d=0.3):
    n = int(d * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * k * t) * (0.6 / k) * np.exp(-t * (6 + 3 * k)) for k in range(1, 6))
    return x * np.minimum(1, t / 0.003)


def bass(f, d=0.5):
    n = int(d * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.1)
    return x * adsr(n, 0.008, 0.35, 0.25, 0.06)


def pad(freqs, d):
    n = int(d * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for det in (-0.004, 0.0, 0.0045):
            ph = 2 * np.pi * f * (1 + det) * t
            x += (2 * ((ph / (2 * np.pi)) % 1) - 1) * 0.12
    # paso bajo suave por FFT
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(X / (1 + (fr / 1100) ** 2), n)
    att = int(min(0.6, d / 3) * SR)
    e = np.ones(n)
    e[:att] = np.linspace(0, 1, att)
    e[-att:] = np.linspace(1, 0, att)
    return x * e


def kick():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * (45 + 80 * np.exp(-t * 30)) * t) * np.exp(-t / 0.12)


def snap():
    n = int(0.15 * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(X * np.exp(-((fr - 1800) / 900) ** 2), n)
    return x / (np.max(np.abs(x)) + 1e-9) * np.exp(-t / 0.035)


def hat():
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = np.diff(np.concatenate([[0], x]))
    return x / 3 * np.exp(-t / 0.012)


def add(buf, x, at, g=1.0):
    i = int(at * SR)
    if i >= len(buf) or i + len(x) <= 0:
        return
    j = min(len(buf), i + len(x))
    buf[max(0, i) : j] += g * x[max(0, -i) : j - i]


def main():
    g, clips, total = tiempos()
    n = int((total + 0.5) * SR)
    mus = np.zeros(n)
    BPM = 104
    beat = 60 / BPM
    bar = beat * 4

    def C(i, k=0.0):
        return clips[i][0] + k

    def E(i, k=0.0):
        return clips[i][1] + k

    # Secciones (dependen de la narración)
    secciones = [
        ("gancho", 0.0, C("c02", -0.4), "full"),
        ("misterio", C("c02", -0.4), C("c05", -0.4), "mystery"),
        ("juego", C("c05", -0.4), C("c17", -0.2), "groove"),
        ("tension", C("c17", -0.2), C("c19", -0.05), "tension"),
        ("victoria", C("c19", -0.05), C("c20", -0.3), "win"),
        ("fallo", C("c20", -0.3), E("c21", 0.4), "fail"),
        ("cierre", E("c21", 0.4), total, "full"),
    ]
    # progresiones (la menor con color misterioso, y mayor para la victoria)
    prog_menor = [(57, [57, 60, 64]), (53, [53, 57, 60]), (50, [50, 53, 57]), (52, [52, 56, 59])]  # Am F Dm E
    prog_mayor = [(48, [48, 52, 55]), (55, [55, 59, 62]), (57, [57, 60, 64]), (53, [53, 57, 60])]  # C G Am F
    motivo = [0, 3, 7, 10, 12, 10, 7, 3]  # arpegio de marimba (relativo a la raíz +12)

    for nombre, t0, t1, modo in secciones:
        if t1 <= t0:
            continue
        progresion = prog_mayor if modo in ("win",) else prog_menor
        t = t0
        compas = 0
        while t < t1 - 0.05:
            raiz, acorde = progresion[compas % 4]
            dur = min(bar, t1 - t)
            if modo != "fail":
                add(mus, pad([midi(m) for m in acorde], dur + 0.3), t, 0.35 if modo in ("mystery", "tension") else 0.22)
            for b in range(4):
                tb = t + b * beat
                if tb >= t1:
                    break
                if modo in ("full", "groove", "win"):
                    add(mus, kick(), tb, 0.55 if b in (0, 2) else 0.0)
                    if b in (1, 3):
                        add(mus, snap(), tb, 0.22)
                    for h in range(2):
                        add(mus, hat(), tb + h * beat / 2, 0.12 if h else 0.07)
                    add(mus, bass(midi(raiz - 12), beat * 0.9), tb, 0.35 if b in (0, 2) else 0.22)
                elif modo == "mystery":
                    if b == 0:
                        add(mus, kick(), tb, 0.35)
                    add(mus, hat(), tb + beat / 2, 0.06)
                    if b in (0, 2):
                        add(mus, bass(midi(raiz - 12), beat * 1.6), tb, 0.22)
                elif modo == "tension":
                    add(mus, hat(), tb, 0.08)
                    add(mus, hat(), tb + beat / 2, 0.05)
                # marimba / pizzicato
                for s in range(2):
                    ts = tb + s * beat / 2
                    if ts >= t1:
                        break
                    paso = motivo[(b * 2 + s + compas * 3) % len(motivo)]
                    if modo in ("full", "groove", "win"):
                        add(mus, marimba(midi(raiz + 12 + paso)), ts, 0.2)
                    elif modo == "mystery" and s == 0:
                        add(mus, pizz(midi(raiz + 12 + paso)), ts, 0.22)
                    elif modo == "tension" and (b + s) % 2 == 0:
                        add(mus, pizz(midi(raiz + 24 + paso)), ts, 0.12)
            if modo == "fail":
                # trombón triste lo hace el efecto; aquí solo un pad grave
                add(mus, pad([midi(45), midi(52)], dur + 0.3), t, 0.25)
            t += bar
            compas += 1

    # acorde final
    add(mus, pad([midi(m) for m in (48, 55, 60, 64, 67)], 2.2), max(0, total - 2.2), 0.4)
    add(mus, kick(), max(0, total - 2.2), 0.6)

    # ducking bajo la voz (ataque 80 ms, relajación 350 ms)
    voz = np.zeros(n)
    for a, b in clips.values():
        voz[int(a * SR) : int(b * SR)] = 1
    k = int(0.35 * SR)
    smooth = np.convolve(voz, np.ones(k) / k, mode="same")
    gan = 1 - 0.58 * np.clip(smooth * 1.6, 0, 1)
    mus *= gan
    mus *= 0.16 / (np.max(np.abs(mus)) + 1e-9)  # música discreta (≈ −16 dBFS de pico)

    # ambiente de cafetería: murmullo + rumor + tazas
    am = rng.standard_normal(n)
    X = np.fft.rfft(am)
    fr = np.fft.rfftfreq(n, 1 / SR)
    murmullo = np.fft.irfft(X * np.exp(-((fr - 550) / 380) ** 2), n)
    murmullo *= 0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * np.arange(n) / SR) * np.sin(2 * np.pi * 0.071 * np.arange(n) / SR + 1)
    rumor = np.fft.irfft(X * (1 / (1 + (fr / 180) ** 2)), n)
    am = murmullo / (np.max(np.abs(murmullo)) + 1e-9) * 0.018 + rumor / (np.max(np.abs(rumor)) + 1e-9) * 0.012
    t = 1.2
    while t < total - 1:
        d = 0.5
        tt = np.arange(int(d * SR)) / SR
        f0 = rng.uniform(2200, 3800)
        taza = sum(np.sin(2 * np.pi * f0 * r * tt) * np.exp(-tt / (0.12 / r)) for r in (1, 1.52, 2.31)) * 0.008
        add(am, taza, t)
        t += rng.uniform(2.5, 6.0)

    mezcla = mus + am
    # estéreo con leve ensanchado
    L = mezcla + 0.02 * np.roll(mezcla, 220)
    R = mezcla + 0.02 * np.roll(mezcla, 330)
    st = np.stack([L, R], axis=1)
    fade = int(0.4 * SR)
    st[-fade:] *= np.linspace(1, 0, fade)[:, None]
    CARPETA.mkdir(parents=True, exist_ok=True)
    with wave.open(str(CARPETA / "musica.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())
    print(f"Música + ambiente: {total:.1f} s → {CARPETA / 'musica.wav'}")


if __name__ == "__main__":
    main()
