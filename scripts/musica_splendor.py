#!/usr/bin/env python3
"""
Música instrumental ORIGINAL para el explicativo de Splendor (elegante y alegre), del largo exacto del video.
El ducking bajo la voz se aplica en Remotion. Uso: python scripts/musica_splendor.py
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import musica_gotfive as M  # noqa: E402

SR = M.SR
g = json.loads(Path("src/games/splendor/guion.json").read_text(encoding="utf-8"))
vj = Path("public/narracion/splendor/voz.json")
voz = json.loads(vj.read_text(encoding="utf-8"))["clips"] if vj.exists() else {}
# misma regla que buildTimeline (src/explainer/timeline.ts): pad 0,3 s y lead 0,1 s
total = 0.0
for e in g["escenas"]:
    v = voz.get(e["id"])
    sec = max(e["seconds"] * 0.75, v["seconds"] + 0.4) if v else e["seconds"]
    total += round(sec * 30) / 30
n = int((total + 0.5) * SR)
mus = np.zeros(n)
bpm = 100
beat = 60 / bpm
bar = beat * 4
prog = [(50, [50, 54, 57]), (55, [55, 59, 62]), (47, [47, 50, 54]), (52, [52, 55, 59])]  # D G Bm Em
motivo = [0, 4, 7, 12, 11, 7, 4, 2]
t = 0.0
k = 0
while t < total - 2.0:
    raiz, acorde = prog[k % 4]
    M.add(mus, M.pad([M.midi(m + 12) for m in acorde], bar + 0.2), t, 0.14)
    for b in range(4):
        tb = t + b * beat
        M.add(mus, M.kick(), tb, 0.35 if b == 0 else (0.2 if b == 2 else 0))
        M.add(mus, M.hat(), tb + beat / 2, 0.06)
        M.add(mus, M.bass(M.midi(raiz - 12), beat * 0.9), tb, 0.25)
        for s in range(2):
            M.add(mus, M.pizz(M.midi(raiz + 12 + motivo[(b * 2 + s + k * 3) % 8])), tb + s * beat / 2, 0.16)
    t += bar
    k += 1
M.add(mus, M.pad([M.midi(m) for m in (50, 57, 62, 66, 69)], 2.4), max(0, total - 2.4), 0.3)
mus *= 0.16 / (np.max(np.abs(mus)) + 1e-9)
st = np.stack([mus + 0.02 * np.roll(mus, 200), mus + 0.02 * np.roll(mus, 310)], axis=1)
f = int(0.6 * SR)
st[-f:] *= np.linspace(1, 0, f)[:, None]
out = Path("public/voz/splendor")
out.mkdir(parents=True, exist_ok=True)
with wave.open(str(out / "musica.wav"), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())
print(f"Música Splendor: {total:.1f} s")
