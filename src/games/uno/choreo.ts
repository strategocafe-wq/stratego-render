import {HAND_RELAX, HandShape} from '../../explainer/personajes/rig';
import {carta, Carta, CARD, V3} from './cartas';
import {Timeline, wordTime} from './timeline';

/**
 * Coreografía de «Cómo se juega VERDADERAMENTE al UNO». Todo es función pura del tiempo:
 * cartas, manos con manga, cámara, gráficos 2D y efectos de sonido, anclados a cada frase.
 */

// ============================================================================ utilidades
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number) => t * t * t;
const prog = (t: number, a: number, b: number) => clamp((t - a) / Math.max(1e-4, b - a));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ============================================================================ mesa
/** Asientos: 0 = tú (abajo, +z), 1 = primo (izquierda), 2 = tía (arriba), 3 = amigo (derecha). El turno pasa a la izquierda: 0→1→2→3. */
export const SEAT_YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
export const seatToWorld = (seat: number, x: number, y: number, z: number): V3 => {
  const a = SEAT_YAW[seat];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c * x + s * z, y, -s * x + c * z];
};
export const SEATS = [
  {nombre: 'TÚ', sleeve: '#26375e', cuff: '#f2c14e', skin: '#d9a27c'},
  {nombre: 'PRIMO', sleeve: '#7a3b69', cuff: '#e8e1d6', skin: '#c68a62'},
  {nombre: 'TÍA', sleeve: '#1f7a7a', cuff: '#f2d0a4', skin: '#f0c2a0'},
  {nombre: 'AMIGO', sleeve: '#b5651d', cuff: '#2b2b2b', skin: '#8d5a3b'},
];
export const DRAW: V3 = [-0.13, 0, -0.015];
export const DISCARD: V3 = [0.1, 0, 0.0];

export type Place = {pos: V3; rot: V3};
const FU = -Math.PI / 2; // boca arriba
const FD = Math.PI / 2; // boca abajo

/** Abanico de una mano sobre la mesa. */
export const fan = (seat: number, i: number, n: number, faceUp: boolean): Place => {
  const R = 0.27;
  const pivotZ = 0.68;
  const spread = Math.min(0.15, 0.95 / Math.max(1, n));
  const a = (i - (n - 1) / 2) * spread;
  const pos = seatToWorld(seat, Math.sin(a) * R, 0.0008 + i * 0.0015, pivotZ - Math.cos(a) * R);
  const yaw = SEAT_YAW[seat] - a;
  return {pos, rot: [faceUp ? FU : FD, yaw, 0]};
};
export const pile = (k: number): Place => ({pos: add3(DISCARD, [(hash(k) - 0.5) * 0.018, 0.0008 + k * 0.0015, (hash(k + 9) - 0.5) * 0.018]), rot: [FU, (hash(k + 3) - 0.5) * 0.7, 0]});
const deckTop = (n: number): Place => ({pos: add3(DRAW, [0, 0.0008 + n * 0.0011, 0]), rot: [FD, 0.08, 0]});
const offTable = (seat: number, x = 0): Place => ({pos: seatToWorld(seat, x, 0.12, 0.8), rot: [FD, SEAT_YAW[seat], 0]});

// ============================================================================ tipos
type Move = {t0: number; t1: number; to: Place; arc: number; spin: number; ease: (t: number) => number};
type Ent = {id: string; c: Carta; init: Place; moves: Move[]; from?: number};
type ArmKey = {t: number; target: V3 | 'off' | {card: string; dy?: number}; hand?: Partial<HandShape>};

export type Fx =
  | {kind: 'stamp'; t0: number; t1: number; text: string; color: string; y?: number; rot?: number}
  | {kind: 'title'; t0: number; t1: number; text: string; sub?: string; color: string}
  | {kind: 'label'; t0: number; t1: number; at: V3; text: string; color?: string; dy?: number; size?: number}
  | {kind: 'emoji'; t0: number; t1: number; at: V3; text: string; dy?: number; size?: number}
  | {kind: 'counter'; t0: number; t1: number; steps: Array<{t: number; text: string}>; color: string}
  | {kind: 'mark'; t0: number; t1: number; at: V3; good: boolean; dy?: number}
  | {kind: 'snow'; t0: number; t1: number}
  | {kind: 'confetti'; t0: number; t1: number}
  | {kind: 'stop'; t0: number; t1: number}
  | {kind: 'lupa'; t0: number; t1: number; path: V3[]}
  | {kind: 'countdown'; t0: number; t1: number}
  | {kind: 'tia'; t0: number; t1: number; cross: number[]}
  | {kind: 'bubble'; t0: number; t1: number; at: V3; text: string; color: string}
  | {kind: 'turn'; t0: number; t1: number; from: number; to: number; text?: string}
  | {kind: 'endcard'; t0: number; t1: number}
  | {kind: 'flash'; t0: number; t1: number}
  | {kind: 'ff'; t0: number; t1: number};

export type Cue = {t: number; id: string; vol: number};
export type Cam = {pos: V3; target: V3; fov: number};
export type World = {
  cards: Array<{id: string; c: Carta; pos: V3; rot: V3; glow: number; glowColor: string; scale: number}>;
  arms: Array<{seat: number; target: V3; dir: V3; hand: HandShape; visible: boolean}>;
  deck: number;
  grey: number;
  dim: number;
};
export type Choreo = {world: (t: number) => World; camera: (t: number) => Cam; fx: Fx[]; cues: Cue[]; freeze: Array<[number, number]>};

// ============================================================================ escena
class Escena {
  ents: Ent[] = [];
  arms: ArmKey[][] = [[], [], [], []];
  glows: Array<{id: string; t0: number; t1: number; color: string}> = [];
  deck: Array<[number, number]> = [];
  constructor(public t0: number, public t1: number) {}
  add(id: string, c: Carta | string, init: Place, from?: number) {
    this.ents.push({id, c: typeof c === 'string' ? carta(c) : c, init, moves: [], from});
    return id;
  }
  mv(id: string, t0: number, dur: number, to: Place, arc = 0.06, spin = 0, ease = easeIO) {
    const e = this.ents.find((x) => x.id === id);
    if (!e) throw new Error(`carta ${id}`);
    e.moves.push({t0, t1: t0 + dur, to, arc, spin, ease});
  }
  arm(seat: number, t: number, target: ArmKey['target'], hand?: Partial<HandShape>) {
    this.arms[seat].push({t, target, hand});
  }
  glow(id: string, t0: number, t1: number, color = '#ffe066') {
    this.glows.push({id, t0, t1, color});
  }
  place(id: string, t: number): Place & {moving: boolean} {
    const e = this.ents.find((x) => x.id === id) as Ent;
    let cur = e.init;
    for (const m of e.moves) {
      if (t < m.t0) break;
      if (t >= m.t1) {
        cur = m.to;
        continue;
      }
      const k = m.ease(prog(t, m.t0, m.t1));
      const pos = lerp3(cur.pos, m.to.pos, k);
      pos[1] += Math.sin(k * Math.PI) * m.arc;
      const rot = lerp3(cur.rot, m.to.rot, k);
      rot[1] += m.spin * Math.sin(k * Math.PI);
      return {pos, rot, moving: true};
    }
    return {...cur, moving: false};
  }
}

const HANDS: Record<string, Partial<HandShape>> = {
  pinch: {pinch: 1, curl: 0.25},
  flat: {curl: 0.1, spread: 0.2},
  point: {point: 1, curl: 0.7},
  fist: {curl: 1},
  wave: {curl: 0.05, spread: 0.8},
};

