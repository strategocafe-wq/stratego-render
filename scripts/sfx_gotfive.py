#!/usr/bin/env python3
"""
Efectos de sonido ORIGINALES para «Aprende a jugar Got Five!» (síntesis con numpy, sin
muestras de terceros: se pueden publicar comercialmente).

Uso:  python scripts/sfx_gotfive.py  → public/sfx/gotfive/*.wav (44,1 kHz, mono, 16 bits)
"""
import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path("public/sfx/gotfive")
rng = np.random.default_rng(2026)


def t_(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.002, d=0.1, sustain=0.0, curve=1.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * (sustain + (1 - sustain) * np.exp(-np.maximum(0, t - a) / max(d, 1e-4)) ** curve)
    return e


def noise(d):
    return rng.standard_normal(int(d * SR))


def onepole_lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def bandpass(x, lo, hi):
    """Filtro paso banda por FFT (suave)."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + ((f / hi) ** 4)) * (1 - 1 / (1 + ((f / max(lo, 1)) ** 4)))
    return np.fft.irfft(X * m, n)


def sweep_lp(x, f0, f1):
    """Paso bajo con corte que se mueve de f0 a f1 (por bloques)."""
    y = np.zeros_like(x)
    blk = 512
    acc = 0.0
    for s in range(0, len(x), blk):
        fc = f0 + (f1 - f0) * s / max(1, len(x))
        a = np.exp(-2 * np.pi * fc / SR)
        for i in range(s, min(len(x), s + blk)):
            acc = (1 - a) * x[i] + a * acc
            y[i] = acc
    return y


def tone(freq, d, kind="sine", phase=0.0):
    t = t_(d)
    if callable(freq):
        ph = 2 * np.pi * np.cumsum(freq(t)) / SR + phase
    else:
        ph = 2 * np.pi * freq * t + phase
    if kind == "sine":
        return np.sin(ph)
    if kind == "square":
        return np.tanh(np.sin(ph) * 4)
    if kind == "saw":
        return 2 * ((ph / (2 * np.pi)) % 1) - 1
    if kind == "tri":
        return 2 * np.abs(2 * ((ph / (2 * np.pi)) % 1) - 1) - 1
    raise ValueError(kind)


def bell(freq, d, decay=0.5, bright=1.0):
    t = t_(d)
    out = np.zeros_like(t)
    for ratio, amp, dk in [(1, 1, 1), (2.0, 0.5 * bright, 0.6), (2.76, 0.35 * bright, 0.45), (5.4, 0.18 * bright, 0.25), (8.93, 0.08 * bright, 0.15)]:
        out += amp * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t / (decay * dk))
    return out * np.minimum(1, t / 0.002)


def place(buf, x, at):
    i = int(at * SR)
    j = min(len(buf), i + len(x))
    if j > i:
        buf[i:j] += x[: j - i]
    return buf


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def save(name, x, peak=0.9):
    OUT.mkdir(parents=True, exist_ok=True)
    x = norm(x, peak)
    fade = min(len(x), int(0.01 * SR))
    x[-fade:] *= np.linspace(1, 0, fade)
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


# ------------------------------------------------------------------------------ piezas sobre madera
def tap(seed=0, d=0.18, body=1.0):
    r = np.random.default_rng(seed)
    t = t_(d)
    click = bandpass(r.standard_normal(len(t)), 1800, 6000) * np.exp(-t / 0.003)
    modes = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / dk) * a for f, a, dk in [(820 + seed * 37, 0.6, 0.03), (1730 + seed * 53, 0.4, 0.02), (2950 + seed * 21, 0.25, 0.012)])
    thump = np.sin(2 * np.pi * (140 + 20 * seed) * t) * np.exp(-t / 0.025) * body
    return click * 0.9 + modes * 0.5 + thump * 0.8


def slide(d=0.42, seed=1):
    r = np.random.default_rng(seed)
    n = int(d * SR)
    x = bandpass(r.standard_normal(n), 500, 3500)
    grain = 0.6 + 0.4 * np.abs(np.sin(np.arange(n) / SR * 2 * np.pi * 70 + r.standard_normal(n) * 0.3))
    e = np.sin(np.linspace(0, np.pi, n)) ** 0.8
    return x * grain * e


def build():
    save("tap1", tap(1), 0.8)
    save("tap2", tap(2, body=1.2), 0.8)
    save("tap3", tap(3, body=0.8), 0.8)
    # encajar en el soporte: clic seco + golpe hueco
    s = np.zeros(int(0.25 * SR))
    place(s, tap(5, 0.12, 0.6), 0)
    place(s, tap(7, 0.2, 1.4) * 0.8, 0.016)
    save("snap", s, 0.85)
    save("slide", slide(), 0.6)
    # mezclar fichas: muchos golpecitos + roce
    sh = np.zeros(int(1.6 * SR))
    place(sh, slide(1.5, 4) * 0.5, 0.02)
    for k in range(48):
        at = rng.uniform(0, 1.45)
        place(sh, tap(int(rng.integers(0, 40)), 0.12, rng.uniform(0.3, 1.0)) * rng.uniform(0.25, 0.8), at)
    save("shuffle", sh, 0.75)
    # voltear: soplido corto + golpe
    fl = np.zeros(int(0.35 * SR))
    sw = noise(0.14)
    sw = sweep_lp(sw, 6000, 900) * np.sin(np.linspace(0, np.pi, len(sw)))
    place(fl, sw * 0.5, 0)
    place(fl, tap(9, 0.16), 0.13)
    save("flip", fl, 0.75)
    # rotulador de borrado en seco: 3 trazos con chirrido
    mk = np.zeros(int(0.62 * SR))
    for k, (at, d) in enumerate([(0.0, 0.13), (0.18, 0.15), (0.38, 0.17)]):
        n = int(d * SR)
        tt = np.arange(n) / SR
        scratch = bandpass(rng.standard_normal(n), 1800, 7000) * (0.7 + 0.3 * np.sin(2 * np.pi * 45 * tt))
        squeak = np.sin(2 * np.pi * (2100 + 300 * k + 120 * np.sin(2 * np.pi * 9 * tt)) * tt) * 0.25
        e = np.sin(np.linspace(0, np.pi, n)) ** 0.6
        place(mk, (scratch + squeak) * e, at)
    save("marker", mk, 0.6)
    save("tick", tap(11, 0.08, 0.2) + np.sin(2 * np.pi * 2400 * t_(0.08)) * np.exp(-t_(0.08) / 0.008) * 0.5, 0.6)

    # ------------------------------------------------------------------------ interfaz y pistas
    d = 0.2
    save("blip", (tone(lambda t: 660 + 900 * t, d) + 0.3 * tone(lambda t: 1320 + 1800 * t, d)) * env(int(d * SR), 0.004, 0.06), 0.55)
    save("blip2", (tone(lambda t: 990 - 700 * t, d) + 0.3 * tone(lambda t: 1980 - 1400 * t, d)) * env(int(d * SR), 0.004, 0.06), 0.5)
    d = 0.18
    save("pop", tone(lambda t: 280 + 4000 * t, d) * env(int(d * SR), 0.002, 0.04) + bandpass(noise(d), 800, 5000) * np.exp(-t_(d) / 0.01) * 0.3, 0.7)
    wh = noise(0.55)
    wh = sweep_lp(wh, 300, 4500) * np.sin(np.linspace(0, np.pi, len(wh))) ** 1.5
    save("whoosh", wh, 0.5)
    # aparece la pista: dos campanitas
    cl = np.zeros(int(0.9 * SR))
    place(cl, bell(659.3, 0.8, 0.4), 0)
    place(cl, bell(987.8, 0.8, 0.45), 0.09)
    save("clue", cl, 0.6)
    # revelar número: brillo ascendente
    rv = np.zeros(int(1.0 * SR))
    for i, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
        place(rv, bell(f, 0.7, 0.35, 0.7), i * 0.055)
    save("reveal", rv, 0.55)
    # signos de interrogación: «boing» juguetón
    d = 0.6
    q = tone(lambda t: 220 + 500 * (1 - np.exp(-t * 6)) + 25 * np.sin(2 * np.pi * 14 * t), d, "tri") * env(int(d * SR), 0.01, 0.25)
    save("question", onepole_lp(q, 3000), 0.55)
    # deducción correcta: arpegio mayor
    cf = np.zeros(int(1.2 * SR))
    for i, f in enumerate([523.25, 659.25, 783.99, 1046.5]):
        place(cf, bell(f, 1.0, 0.45), i * 0.07)
    save("confirm", cf, 0.6)
    yes = np.zeros(int(0.9 * SR))
    place(yes, bell(880, 0.7, 0.35), 0)
    place(yes, bell(1318.5, 0.8, 0.4), 0.1)
    save("yes", yes, 0.6)
    d = 0.5
    no = np.zeros(int(d * SR))
    for i, f in enumerate([392, 293.7]):
        dd = 0.22
        place(no, onepole_lp(tone(f, dd, "square"), 1200) * env(int(dd * SR), 0.005, 0.08), i * 0.15)
    save("no", no, 0.55)
    save("ding", bell(1760, 1.0, 0.55, 0.8), 0.55)
    # caja que aterriza: golpe grave de cartón
    d = 0.6
    tt = t_(d)
    bx = np.sin(2 * np.pi * (90 * np.exp(-tt * 6) + 45) * tt) * np.exp(-tt / 0.12)
    bx += onepole_lp(noise(d), 1400) * np.exp(-tt / 0.05) * 2.5
    for k in range(6):
        place(bx, tap(20 + k, 0.1, 0.4) * 0.15, 0.03 + k * 0.018)
    save("boxhit", bx, 0.9)

    # ------------------------------------------------------------------------ suspenso y final
    d = 2.6
    tt = t_(d)
    riser = onepole_lp(noise(d), 2500) * (tt / d) ** 2 * 0.6
    riser += np.sin(2 * np.pi * (180 + 500 * (tt / d) ** 2) * tt) * (tt / d) * 0.25
    roll = np.zeros_like(tt)
    at = 0.0
    while at < d - 0.05:
        place(roll, bandpass(noise(0.05), 900, 6000) * np.exp(-t_(0.05) / 0.012) * (0.3 + 0.7 * at / d), at)
        at += 0.11 - 0.07 * (at / d)
    save("suspense", riser + roll, 0.7)
    # ¡Got Five!: impacto con brillo
    d = 1.4
    tt = t_(d)
    hit = np.sin(2 * np.pi * (110 * np.exp(-tt * 8) + 42) * tt) * np.exp(-tt / 0.35)
    hit += bandpass(noise(d), 2500, 12000) * np.exp(-tt / 0.25) * 0.6
    for i, f in enumerate([523.25, 659.25, 783.99]):
        hit += bell(f * 2, d, 0.6, 0.6) * 0.25
    save("gotfive", hit, 0.95)
    # celebración: fanfarria de metales sintetizados + cañones de confeti
    d = 2.0
    tt = t_(d)
    fan = np.zeros_like(tt)
    for k, (start, chord) in enumerate([(0.0, [392, 493.9, 587.3]), (0.16, [392, 493.9, 587.3]), (0.32, [523.25, 659.25, 783.99])]):
        dur = 0.15 if k < 2 else 1.4
        for f in chord:
            vib = lambda t, f=f: f * (1 + 0.006 * np.sin(2 * np.pi * 5.5 * t))
            x = onepole_lp(tone(vib, dur, "saw"), 2500) * env(int(dur * SR), 0.02, dur * 0.6, 0.3)
            place(fan, x * 0.35, start)
    for k in range(5):
        place(fan, bandpass(noise(0.08), 1500, 9000) * np.exp(-t_(0.08) / 0.02) * 0.8, 0.3 + k * 0.09)
    for k in range(14):
        place(fan, bell(rng.uniform(1800, 3400), 0.4, 0.15, 0.5) * 0.12, 0.35 + k * 0.07)
    save("celebrate", fan, 0.85)
    # número equivocado: zumbido corto
    d = 0.35
    wr = (tone(155, d, "square") + tone(165, d, "square")) * env(int(d * SR), 0.005, 0.2, 0.6)
    save("wrong", onepole_lp(wr, 1800), 0.6)
    # eliminado: «wah-wah-wah-waaah»
    seq = [(0.0, 0.32, 311.1), (0.36, 0.32, 293.7), (0.72, 0.32, 277.2), (1.08, 0.9, 261.6)]
    er = np.zeros(int(2.1 * SR))
    for at, dur, f in seq:
        vib = (lambda t, f=f, dur=dur: f * (1 + (0.02 * np.sin(2 * np.pi * 6 * t) if dur > 0.5 else 0) - 0.03 * t))
        x = onepole_lp(tone(vib, dur, "saw"), 900) * env(int(dur * SR), 0.03, dur * 0.7, 0.5)
        # «wah»: filtro que se abre y se cierra
        place(er, x, at)
    save("error", er, 0.75)
    # cierre: acorde + brillo
    d = 2.2
    tt = t_(d)
    st = np.zeros_like(tt)
    for f in [261.6, 329.6, 392.0, 523.25]:
        st += onepole_lp(tone(f, d, "saw"), 1800) * env(len(tt), 0.01, 0.8, 0.1) * 0.25
    for k in range(8):
        place(st, bell(1046.5 * (1 + k * 0.125), 0.6, 0.25, 0.6) * 0.15, 0.1 + k * 0.06)
    st += np.sin(2 * np.pi * (80 * np.exp(-tt * 6) + 40) * tt) * np.exp(-tt / 0.3) * 0.6
    save("stinger", st, 0.85)
    print(f"Efectos generados en {OUT}/")


if __name__ == "__main__":
    build()
