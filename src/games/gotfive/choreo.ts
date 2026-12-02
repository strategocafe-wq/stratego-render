import * as THREE from 'three';
import {EXPRESSIONS, Expr, HAND_RELAX, HandShape, mixExpr, Pose, V3} from '../../explainer/personajes/rig';
import {
  COMPARE_SLOT,
  COMPARE_TILE,
  FACE_UP_ROW,
  FACE_UP_START,
  HERO,
  LOCAL,
  REVEALED,
  SEAT_DIST,
  SEAT_YAW,
  SORT_NOTCH,
  SORT_TILE,
  STAND,
  STANDS,
  SUPPLY_CENTER,
  TILE,
  WRONG_GUESS,
  colorOf,
  notchX,
  seatToWorld,
  slotX,
} from './data';
import {at, endOf, Timeline} from './timeline';

/**
 * Coreografía completa de «Aprende a jugar Got Five!». Todo es función pura del tiempo (s):
 * fichas, personajes (mirada, gestos, manos), tablero, cámara, gráficos y efectos de sonido.
 * Las acciones se anclan a las frases de la narración (timeline), así siempre van sincronizadas.
 */

// ============================================================================ utilidades
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth = (t: number) => t * t * (3 - 2 * t);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const prog = (t: number, a: number, b: number) => clamp((t - a) / Math.max(1e-4, b - a));

// ============================================================================ fichas
export type Place = {pos: V3; rot: V3};
type Move = {n: number; t0: number; t1: number; to: Place; arc: number; spin?: number};

const yawFacing = (seat: number) => SEAT_YAW[seat];
const FLAT_UP = -Math.PI / 2;
const FLAT_DOWN = Math.PI / 2;

export const P = {
  slot: (seat: number, i: number): Place => ({pos: seatToWorld(seat, slotX(i), STAND.thick + TILE.h / 2 - 0.003, LOCAL.stand + 0.008), rot: [0, yawFacing(seat) + Math.PI, 0]}),
  /** Delante del soporte, de pie, número hacia los demás (antes de ordenar). */
  front: (seat: number, k: number): Place => ({pos: seatToWorld(seat, (k - 2) * 0.046 + 0.01 * Math.sin(k * 3), TILE.h / 2, LOCAL.stand - 0.06 - 0.008 * (k % 2)), rot: [0, yawFacing(seat) + Math.PI + 0.12 * Math.sin(k * 7), 0]}),
  notch: (seat: number, k: number, row = 0): Place => ({pos: seatToWorld(seat, notchX(k), TILE.d / 2, LOCAL.stand - STAND.depth / 2 + STAND.notchD / 2 - 0.004 - row * (TILE.h + 0.004)), rot: [FLAT_UP, yawFacing(seat) + Math.PI, 0]}),
  compare: (seat: number, slot: number): Place => ({pos: seatToWorld(seat, slotX(slot), TILE.d / 2, LOCAL.compareRow), rot: [FLAT_UP, yawFacing(seat) + Math.PI, 0]}),
  row: (i: number): Place => ({pos: add3(FACE_UP_ROW(i), [0, TILE.d / 2, 0]), rot: [FLAT_UP, 0, 0]}),
  supply: (n: number): Place => {
    const a = hash(n) * Math.PI * 2;
    const r = Math.sqrt(hash(n + 100)) * 0.12;
    return {pos: [SUPPLY_CENTER[0] + Math.cos(a) * r * 1.15, TILE.d / 2 + hash(n + 7) * 0.0008, SUPPLY_CENTER[2] + Math.sin(a) * r * 0.85], rot: [FLAT_DOWN, hash(n + 3) * Math.PI * 2, 0]};
  },
};

/** Reparto de la reserva sin solapes groseros: relajación determinista. */
const supplyLayout = (() => {
  let cache: Map<number, Place> | null = null;
  return () => {
    if (cache) return cache;
    const ns = Array.from({length: 60}, (_, i) => i + 1);
    const pts = ns.map((n) => P.supply(n).pos.slice() as V3);
    for (let it = 0; it < 60; it++) {
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[j][0] - pts[i][0];
          const dz = pts[j][2] - pts[i][2];
          const d = Math.hypot(dx, dz);
          const min = 0.03;
          if (d < min && d > 1e-6) {
            const push = (min - d) / 2;
            pts[i][0] -= (dx / d) * push;
            pts[i][2] -= (dz / d) * push;
            pts[j][0] += (dx / d) * push;
            pts[j][2] += (dz / d) * push;
          }
        }
      }
    }
    cache = new Map(ns.map((n, i) => [n, {pos: pts[i], rot: P.supply(n).rot}]));
    return cache;
  };
})();

const ALL = Array.from({length: 60}, (_, i) => i + 1);

/** Estado de partida en curso: soportes llenos, 5 descubiertas, el resto en la reserva. */
const midGame = (): Map<number, Place> => {
  const m = new Map<number, Place>();
  const sup = supplyLayout();
  ALL.forEach((n) => m.set(n, sup.get(n) as Place));
  STANDS.forEach((s, seat) => s.forEach((n, i) => m.set(n, P.slot(seat, i))));
  FACE_UP_START.forEach((n, i) => m.set(n, P.row(i)));
  return m;
};

// ============================================================================ personas
type Target = V3 | {person: number} | {tile: number; dy?: number} | {stand: number} | {board: number} | 'cam';
type LookKey = {t: number; target: Target; eyes?: Target};
type ExprKey = {t: number; name: string; amount?: number};
type ArmKey = {t: number; target: Target | 'rest'; hand?: Partial<HandShape>; dir?: V3; back?: V3; marker?: boolean; lift?: number};
type NumKey = [number, number];

type Acts = {
  look: LookKey[];
  expr: ExprKey[];
  armL: ArmKey[];
  armR: ArmKey[];
  lean: NumKey[];
  twist: NumKey[];
  stand: NumKey[];
  nods: Array<{t0: number; t1: number; amp: number; kind: 'nod' | 'shake' | 'bounce'}>;
};

const newActs = (): Acts => ({look: [], expr: [], armL: [], armR: [], lean: [], twist: [], stand: [], nods: []});

// ============================================================================ cámara
export type Cam = {pos: V3; target: V3; fov: number; roll?: number};
type Shot = {t0: number; t1: number; from: Cam; to: Cam; ease?: (t: number) => number; shake?: number; fn?: (k: number) => Cam};

// ============================================================================ gráficos 2D (los dibuja Overlay.tsx)
export type Fx =
  | {kind: 'title'; t0: number; t1: number; text: string; sub?: string; color?: string; y?: number}
  | {kind: 'label'; t0: number; t1: number; at: V3; text: string; color?: string; dy?: number; size?: number}
  | {kind: 'pop'; t0: number; t1: number; at: V3; text: string; color?: string; dy?: number}
  | {kind: 'qmarks'; t0: number; t1: number; at: V3}
  | {kind: 'bubble'; t0: number; t1: number; at: V3; text: string; good: boolean; dim?: boolean}
  | {kind: 'order'; t0: number; t1: number; from: V3; to: V3; text: string}
  | {kind: 'between'; t0: number; t1: number; a: V3; b: V3; c: V3; text: string}
  | {kind: 'dots'; t0: number; t1: number; a: V3; b: V3; same: boolean}
  | {kind: 'clues'; t0: number; t1: number; focus: number; focusAt: number}
  | {kind: 'colors'; t0: number; t1: number}
  | {kind: 'guesses'; t0: number; t1: number; nums: number[]; truth: number[]; step: number; stepT: number[]; who: string}
  | {kind: 'gotfive'; t0: number; t1: number}
  | {kind: 'confetti'; t0: number; t1: number}
  | {kind: 'eliminated'; t0: number; t1: number}
  | {kind: 'badges'; t0: number; t1: number}
  | {kind: 'endcard'; t0: number; t1: number}
  | {kind: 'hook'; t0: number; t1: number}
  | {kind: 'flash'; t0: number; t1: number}
  | {kind: 'ask'; t0: number; t1: number};

export type Cue = {t: number; id: string; vol: number};

// ============================================================================ resultado
export type World = {
  tiles: Array<{n: number; pos: V3; rot: V3; glow: number; scale: number}>;
  people: Pose[];
  heroBoard: {crosses: Array<{n: number; p: number}>; circles: Array<{n: number; p: number}>; written: Array<{i: number; n: number; p: number}>};
  boardMarks: number[];
  box: {pos: V3; rot: V3; scale: number};
  screens: number;
  grey: number;
};

