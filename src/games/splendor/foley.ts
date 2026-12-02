import {Timeline} from '../../explainer/timeline';
import {Choreo} from './choreo';

/**
 * Diseño sonoro automático: recorre la coreografía fotograma a fotograma y pone un efecto en
 * CADA movimiento (despegue y aterrizaje de cartas, fichas y nobles; flechas, anillos, coronas)
 * y en los cambios de escena. Así ningún movimiento queda mudo y todo queda sincronizado.
 */
export type Cue = {f: number; id: string; vol: number};

export const buildFoley = (choreo: Choreo, tl: Timeline, total: number): Cue[] => {
  const cues: Cue[] = [];
  const last = new Map<string, number>();
  const add = (f: number, id: string, vol: number, gap = 4) => {
    const p = last.get(id) ?? -99;
    if (f - p < gap) return;
    last.set(id, f);
    cues.push({f, id, vol});
  };
  type Track = {pos: [number, number, number]; moving: boolean; scale: number};
  const cards = new Map<string, Track>();
  const nobles = new Map<number, Track>();
  let prevFlying = 0;
  let prevBank = 0;
  let prevPlayer = 0;
  let prevArrows = 0;
  let prevRingHi = 0;
  let prevCrown = 0;
  let prevWinner = 0;
  let prevHero = 0;
  let prevTable = 0;
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let f = 0; f < total; f++) {
    const w = choreo.worldAt(f);
    // cartas
    for (const c of w.cards) {
      const prev = cards.get(c.key);
      const pos = c.pos as [number, number, number];
      if (prev) {
        const moving = dist(pos, prev.pos) > 0.0015;
        if (moving && !prev.moving) add(f, 'swish', 0.45, 3);
        if (!moving && prev.moving) add(f, 'place', 0.6, 3);
        if (prev.scale < 0.05 && c.scale >= 0.05) add(f, 'deal', 0.4, 2);
        cards.set(c.key, {pos, moving, scale: c.scale});
      } else {
        if (f > 0 && c.scale > 0.05) add(f, 'deal', 0.4, 2);
        cards.set(c.key, {pos, moving: false, scale: c.scale});
      }
    }
    // nobles
    for (const n of w.nobles) {
      const prev = nobles.get(n.index);
      const pos = n.pos as [number, number, number];
      if (prev) {
        const moving = dist(pos, prev.pos) > 0.0015;
        if (moving && !prev.moving) add(f, 'whoosh', 0.5, 6);
        if (!moving && prev.moving) add(f, 'thud', 0.6, 6);
        if (prev.scale < 0.05 && n.scale >= 0.05) add(f, 'pop', 0.45, 3);
        nobles.set(n.index, {pos, moving, scale: n.scale});
      } else nobles.set(n.index, {pos, moving: false, scale: n.scale});
    }
    // fichas: despegue (vuelo nuevo) y aterrizaje (cambia el conteo de una pila)
    if (w.flying.length > prevFlying) add(f, 'swish', 0.3, 2);
    const bank = Object.values(w.bank).reduce((a, b) => a + Math.round(b), 0);
    const player = Object.values(w.player).reduce((a, b) => a + Math.round(b), 0);
    if (f > 0 && (bank !== prevBank || player !== prevPlayer)) add(f, 'chip', 0.75, 2);
    prevFlying = w.flying.length;
    prevBank = bank;
    prevPlayer = player;
    // gráficos explicativos
    const arrows = w.arrows.filter((a) => a.progress > 0.05).length;
    if (arrows > prevArrows) add(f, 'blip', 0.45, 5);
    prevArrows = arrows;
    const ringHi = w.rings.filter((r) => r.intensity > 0.5).length;
    if (ringHi > prevRingHi) add(f, 'pop', 0.3, 6);
    prevRingHi = ringHi;
    if (w.crown > 0.05 && prevCrown <= 0.05) add(f, 'sparkle', 0.7, 10);
    if (w.winner > 0.05 && prevWinner <= 0.05) add(f, 'win', 0.9, 30);
    if (w.heroGems > 0.05 && prevHero <= 0.05) add(f, 'sparkle', 0.6, 10);
    if (w.tableBuild > 0.05 && prevTable <= 0.05) add(f, 'whoosh', 0.6, 10);
    prevCrown = w.crown;
    prevWinner = w.winner;
    prevHero = w.heroGems;
    prevTable = w.tableBuild;
  }
  // transiciones entre escenas y cierre
  tl.scenes.forEach((s, i) => {
    if (i > 0) cues.push({f: Math.max(0, s.from - 3), id: 'whoosh', vol: 0.3});
  });
  const fin = tl.scenes[tl.scenes.length - 1];
  cues.push({f: fin.from + 2, id: 'stinger', vol: 0.7});
  return cues.sort((a, b) => a.f - b.f);
};
