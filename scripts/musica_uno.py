#!/usr/bin/env python3
"""
Música instrumental ORIGINAL (alegre y divertida) para el video de UNO, compuesta por código.
Sigue la narración: se agacha bajo la voz (ducking) y se CORTA en los silencios dramáticos
antes de los remates y en el congelado del gancho.

Uso:  python scripts/musica_uno.py src/games/uno/guion.json public/narracion/uno public/voz/uno
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import musica_gotfive as M  # noqa: E402

SR = M.SR
GUION = Path(sys.argv[1] if len(sys.argv) > 1 else "src/games/uno/guion.json")
NARR = Path(sys.argv[2] if len(sys.argv) > 2 else "public/narracion/uno")
OUT = Path(sys.argv[3] if len(sys.argv) > 3 else "public/voz/uno")
# Remates: la música se calla justo antes (silencio dramático)
REMATES = ["c03", "c12", "c14", "c19", "c26", "c29"]


def main():
    v = json.loads((NARR / "voz.json").read_text(encoding="utf-8"))
    clips = {k: (c["start"], c["start"] + c["seconds"]) for k, c in v["clips"].items()}
    total = v["total"]
    n = int((total + 0.5) * SR)
    mus = np.zeros(n)
    bpm = 116
    beat = 60 / bpm
    bar = beat * 4
    prog = [(48, [48, 52, 55]), (45, [45, 48, 52]), (53, [53, 57, 60]), (55, [55, 59, 62])]  # C Am F G
    motivo = [0, 4, 7, 12, 7, 4, 9, 7]
    fin = clips["c32"][0] - 0.3
    t = 0.0
    compas = 0
    while t < fin:
        raiz, acorde = prog[compas % 4]
        M.add(mus, M.pad([M.midi(m + 12) for m in acorde], bar + 0.2), t, 0.12)
        for b in range(4):
            tb = t + b * beat
            M.add(mus, M.kick(), tb, 0.5 if b in (0, 2) else 0.0)
            if b in (1, 3):
                M.add(mus, M.snap(), tb, 0.25)
            for h in range(2):
                M.add(mus, M.hat(), tb + h * beat / 2, 0.11 if h else 0.06)
            M.add(mus, M.bass(M.midi(raiz - 12), beat * 0.8), tb, 0.33)
            M.add(mus, M.bass(M.midi(raiz - 12 + 7), beat * 0.4), tb + beat / 2, 0.15)
            for s in range(2):
                paso = motivo[(b * 2 + s + compas * 2) % len(motivo)]
                M.add(mus, M.marimba(M.midi(raiz + 12 + paso)), tb + s * beat / 2, 0.17)
            if compas % 2 and b == 3:
                M.add(mus, M.pizz(M.midi(raiz + 24 + 7)), tb + beat * 0.75, 0.12)
        t += bar
        compas += 1
    # final: acorde brillante bajo la tarjeta de cierre
    M.add(mus, M.pad([M.midi(m) for m in (48, 55, 60, 64, 67)], total - fin), fin, 0.28)
    for i, m in enumerate([60, 64, 67, 72]):
        M.add(mus, M.marimba(M.midi(m + 12), 0.8), fin + i * 0.12, 0.25)

    # ducking bajo la voz
    voz = np.zeros(n)
    for a, b in clips.values():
        voz[int(a * SR) : int(b * SR)] = 1
    k = int(0.3 * SR)
    sm = np.convolve(voz, np.ones(k) / k, mode="same")
    gan = 1 - 0.62 * np.clip(sm * 1.6, 0, 1)
    # cortes: congelado del gancho y silencios antes de cada remate
    corte = np.ones(n)
    def cortar(a, b):
        i, j = int(max(0, a) * SR), int(min(total, b) * SR)
        corte[i:j] = 0
    cortar(clips["c02"][1] + 0.05, clips["c04"][0] - 0.4)
    for c in REMATES:
        a = clips[c][0]
        cortar(a - 0.45, a + 0.35 if c != "c14" else clips[c][1] + 0.2)
    fk = int(0.06 * SR)
    corte = np.convolve(corte, np.ones(fk) / fk, mode="same")
    mus *= gan * corte
    mus *= 0.15 / (np.max(np.abs(mus)) + 1e-9)
    st = np.stack([mus + 0.02 * np.roll(mus, 200), mus + 0.02 * np.roll(mus, 310)], axis=1)
    fade = int(0.5 * SR)
    st[-fade:] *= np.linspace(1, 0, fade)[:, None]
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / "musica.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())
    print(f"Música: {total:.1f} s → {OUT / 'musica.wav'}")


if __name__ == "__main__":
    main()