export type Choreo = {
  world: (t: number) => World;
  camera: (t: number) => Cam;
  fx: Fx[];
  cues: Cue[];
};

// Posiciones útiles
const headOf = (seat: number, lift = 0): V3 => seatToWorld(seat, 0, 0.43 + lift, SEAT_DIST - 0.1);
const standCenter = (seat: number): V3 => seatToWorld(seat, 0, 0.03, LOCAL.stand);
const boardCenter = (seat: number): V3 => seatToWorld(seat, 0, 0.0, LOCAL.board);

export const makeChoreo = (tl: Timeline): Choreo => {
  const A = (id: string, off = 0, rel = 0) => at(tl, id, off, rel);
  const E = (id: string, off = 0) => endOf(tl, id, off);
  const sc = tl.scenes;
  const cues: Cue[] = [];
  const cue = (t: number, id: string, vol = 1) => cues.push({t, id, vol});
  const fx: Fx[] = [];

  // ---------------------------------------------------------------- escenas: estado inicial + movimientos
  type SceneDef = {t0: number; t1: number; init: () => Map<number, Place>; moves: Move[]; hidden?: Set<number>};
  const scenes: SceneDef[] = [];
  const mv = (list: Move[], n: number, t0: number, t1: number, to: Place, arc = 0.06, spin = 0) => list.push({n, t0, t1, to, arc, spin});

  // ---- 1. Gancho y 2. Misterio: partida en curso
  const sMid = {t0: 0, t1: sc.preparacion.start, init: midGame, moves: [] as Move[]};
  scenes.push(sMid);

  // ---- 3. Preparación: todas boca abajo → reparto → ordenar → 5 descubiertas
  const prepMoves: Move[] = [];
  const tDeal = A('c05', 0.35);
  const dealOrder: Array<{n: number; seat: number; k: number}> = [];
  STANDS.forEach((s, seat) => {
    // el jugador las recibe al azar (orden mezclado): cada una con su color
    const shuffled = [s[2], s[0], s[4], s[1], s[3]];
    shuffled.forEach((n, k) => dealOrder.push({n, seat, k}));
  });
  dealOrder.forEach((d, i) => {
    const t0 = tDeal + (i % 5) * 0.26 + d.seat * 0.06;
    mv(prepMoves, d.n, t0, t0 + 0.42, P.front(d.seat, d.k), 0.09);
  });
  // ordenar: el vecino coloca cada ficha en su ranura (de menor a mayor)
  const tSort = A('c06', 0.05);
  STANDS.forEach((s, seat) => {
    s.forEach((n, i) => {
      const t0 = tSort + i * 0.36 + (seat === HERO ? 0 : 0.08 * seat);
      mv(prepMoves, n, t0, t0 + 0.32, P.slot(seat, i), 0.045);
    });
  });
  // 5 descubiertas
  const tFace = A('c07', 0.55);
  FACE_UP_START.forEach((n, i) => {
    const t0 = tFace + i * 0.24;
    mv(prepMoves, n, t0, t0 + 0.42, P.row(i), 0.07, 0);
  });
  scenes.push({
    t0: sc.preparacion.start,
    t1: sc.revelar.start,
    init: () => {
      const m = new Map<number, Place>();
      const sup = supplyLayout();
      ALL.forEach((n) => m.set(n, sup.get(n) as Place));
      return m;
    },
    moves: prepMoves,
  });

  // ---- 4. Revelar y 5. Ordenar
  const revMoves: Move[] = [];
  const tGrab = A('c08', 0.35);
  const lift: Place = {pos: [0.02, 0.17, 0.25], rot: [0, 0, 0]};
  const sup24 = supplyLayout().get(REVEALED) as Place;
  mv(revMoves, REVEALED, tGrab + 0.35, tGrab + 0.85, {pos: lift.pos, rot: [FLAT_DOWN - Math.PI, Math.PI + 0.3, 0]}, 0.05, 0);
  mv(revMoves, REVEALED, tGrab + 0.85, tGrab + 1.15, {pos: [0.02, 0.18, 0.25], rot: [0.15, Math.PI, 0]}, 0.0);
  mv(revMoves, REVEALED, tGrab + 1.55, tGrab + 2.0, P.row(5), 0.04);
  void sup24;
  // ORDENAR: Valeria elige el 24 y lo desliza hacia Diego; Diego lo coloca en la muesca 2
  const tPick = A('c11', 0.0);
  const toDiego: Place = {pos: [-0.22, TILE.d / 2, 0.13], rot: [FLAT_UP, -0.6, 0]};
  mv(revMoves, SORT_TILE, tPick + 0.2, tPick + 0.75, toDiego, 0.015);
  const tPlace = A('c11', 0, 0.42);
  mv(revMoves, SORT_TILE, tPlace, tPlace + 0.5, {pos: add3(P.notch(HERO, SORT_NOTCH).pos, [0, 0.07, 0]), rot: P.notch(HERO, SORT_NOTCH).rot}, 0.08);
  mv(revMoves, SORT_TILE, tPlace + 0.55, tPlace + 0.8, P.notch(HERO, SORT_NOTCH), 0.0);
  scenes.push({t0: sc.revelar.start, t1: sc.comparar.start, init: midGame, moves: revMoves});

  // ---- 6. Comparar (turno posterior: el 24 ya está en la muesca y hay una nueva descubierta, el 9)
  const NEW_FACE = 9;
  const cmpMoves: Move[] = [];
  const tC = A('c13', 0.2);
  const slotPos = P.slot(HERO, COMPARE_SLOT).pos;
  mv(cmpMoves, COMPARE_TILE, tC + 0.3, tC + 0.9, {pos: add3(slotPos, [0, 0.13, -0.01]), rot: [0, Math.PI, 0]}, 0.07);
  mv(cmpMoves, COMPARE_TILE, tC + 1.0, tC + 1.4, {pos: add3(slotPos, [0, 0.052, -0.003]), rot: [0, Math.PI, 0]}, 0.0);
  const tPut = E('c15', 0.15);
  mv(cmpMoves, COMPARE_TILE, tPut, tPut + 0.55, P.compare(HERO, COMPARE_SLOT), 0.05);
  scenes.push({
    t0: sc.comparar.start,
    t1: sc.deduccion.start,
    init: () => {
      const m = midGame();
      m.set(SORT_TILE, P.notch(HERO, SORT_NOTCH));
      m.set(NEW_FACE, P.row(5));
      return m;
    },
    moves: cmpMoves,
  });

  // ---- 7, 8, 9: partida avanzada (pistas colocadas)
  const lateInit = () => {
    const m = midGame();
    m.set(SORT_TILE, P.notch(HERO, SORT_NOTCH));
    m.set(COMPARE_TILE, P.compare(HERO, COMPARE_SLOT));
    m.set(NEW_FACE, P.row(1));
    m.set(32, P.row(5));
    // pistas en otros soportes (partida avanzada)
    m.set(5, P.notch(1, 0));
    m.set(57, P.notch(2, 5));
    m.set(35, P.compare(3, 2));
    m.set(41, P.notch(3, 3));
    return m;
  };
  const endMoves: Move[] = [];
  scenes.push({t0: sc.deduccion.start, t1: tl.total + 1, init: lateInit, moves: endMoves});

  const sceneAtT = (t: number) => scenes.find((s) => t >= s.t0 && t < s.t1) ?? scenes[scenes.length - 1];
  const initCache = new Map<SceneDef, Map<number, Place>>();

  const tileAt = (n: number, t: number) => {
    const s = sceneAtT(t);
    let init = initCache.get(s);
    if (!init) {
      init = s.init();
      initCache.set(s, init);
    }
    let cur = init.get(n) as Place;
    let moving = false;
    for (const m of s.moves) {
      if (m.n !== n || t < m.t0) continue;
      if (t >= m.t1) {
        cur = m.to;
        continue;
      }
      const k = easeIO(prog(t, m.t0, m.t1));
      const pos = lerp3(cur.pos, m.to.pos, k);
      pos[1] += Math.sin(k * Math.PI) * m.arc;
      const rot = lerp3(cur.rot, m.to.rot, k);
      if (m.spin) rot[1] += m.spin * k;
      cur = {pos, rot};
      moving = true;
      break;
    }
    return {...cur, moving};
  };

  // ---------------------------------------------------------------- personas
  const acts: Acts[] = [0, 1, 2, 3].map(newActs);
  const V = acts[0];
  const D = acts[1];
  const M = acts[2];
  const N = acts[3];
  const center: V3 = [0, 0, 0];

  // Mirada y expresión de partida para todos
  acts.forEach((a, s) => {
    a.look.push({t: 0, target: [0.3, 0.05, 0.3]});
    a.expr.push({t: 0, name: s === 0 ? 'emocion' : 'sorpresa'});
    a.lean.push([0, 0.16]);
    a.twist.push([0, 0]);
    a.stand.push([0, 0]);
    a.armL.push({t: 0, target: 'rest'});
    a.armR.push({t: 0, target: 'rest'});
  });

  // ---- 1. Gancho: la caja cae en la esquina, todos la miran
  const boxLand = 0.85;
  cue(0.0, 'whoosh', 0.7);
  cue(boxLand, 'boxhit', 1);
  cue(boxLand + 0.05, 'pop', 0.5);
  acts.forEach((a, s) => {
    a.look.push({t: 0.3, target: [0.33, 0.06, 0.33]});
    a.expr.push({t: boxLand, name: s === 0 ? 'emocion' : s === 2 ? 'risa' : 'sorpresa'});
    a.lean.push([boxLand, 0.2]);
  });
  V.look.push({t: boxLand + 0.35, target: 'cam'});
  V.expr.push({t: boxLand + 0.35, name: 'amable'});
  fx.push({kind: 'hook', t0: 0.9, t1: sc.gancho.end + 0.1});

  // ---- 2. Misterio
  const tM = sc.misterio.start;
  V.look.push({t: tM, target: [0.0, 0.25, 0.1]});
  V.expr.push({t: tM, name: 'curiosa'});
  V.expr.push({t: A('c03', 0.2), name: 'desconcierto'});
  V.look.push({t: A('c03', 0.1), target: [-0.4, 0.5, 0.2], eyes: [-0.2, 0.7, 0.4]});
  V.nods.push({t0: A('c03', 0.6), t1: A('c03', 1.6), amp: 0.08, kind: 'shake'});
  [D, M, N].forEach((a, i) => {
    a.look.push({t: tM + 0.2 + i * 0.15, target: {stand: HERO}});
    a.expr.push({t: A('c03', 0.1 + i * 0.1), name: i === 1 ? 'risa' : 'amable'});
  });
  fx.push({kind: 'qmarks', t0: A('c03', 0.4), t1: E('c03', 0.6), at: headOf(HERO, 0.22)});
  STANDS[HERO].forEach((n, i) => fx.push({kind: 'pop', t0: A('c02', 0.6 + i * 0.22), t1: E('c02', 0.4), at: P.slot(HERO, i).pos, text: String(n), dy: -70}));
  STANDS[HERO].forEach((_, i) => cue(A('c02', 0.6 + i * 0.22), 'blip', 0.35));
  cue(A('c03', 0.4), 'question', 0.7);
  // c04: todos concentrados en sus tableros
  acts.forEach((a, s) => {
    a.look.push({t: A('c04', 0.1 + s * 0.08), target: {board: s}});
    a.expr.push({t: A('c04', 0.1 + s * 0.08), name: 'concentrada'});
    a.lean.push([A('c04', 0), 0.32]);
    a.armR.push({t: A('c04', 0.15 + s * 0.1), target: {board: s}, hand: {curl: 0.5, pinch: 0.6}, marker: true});
    a.armR.push({t: E('c04', 0.3), target: 'rest', marker: false});
  });
  cue(A('c04', 0.3), 'marker', 0.6);
  cue(A('c04', 0.9), 'marker', 0.5);
  cue(A('c04', 1.4), 'marker', 0.4);

  // ---- 3. Preparación
  const tP = sc.preparacion.start;
  acts.forEach((a, s) => {
    a.lean.push([tP, 0.2]);
    a.expr.push({t: tP, name: 'amable'});
    a.look.push({t: tP, target: SUPPLY_CENTER});
    a.armR.push({t: tP, target: 'rest'});
    a.armL.push({t: tP, target: 'rest'});
  });
  // mezclar: Mariana y Andrés revuelven las fichas
  [M, N].forEach((a, i) => {
    a.lean.push([tP + 0.1, 0.42]);
    for (let k = 0; k < 4; k++) {
      const tt = tP + 0.15 + k * 0.28;
      const ang = k * 1.7 + i * 2;
      a.armR.push({t: tt, target: add3(SUPPLY_CENTER, [Math.cos(ang) * 0.06, 0.02, Math.sin(ang) * 0.05]), hand: {curl: 0.15, spread: 0.6}});
      a.armL.push({t: tt + 0.14, target: add3(SUPPLY_CENTER, [-Math.cos(ang) * 0.06, 0.02, -Math.sin(ang) * 0.05]), hand: {curl: 0.15, spread: 0.6}});
    }
    a.armR.push({t: tDeal - 0.05, target: 'rest'});
    a.armL.push({t: tDeal - 0.05, target: 'rest'});
    a.lean.push([tDeal, 0.2]);
  });
  cue(tP + 0.1, 'shuffle', 0.9);
  cue(tP + 0.12, 'slide', 0.35);
  cue(tP + 0.45, 'flip', 0.3);
  dealOrder.forEach((d, i) => cue(tDeal + (i % 5) * 0.26 + d.seat * 0.06 + 0.4, `tap${(i % 3) + 1}`, 0.32));
  fx.push({kind: 'colors', t0: A('c05', 0, 0.45), t1: E('c05', 0.3)});
  // ordenar: Diego ordena las fichas de Valeria; ella mira hacia otro lado
  STANDS[HERO].forEach((n, i) => {
    const t0 = tSort + i * 0.36;
    D.armR.push({t: t0 - 0.12, target: {tile: n, dy: 0.012}, hand: {pinch: 1, curl: 0.2}});
    cue(t0 + 0.3, 'snap', 0.55);
  });
  D.lean.push([tSort - 0.3, 0.62]);
  D.twist.push([tSort - 0.3, -0.42]);
  D.stand.push([tSort - 0.35, 0.28]);
  D.stand.push([tSort + 5 * 0.36 + 0.2, 0]);
  D.look.push({t: tSort - 0.3, target: standCenter(HERO)});
  D.expr.push({t: tSort - 0.3, name: 'concentrada'});
  D.armR.push({t: tSort + 5 * 0.36 + 0.1, target: 'rest'});
  D.lean.push([tSort + 5 * 0.36 + 0.2, 0.18]);
  D.twist.push([tSort + 5 * 0.36 + 0.2, 0]);
  V.look.push({t: tSort - 0.3, target: [0.6, 0.9, 0.9], eyes: [0.6, 1.2, 1.0]});
  V.expr.push({t: tSort - 0.3, name: 'amable'});
  fx.push({kind: 'order', t0: A('c06', 0, 0.35), t1: E('c06', 0.4), from: P.slot(HERO, 0).pos, to: P.slot(HERO, 4).pos, text: 'DE MENOR A MAYOR'});
  // las otras ordenaciones suceden a la vez (sin protagonismo)
  [[3, 2], [0, 1], [1, 3], [2, 0]].forEach(([sorter, owner]) => {
    if (owner === HERO) return;
    const a = acts[sorter];
    a.lean.push([tSort, 0.3]);
    a.look.push({t: tSort, target: standCenter(owner)});
  });
  // 5 descubiertas
  acts.forEach((a) => a.look.push({t: A('c07', 0.2), target: FACE_UP_ROW(2)}));
  acts.forEach((a) => a.lean.push([A('c07', 0.2), 0.22]));
  M.armR.push({t: tFace - 0.2, target: SUPPLY_CENTER, hand: {pinch: 1}});
  FACE_UP_START.forEach((n, i) => {
    M.armR.push({t: tFace + i * 0.24, target: {tile: n, dy: 0.01}, hand: {pinch: 1}});
    cue(tFace + i * 0.24 + 0.38, 'flip', 0.5);
  });
  M.armR.push({t: tFace + 5 * 0.24 + 0.2, target: 'rest'});
  M.lean.push([tFace - 0.3, 0.45]);
  M.lean.push([tFace + 1.5, 0.2]);
  fx.push({kind: 'label', t0: A('c07', 0, 0.25), t1: E('c07', 0.3), at: add3(SUPPLY_CENTER, [0, 0.02, -0.06]), text: 'RESERVA', dy: -40});
  fx.push({kind: 'label', t0: A('c07', 0, 0.7), t1: E('c07', 0.3), at: FACE_UP_ROW(2), text: '5 DESCUBIERTAS', dy: 70, color: '#ffd84a'});

  // ---- 4. Revelar
  const tR = sc.revelar.start;
  acts.forEach((a, s) => {
    a.look.push({t: tR + 0.1, target: s === 0 ? SUPPLY_CENTER : {person: 0}});
    a.expr.push({t: tR, name: s === 0 ? 'curiosa' : 'amable'});
  });
  V.lean.push([tGrab - 0.2, 0.48]);
  V.armR.push({t: tGrab, target: {tile: REVEALED, dy: 0.008}, hand: {pinch: 1}});
  V.armR.push({t: tGrab + 2.05, target: 'rest'});
  V.lean.push([tGrab + 0.9, 0.3]);
  V.lean.push([tGrab + 2.1, 0.2]);
  V.look.push({t: tGrab + 0.7, target: {tile: REVEALED}});
  V.expr.push({t: tGrab + 1.0, name: 'emocion'});
  cue(tGrab + 0.35, 'slide', 0.5);
  cue(tGrab + 0.95, 'flip', 0.8);
  cue(tGrab + 1.15, 'reveal', 0.8);
  cue(tGrab + 1.98, 'tap2', 0.6);
  fx.push({kind: 'pop', t0: tGrab + 1.1, t1: tGrab + 2.3, at: [0.02, 0.2, 0.25], text: '¡24!', color: '#ff5a4f', dy: -90});
  // todos tachan el 24 en su tablero
  const tCross = tGrab + 2.05;
  [D, M, N].forEach((a, i) => {
    const s = i + 1;
    a.look.push({t: tCross - 0.25, target: {board: s}});
    a.expr.push({t: tCross - 0.2, name: 'concentrada'});
    a.armR.push({t: tCross - 0.2 + i * 0.1, target: {board: s}, hand: {pinch: 0.6, curl: 0.5}, marker: true});
    a.armR.push({t: tCross + 1.3, target: 'rest', marker: false});
  });
  cue(tCross + 0.15, 'marker', 0.9);
  cue(tCross + 0.5, 'marker', 0.5);

  // ---- 5. Pistas y ORDENAR
  const tQ = A('c09', 0.1);
  V.look.push({t: tQ, target: FACE_UP_ROW(3)});
  V.expr.push({t: tQ, name: 'pensativa'});
  V.lean.push([tQ, 0.38]);
  for (let i = 0; i < 6; i++) V.armR.push({t: tQ + 0.25 + i * 0.22, target: add3(FACE_UP_ROW(i), [0, 0.045, 0.02]), hand: {point: 1, curl: 0.6}, dir: [0, -0.6, -1]});
  V.armR.push({t: tQ + 1.7, target: add3(FACE_UP_ROW(5), [0, 0.03, 0.02]), hand: {point: 1, curl: 0.6}, dir: [0, -0.8, -1]});
  for (let i = 0; i < 6; i++) cue(tQ + 0.32 + i * 0.22, 'tick', 0.35);
  cue(tQ + 1.75, 'blip', 0.6);
  fx.push({kind: 'clues', t0: A('c09', 0, 0.5), t1: A('c10', 0.9), focus: 0, focusAt: A('c10', 0)});
  // c11: lo desliza hacia Diego, que lo coloca entre 22 y 33
  V.armR.push({t: tPick - 0.1, target: {tile: SORT_TILE, dy: 0.008}, hand: {pinch: 0.8, point: 0.2}});
  V.armR.push({t: tPick + 0.85, target: 'rest'});
  V.look.push({t: tPick, target: {person: 1}});
  V.expr.push({t: tPick + 0.2, name: 'amable'});
  V.lean.push([tPick + 0.9, 0.2]);
  cue(tPick + 0.25, 'slide', 0.7);
  D.look.push({t: tPick + 0.2, target: {tile: SORT_TILE}});
  D.lean.push([tPlace - 0.6, 0.62]);
  D.twist.push([tPlace - 0.6, -0.42]);
  D.stand.push([tPlace - 0.6, 0.28]);
  D.stand.push([tPlace + 1.1, 0]);
  D.armR.push({t: tPlace - 0.4, target: {tile: SORT_TILE, dy: 0.01}, hand: {pinch: 1}});
  D.armR.push({t: tPlace + 0.95, target: 'rest'});
  D.look.push({t: tPlace - 0.3, target: standCenter(HERO)});
  D.expr.push({t: tPlace - 0.3, name: 'concentrada'});
  D.expr.push({t: tPlace + 0.9, name: 'amable'});
  D.lean.push([tPlace + 1.0, 0.18]);
  D.twist.push([tPlace + 1.0, 0]);
  cue(tPlace + 0.1, 'whoosh', 0.3);
  cue(tPlace + 0.78, 'snap', 0.9);
  const h = STANDS[HERO];
  fx.push({kind: 'between', t0: tPlace + 0.85, t1: E('c11', 0.45), a: P.slot(HERO, SORT_NOTCH - 1).pos, b: P.notch(HERO, SORT_NOTCH).pos, c: P.slot(HERO, SORT_NOTCH).pos, text: `${h[SORT_NOTCH - 1]} < ${SORT_TILE} < ${h[SORT_NOTCH]}`});
  cue(tPlace + 0.95, 'blip', 0.6);
  cue(tPlace + 1.25, 'blip2', 0.5);
  V.look.push({t: tPlace + 0.9, target: [0.1, 0.7, -0.6]});
  V.expr.push({t: tPlace + 1.1, name: 'pensativa'});
  V.expr.push({t: E('c11', -0.3), name: 'emocion'});
  cue(E('c11', -0.25), 'confirm', 0.6);

  // ---- 6. COMPARAR
  fx.push({kind: 'clues', t0: A('c12', -0.3), t1: A('c12', 0, 1) + 0.4, focus: 1, focusAt: A('c12', 0)});
  V.lean.push([tC, 0.36]);
  V.armR.push({t: tC + 0.1, target: {tile: COMPARE_TILE, dy: 0.008}, hand: {pinch: 1}});
  V.armR.push({t: tPut + 0.6, target: 'rest'});
  V.look.push({t: tC, target: {tile: COMPARE_TILE}});
  V.look.push({t: tC + 1.4, target: {person: 3}});
  V.expr.push({t: tC + 1.4, name: 'curiosa'});
  V.lean.push([tPut + 0.7, 0.2]);
  cue(tC + 0.35, 'slide', 0.4);
  cue(tC + 1.35, 'tap1', 0.4);
  fx.push({kind: 'dots', t0: tC + 1.4, t1: E('c14', 0.2), a: add3(slotPos, [0, 0.052 - TILE.h * 0.3, -0.012]), b: add3(slotPos, [0, -TILE.h * 0.3, -0.01]), same: true});
  N.look.push({t: tC + 1.3, target: standCenter(HERO)});
  N.expr.push({t: tC + 1.3, name: 'concentrada'});
  const tYes = A('c14', 0, 0.7);
  N.look.push({t: tYes - 0.2, target: {person: 0}});
  N.expr.push({t: tYes - 0.2, name: 'amable'});
  N.nods.push({t0: tYes, t1: tYes + 0.9, amp: 0.16, kind: 'nod'});
  fx.push({kind: 'bubble', t0: tYes, t1: E('c15', 0.6), at: headOf(3, 0.16), text: 'SÍ', good: true});
  cue(tYes + 0.05, 'yes', 0.9);
  const tNo = A('c15', 0.0);
  N.nods.push({t0: tNo, t1: tNo + 0.8, amp: 0.14, kind: 'shake'});
  N.expr.push({t: tNo, name: 'pensativa'});
  N.expr.push({t: tNo + 0.9, name: 'amable'});
  fx.push({kind: 'bubble', t0: tNo, t1: E('c15', 0.6), at: headOf(3, 0.02), text: 'NO', good: false, dim: true});
  cue(tNo + 0.05, 'no', 0.8);
  V.expr.push({t: tYes + 0.2, name: 'emocion'});
  cue(tPut + 0.5, 'tap3', 0.6);
  [D, M].forEach((a, i) => {
    a.look.push({t: tC + 0.4 + i * 0.2, target: {tile: COMPARE_TILE}});
    a.expr.push({t: tC + 0.4, name: 'curiosa'});
  });

  // ---- 7. Deducción: Valeria tacha números en su tablero
  const tD = sc.deduccion.start;
  const crossSeq: number[] = [];
  const visible = [...STANDS[1], ...STANDS[2], ...STANDS[3], ...FACE_UP_START, REVEALED, NEW_FACE, 32, 5, 57, 35, 41];
  visible.forEach((n) => crossSeq.push(n));
  const others = ALL.filter((n) => !visible.includes(n) && !STANDS[HERO].includes(n));
  // descartes por deducción: casi todos los demás
  others.forEach((n) => crossSeq.push(n));
  const tCrossStart = tD + 0.25;
  const tCrossEnd = E('c16', 0.25);
  const crossTimes = new Map<number, number>();
  crossSeq.forEach((n, i) => crossTimes.set(n, tCrossStart + (i / crossSeq.length) * (tCrossEnd - tCrossStart)));
  const circleTimes = STANDS[HERO].map((_, i) => tCrossEnd + 0.1 + i * 0.12);
  const writeTimes = STANDS[HERO].map((_, i) => A('c17', 0.2 + i * 0.25));
  V.lean.push([tD, 0.14]);
  V.look.push({t: tD, target: {board: 0}});
  V.expr.push({t: tD, name: 'concentrada'});
  V.armR.push({t: tD + 0.05, target: {board: 0}, hand: {pinch: 0.6, curl: 0.5}, marker: true});
  V.armR.push({t: writeTimes[4] + 0.4, target: 'rest', marker: false});
  for (let k = 0; k < 8; k++) cue(tCrossStart + k * ((tCrossEnd - tCrossStart) / 8), 'marker', 0.55 - k * 0.03);
  circleTimes.forEach((t) => cue(t, 'blip', 0.4));
  cue(circleTimes[4] + 0.2, 'confirm', 0.7);
  [D, M, N].forEach((a, i) => {
    a.look.push({t: tD + 0.1 * i, target: {board: i + 1}});
    a.expr.push({t: tD + 0.1 * i, name: 'concentrada'});
    a.lean.push([tD, 0.34]);
    a.armR.push({t: tD + 0.2 + i * 0.1, target: {board: i + 1}, hand: {pinch: 0.6, curl: 0.5}, marker: true});
    a.armR.push({t: sc.final.start + 0.3, target: 'rest', marker: false});
  });

  // ---- 8. Final

  V.expr.push({t: A('c17', 0.4), name: 'pensativa'});
  V.expr.push({t: A('c17', 0, 0.85), name: 'emocion'});
  V.look.push({t: A('c17', 0), target: 'cam'});
  writeTimes.forEach((t) => cue(t, 'marker', 0.35));
  const tShout = A('c18', 0.05);
  V.stand.push([tShout - 0.15, 0]);
  V.stand.push([tShout + 0.35, 1]);
  V.lean.push([tShout, 0.05]);
  V.expr.push({t: tShout, name: 'grito'});
  V.armR.push({t: tShout, target: add3(headOf(0, 0.45), [-0.25, 0.1, 0.12]), hand: {curl: 0.9}, dir: [0, 1, 0], back: [0, 0, 1]});
  V.armL.push({t: tShout, target: add3(headOf(0, 0.45), [0.25, 0.1, 0.12]), hand: {curl: 0.9}, dir: [0, 1, 0], back: [0, 0, 1]});
  V.look.push({t: tShout, target: [0, 0.55, -0.3]});
  cue(tShout, 'gotfive', 1);
  fx.push({kind: 'gotfive', t0: tShout, t1: E('c18', 0.25)});
  [D, M, N].forEach((a, i) => {
    a.look.push({t: tShout + 0.1 + i * 0.05, target: {person: 0}});
    a.expr.push({t: tShout + 0.12 + i * 0.05, name: 'sorpresa'});
    a.lean.push([tShout + 0.1, 0.05]);
  });
  // suspenso: dice sus 5 números (de menor a mayor) y los demás confirman uno a uno
  const tList = E('c18', 0.35);
  const tWin = A('c19', 0, 0.2);
  const stepGap = (A('c19') - tList - 0.4) / 5;
  const stepT = STANDS[HERO].map((_, i) => tList + i * stepGap);
  V.armR.push({t: tList - 0.2, target: add3(headOf(0, 0.12), [-0.18, -0.1, -0.15]), hand: {point: 1, curl: 0.6}, dir: [0, -0.3, -1]});
  V.armL.push({t: tList - 0.2, target: 'rest'});
  V.expr.push({t: tList, name: 'concentrada'});
  V.look.push({t: tList, target: [0, 0.3, -0.3]});
  stepT.forEach((t, i) => {
    cue(t, 'ding', 0.6 + i * 0.06);
    N.nods.push({t0: t + 0.15, t1: t + 0.5, amp: 0.08, kind: 'nod'});
  });
  cue(tList - 0.1, 'suspense', 0.8);
  fx.push({kind: 'guesses', t0: tList - 0.2, t1: tWin + 0.45, nums: STANDS[HERO], truth: STANDS[HERO], step: 5, stepT, who: 'Valeria'});
  STANDS[HERO].forEach((n, i) => fx.push({kind: 'pop', t0: stepT[i], t1: E('c19', 0.4), at: P.slot(HERO, i).pos, text: 'CHECK', color: '#4ce07a', dy: -60}));
  // ¡gana!
  cue(tWin, 'celebrate', 1);
  fx.push({kind: 'confetti', t0: tWin, t1: E('c19', 1.2)});
  V.expr.push({t: tWin - 0.1, name: 'emocion'});
  V.look.push({t: tWin, target: 'cam'});
  V.armR.push({t: tWin, target: add3(headOf(0, 0.5), [-0.28, 0.15, 0.1]), hand: {curl: 0.9}, dir: [0, 1, 0], back: [0, 0, 1]});
  V.armL.push({t: tWin, target: add3(headOf(0, 0.5), [0.28, 0.15, 0.1]), hand: {curl: 0.9}, dir: [0, 1, 0], back: [0, 0, 1]});
  V.nods.push({t0: tWin, t1: tWin + 1.2, amp: 0.05, kind: 'bounce'});
  [D, M, N].forEach((a, i) => {
    a.expr.push({t: tWin + 0.1 * i, name: i === 1 ? 'risa' : 'sorpresa'});
    const s = i + 1;
    a.armR.push({t: tWin + 0.1, target: seatToWorld(s, 0.02, 0.2, 0.52), hand: {curl: 0.1, spread: 0.2}, dir: [0, 1, 0]});
    a.armL.push({t: tWin + 0.1, target: seatToWorld(s, -0.02, 0.22, 0.52), hand: {curl: 0.1, spread: 0.2}, dir: [0, 1, 0]});
    a.armR.push({t: E('c19', 0.4), target: 'rest'});
    a.armL.push({t: E('c19', 0.4), target: 'rest'});
  });
  // ¿y si fallas? Mariana se equivoca en el cuarto número
  const tFail = A('c20', -0.2);
  V.stand.push([tFail - 0.3, 1]);
  V.stand.push([tFail + 0.2, 0]);
  V.armR.push({t: tFail - 0.2, target: 'rest'});
  V.armL.push({t: tFail - 0.2, target: 'rest'});
  V.expr.push({t: tFail, name: 'curiosa'});
  V.look.push({t: tFail, target: {person: 2}});
  M.stand.push([tFail, 0]);
  M.stand.push([tFail + 0.4, 0.55]);
  M.expr.push({t: tFail, name: 'emocion'});
  M.look.push({t: tFail, target: [0, 0.5, 0.5]});
  M.armR.push({t: tFail + 0.1, target: seatToWorld(2, 0.34, 0.66, 0.7), hand: {curl: 0.9}, dir: [0, 1, 0], back: seatToWorld(2, 0, 0, -1)});
  const failStep = WRONG_GUESS.map((_, i) => A('c20', 0.25 + i * 0.32));
  const tWrong = failStep[3];
  fx.push({kind: 'guesses', t0: tFail + 0.1, t1: E('c21', 0.6), nums: WRONG_GUESS, truth: STANDS[2], step: 5, stepT: failStep, who: 'Mariana'});
  failStep.forEach((t, i) => cue(t, i === 3 ? 'wrong' : 'ding', i === 3 ? 0.9 : 0.5));
  const tOut = A('c21', 0.05);
  cue(tOut, 'error', 1);
  fx.push({kind: 'eliminated', t0: tOut, t1: E('c21', 0.65)});
  M.expr.push({t: tWrong, name: 'sorpresa'});
  M.expr.push({t: tOut - 0.1, name: 'triste'});
  M.stand.push([tOut, 0]);
  M.armR.push({t: tWrong, target: 'rest'});
  M.nods.push({t0: tOut, t1: tOut + 0.8, amp: 0.1, kind: 'shake'});
  M.lean.push([tOut, 0.02]);
  [D, N].forEach((a) => {
    a.look.push({t: tFail + 0.1, target: {person: 2}});
    a.expr.push({t: tWrong + 0.05, name: 'sorpresa'});
    a.expr.push({t: tOut + 0.2, name: 'desconcierto'});
  });

  // ---- 9. Cierre
  const tZ = sc.cierre.start;
  fx.push({kind: 'badges', t0: A('c22', 0), t1: E('c22', 0.4)});
  ['badge', 'badge', 'badge'].forEach((id, i) => cue(A('c22', 0, 0.12 + i * 0.3), 'pop', 0.6));
  acts.forEach((a, s) => {
    a.expr.push({t: tZ + 0.1 * s, name: s % 2 ? 'risa' : 'emocion'});
    a.look.push({t: tZ + 0.1 * s, target: {person: (s + 1) % 4}});
    a.lean.push([tZ, 0.18]);
    a.armR.push({t: tZ, target: 'rest'});
    a.armL.push({t: tZ, target: 'rest'});
    a.nods.push({t0: A('c23', 0.1 + s * 0.15), t1: A('c23', 1.2 + s * 0.15), amp: 0.04, kind: 'bounce'});
  });
  M.stand.push([tZ, 0]);
  V.look.push({t: A('c23', 0.2), target: 'cam'});
  V.expr.push({t: A('c23', 0.2), name: 'amable'});
  fx.push({kind: 'endcard', t0: A('c24', -0.25), t1: tl.total + 1});
  cue(A('c24', -0.2), 'whoosh', 0.6);
  cue(A('c24', 0.1), 'stinger', 0.8);
  // pregunta final al espectador
  fx.push({kind: 'ask', t0: A('c25', -0.15), t1: tl.total + 1});
  cue(A('c25', -0.1), 'pop', 0.7);
  cue(A('c25', 0, 0.85), 'question', 0.5);
  acts.forEach((a, s) => {
    a.look.push({t: A('c25', 0.1 + s * 0.08), target: 'cam'});
    a.expr.push({t: A('c25', 0.1 + s * 0.08), name: 'curiosa'});
  });

  // títulos de pista
  fx.push({kind: 'title', t0: A('c10', -0.05), t1: E('c10', 0.4), text: 'ORDENAR', sub: 'PISTA A', color: '#38a9d6'});
  fx.push({kind: 'title', t0: A('c12', -0.05), t1: E('c12', 0.45), text: 'COMPARAR', sub: 'PISTA B', color: '#e58fc4'});
  cue(A('c10', -0.05), 'whoosh', 0.6);
  cue(A('c12', -0.05), 'whoosh', 0.6);
  cue(A('c10', 0.1), 'clue', 0.7);
  cue(A('c12', 0.1), 'clue', 0.7);
  cue(A('c09', 0, 0.55), 'pop', 0.5);
  cue(A('c09', 0, 0.75), 'pop', 0.5);
  cue(A('c05', 0, 0.48), 'blip', 0.4);
  cue(A('c06', 0, 0.4), 'blip', 0.5);

  // Transiciones de escena: barridos suaves
  ['misterio', 'preparacion', 'revelar', 'deduccion', 'final', 'cierre'].forEach((k) => cue(sc[k].start - 0.12, 'whoosh', 0.35));

  // ---------------------------------------------------------------- caja
  const boxBase: V3 = [0.34, 0, 0.34];
  const boxAt = (t: number) => {
    // gancho: cae girando y rebota; cierre: aparece de nuevo en primer plano
    if (t < sc.misterio.start) {
      const k = prog(t, 0.05, boxLand);
      const y = k < 1 ? lerp(0.9, 0, easeOutIn(k)) : Math.abs(Math.sin((t - boxLand) * 14)) * 0.025 * Math.exp(-(t - boxLand) * 6);
      const spin = (1 - easeOut(k)) * 2.4;
      return {pos: [boxBase[0], y, boxBase[2]] as V3, rot: [0.25 * (1 - k), 0.78 + spin, 0.1 * (1 - k)] as V3, scale: 0.8};
    }
    if (t >= tZ - 0.2) {
      const k = easeOut(prog(t, tZ - 0.2, tZ + 0.4));
      return {pos: [boxBase[0], (1 - k) * 0.3, boxBase[2]] as V3, rot: [0, 0.78 + (1 - k) * 1.5, 0] as V3, scale: 0.8 * k};
    }
    return {pos: boxBase, rot: [0, 0.78, 0] as V3, scale: 0};
  };

  // ---------------------------------------------------------------- resolución de personas
  const people0: Pose[] = [];
  const basePose = (s: number): Pose => {
    const yaw = SEAT_YAW[s] + Math.PI;
    return {
      pos: seatToWorld(s, 0, -0.19, SEAT_DIST),
      yaw,
      lean: 0.16,
      twist: 0,
      side: 0,
      look: center,
      nod: 0,
      shake: 0,
      tilt: 0,
      blink: 0,
      expr: mixExpr({}, {}, 0),
      armL: {target: seatToWorld(s, -0.19, 0.015, 0.47), hand: HAND_RELAX},
      armR: {target: seatToWorld(s, 0.19, 0.015, 0.47), hand: HAND_RELAX},
      footL: seatToWorld(s, -0.13, -0.75, SEAT_DIST - 0.36),
      footR: seatToWorld(s, 0.13, -0.75, SEAT_DIST - 0.36),
      breath: 0,
    };
  };
  [0, 1, 2, 3].forEach((s) => people0.push(basePose(s)));

  let camFn: (t: number) => Cam = () => ({pos: [0, 1, 1], target: [0, 0, 0], fov: 40});

  const resolve = (tg: Target, t: number, s: number): V3 => {
    if (tg === 'cam') {
      const c = camFn(t);
      return c.pos;
    }
    if (Array.isArray(tg)) return tg;
    if ('person' in tg) return headOf(tg.person, -0.02);
    if ('tile' in tg) {
      const p = tileAt(tg.tile, t).pos;
      return [p[0], p[1] + (tg.dy ?? 0.01), p[2]];
    }
    if ('stand' in tg) return standCenter(tg.stand);
    if ('board' in tg) {
      const b = boardCenter(tg.board);
      const w = Math.sin(t * 9 + s) * 0.03;
      return seatToWorld(tg.board, w, 0.012, LOCAL.board + 0.01 * Math.cos(t * 7 + s));
      void b;
    }
    return center;
  };

  const numAt = (keys: NumKey[], t: number, dur = 0.45) => {
    let v = keys[0]?.[1] ?? 0;
    let prevT = -1e9;
    let prevV = v;
    for (const [kt, kv] of keys) {
      if (t < kt) break;
      prevV = v;
      prevT = kt;
      v = kv;
    }
    const k = easeIO(prog(t, prevT, prevT + dur));
    return lerp(prevV, v, k);
  };

  const exprAt = (keys: ExprKey[], t: number): Expr => {
    let cur = keys[0];
    let prev = keys[0];
    for (const k of keys) {
      if (t < k.t) break;
      prev = cur;
      cur = k;
    }
    const k = easeIO(prog(t, cur.t, cur.t + 0.35));
    return mixExpr(EXPRESSIONS[prev.name] ?? {}, EXPRESSIONS[cur.name] ?? {}, k);
  };

  const lookAt = (keys: LookKey[], t: number, s: number) => {
    let cur = keys[0];
    let prev = keys[0];
    for (const k of keys) {
      if (t < k.t) break;
      prev = cur;
      cur = k;
    }
    const k = easeIO(prog(t, cur.t, cur.t + 0.4));
    const ke = easeIO(prog(t, cur.t - 0.05, cur.t + 0.18));
    const a = resolve(prev.target, t, s);
    const b = resolve(cur.target, t, s);
    const ea = resolve(prev.eyes ?? prev.target, t, s);
    const eb = resolve(cur.eyes ?? cur.target, t, s);
    return {look: lerp3(a, b, k), eyes: lerp3(ea, eb, ke)};
  };

  const restTarget = (s: number, side: 'L' | 'R', t: number): V3 => {
    const x = side === 'L' ? -0.2 : 0.2;
    return seatToWorld(s, x + Math.sin(t * 0.7 + s) * 0.008, 0.016, 0.47 + Math.cos(t * 0.5 + s * 2) * 0.006);
  };

  const armAt = (keys: ArmKey[], t: number, s: number, side: 'L' | 'R') => {
    let cur = keys[0];
    let prev = keys[0];
    for (const k of keys) {
      if (t < k.t) break;
      prev = cur;
      cur = k;
    }
    const dur = 0.32;
    const k = easeIO(prog(t, cur.t, cur.t + dur));
    const pa = prev.target === 'rest' ? restTarget(s, side, t) : resolve(prev.target, t, s);
    const pb = cur.target === 'rest' ? restTarget(s, side, t) : resolve(cur.target, t, s);
    const p = lerp3(pa, pb, k);
    p[1] += Math.sin(k * Math.PI) * (cur.lift ?? 0.05) * (prev === cur ? 0 : 1);
    const ha: HandShape = {...HAND_RELAX, ...(prev.target === 'rest' ? {} : prev.hand)};
    const hb: HandShape = {...HAND_RELAX, ...(cur.target === 'rest' ? {} : cur.hand)};
    const hand: HandShape = {curl: lerp(ha.curl, hb.curl, k), pinch: lerp(ha.pinch, hb.pinch, k), point: lerp(ha.point, hb.point, k), spread: lerp(ha.spread, hb.spread, k)};
    const dir = cur.dir && k > 0.5 ? cur.dir : prev.dir && k <= 0.5 ? prev.dir : undefined;
    const back = cur.back && k > 0.5 ? cur.back : prev.back && k <= 0.5 ? prev.back : undefined;
    const marker = k > 0.5 ? !!cur.marker : !!prev.marker;
    return {target: p, hand, dir, back, marker};
  };

  const gestures = (a: Acts, t: number) => {
    let nod = 0;
    let shake = 0;
    let bounce = 0;
    for (const g of a.nods) {
      if (t < g.t0 || t > g.t1) continue;
      const u = prog(t, g.t0, g.t1);
      const env = Math.sin(u * Math.PI);
      if (g.kind === 'nod') nod += Math.sin(u * Math.PI * 4) * g.amp * env;
      else if (g.kind === 'shake') shake += Math.sin(u * Math.PI * 5) * g.amp * env;
      else bounce += Math.abs(Math.sin(u * Math.PI * 4)) * g.amp * env;
    }
    return {nod, shake, bounce};
  };

  const blinkAt = (t: number, s: number) => {
    const period = 3.1 + s * 0.37;
    const cycle = Math.floor((t + s * 1.3) / period);
    const local = (t + s * 1.3) % period;
    const at0 = 0.4 + hash(cycle * 7 + s) * (period - 0.8);
    const d = local - at0;
    if (d < 0 || d > 0.16) return 0;
    return Math.sin((d / 0.16) * Math.PI);
  };

  const personAt = (s: number, t: number): Pose => {
    const a = acts[s];
    const p = basePose(s);
    const standK = numAt(a.stand, t, 0.4);
    const lean = numAt(a.lean, t, 0.5) + Math.sin(t * 0.8 + s) * 0.012;
    const twist = numAt(a.twist, t, 0.5) + Math.sin(t * 0.5 + s * 2) * 0.02;
    const g = gestures(a, t);
    const {look, eyes} = lookAt(a.look, t, s);
    const al = armAt(a.armL, t, s, 'L');
    const ar = armAt(a.armR, t, s, 'R');
    const pos = seatToWorld(s, 0, -0.19 + standK * 0.36 + g.bounce, SEAT_DIST + standK * 0.12);
    return {
      ...p,
      pos,
      lean: lean * (1 - standK * 0.6),
      twist,
      look,
      eyes,
      nod: g.nod,
      shake: g.shake + Math.sin(t * 0.9 + s) * 0.015,
      tilt: Math.sin(t * 0.6 + s * 1.7) * 0.03,
      blink: blinkAt(t, s),
      expr: exprAt(a.expr, t),
      armL: {target: al.target, hand: al.hand, dir: al.dir, back: al.back, marker: al.marker},
      armR: {target: ar.target, hand: ar.hand, dir: ar.dir, back: ar.back, marker: ar.marker},
      footL: seatToWorld(s, -0.13, -0.75, SEAT_DIST - 0.36 + standK * 0.2),
      footR: seatToWorld(s, 0.13, -0.75, SEAT_DIST - 0.36 + standK * 0.2),
      breath: t * ((Math.PI * 2) / 3.6) + s,
    };
  };

  // ---------------------------------------------------------------- cámara (planos por escena)
  const shots: Shot[] = [];
  const shot = (t0: number, t1: number, from: Cam, to: Cam, ease = easeIO, shake = 1) => shots.push({t0, t1, from, to, ease, shake});
  const C = (pos: V3, target: V3, fov = 35): Cam => ({pos, target, fov});

  // 1. Gancho: gran plano general (cae la caja) → corte en el impacto → acercamiento a Valeria
  shot(0, boxLand + 0.12, C([1.2, 0.9, 1.3], [0.2, 0.0, 0.2], 40), C([1.0, 0.72, 1.1], [0.28, 0.02, 0.28], 37), easeOut);
  shot(boxLand + 0.12, sc.gancho.end, C([0.3, 0.5, 0.0], add3(headOf(0), [0.0, -0.07, 0]), 38), C([0.16, 0.46, -0.12], add3(headOf(0), [0, -0.05, 0]), 31));
  // 2. Misterio: números al frente y su cara detrás de la pantalla → órbita alrededor de Valeria → cenital
  shot(sc.misterio.start, A('c03', -0.1), C([0.06, 0.1, -0.32], [0, 0.2, 0.42], 38), C([0.02, 0.12, -0.24], [0, 0.21, 0.42], 36));
  const hc = headOf(0, -0.02);
  shots.push({
    t0: A('c03', -0.1),
    t1: A('c04', -0.2),
    from: C([0, 0, 0], [0, 0, 0]),
    to: C([0, 0, 0], [0, 0, 0]),
    ease: easeIO,
    fn: (k) => {
      // de frente (ángulo π, hacia el centro) a su espalda (ángulo ~0.35), pasando por su derecha
      const ang = lerp(Math.PI * 0.98, 0.3, k);
      const r = lerp(0.62, 0.72, k);
      const y = lerp(0.42, 0.62, k);
      return {pos: [hc[0] + Math.sin(ang) * r, y, hc[2] + Math.cos(ang) * r], target: lerp3(hc, [0, 0.05, -0.2], smooth(k)), fov: lerp(34, 40, k)};
    },
  });
  shot(A('c04', -0.2), sc.misterio.end, C([0.05, 1.32, 0.4], [0, 0, 0.03], 52), C([0.02, 1.25, 0.32], [0, 0, 0.02], 50));
  // 3. Preparación
  shot(sc.preparacion.start, A('c06', -0.1), C([0.05, 1.25, 0.5], [0, 0, 0], 46), C([-0.08, 1.15, 0.32], [0, 0, 0.02], 44));
  shot(A('c06', -0.1), A('c07', -0.2), C([0.32, 0.34, -0.16], [-0.1, 0.06, 0.26], 42), C([0.26, 0.31, -0.1], [-0.08, 0.05, 0.27], 39));
  shot(A('c07', -0.2), sc.preparacion.end, C([0.0, 0.66, 0.4], [0, 0, 0.04], 40), C([0.0, 0.58, 0.34], [0, 0, 0.07], 37));
  // 4. Revelar (desde la esquina Valeria–Andrés) → Diego tacha en su tablero
  shot(sc.revelar.start, tCross - 0.1, C([-0.44, 0.4, -0.32], [0.03, 0.09, 0.2], 40), C([-0.36, 0.36, -0.24], [0.03, 0.11, 0.24], 37));
  shot(tCross - 0.1, sc.revelar.end, C([-0.5, 0.36, -0.22], add3(boardCenter(1), [0.0, 0, 0.02]), 38), C([-0.48, 0.3, -0.18], add3(boardCenter(1), [0, 0, 0.02]), 34));
  // 5. Pistas / Ordenar
  shot(sc.pistas.start, A('c10', 0.1), C([0.0, 0.5, 0.4], [0, 0, 0.12], 36), C([0.0, 0.44, 0.34], [0, 0, 0.12], 33));
  shot(A('c10', 0.1), tPlace - 0.6, C([-0.48, 0.46, 0.56], [-0.12, 0.02, 0.15], 40), C([-0.42, 0.42, 0.5], [-0.14, 0.02, 0.17], 38));
  shot(tPlace - 0.6, tPlace + 0.75, C([0.3, 0.33, -0.12], [-0.1, 0.06, 0.26], 40), C([0.25, 0.3, -0.06], [-0.06, 0.05, 0.27], 37));
  shot(tPlace + 0.75, sc.ordenar.end, C([-0.08, 0.16, -0.14], add3(standCenter(HERO), [-0.02, 0.0, 0]), 36), C([-0.05, 0.17, -0.08], add3(standCenter(HERO), [-0.02, 0.01, 0]), 32));
  // 6. Comparar
  shot(sc.comparar.start, tC + 1.2, C([0.3, 0.42, -0.12], [-0.02, 0.06, 0.28], 40), C([0.16, 0.3, -0.06], add3(slotPos, [0, 0.04, 0]), 36));
  shot(tC + 1.2, tYes - 0.25, C(add3(slotPos, [0.03, 0.05, -0.2]), add3(slotPos, [0, 0.035, 0]), 32), C(add3(slotPos, [0.015, 0.05, -0.15]), add3(slotPos, [0, 0.033, 0]), 30));
  shot(tYes - 0.25, sc.comparar.end, C([-0.3, 0.42, 0.12], add3(headOf(3), [0, -0.08, 0]), 40), C([-0.24, 0.42, 0.16], add3(headOf(3), [0, -0.07, 0]), 37));
  // 7. Deducción: tablero de Valeria sobre su hombro izquierdo
  const bc = boardCenter(0);
  shot(sc.deduccion.start, sc.deduccion.end, C([0, 0.3, 0.5], add3(bc, [0, 0, -0.008]), 40), C([0, 0.25, 0.49], add3(bc, [0, 0, -0.006]), 38));
  // 8. Final
  shot(sc.final.start, tShout - 0.05, C(add3(headOf(0), [0, 0.02, -0.58]), add3(headOf(0), [0, -0.03, 0]), 32), C(add3(headOf(0), [0, 0.02, -0.44]), add3(headOf(0), [0, -0.02, 0]), 29));
  shot(tShout - 0.05, tList - 0.1, C([0.0, 0.32, -0.42], [0, 0.72, 0.7], 42), C([0.04, 0.3, -0.5], [0, 0.72, 0.7], 44), easeOut, 2);
  shot(tList - 0.1, tWin, C([0.03, 0.16, -0.2], add3(standCenter(HERO), [0, 0.02, 0]), 40), C([0.0, 0.17, -0.12], add3(standCenter(HERO), [0, 0.02, 0]), 38));
  shot(tWin, tFail - 0.05, C([0.6, 0.5, -0.6], add3(headOf(0, 0.34), [0, 0, 0]), 46), C([0.45, 0.46, -0.7], add3(headOf(0, 0.34), [0, 0, 0]), 48), easeIO, 1.5);
  shot(tFail - 0.05, tOut - 0.15, C(add3(headOf(2), [0.1, 0.0, 0.62]), add3(headOf(2, 0.24), [0, 0, 0]), 42), C(add3(headOf(2), [0.05, 0.02, 0.54]), add3(headOf(2, 0.22), [0, 0, 0]), 40));
  shot(tOut - 0.15, sc.final.end, C(add3(headOf(2), [0.06, 0.04, 0.55]), add3(headOf(2, -0.02), [0, 0, -0.05]), 38), C(add3(headOf(2), [0.04, 0.03, 0.48]), add3(headOf(2, -0.02), [0, 0, -0.05]), 36));
  // 9. Cierre: la caja y luego todo el grupo
  shot(sc.cierre.start, A('c23', -0.2), C([0.68, 0.3, 0.78], add3(boxBase, [0, 0.05, 0]), 36), C([0.58, 0.27, 0.6], add3(boxBase, [0, 0.05, 0]), 33));
  shot(A('c23', -0.2), tl.total + 1, C([1.45, 1.05, 1.55], [0, 0.1, 0], 40), C([1.7, 1.3, 1.8], [0, 0.05, 0], 40), easeOut);

  const camAt = (t: number): Cam => {
    const sh = shots.find((x) => t >= x.t0 && t < x.t1) ?? shots[shots.length - 1];
    const k = (sh.ease ?? easeIO)(prog(t, sh.t0, sh.t1));
    const base = sh.fn ? sh.fn(k) : null;
    const pos = base ? (base.pos.slice() as V3) : lerp3(sh.from.pos, sh.to.pos, k);
    const target = base ? (base.target.slice() as V3) : lerp3(sh.from.target, sh.to.target, k);
    if (base) return {pos: [pos[0] + Math.sin(t * 1.3) * 0.004, pos[1] + Math.sin(t * 1.7 + 1) * 0.003, pos[2]], target, fov: base.fov};
    const amp = 0.004 * (sh.shake ?? 1);
    pos[0] += Math.sin(t * 1.3) * amp + Math.sin(t * 2.9) * amp * 0.4;
    pos[1] += Math.sin(t * 1.7 + 1) * amp * 0.8;
    target[0] += Math.sin(t * 1.1 + 2) * amp * 0.5;
    return {pos, target, fov: lerp(sh.from.fov, sh.to.fov, k)};
  };
  camFn = camAt;

  // ---------------------------------------------------------------- tablero de Valeria
  const heroBoardAt = (t: number): World['heroBoard'] => {
    if (t < sc.deduccion.start || t >= sc.cierre.start) return {crosses: [], circles: [], written: []};
    const crosses = crossSeq.map((n) => ({n, p: prog(t, crossTimes.get(n) as number, (crossTimes.get(n) as number) + 0.12)})).filter((c) => c.p > 0);
    const circles = STANDS[HERO].map((n, i) => ({n, p: prog(t, circleTimes[i], circleTimes[i] + 0.25)}));
    const written = STANDS[HERO].map((n, i) => ({i, n, p: prog(t, writeTimes[i], writeTimes[i] + 0.2)}));
    return {crosses, circles, written};
  };

  const glowAt = (n: number, t: number) => {
    let g = 0;
    if (n === REVEALED) g = Math.max(g, prog(t, tGrab + 1.0, tGrab + 1.2) * (1 - prog(t, tGrab + 2.3, tGrab + 2.8)));
    if (n === SORT_TILE) g = Math.max(g, prog(t, tPlace + 0.8, tPlace + 1.0) * (1 - prog(t, E('c11', 0.1), E('c11', 0.4))));
    if (n === COMPARE_TILE || n === STANDS[HERO][COMPARE_SLOT]) g = Math.max(g, prog(t, tC + 1.4, tC + 1.6) * (1 - prog(t, E('c14', 0), E('c14', 0.3))));
    if (FACE_UP_START.includes(n) || n === REVEALED) g = Math.max(g, prog(t, tFace + 1.3, tFace + 1.5) * (1 - prog(t, E('c07', 0.1), E('c07', 0.4))));
    const hi = STANDS[HERO].indexOf(n);
    if (hi >= 0) {
      g = Math.max(g, prog(t, A('c02', 0.6 + hi * 0.22), A('c02', 0.8 + hi * 0.22)) * (1 - prog(t, E('c02', 0.2), E('c02', 0.5))));
      g = Math.max(g, prog(t, stepT[hi], stepT[hi] + 0.1) * (1 - prog(t, E('c19', 0), E('c19', 0.4))));
    }
    return g;
  };
  const bumpAt = (n: number, t: number) => {
    const hi = STANDS[HERO].indexOf(n);
    if (hi < 0) return 1;
    const d = t - stepT[hi];
    return d > 0 && d < 0.35 ? 1 + Math.sin((d / 0.35) * Math.PI) * 0.35 : 1;
  };

  const world = (t: number): World => {
    const tiles = ALL.map((n) => {
      const s = tileAt(n, t);
      return {n, pos: s.pos, rot: s.rot, glow: glowAt(n, t), scale: bumpAt(n, t)};
    });
    const people = [0, 1, 2, 3].map((s) => personAt(s, t));
    // marcas en los tableros de los demás: van aumentando con la partida
    const progress = t < sc.preparacion.start ? 0.35 : t < sc.revelar.start ? 0 : t < sc.deduccion.start ? 0.2 : 0.45 + prog(t, sc.deduccion.start, sc.final.start) * 0.35;
    const boardMarks = [0, 1, 2, 3].map((s) => (s === HERO && t >= sc.deduccion.start ? 0 : Math.floor(progress * 50 + s * 2)));
    const setup = t >= sc.preparacion.start && t < sc.revelar.start ? easeOut(prog(t, sc.preparacion.start + 0.05, sc.preparacion.start + 0.9)) : 1;
    return {tiles, people, heroBoard: heroBoardAt(t), boardMarks, box: boxAt(t), screens: setup, grey: prog(t, tOut, tOut + 0.3) * (1 - prog(t, E('c21', 0.3), E('c21', 0.6)))};
  };

  cues.sort((a, b) => a.t - b.t);
  return {world, camera: camAt, fx, cues};
};

// caída con aceleración y frenado final
const easeOutIn = (t: number) => (t < 1 ? t * t * (2.2 - 1.2 * t) : 1);
export const colorName = (n: number) => colorOf(n);
export const _unused = [smooth, THREE];