export const makeChoreo = (tl: Timeline): Choreo => {
  const A = (id: string, off = 0, rel = 0) => tl.byId[id].start + rel * (tl.byId[id].end - tl.byId[id].start) + off;
  const E = (id: string, off = 0) => tl.byId[id].end + off;
  const W = (id: string, word: string, off = 0) => wordTime(tl.byId[id], word) + off;
  const sc = tl.scenes;
  const fx: Fx[] = [];
  const cues: Cue[] = [];
  const cue = (t: number, id: string, vol = 1) => cues.push({t, id, vol});
  const freeze: Array<[number, number]> = [];
  const escenas: Escena[] = [];
  const dims: Array<[number, number, number]> = [];
  const greys: Array<[number, number, number]> = [];

  /** Jugar una carta desde una mano hasta el descarte, con el brazo. */
  const jugar = (es: Escena, seat: number, id: string, t: number, k: number, dur = 0.42, slam = true) => {
    es.arm(seat, t - 0.32, {card: id, dy: 0.004}, HANDS.pinch);
    es.mv(id, t, dur, pile(k), 0.07, (hash(k) - 0.5) * 1.5, slam ? easeIn : easeIO);
    es.arm(seat, t + dur + 0.15, 'off');
    cue(t + dur - 0.02, slam ? 'slap' : 'place', slam ? 0.8 : 0.6);
    cue(t, 'swish', 0.35);
  };
  /** Robar una carta del mazo a una mano. */
  const robar = (es: Escena, seat: number, id: string, t: number, to: Place, dur = 0.38, conBrazo = true) => {
    if (conBrazo) {
      es.arm(seat, t - 0.25, add3(DRAW, [0, 0.02, 0]), HANDS.pinch);
      es.arm(seat, t + dur + 0.05, 'off');
    }
    es.mv(id, t, dur, to, 0.06, 0.4);
    cue(t, 'deal', 0.45);
  };

  // ======================================================================== 1. GANCHO
  {
    const es = new Escena(0, sc.basicas.start);
    const tFreeze = E('c02', 0.05);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 5; i++) es.add(`h${s}-${i}`, s === 0 ? ['r4', 'v9', 'a1', 'zsalta', 'r8'][i] : 'r1', fan(s, i, 5, s === 0));
    es.add('base', 'r5', pile(0));
    const seq = ['r+2', 'a+2', '+4', 'v+2', '+4', 'z+2', '+4', 'r+2', '+4', 'a+2', '+4', 'v+2', '+4'];
    const t0 = 0.25;
    const step = (tFreeze - 0.35 - t0) / seq.length;
    let total = 0;
    const steps: Array<{t: number; text: string}> = [];
    seq.forEach((c, k) => {
      const seat = (k + 1) % 4;
      const id = es.add(`s${k}`, c, offTable(seat, (hash(k) - 0.5) * 0.2));
      const t = t0 + k * step;
      es.arm(seat, t - 0.05, {card: id, dy: 0.004}, HANDS.pinch);
      es.mv(id, t, 0.3, pile(k + 1), 0.09, (hash(k + 5) - 0.5) * 2.4, easeIn);
      es.arm(seat, t + 0.42, 'off');
      cue(t + 0.28, 'slap', 0.55 + 0.03 * k);
      total += c === '+4' ? 4 : 2;
      steps.push({t: t + 0.3, text: `+${total}`});
    });
    fx.push({kind: 'counter', t0: t0 + 0.2, t1: E('c03', 0.2), steps, color: '#ff3b3b'});
    freeze.push([tFreeze, sc.basicas.start]);
    greys.push([tFreeze, sc.basicas.start - 0.2, 0.85]);
    cue(tFreeze, 'freeze', 0.9);
    cue(tFreeze + 0.05, 'alarm', 0.75);
    fx.push({kind: 'flash', t0: tFreeze, t1: tFreeze + 0.35});
    fx.push({kind: 'stamp', t0: tFreeze + 0.3, t1: E('c03', 0.15), text: 'INCORRECTO', color: '#ff2a2a'});
    cue(tFreeze + 0.32, 'stamp', 1);
    fx.push({kind: 'emoji', t0: W('c03', 'destruir'), t1: E('c03', 0.2), at: seatToWorld(1, 0, 0.05, 0.42), text: '💔', size: 130});
    fx.push({kind: 'emoji', t0: W('c03', 'amistades.', -0.2), t1: E('c03', 0.2), at: seatToWorld(3, 0, 0.05, 0.42), text: '😤', size: 120});
    cue(W('c03', 'destruir'), 'pop', 0.6);
    cue(W('c03', 'amistades.', -0.2), 'pop', 0.6);
    escenas.push(es);
  }

  // ======================================================================== 2. BÁSICAS
  {
    const es = new Escena(sc.basicas.start, sc.masdos.start);
    const t0 = es.t0;
    // barajar: el mazo se divide, se intercala y se cierra
    for (let k = 0; k < 14; k++) es.add(`sh${k}`, 'r1', deckTop(k));
    const tSh = A('c04', 0.15);
    for (let k = 0; k < 14; k++) {
      const left = k % 2 === 0;
      es.mv(`sh${k}`, tSh + k * 0.015, 0.3, {pos: add3(DRAW, [left ? -0.06 : 0.06, 0.001 * k, 0.02]), rot: [FD, left ? 0.4 : -0.4, 0]}, 0.02);
      es.mv(`sh${k}`, tSh + 0.6 + k * 0.045, 0.22, {pos: add3(DRAW, [0, 0.03 + 0.0011 * k, 0]), rot: [FD, 0.08, 0]}, 0.05);
      es.mv(`sh${k}`, tSh + 1.35, 0.2, deckTop(k), 0);
    }
    cue(tSh + 0.05, 'shuffle', 0.9);
    es.deck.push([t0, 60], [tSh + 1.5, 60]);
    // reparto: 7 cartas a cada jugador
    const hands: string[][] = [
      ['r3', 'zsalta', 'v8', 'a6', 'r9', '+4', 'a2'],
      ['v3', 'z1', 'a9', 'r6', 'v0', 'comodin', 'z7'],
      ['vsalta', 'a4', 'r2', 'z5', 'v6', 'a8', 'r+2'],
      ['a7', 'z9', 'v4', 'r1', 'a+2', 'z3', 'v1'],
    ];
    const tDeal = A('c05', 0.1);
    const dealStep = (E('c05', 0.35) - tDeal) / 28;
    for (let i = 0; i < 7; i++) {
      for (let s = 0; s < 4; s++) {
        const id = es.add(`d${s}-${i}`, hands[s][i], deckTop(30));
        const t = tDeal + (i * 4 + s) * dealStep;
        es.mv(id, t, 0.3, fan(s, i, 7, s === 0), 0.05, 1.2);
        if ((i * 4 + s) % 2 === 0) cue(t, 'deal', 0.4);
      }
    }
    es.deck.push([tDeal, 60], [E('c05', 0.4), 32]);
    for (let s = 0; s < 4; s++) fx.push({kind: 'label', t0: tDeal + (24 + s) * dealStep + 0.3, t1: A('c06', 0.8), at: seatToWorld(s, 0, 0.02, 0.36), text: '7', color: '#ffd84a', size: 64});
    cue(E('c05', 0.2), 'pop', 0.5);
    // carta inicial y ejemplos válidos
    const tStart = A('c06', 0.05);
    const ini = es.add('ini', 'r7', deckTop(31));
    es.mv(ini, tStart, 0.35, pile(0), 0.05);
    cue(tStart + 0.33, 'place', 0.6);
    es.deck.push([tStart, 31]);
    // tu mano: r3 (COLOR), primo: v3 (NÚMERO), tía: vsalta (salta al amigo), tú: zsalta (SÍMBOLO)
    const tCol = W('c06', 'color,', -0.55);
    const tNum = W('c06', 'número', -0.5);
    const tSym = W('c06', 'símbolo.', -0.55);
    const tVs = (tNum + tSym) / 2 - 0.05;
    jugar(es, 0, 'd0-0', tCol, 1, 0.38, false);
    es.glow('d0-0', tCol + 0.4, tNum - 0.2, '#ff5a5a');
    es.glow('ini', tCol + 0.4, tNum - 0.2, '#ff5a5a');
    fx.push({kind: 'label', t0: tCol + 0.4, t1: tNum - 0.1, at: add3(DISCARD, [0, 0.02, -0.13]), text: 'COLOR ✓', color: '#ff6b6b', size: 56});
    jugar(es, 1, 'd1-0', tNum, 2, 0.38, false);
    es.glow('d1-0', tNum + 0.4, tVs, '#ffe066');
    fx.push({kind: 'label', t0: tNum + 0.4, t1: tVs + 0.1, at: add3(DISCARD, [0, 0.02, -0.13]), text: 'NÚMERO ✓', color: '#ffe066', size: 56});
    jugar(es, 2, 'd2-0', tVs, 3, 0.34, false);
    fx.push({kind: 'emoji', t0: tVs + 0.35, t1: tSym + 0.3, at: seatToWorld(3, 0, 0.04, 0.4), text: '🚫', size: 100});
    jugar(es, 0, 'd0-1', tSym, 4, 0.38, false);
    es.glow('d0-1', tSym + 0.4, E('c06', 0.4), '#5fd0ff');
    fx.push({kind: 'label', t0: tSym + 0.4, t1: E('c06', 0.4), at: add3(DISCARD, [0, 0.02, -0.13]), text: 'SÍMBOLO ✓', color: '#5fd0ff', size: 56});
    // reacomodar tu mano (5 cartas)
    const tRe = tSym + 0.6;
    [2, 3, 4, 5, 6].forEach((i, k) => es.mv(`d0-${i}`, tRe, 0.3, fan(0, k, 5, true), 0.01));
    // avance rápido: te quedas sin cartas
    const tFF = A('c07', 0.2);
    fx.push({kind: 'ff', t0: tFF, t1: W('c07', 'gana', -0.1)});
    [2, 3, 4, 5, 6].forEach((i, k) => {
      const t = tFF + k * ((W('c07', 'gana', -0.3) - tFF) / 5);
      es.mv(`d0-${i}`, t, 0.25, pile(5 + k), 0.05, 1, easeIn);
      cue(t + 0.23, 'place', 0.35);
    });
    const tWin = W('c07', 'gana', -0.05);
    fx.push({kind: 'emoji', t0: tWin, t1: E('c07', 0.5), at: seatToWorld(0, 0, 0.05, 0.4), text: '🏆', size: 150});
    fx.push({kind: 'label', t0: tWin + 0.1, t1: E('c07', 0.5), at: seatToWorld(0, 0, 0.05, 0.25), text: '¡GANA LA RONDA!', color: '#ffd84a', size: 58});
    cue(tWin, 'win', 0.7);
    escenas.push(es);
  }

  // ======================================================================== 3. NO SE ACUMULAN LOS +2
  {
    const es = new Escena(sc.masdos.start, sc.mascuatro.start);
    const mine = ['v7', 'a+2', 'r1', 'z4', 'a3'];
    mine.forEach((c, i) => es.add(`m${i}`, c, fan(0, i, 5, true)));
    for (let s = 1; s < 4; s++) for (let i = 0; i < 6; i++) es.add(`o${s}-${i}`, 'r1', fan(s, i, 6, false));
    es.add('top', 'z6', pile(0));
    es.deck.push([es.t0, 40]);
    fx.push({kind: 'title', t0: A('c08', -0.1), t1: E('c08', 0.35), text: 'MENTIRA #1', sub: 'NO SE ACUMULAN LOS +2', color: '#ff3b3b'});
    cue(A('c08', -0.1), 'whoosh', 0.6);
    cue(A('c08', 0.1), 'stamp', 0.7);
    // el amigo (antes de ti) tira un +2
    const t1 = A('c09', 0.1);
    const p2 = es.add('p2', 'z+2', offTable(3));
    es.arm(3, t1 - 0.1, {card: p2, dy: 0.004}, HANDS.pinch);
    es.mv(p2, t1, 0.35, pile(1), 0.08, 1.2, easeIn);
    es.arm(3, t1 + 0.5, 'off');
    cue(t1 + 0.33, 'slap', 0.9);
    fx.push({kind: 'emoji', t0: t1 + 0.35, t1: t1 + 1.6, at: seatToWorld(3, 0, 0.05, 0.38), text: '😈', size: 110});
    // intentas defenderte con otro +2: se detiene en el aire
    const tTry = W('c09', 'defenderte', -0.3);
    const tStop = W('c09', 'no', -0.05);
    const tStop2 = Math.max(tStop, tTry + 0.55);
    es.arm(0, tTry - 0.3, {card: 'm1', dy: 0.004}, HANDS.pinch);
    es.mv('m1', tTry, tStop2 - tTry, {pos: add3(DISCARD, [0, 0.08, 0.1]), rot: [FU + 0.3, 0.2, 0]}, 0.04);
    fx.push({kind: 'mark', t0: tStop2, t1: E('c09', 0.2), at: add3(DISCARD, [0, 0.08, 0.1]), good: false, dy: -40});
    fx.push({kind: 'label', t0: tStop2 + 0.2, t1: E('c09', 0.2), at: add3(DISCARD, [0, 0.02, -0.13]), text: '+2 SOBRE +2 = NO', color: '#ff6b6b', size: 50});
    cue(tStop2, 'error', 0.9);
    // tiembla y regresa a tu mano
    for (let k = 0; k < 4; k++) es.mv('m1', tStop2 + 0.05 + k * 0.08, 0.08, {pos: add3(DISCARD, [k % 2 ? 0.01 : -0.01, 0.08, 0.1]), rot: [FU + 0.3, 0.2, 0]}, 0);
    es.mv('m1', E('c09', -0.4), 0.4, fan(0, 1, 5, true), 0.03);
    es.arm(0, E('c09', 0.05), 'off');
    // robas 2 y pierdes el turno
    const tRob = W('c10', 'robar', -0.2);
    const r1 = es.add('rob1', 'v2', deckTop(40));
    const r2 = es.add('rob2', 'r8', deckTop(40));
    mine.forEach((_, i) => es.mv(`m${i}`, tRob - 0.25, 0.25, fan(0, i, 7, true), 0));
    robar(es, 0, r1, tRob, fan(0, 5, 7, true));
    robar(es, 0, r2, tRob + 0.35, fan(0, 6, 7, true), 0.38, false);
    es.deck.push([tRob, 40], [tRob + 0.7, 38]);
    fx.push({kind: 'label', t0: tRob + 0.3, t1: E('c10', 0.4), at: seatToWorld(0, 0, 0.03, 0.3), text: '+2 CARTAS', color: '#ff6b6b', size: 54});
    fx.push({kind: 'turn', t0: W('c10', 'perder', -0.1), t1: E('c10', 0.6), from: 0, to: 1, text: 'TURNO PERDIDO'});
    cue(W('c10', 'perder', -0.1), 'skip', 0.8);
    // Navidad: el primo te hizo robar 16 (acumulando, mal)
    const tN = A('c11', 0);
    fx.push({kind: 'snow', t0: tN - 0.2, t1: E('c12', 0.4)});
    cue(tN, 'bells', 0.65);
    fx.push({kind: 'emoji', t0: tN + 0.2, t1: E('c11', 0.5), at: seatToWorld(1, 0, 0.05, 0.38), text: '🎅', size: 130});
    const stackT0 = tN + 0.5;
    const steps: Array<{t: number; text: string}> = [];
    const stackSeq = ['v+2', 'a+2', 'r+2', 'z+2', 'v+2', 'a+2', 'r+2', 'z+2'];
    const stStep = (W('c11', 'Navidad?') - stackT0) / stackSeq.length;
    stackSeq.forEach((c, k) => {
      const seat = [1, 2, 3, 1, 2, 3, 1, 2][k];
      const id = es.add(`x${k}`, c, offTable(seat, (hash(k) - 0.5) * 0.2));
      const t = stackT0 + k * stStep;
      es.mv(id, t, 0.26, pile(2 + k), 0.08, (hash(k) - 0.5) * 2, easeIn);
      cue(t + 0.24, 'slap', 0.45);
      steps.push({t: t + 0.26, text: `+${(k + 1) * 2}`});
    });
    fx.push({kind: 'counter', t0: stackT0, t1: E('c12', 0.3), steps, color: '#ff3b3b'});
    // «Pues… felicidades. Te estafaron.»: llueve una montaña de 16 cartas sobre ti
    const tFel = W('c12', 'felicidades.', -0.2);
    cue(tFel, 'partyhorn', 0.7);
    fx.push({kind: 'emoji', t0: tFel, t1: W('c12', 'estafaron.', -0.2), at: seatToWorld(0, 0.12, 0.06, 0.3), text: '🎉', size: 110});
    const tRain = W('c12', 'estafaron.', -0.35);
    for (let k = 0; k < 16; k++) {
      const id = es.add(`rain${k}`, ['r1', 'v5', 'a9', 'z2', '+4', 'r+2'][k % 6], {pos: seatToWorld(0, (hash(k) - 0.5) * 0.3, 0.6 + k * 0.03, 0.38 + (hash(k + 1) - 0.5) * 0.12), rot: [FD + hash(k) * 2, hash(k + 2) * 6, hash(k + 4)]});
      es.mv(id, tRain + k * 0.07, 0.45, {pos: seatToWorld(0, (hash(k + 7) - 0.5) * 0.28, 0.003 + k * 0.004, 0.4 + (hash(k + 8) - 0.5) * 0.1), rot: [FD, hash(k + 9) * 3, 0]}, 0, 0, easeIn);
      if (k % 3 === 0) cue(tRain + k * 0.07 + 0.43, 'thud', 0.5);
    }
    cue(tRain + 0.2, 'fall', 0.7);
    cue(tRain + 1.35, 'sad', 0.85);
    fx.push({kind: 'stamp', t0: tRain + 1.2, t1: E('c12', 0.55), text: 'ESTAFADO', color: '#ff2a2a', rot: 8});
    cue(tRain + 1.22, 'stamp', 0.9);
    escenas.push(es);
  }

  // ======================================================================== 4. EL +4
  {
    const es = new Escena(sc.mascuatro.start, sc.robar.start);
    const mine = ['v7', 'r1', 'z4', 'a3', 'v+2'];
    mine.forEach((c, i) => es.add(`m${i}`, c, fan(0, i, 5, true)));
    for (const s of [1, 2]) for (let i = 0; i < 6; i++) es.add(`o${s}-${i}`, 'r1', fan(s, i, 6, false));
    // mano del amigo (asiento 3), boca abajo: tiene un AZUL (z9)
    const amigo = ['r3', 'a5', 'z9', 'v6', 'a1'];
    amigo.forEach((c, i) => es.add(`f${i}`, c, fan(3, i, 5, false)));
    es.add('top', 'z5', pile(0));
    es.deck.push([es.t0, 38]);
    // +4 sobre +4: no
    const t1 = A('c13', 0.2);
    const a = es.add('a4', '+4', offTable(2));
    es.arm(2, t1 - 0.1, {card: a, dy: 0.004}, HANDS.pinch);
    es.mv(a, t1, 0.35, pile(1), 0.08, 1, easeIn);
    es.arm(2, t1 + 0.5, 'off');
    cue(t1 + 0.33, 'slap', 0.9);
    const b = es.add('b4', '+4', offTable(3));
    const tB = W('c13', 'tampoco', -0.2);
    es.arm(3, tB - 0.1, {card: b, dy: 0.004}, HANDS.pinch);
    es.mv(b, tB, 0.4, {pos: add3(DISCARD, [0.06, 0.08, 0]), rot: [FU + 0.3, -0.6, 0]}, 0.03);
    cue(tB + 0.42, 'error', 0.85);
    fx.push({kind: 'mark', t0: tB + 0.42, t1: E('c13', 0.2), at: add3(DISCARD, [0.06, 0.08, 0]), good: false, dy: -40});
    fx.push({kind: 'label', t0: tB + 0.6, t1: E('c13', 0.2), at: add3(DISCARD, [0, 0.02, -0.13]), text: '+4 SOBRE +4 = NO', color: '#ff6b6b', size: 50});
    es.mv(b, E('c13', -0.3), 0.35, offTable(3), 0.03);
    es.arm(3, E('c13', 0.1), 'off');
    // «Pero hay algo todavía peor…»: se apagan las luces (y se reinicia el ejemplo)
    const tPeor = A('c14', 0);
    dims.push([tPeor - 0.1, A('c15', 0.2), 0.65]);
    cue(tPeor - 0.05, 'suspense', 0.7);
    es.mv(a, tPeor, 0.4, offTable(2), 0.05);
    // el amigo juega un +4 teniendo azul (color en juego)
    fx.push({kind: 'label', t0: A('c14', 0.6), t1: E('c15', 0.2), at: add3(DISCARD, [0, 0.02, -0.13]), text: 'EN JUEGO: AZUL', color: '#5fa8ff', size: 50});
    es.glow('top', A('c14', 0.6), E('c15', 0), '#5fa8ff');
    const c4 = es.add('c4', '+4', offTable(3));
    const tIll = A('c15', 0.1);
    es.arm(3, tIll - 0.15, {card: c4, dy: 0.004}, HANDS.pinch);
    es.mv(c4, tIll, 0.35, pile(1), 0.08, 1, easeIn);
    es.arm(3, tIll + 0.5, 'off');
    cue(tIll + 0.33, 'slap', 0.9);
    // rayos X: su mano se voltea y se ve el azul
    const tX = W('c15', 'color', -0.4);
    amigo.forEach((_, i) => es.mv(`f${i}`, tX + i * 0.05, 0.3, {...fan(3, i, 5, true), pos: add3(fan(3, i, 5, true).pos, [0, 0.02, 0])}, 0.03));
    es.glow('f2', tX + 0.4, E('c15', 0.4), '#5fa8ff');
    fx.push({kind: 'label', t0: tX + 0.4, t1: E('c15', 0.4), at: add3(fan(3, 2, 5, true).pos, [0, 0.04, 0]), text: '¡TENÍA AZUL!', color: '#5fa8ff', size: 54, dy: -70});
    cue(tX + 0.4, 'error', 0.7);
    amigo.forEach((_, i) => es.mv(`f${i}`, E('c15', 0.1) + i * 0.03, 0.3, fan(3, i, 5, false), 0.03));
    // desafío con lupa
    const tL = A('c16', 0.1);
    fx.push({kind: 'title', t0: W('c16', 'desafiarlo.', -0.5), t1: E('c16', 0.3), text: 'DESAFÍO', sub: 'SOLO QUIEN DEBE ROBAR', color: '#ffb020'});
    fx.push({kind: 'lupa', t0: tL, t1: E('c16', 0.2), path: [fan(3, 0, 5, false).pos, fan(3, 2, 5, false).pos, fan(3, 4, 5, false).pos, fan(3, 1, 5, false).pos]});
    cue(tL, 'magnify', 0.6);
    cue(W('c16', 'desafiarlo.', -0.5), 'drumroll', 0.7);
    // culpable: roba 4
    const tG = A('c17', 0.05);
    amigo.forEach((_, i) => es.mv(`f${i}`, tG + i * 0.04, 0.28, fan(3, i, 5, true), 0.03));
    es.glow('f2', tG + 0.35, E('c17', 0.2), '#5fa8ff');
    fx.push({kind: 'stamp', t0: tG + 0.35, t1: E('c17', 0.25), text: 'CULPABLE', color: '#ff2a2a', y: 520});
    cue(tG + 0.35, 'stamp', 0.9);
    for (let k = 0; k < 4; k++) {
      const id = es.add(`g${k}`, ['r6', 'a2', 'v9', 'z0'][k], deckTop(38));
      es.mv(id, W('c17', 'cuatro', -0.3) + k * 0.12, 0.35, fan(3, 5 + k, 9, false), 0.05, 0.6);
      cue(W('c17', 'cuatro', -0.3) + k * 0.12, 'deal', 0.45);
    }
    fx.push({kind: 'label', t0: W('c17', 'cuatro', -0.1), t1: E('c17', 0.3), at: seatToWorld(3, 0, 0.03, 0.28), text: '+4 PARA ÉL', color: '#ff6b6b', size: 52});
    // inocente: (rebobinamos) no tenía azul
    const tI = A('c18', -0.2);
    fx.push({kind: 'ff', t0: tI - 0.2, t1: tI + 0.2});
    cue(tI - 0.2, 'rewind', 0.7);
    for (let k = 0; k < 4; k++) es.mv(`g${k}`, tI - 0.15, 0.25, deckTop(38), 0.04);
    const inocente = ['r3', 'a5', 'r8', 'v6', 'a1'];
    inocente.forEach((c, i) => es.add(`n${i}`, c, {...fan(3, i, 5, true), pos: add3(fan(3, i, 5, true).pos, [0, -0.05, 0])}));
    amigo.forEach((_, i) => es.mv(`f${i}`, tI, 0.05, {...fan(3, i, 5, true), pos: add3(fan(3, i, 5, true).pos, [0, -0.05, 0])}, 0));
    inocente.forEach((_, i) => es.mv(`n${i}`, tI + 0.02, 0.05, fan(3, i, 5, true), 0));
    fx.push({kind: 'stamp', t0: W('c18', 'equivocaste…', 0.1), t1: E('c18', 0.3), text: 'INOCENTE', color: '#2fd16b', y: 520});
    cue(W('c18', 'equivocaste…', 0.1), 'stamp', 0.8);
    fx.push({kind: 'label', t0: W('c18', 'seis.', -0.2), t1: E('c19', 1.3), at: seatToWorld(0, 0, 0.03, 0.28), text: '+6 PARA TI', color: '#ff6b6b', size: 56});
    // «¡Por metiche!»: después del chiste caen seis cartas, una a una
    const tSix = E('c19', -0.6);
    for (let k = 0; k < 6; k++) {
      const id = es.add(`six${k}`, ['r1', 'v5', 'a9', 'z2', 'v3', 'a6'][k], {pos: seatToWorld(0, (k - 2.5) * 0.07, 0.75, 0.33), rot: [FD + 0.6, hash(k) * 2, 0.3]});
      const t = tSix + k * 0.24;
      es.mv(id, t, 0.5, {pos: seatToWorld(0, (k - 2.5) * 0.055, 0.004 + k * 0.0012, 0.32), rot: [FD, (hash(k) - 0.5) * 0.5, 0]}, 0, 0, easeIn);
      cue(t + 0.48, 'thud', 0.7);
    }
    cue(tSix - 0.1, 'fall', 0.6);
    fx.push({kind: 'stamp', t0: tSix + 1.5, t1: sc.robar.start + 0.1, text: 'METICHE', color: '#ff2a2a', rot: -6, y: 1000});
    cue(tSix + 1.5, 'stamp', 0.85);
    escenas.push(es);
  }

  // ======================================================================== 5. ROBAR HASTA PODER JUGAR (NO)
  {
    const es = new Escena(sc.robar.start, sc.especial.start);
    ['r1', 'a4', 'z2'].forEach((c, i) => es.add(`m${i}`, c, fan(0, i, 3, true)));
    for (let s = 1; s < 4; s++) for (let i = 0; i < 5; i++) es.add(`o${s}-${i}`, 'r1', fan(s, i, 5, false));
    es.add('top', 'v8', pile(0));
    es.deck.push([es.t0, 40]);
    fx.push({kind: 'label', t0: es.t0 + 0.2, t1: A('c20', 1.2), at: add3(DISCARD, [0, 0.02, -0.13]), text: 'NO TIENES VERDE NI 8', color: '#ffffff', size: 46});
    // robando desesperadamente
    const t0 = A('c20', 0.4);
    const n = 9;
    const desp = ['a1', 'r6', 'z9', 'a0', 'r3', 'z+2', 'a7', 'r5', 'z8'];
    let t = t0;
    const times: number[] = [];
    for (let k = 0; k < n; k++) {
      times.push(t);
      t += Math.max(0.17, 0.42 - k * 0.04);
    }
    const tStop = A('c21', 0);
    desp.forEach((c, k) => {
      const id = es.add(`r${k}`, c, deckTop(40));
      const tt = Math.min(times[k], tStop - 0.3);
      es.mv(id, tt, 0.24, fan(0, 3 + k, 12, true), 0.05, 0.5);
      cue(tt, 'deal', 0.4);
    });
    [0, 1, 2].forEach((i) => es.mv(`m${i}`, t0, 0.3, fan(0, i, 12, true), 0.01));
    es.arm(0, t0 - 0.3, add3(DRAW, [0, 0.02, 0]), HANDS.pinch);
    for (let k = 0; k < n; k++) es.arm(0, Math.min(times[k], tStop - 0.3) + 0.1, add3(DRAW, [0.03 * (k % 2), 0.03, 0.02]), HANDS.pinch);
    es.arm(0, tStop + 0.15, 'off');
    es.deck.push([t0, 40], [tStop, 31]);
    fx.push({kind: 'emoji', t0: t0 + 1.2, t1: tStop + 0.2, at: seatToWorld(0, 0.2, 0.05, 0.3), text: '😰', size: 110});
    // ALTO + rebobinar
    fx.push({kind: 'stop', t0: tStop, t1: E('c21', -0.9)});
    cue(tStop, 'brake', 0.9);
    const tRw = W('c21', 'inventaron', -0.6);
    cue(tRw, 'rewind', 0.8);
    fx.push({kind: 'ff', t0: tRw, t1: tRw + 0.6});
    desp.forEach((_, k) => es.mv(`r${k}`, tRw + (n - 1 - k) * 0.05, 0.25, deckTop(40), 0.04));
    [0, 1, 2].forEach((i) => es.mv(`m${i}`, tRw + 0.4, 0.3, fan(0, i, 3, true), 0.01));
    es.deck.push([tRw, 31], [tRw + 0.7, 40]);
    fx.push({kind: 'label', t0: tRw + 0.3, t1: E('c21', 0.4), at: seatToWorld(0, 0, 0.04, 0.3), text: '🏠 REGLA DE CASA', color: '#ffd84a', size: 52});
    // solo UNA carta
    const tOne = W('c22', 'una', -0.4);
    const one = es.add('one', 'v5', deckTop(40));
    robar(es, 0, one, tOne, {pos: seatToWorld(0, 0.0, 0.09, 0.24), rot: [FU + 0.5, 0, 0]}, 0.4);
    es.deck.push([tOne, 39]);
    fx.push({kind: 'label', t0: tOne + 0.35, t1: E('c22', 0.4), at: seatToWorld(0, 0, 0.12, 0.24), text: 'SOLO 1', color: '#ffd84a', size: 70, dy: -120});
    // si puedes jugarla, opcional
    es.glow('one', W('c23', 'jugarla,', -0.2), W('c23', 'termina', -0.3), '#4cff8a');
    fx.push({kind: 'label', t0: W('c23', 'opción', -0.3), t1: W('c23', 'termina', -0.4), at: seatToWorld(0, 0, 0.12, 0.24), text: '¿LA JUEGAS? ES OPCIONAL', color: '#4cff8a', size: 46, dy: -120});
    const tPlay = W('c23', 'hacerlo.', -0.1);
    es.arm(0, tPlay - 0.3, {card: one, dy: 0.004}, HANDS.pinch);
    es.mv(one, tPlay, 0.38, pile(1), 0.05, 0.6, easeIn);
    es.arm(0, tPlay + 0.5, 'off');
    cue(tPlay + 0.36, 'slap', 0.7);
    fx.push({kind: 'turn', t0: W('c23', 'termina', -0.2), t1: E('c23', 0.5), from: 0, to: 1, text: 'SI NO, PASA EL TURNO'});
    cue(W('c23', 'termina', -0.2), 'skip', 0.6);
    escenas.push(es);
  }

  // ======================================================================== 6. GANAR CON CARTA ESPECIAL
  {
    const es = new Escena(sc.especial.start, sc.gritar.start);
    es.add('last', 'vsalta', fan(0, 0, 1, true));
    const counts = [0, 4, 6, 3];
    for (let s = 1; s < 4; s++) for (let i = 0; i < counts[s]; i++) es.add(`o${s}-${i}`, 'r1', fan(s, i, counts[s], false));
    es.add('top', 'v1', pile(0));
    es.deck.push([es.t0, 36]);
    es.glow('last', es.t0 + 0.2, W('c24', 'especial.', -0.4), '#4cff8a');
    fx.push({kind: 'label', t0: A('c24', 0.2), t1: W('c24', 'especial.', -0.4), at: seatToWorld(0, 0, 0.03, 0.25), text: 'ÚLTIMA CARTA: SALTA', color: '#4cff8a', size: 48});
    const tW = W('c24', 'especial.', -0.45);
    es.arm(0, tW - 0.35, {card: 'last', dy: 0.004}, HANDS.pinch);
    es.mv('last', tW, 0.5, pile(1), 0.02, 0, easeIO);
    es.arm(0, tW + 0.6, 'off');
    cue(tW, 'swish', 0.5);
    cue(tW + 0.48, 'slap', 0.8);
    cue(tW + 0.5, 'win', 0.9);
    fx.push({kind: 'confetti', t0: tW + 0.5, t1: E('c25', 0.6)});
    fx.push({kind: 'title', t0: tW + 0.5, t1: A('c25', 0.6), text: '¡GANASTE!', sub: 'CON UNA CARTA ESPECIAL', color: '#2fd16b'});
    // los demás se quedan en shock: sus cartas se desparraman
    for (let s = 1; s < 4; s++) {
      for (let i = 0; i < counts[s]; i++) {
        const p = fan(s, i, counts[s], false);
        es.mv(`o${s}-${i}`, tW + 0.6 + s * 0.08, 0.35, {pos: add3(p.pos, [(hash(i + s) - 0.5) * 0.08, 0.002, (hash(i * s) - 0.5) * 0.08]), rot: [FD, p.rot[1] + (hash(i) - 0.5) * 2, 0]}, 0.06);
      }
      fx.push({kind: 'emoji', t0: tW + 0.7 + s * 0.12, t1: E('c25', 0.3), at: seatToWorld(s, 0, 0.05, 0.36), text: ['', '😱', '🤯', '😳'][s], size: 110});
    }
    cue(tW + 0.75, 'surprise', 0.7);
    fx.push({kind: 'label', t0: A('c25', 0.1), t1: E('c25', 0.4), at: add3(DISCARD, [0, 0.03, -0.14]), text: 'NO HACE FALTA TERMINAR CON NÚMERO', color: '#ffd84a', size: 44});
    fx.push({kind: 'tia', t0: A('c26', -0.1), t1: E('c26', 0.45), cross: [W('c26', 'tía', 0.2), W('c26', 'inventar', -0.1), W('c26', 'reglas.', 0.1)]});
    cue(A('c26', -0.1), 'whoosh', 0.5);
    [W('c26', 'tía', 0.2), W('c26', 'inventar', -0.1), W('c26', 'reglas.', 0.1)].forEach((t) => cue(t, 'scribble', 0.6));
    escenas.push(es);
  }

  // ======================================================================== 7. GRITAR UNO
  {
    const es = new Escena(sc.gritar.start, sc.cierre.start);
    es.add('y0', 'a3', fan(0, 0, 2, true));
    es.add('y1', 'a8', fan(0, 1, 2, true));
    es.add('p0', 'a6', fan(1, 0, 2, false));
    es.add('p1', 'r9', fan(1, 1, 2, false));
    for (const s of [2, 3]) for (let i = 0; i < 5; i++) es.add(`o${s}-${i}`, 'r1', fan(s, i, 5, false));
    es.add('top', 'a5', pile(0));
    es.deck.push([es.t0, 34]);
    // tú: juegas y dices ¡UNO! (bien hecho)
    const tP = A('c27', 0.3);
    jugar(es, 0, 'y0', tP, 1, 0.4, false);
    es.mv('y1', tP + 0.5, 0.3, fan(0, 0, 1, true), 0.01);
    const tUno = W('c27', 'UNO.', -0.15);
    fx.push({kind: 'bubble', t0: tUno, t1: E('c27', 0.4), at: seatToWorld(0, 0, 0.05, 0.36), text: '¡UNO!', color: '#ffd84a'});
    cue(tUno, 'pop', 0.7);
    // el primo juega su penúltima carta, celebra… y no dice UNO
    const tPr = A('c28', 0.1);
    const pp = es.add('pp', 'a1', offTable(1));
    es.arm(1, tPr - 0.1, {card: pp, dy: 0.004}, HANDS.pinch);
    es.mv(pp, tPr, 0.38, pile(2), 0.06, 0.8, easeIn);
    es.arm(1, tPr + 0.5, seatToWorld(1, 0.05, 0.16, 0.32), HANDS.wave);
    es.arm(1, tPr + 0.9, seatToWorld(1, -0.05, 0.2, 0.32), HANDS.wave);
    es.arm(1, tPr + 1.3, seatToWorld(1, 0.05, 0.16, 0.32), HANDS.wave);
    es.arm(1, tPr + 1.8, 'off');
    cue(tPr + 0.36, 'slap', 0.7);
    es.mv('p1', tPr + 0.5, 0.3, fan(1, 0, 1, false), 0.01);
    es.mv('p0', tPr + 0.2, 0.2, offTable(1), 0);
    fx.push({kind: 'emoji', t0: tPr + 0.5, t1: W('c28', 'descubre', 0.2), at: seatToWorld(1, 0, 0.05, 0.38), text: '🥳', size: 120});
    cue(tPr + 0.5, 'partyhorn', 0.6);
    const tAl = W('c28', 'descubre', -0.2);
    fx.push({kind: 'label', t0: tAl, t1: E('c28', 0.3), at: seatToWorld(1, 0, 0.05, 0.38), text: '¡NO DIJO UNO!', color: '#ff6b6b', size: 50, dy: -90});
    cue(tAl, 'alarm', 0.7);
    // la tía lo señala
    es.arm(2, tAl + 0.1, seatToWorld(1, 0.12, 0.1, 0.1), HANDS.point);
    es.arm(2, E('c28', 0.2), 'off');
    fx.push({kind: 'bubble', t0: tAl + 0.25, t1: E('c28', 0.3), at: seatToWorld(2, 0, 0.05, 0.36), text: '¡TE CACHÉ!', color: '#5fd0ff'});
    fx.push({kind: 'countdown', t0: W('c28', 'siguiente', -0.2), t1: W('c28', 'robas', -0.1)});
    ['3', '2', '1'].forEach((_, k) => cue(W('c28', 'siguiente', -0.2) + k * ((W('c28', 'robas', -0.1) - W('c28', 'siguiente', -0.2)) / 3), 'tick', 0.7));
    const tPen = W('c28', 'robas', 0);
    for (let k = 0; k < 2; k++) {
      const id = es.add(`pen${k}`, ['z4', 'v7'][k], deckTop(34));
      es.mv(id, tPen + k * 0.25, 0.4, fan(1, 1 + k, 3, false), 0.05, 0.6);
      cue(tPen + k * 0.25, 'deal', 0.55);
    }
    es.mv('p1', tPen, 0.3, fan(1, 0, 3, false), 0.01);
    es.deck.push([tPen, 34], [tPen + 0.7, 32]);
    fx.push({kind: 'label', t0: tPen + 0.3, t1: E('c28', 0.4), at: seatToWorld(1, 0, 0.03, 0.26), text: '+2 CARTAS', color: '#ff6b6b', size: 52});
    cue(A('c29', 0.2), 'deflate', 0.7);
    fx.push({kind: 'emoji', t0: A('c29', 0.2), t1: E('c29', 0.4), at: seatToWorld(1, 0, 0.05, 0.38), text: '😐', size: 120});
    escenas.push(es);
  }

  // ======================================================================== 8. CIERRE
  {
    const es = new Escena(sc.cierre.start, tl.total + 1);
    const showcase = ['r7', 'a+2', 'vsalta', 'zreversa', '+4', 'comodin', 'r+2', 'a9', 'v3', 'z+2', '+4'];
    showcase.forEach((c, i) => {
      es.add(`sc${i}`, c, deckTop(36));
      const n = showcase.length;
      const a = (i - (n - 1) / 2) * 0.17;
      const R = 0.24;
      es.mv(`sc${i}`, es.t0 + 0.1 + i * 0.07, 0.5, {pos: [Math.sin(a) * R, 0.004 + i * 0.002, 0.16 - Math.cos(a) * R], rot: [FU, -a, 0]}, 0.08, 1);
      if (i % 2 === 0) cue(es.t0 + 0.1 + i * 0.07, 'deal', 0.4);
    });
    es.deck.push([es.t0, 36]);
    fx.push({kind: 'label', t0: A('c30', 0.4), t1: E('c30', 0.3), at: [0.0, 0.03, 0.2], text: '🏠 REGLAS DE TU FAMILIA', color: '#ffffff', size: 48});
    fx.push({kind: 'label', t0: W('c31', 'oficiales.', -0.3), t1: E('c31', 0.5), at: [0.0, 0.03, 0.2], text: '✅ REGLAS OFICIALES', color: '#4cff8a', size: 56});
    cue(W('c31', 'oficiales.', -0.3), 'win', 0.5);
    fx.push({kind: 'endcard', t0: A('c32', -0.3), t1: tl.total + 1});
    cue(A('c32', -0.3), 'whoosh', 0.7);
    cue(A('c32', -0.05), 'stinger', 0.8);
    escenas.push(es);
  }

  // transiciones de escena
  ['basicas', 'masdos', 'mascuatro', 'robar', 'especial', 'gritar', 'cierre'].forEach((k) => cue(sc[k].start - 0.1, 'whoosh', 0.45));

  // ======================================================================== cámara
  type Shot = {t0: number; t1: number; a: Cam; b: Cam; ease?: (t: number) => number; shake?: number};
  const shots: Shot[] = [];
  const C = (pos: V3, target: V3, fov = 38): Cam => ({pos, target, fov});
  const shot = (t0: number, t1: number, a: Cam, b: Cam, ease = easeIO, shake = 1) => shots.push({t0, t1, a, b, ease, shake});
  const iso = (ang: number, h: number, d: number, tgt: V3 = [0, 0, 0.02], fov = 40) => C([tgt[0] + Math.sin(ang) * d, h, tgt[2] + Math.cos(ang) * d], tgt, fov);
  // 1
  const tF = E('c02', 0.05);
  shot(0, tF, iso(0.6, 0.95, 0.75, [0.03, 0, 0.02], 44), iso(0.25, 0.75, 0.55, [0.05, 0, 0.02], 40), easeIO, 2.5);
  shot(tF, sc.basicas.start, C([0.2, 0.42, 0.34], [0.07, 0.02, 0.0], 36), C([0.12, 0.33, 0.24], [0.07, 0.02, 0.0], 32), easeOut, 0.3);
  // 2
  shot(sc.basicas.start, A('c05', 0), C([0, 0.42, 0.3], [-0.08, 0, 0], 34), C([-0.04, 0.36, 0.24], [-0.09, 0, 0], 32));
  shot(A('c05', 0), A('c06', -0.1), C([0, 1.25, 0.25], [0, 0, 0.02], 48), C([0, 1.15, 0.18], [0, 0, 0.02], 46));
  shot(A('c06', -0.1), A('c07', 0), iso(0.0, 0.62, 0.52, [0.03, 0, 0.06], 40), iso(-0.35, 0.6, 0.5, [0.04, 0, 0.06], 40));
  shot(A('c07', 0), sc.masdos.start, iso(-0.2, 0.7, 0.6, [0.02, 0, 0.12], 42), iso(0.2, 0.66, 0.55, [0.02, 0, 0.14], 40));
  // 3
  shot(sc.masdos.start, A('c09', 0), iso(0.8, 0.8, 0.7, [0.04, 0, 0.04], 42), iso(0.5, 0.7, 0.6, [0.05, 0, 0.04], 40));
  shot(A('c09', 0), A('c10', 0), iso(0.35, 0.45, 0.42, [0.06, 0.02, 0.08], 38), iso(0.15, 0.42, 0.38, [0.06, 0.03, 0.1], 36));
  shot(A('c10', 0), A('c11', 0), iso(-0.3, 0.95, 0.42, [0, 0, 0.16], 42), iso(-0.1, 0.9, 0.38, [0, 0, 0.16], 42));
  shot(A('c11', 0), A('c12', 0), C([0.0, 1.1, 0.35], [0.03, 0, 0.03], 46), C([0.0, 0.95, 0.3], [0.05, 0, 0.03], 44));
  shot(A('c12', 0), sc.mascuatro.start, iso(0.2, 0.55, 0.5, [0, 0.02, 0.32], 42), iso(0.0, 0.5, 0.45, [0, 0.02, 0.33], 40), easeIO, 2);
  // 4
  shot(sc.mascuatro.start, A('c14', 0), iso(-0.7, 0.75, 0.7, [0.05, 0, 0], 42), iso(-0.45, 0.68, 0.6, [0.06, 0, 0], 40));
  shot(A('c14', 0), A('c16', 0), iso(1.15, 0.5, 0.55, [0.2, 0, 0.0], 40), iso(1.3, 0.45, 0.48, [0.24, 0, 0.0], 38));
  shot(A('c16', 0), A('c18', -0.3), iso(1.45, 0.48, 0.46, [0.3, 0, 0.0], 38), iso(1.5, 0.42, 0.4, [0.32, 0, 0.0], 36));
  shot(A('c18', -0.3), E('c19', -0.7), iso(1.3, 0.5, 0.5, [0.28, 0, 0.0], 38), iso(1.2, 0.46, 0.46, [0.28, 0, 0.0], 36));
  shot(E('c19', -0.7), sc.robar.start, iso(0.1, 0.55, 0.45, [0, 0.03, 0.3], 44), iso(0.0, 0.5, 0.42, [0, 0.03, 0.3], 42), easeOut, 2.2);
  // 5
  shot(sc.robar.start, A('c21', 0), iso(-0.5, 0.95, 0.42, [-0.05, 0, 0.14], 44), iso(-0.3, 0.9, 0.38, [-0.05, 0, 0.15], 44), easeIO, 1.6);
  shot(A('c21', 0), A('c22', 0), iso(-0.2, 0.62, 0.55, [-0.03, 0, 0.12], 42), iso(-0.1, 0.6, 0.5, [-0.03, 0, 0.12], 40));
  shot(A('c22', 0), sc.especial.start, iso(0.3, 0.75, 0.4, [0, 0.03, 0.16], 40), iso(0.1, 0.7, 0.36, [0.02, 0.03, 0.15], 38));
  // 6
  shot(sc.especial.start, A('c26', -0.2), iso(0.0, 0.7, 0.55, [0.02, 0, 0.12], 42), iso(0.4, 0.8, 0.6, [0.02, 0, 0.08], 46));
  shot(A('c26', -0.2), sc.gritar.start, iso(0.6, 0.9, 0.7, [0, 0, 0.05], 46), iso(0.75, 0.95, 0.72, [0, 0, 0.05], 46));
  // 7
  shot(sc.gritar.start, A('c28', 0), iso(0.0, 0.55, 0.5, [0.02, 0, 0.18], 40), iso(-0.25, 0.55, 0.5, [0.0, 0, 0.12], 40));
  shot(A('c28', 0), sc.cierre.start, iso(-0.95, 0.55, 0.55, [-0.2, 0, 0.02], 42), iso(-1.1, 0.5, 0.5, [-0.22, 0, 0.02], 40));
  // 8
  shot(sc.cierre.start, tl.total + 1, C([0.0, 0.6, 0.35], [0, 0, 0.03], 42), C([0.05, 0.5, 0.28], [0, 0, 0.03], 40));

  const slams = cues.filter((c) => c.id === 'slap' || c.id === 'thud' || c.id === 'stamp').map((c) => c.t);
  const camera = (t: number): Cam => {
    const s = shots.find((x) => t >= x.t0 && t < x.t1) ?? shots[shots.length - 1];
    const k = (s.ease ?? easeIO)(prog(t, s.t0, s.t1));
    const pos = lerp3(s.a.pos, s.b.pos, k);
    const target = lerp3(s.a.target, s.b.target, k);
    // vaivén suave de cámara en mano + sacudida en cada golpe
    let sh = 0;
    for (const st of slams) if (t >= st && t < st + 0.25) sh = Math.max(sh, 1 - (t - st) / 0.25);
    const amp = 0.004 * (s.shake ?? 1) + sh * 0.006;
    pos[0] += Math.sin(t * 1.3) * 0.004 + Math.sin(t * 47) * amp * sh;
    pos[1] += Math.sin(t * 1.1 + 1) * 0.003 + Math.cos(t * 53) * amp * sh;
    return {pos, target, fov: lerp(s.a.fov, s.b.fov, k)};
  };

  // ======================================================================== mundo
  const offArm = (seat: number, t: number): V3 => seatToWorld(seat, 0.05 * Math.sin(t + seat), 0.32, 0.95);
  const world = (tRaw: number): World => {
    let t = tRaw;
    for (const [a, b] of freeze) if (tRaw >= a && tRaw < b) t = a;
    const es = escenas.find((e) => tRaw >= e.t0 && tRaw < e.t1) ?? escenas[escenas.length - 1];
    const cards = es.ents.map((e) => {
      const p = es.place(e.id, t);
      let glow = 0;
      let glowColor = '#ffe066';
      for (const g of es.glows) {
        if (g.id !== e.id) continue;
        const v = prog(t, g.t0, g.t0 + 0.2) * (1 - prog(t, g.t1 - 0.2, g.t1));
        if (v > glow) {
          glow = v;
          glowColor = g.color;
        }
      }
      return {id: e.id, c: e.c, pos: p.pos, rot: p.rot, glow, glowColor, scale: 1};
    });
    const resolve = (k: ArmKey, seat: number): V3 => {
      if (k.target === 'off') return offArm(seat, t);
      if (Array.isArray(k.target)) return k.target;
      const c = cards.find((x) => x.id === (k.target as {card: string}).card);
      return c ? add3(c.pos, [0, (k.target as {dy?: number}).dy ?? 0.004, 0]) : offArm(seat, t);
    };
    const arms = es.arms.map((keys, seat) => {
      if (!keys.length) return {seat, target: offArm(seat, t), dir: seatToWorld(seat, 0, -0.5, -1), hand: HAND_RELAX, visible: false};
      let idx = -1;
      for (let i = 0; i < keys.length; i++) if (t >= keys[i].t) idx = i;
      const OFF: ArmKey = {t: es.t0, target: 'off'};
      const cur = idx >= 0 ? keys[idx] : OFF;
      const prev = idx >= 1 ? keys[idx - 1] : OFF;
      const k = easeIO(prog(t, cur.t, cur.t + 0.26));
      const pa = resolve(prev, seat);
      const pb = resolve(cur, seat);
      const target = lerp3(pa, pb, k);
      const visible = !(prev.target === 'off' && cur.target === 'off');
      const ha = {...HAND_RELAX, ...(prev.hand ?? {})};
      const hb = {...HAND_RELAX, ...(cur.hand ?? {})};
      const hand: HandShape = {curl: lerp(ha.curl, hb.curl, k), pinch: lerp(ha.pinch, hb.pinch, k), point: lerp(ha.point, hb.point, k), spread: lerp(ha.spread, hb.spread, k)};
      const toCenter = seatToWorld(seat, 0, 0, -1);
      const dir: V3 = [toCenter[0], -0.55, toCenter[2]];
      return {seat, target, dir, hand, visible};
    });
    let deck = 40;
    for (const [dt, n] of es.deck) if (t >= dt) deck = n;
    let grey = 0;
    for (const [a, b, v] of greys) grey = Math.max(grey, prog(tRaw, a, a + 0.08) * (1 - prog(tRaw, b - 0.25, b)) * v);
    let dim = 0;
    for (const [a, b, v] of dims) dim = Math.max(dim, prog(tRaw, a, a + 0.5) * (1 - prog(tRaw, b - 0.4, b)) * v);
    return {cards, arms, deck, grey, dim};
  };

  cues.sort((a, b) => a.t - b.t);
  void CARD;
  void easeOut;
  return {world, camera, fx, cues, freeze};
};
