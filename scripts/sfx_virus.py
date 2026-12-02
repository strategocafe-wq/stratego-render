#!/usr/bin/env python3
"""
Efectos de sonido ORIGINALES para el video de Virus! (síntesis con numpy; uso comercial libre).
Reutiliza los de UNO/Got Five! (cartas, golpes, fanfarria) y añade infección, burbujas,
escudo, explosión cómica, rebote, destellos, robo e intercambio.

Uso:  python scripts/sfx_virus.py  → public/sfx/virus/*.wav
"""
import shutil
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import sfx_gotfive as G  # noqa: E402

OUT = Path("public/sfx/virus")
SR = G.SR
rng = np.random.default_rng(99)


def t_(d):
    return np.arange(int(d * SR)) / SR


def chirp(f0, f1, d, kind="sine"):
    tt = t_(d)
    f = f0 + (f1 - f0) * tt / d
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) if kind == "sine" else np.tanh(np.sin(ph) * 3)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for n in ["whoosh", "pop", "place", "slap", "swish", "deal", "shuffle", "sad", "win", "surprise", "thud", "stinger"]:
        shutil.copy(Path("public/sfx/uno") / f"{n}.wav", OUT / f"{n}.wav")
    shutil.copy(Path("public/sfx/gotfive/boxhit.wav"), OUT / "boxhit.wav")
    G.OUT = OUT

    # lluvia de cartas
    rain = np.zeros(int(1.6 * SR))
    for k in range(26):
        d = 0.09
        x = G.bandpass(rng.standard_normal(int(d * SR)), 1500, 8000) * np.exp(-t_(d) / 0.02)
        G.place(rain, x * rng.uniform(0.3, 0.9), rng.uniform(0, 1.4))
    G.save("rain", rain, 0.6)
    # infección: chapoteo viscoso + «bleh» que baja
    d = 0.8
    tt = t_(d)
    goo = G.onepole_lp(rng.standard_normal(len(tt)), 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * tt)) * np.exp(-tt / 0.3)
    bleh = np.tanh(np.sin(2 * np.pi * np.cumsum(260 - 150 * tt / d + 25 * np.sin(2 * np.pi * 22 * tt)) / SR) * 2.5) * G.env(len(tt), 0.02, 0.4, 0.3)
    G.save("infect", goo * 0.9 + G.onepole_lp(bleh, 1800) * 0.6, 0.75)
    # burbujas de curación
    bub = np.zeros(int(1.3 * SR))
    for k in range(16):
        f0 = rng.uniform(500, 1100)
        G.place(bub, chirp(f0, f0 * 2.2, 0.07) * G.env(int(0.07 * SR), 0.003, 0.03), k * 0.07 + rng.uniform(0, 0.03))
    for i, f in enumerate([1046.5, 1318.5, 1568.0]):
        G.place(bub, G.bell(f, 0.6, 0.3, 0.5) * 0.4, 0.5 + i * 0.08)
    G.save("bubbles", bub, 0.6)
    # vacuna: «ding» limpio
    G.save("chime", G.bell(1318.5, 0.9, 0.45, 0.7) + G.bell(1975.5, 0.9, 0.35, 0.5) * 0.5, 0.55)
    # escudo: barrido + acorde brillante
    d = 1.4
    sh = np.zeros(int(d * SR))
    sw = rng.standard_normal(int(0.5 * SR))
    G.place(sh, G.sweep_lp(sw, 400, 6000) * np.sin(np.linspace(0, np.pi, len(sw))) * 0.5, 0)
    for i, f in enumerate([523.25, 659.25, 783.99, 1046.5, 1318.5]):
        G.place(sh, G.bell(f, 1.0, 0.5, 0.6) * 0.35, 0.3 + i * 0.04)
    G.save("shield", sh, 0.7)
    # rebote cómico
    d = 0.5
    tt = t_(d)
    G.save("boing", np.sin(2 * np.pi * np.cumsum(180 + 420 * np.abs(np.sin(tt * 18)) * np.exp(-tt * 4)) / SR) * G.env(len(tt), 0.005, 0.25), 0.6)
    # explosión cómica pequeña
    d = 1.0
    tt = t_(d)
    boom = np.sin(2 * np.pi * (110 * np.exp(-tt * 7) + 40) * tt) * np.exp(-tt / 0.3)
    boom += G.onepole_lp(rng.standard_normal(len(tt)), 2500) * np.exp(-tt / 0.18) * 1.4
    boom += chirp(1400, 300, d) * np.exp(-tt / 0.25) * 0.2
    G.save("boom", boom, 0.9)
    # destellos (comodín multicolor)
    sp = np.zeros(int(1.0 * SR))
    for i, f in enumerate([1568, 2093, 2637, 3136, 2637, 3520]):
        G.place(sp, G.bell(f, 0.5, 0.18, 0.5) * 0.5, i * 0.06)
    G.save("sparkle", sp, 0.5)
    # robo: zip sigiloso
    d = 0.45
    G.save("steal", chirp(300, 1800, d, "square") * G.env(int(d * SR), 0.01, 0.2) * 0.4 + G.place(np.zeros(int(d * SR)), G.bell(880, 0.3, 0.12), 0.3), 0.5)
    # intercambio de cuerpos: doble barrido
    d = 1.0
    sw2 = np.zeros(int(d * SR))
    for k, (f0, f1) in enumerate([(300, 1200), (1200, 300)]):
        G.place(sw2, chirp(f0, f1, 0.45) * G.env(int(0.45 * SR), 0.02, 0.3) * 0.4, k * 0.35)
    nz = rng.standard_normal(int(0.8 * SR))
    G.place(sw2, G.sweep_lp(nz, 6000, 500) * np.sin(np.linspace(0, np.pi, len(nz))) * 0.4, 0.05)
    G.save("swap", sw2, 0.6)
    print(f"Efectos de Virus! en {OUT}/")


if __name__ == "__main__":
    main()
