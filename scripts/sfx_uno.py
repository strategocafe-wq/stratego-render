#!/usr/bin/env python3
"""
Efectos de sonido ORIGINALES para el video de UNO (síntesis con numpy; uso comercial libre).
Reutiliza las herramientas de scripts/sfx_gotfive.py y añade sonidos de cartas y de comedia.

Uso:  python scripts/sfx_uno.py  → public/sfx/uno/*.wav
"""
import shutil
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import sfx_gotfive as G  # noqa: E402

OUT = Path("public/sfx/uno")
TMP = Path("out/sfx-base")
rng = np.random.default_rng(77)
SR = G.SR


def t_(d):
    return np.arange(int(d * SR)) / SR


def paper(d, lo, hi, tau):
    return G.bandpass(rng.standard_normal(int(d * SR)), lo, hi) * np.exp(-t_(d) / tau)


def slap(body=1.0):
    d = 0.22
    x = paper(d, 900, 7000, 0.012) * 1.2 + paper(d, 300, 2000, 0.04) * 0.5
    x += np.sin(2 * np.pi * 110 * t_(d)) * np.exp(-t_(d) / 0.035) * 0.9 * body
    return x


def main():
    # 1) base compartida (los efectos de Got Five! que también sirven aquí)
    G.OUT = TMP
    G.build()
    OUT.mkdir(parents=True, exist_ok=True)
    for src, dst in [("suspense", "suspense"), ("celebrate", "win"), ("stinger", "stinger"), ("error", "sad"), ("marker", "scribble"), ("pop", "pop"), ("whoosh", "whoosh"), ("tick", "tick")]:
        shutil.copy(TMP / f"{src}.wav", OUT / f"{dst}.wav")
    G.OUT = OUT

    # 2) cartas
    G.save("slap", slap(), 0.85)
    G.save("place", slap(0.4) * 0.6, 0.6)
    d = 0.12
    G.save("deal", paper(d, 2500, 9000, 0.006) + G.sweep_lp(rng.standard_normal(int(d * SR)), 7000, 1500) * np.sin(np.linspace(0, np.pi, int(d * SR))) * 0.3, 0.55)
    sw = rng.standard_normal(int(0.22 * SR))
    G.save("swish", G.sweep_lp(sw, 1500, 7000) * np.sin(np.linspace(0, np.pi, len(sw))) ** 2, 0.45)
    # barajar (riffle + puente)
    sh = np.zeros(int(1.5 * SR))
    at = 0.0
    k = 0
    while at < 0.95:
        G.place(sh, paper(0.03, 2000, 9000, 0.004) * (0.5 + 0.5 * rng.random()), at)
        at += 0.035 - 0.02 * (at / 0.95)
        k += 1
    br = G.bandpass(rng.standard_normal(int(0.45 * SR)), 1500, 8000) * np.linspace(1, 0, int(0.45 * SR)) ** 2
    G.place(sh, br * 0.8, 1.0)
    G.save("shuffle", sh, 0.75)
    th = np.zeros(int(0.35 * SR))
    G.place(th, slap(1.6), 0)
    G.place(th, paper(0.3, 200, 1200, 0.08) * 0.6, 0.01)
    G.save("thud", th, 0.8)

    # 3) comedia y alarmas
    d = 0.9
    siren = np.zeros(int(d * SR))
    for i in range(4):
        f = 880 if i % 2 == 0 else 660
        seg = np.tanh(np.sin(2 * np.pi * f * t_(0.2)) * 3) * G.env(int(0.2 * SR), 0.005, 0.5, 0.9)
        G.place(siren, seg, i * 0.22)
    G.save("alarm", G.onepole_lp(siren, 3500), 0.6)
    d = 0.45
    bz = (G.tone(140, d, "saw") + G.tone(149, d, "saw")) * G.env(int(d * SR), 0.005, 0.3, 0.8)
    G.save("error", G.onepole_lp(bz, 2200), 0.65)
    # congelar: cinta que se frena
    d = 0.55
    tt = t_(d)
    f = 520 * (1 - tt / d) ** 2 + 40
    tape = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6 + G.onepole_lp(rng.standard_normal(len(tt)), 2000) * 0.3 * (1 - tt / d)
    G.save("freeze", tape * (1 - tt / d) ** 0.5, 0.75)
    # sello
    st = np.zeros(int(0.5 * SR))
    G.place(st, np.sin(2 * np.pi * (90 * np.exp(-t_(0.4) * 9) + 45) * t_(0.4)) * np.exp(-t_(0.4) / 0.1), 0)
    G.place(st, slap(1.2) * 0.8, 0.0)
    G.save("stamp", st, 0.9)
    # caída con silbido descendente
    d = 0.9
    tt = t_(d)
    G.save("fall", np.sin(2 * np.pi * np.cumsum(1800 - 1300 * tt / d) / SR) * G.env(len(tt), 0.02, 0.6, 0.8) * 0.5, 0.45)
    # cascabeles navideños
    bells = np.zeros(int(1.4 * SR))
    for shake in range(5):
        for j in range(9):
            G.place(bells, G.bell(rng.uniform(3200, 5200), 0.25, 0.06, 0.4) * rng.uniform(0.3, 0.8), shake * 0.25 + rng.uniform(0, 0.06))
    G.save("bells", bells, 0.55)
    # matasuegras (fiesta) y desinflado
    d = 0.6
    tt = t_(d)
    horn = np.tanh(np.sin(2 * np.pi * np.cumsum(420 + 140 * np.minimum(1, tt * 8)) / SR) * 2.5) * G.env(len(tt), 0.02, 0.5, 0.8)
    G.save("partyhorn", G.onepole_lp(horn, 3000), 0.5)
    d = 1.0
    tt = t_(d)
    defl = np.tanh(np.sin(2 * np.pi * np.cumsum(500 - 380 * tt / d + 30 * np.sin(2 * np.pi * 18 * tt)) / SR) * 2) * (1 - tt / d)
    G.save("deflate", G.onepole_lp(defl, 2500), 0.5)
    # lupa: destello
    mg = np.zeros(int(0.8 * SR))
    for i, fr in enumerate([1568, 2093, 2637, 3136]):
        G.place(mg, G.bell(fr, 0.5, 0.2, 0.5), i * 0.05)
    G.save("magnify", mg, 0.45)
    # redoble
    d = 1.8
    roll = np.zeros(int(d * SR))
    at = 0.0
    while at < d - 0.05:
        G.place(roll, paper(0.06, 900, 6000, 0.012) * (0.25 + 0.75 * at / d), at)
        at += 0.05
    G.save("drumroll", roll, 0.65)
    # sorpresa: golpe orquestal
    d = 1.0
    tt = t_(d)
    hit = sum(G.onepole_lp(G.tone(fq, d, "saw"), 2500) for fq in (130.8, 196, 261.6, 311.1)) * G.env(len(tt), 0.01, 0.35, 0.0) * 0.4
    hit += np.sin(2 * np.pi * (70 * np.exp(-tt * 6) + 40) * tt) * np.exp(-tt / 0.25)
    G.save("surprise", hit, 0.8)
    # frenazo
    d = 0.7
    tt = t_(d)
    br = np.sin(2 * np.pi * (2400 + 200 * np.sin(2 * np.pi * 30 * tt)) * tt) * 0.4 + G.bandpass(rng.standard_normal(len(tt)), 1500, 6000) * 0.5
    G.save("brake", br * G.env(len(tt), 0.01, 0.4, 0.5), 0.55)
    # rebobinar
    rw = np.zeros(int(0.8 * SR))
    for i in range(10):
        dd = 0.06
        ch = np.sin(2 * np.pi * np.cumsum(3000 - 1500 * t_(dd) / dd) / SR) * G.env(int(dd * SR), 0.003, 0.03)
        G.place(rw, ch * 0.5, i * 0.07)
    G.place(rw, G.sweep_lp(rng.standard_normal(int(0.8 * SR)), 6000, 1500) * 0.15, 0)
    G.save("rewind", rw, 0.55)
    # salto de turno: «zip» ascendente
    d = 0.3
    tt = t_(d)
    G.save("skip", np.sin(2 * np.pi * np.cumsum(500 + 2500 * tt / d) / SR) * G.env(len(tt), 0.005, 0.15) * 0.6, 0.5)
    shutil.rmtree(TMP, ignore_errors=True)
    print(f"Efectos de UNO en {OUT}/")


if __name__ == "__main__":
    main()
