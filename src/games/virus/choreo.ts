import {HAND_RELAX, HandShape} from '../../explainer/personajes/rig';
import {vc, VCarta, V3} from './cartas';
import {Timeline, wordTime} from './timeline';

/**
 * Coreografía de «Aprende a jugar Virus! en menos de un minuto». Función pura del tiempo:
 * cartas, manos con manga, cámara, efectos 2D (infección, curación, explosión, escudo) y sonidos.
 * Reglas del juego base (Tranjis Games, 2015): 3 cartas en mano; jugar 1 o descartar las que quieras
 * y robar hasta 3; virus del mismo color infecta, dos lo destruyen; medicina cura, vacuna (1) o
 * inmuniza (2, girada); un virus elimina una vacuna; multicolor = comodín; tratamientos.
 */

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeIn = (t: number) => t * t * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const prog = (t: number, a: number, b: number) => clamp((t - a) / Math.max(1e-4, b - a));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ============================================================================ mesa
export const SEAT_YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
export const seatToWorld = (seat: number, x: number, y: number, z: number): V3 => {
  const a = SEAT_YAW[seat];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c * x + s * z, y, -s * x + c * z];
};
export const SEATS = [
  {sleeve: '#2f4f8f', cuff: '#a6e36a', skin: '#d9a27c'},
  {sleeve: '#8e3b8f', cuff: '#ffd84a', skin: '#c68a62'},
  {sleeve: '#c2492f', cuff: '#2b2b2b', skin: '#f0c2a0'},
  {sleeve: '#2f8a6b', cuff: '#f2d0a4', skin: '#8d5a3b'},
];
export const DRAW: V3 = [-0.16, 0, -0.02];
export const DISCARD: V3 = [0.17, 0, -0.02];

export type Place = {pos: V3; rot: V3};
const FU = -Math.PI / 2;
const FD = Math.PI / 2;

/** Mano de un jugador (abanico al borde de la mesa). */
export const fan = (seat: number, i: number, n: number, faceUp: boolean): Place => {
  const R = 0.27;
  const pivotZ = 0.74;
  const spread = Math.min(0.16, 0.95 / Math.max(1, n));
  const a = (i - (n - 1) / 2) * spread;
  const pos = seatToWorld(seat, Math.sin(a) * R, 0.0008 + i * 0.0015, pivotZ - Math.cos(a) * R);
  return {pos, rot: [faceUp ? FU : FD, SEAT_YAW[seat] - a, 0]};
};
/** Cuerpo: fila de órganos frente al jugador (k = 0..3), legibles desde su asiento. */
export const body = (seat: number, k: number, n = 4, y = 0.001): Place => ({pos: seatToWorld(seat, (k - (n - 1) / 2) * 0.118, y, 0.27), rot: [FU, SEAT_YAW[seat], 0]});
/** Carta encima de un órgano (virus o medicina), un poco desplazada hacia el centro. */
export const onTop = (seat: number, k: number, layer = 1, n = 4, rotZ = 0): Place => ({pos: seatToWorld(seat, (k - (n - 1) / 2) * 0.118 + 0.006 * layer, 0.002 + layer * 0.0016, 0.27 - 0.032 * layer), rot: [FU, SEAT_YAW[seat] + rotZ, 0]});
export const pile = (k: number): Place => ({pos: add3(DISCARD, [(hash(k) - 0.5) * 0.018, 0.0008 + k * 0.0015, (hash(k + 9) - 0.5) * 0.018]), rot: [FU, (hash(k + 3) - 0.5) * 0.7, 0]});
const deckTop = (n: number): Place => ({pos: add3(DRAW, [0, 0.0008 + n * 0.0011, 0]), rot: [FD, 0.08, 0]});
const offTable = (seat: number, x = 0): Place => ({pos: seatToWorld(seat, x, 0.12, 0.85), rot: [FD, SEAT_YAW[seat], 0]});

// ============================================================================ tipos
type Move = {t0: number; t1: number; to: Place; arc: number; spin: number; ease: (t: number) => number};
type Ent = {id: string; c: VCarta; init: Place; moves: Move[]};
type ArmKey = {t: number; target: V3 | 'off' | {card: string; dy?: number}; hand?: Partial<HandShape>};

export type Fx =
  | {kind: 'label'; t0: number; t1: number; at: V3; text: string; color?: string; dy?: number; size?: number}
  | {kind: 'emoji'; t0: number; t1: number; at: V3; text: string; dy?: number; size?: number}
  | {kind: 'title'; t0: number; t1: number; text: string; sub?: string; color: string}
  | {kind: 'slime'; t0: number; t1: number; at: V3}
  | {kind: 'bubbles'; t0: number; t1: number; at: V3}
  | {kind: 'boom'; t0: number; t1: number; at: V3}
  | {kind: 'shield'; t0: number; t1: number; at: V3}
  | {kind: 'bichos'; t0: number; t1: number}
  | {kind: 'choice'; t0: number; t1: number; focus: number; focusAt: number}
  | {kind: 'arrow'; t0: number; t1: number; from: V3; to: V3; color: string; text?: string}
  | {kind: 'confetti'; t0: number; t1: number}
  | {kind: 'endcard'; t0: number; t1: number}
  | {kind: 'flash'; t0: number; t1: number};
export type Cue = {t: number; id: string; vol: number};
export type Cam = {pos: V3; target: V3; fov: number};
export type World = {
  cards: Array<{id: string; c: VCarta; pos: V3; rot: V3; glow: number; glowColor: string; scale: number}>;
  arms: Array<{seat: number; target: V3; dir: V3; hand: HandShape; visible: boolean}>;
  deck: number;
  box: {pos: V3; rot: V3; scale: number; open: number};
};
export type Choreo = {world: (t: number) => World; camera: (t: number) => Cam; fx: Fx[]; cues: Cue[]};

class Escena {
  ents: Ent[] = [];
  arms: ArmKey[][] = [[], [], [], []];
  glows: Array<{id: string; t0: number; t1: number; color: string; pulse: boolean}> = [];
  deck: Array<[number, number]> = [];
  scales: Array<{id: string; t0: number; t1: number; to: number}> = [];
  constructor(public t0: number, public t1: number) {}
  add(id: string, c: VCarta | string, init: Place) {
    this.ents.push({id, c: typeof c === 'string' ? vc(c) : c, init, moves: []});
    return id;
  }
  mv(id: string, t0: number, dur: number, to: Place, arc = 0.06, spin = 0, ease = easeIO) {
    const e = this.ents.find((x) => x.id === id);
    if (!e) throw new Error(`carta ${id}`);
    e.moves.push({t0, t1: t0 + dur, to, arc, spin, ease});
    e.moves.sort((a, b) => a.t0 - b.t0);
  }
  arm(seat: number, t: number, target: ArmKey['target'], hand?: Partial<HandShape>) {
    this.arms[seat].push({t, target, hand});
    this.arms[seat].sort((a, b) => a.t - b.t);
  }
  glow(id: string, t0: number, t1: number, color = '#ffe066', pulse = false) {
    this.glows.push({id, t0, t1, color, pulse});
  }
  shrink(id: string, t0: number, t1: number, to = 0) {
    this.scales.push({id, t0, t1, to});
  }
  place(id: string, t: number): Place {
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
      return {pos, rot};
    }
    return cur;
  }
}

const PINCH: Partial<HandShape> = {pinch: 1, curl: 0.25};

export const makeChoreo = (tl: Timeline): Choreo => {
  const A = (id: string, off = 0, rel = 0) => tl.byId[id].start + rel * (tl.byId[id].end - tl.byId[id].start) + off;
  const E = (id: string, off = 0) => tl.byId[id].end + off;
  const W = (id: string, word: string, off = 0) => wordTime(tl.byId[id], word) + off;
  const sc = tl.scenes;
  const fx: Fx[] = [];
  const cues: Cue[] = [];
  const cue = (t: number, id: string, vol = 1) => cues.push({t, id, vol});
  const escenas: Escena[] = [];

  /** Jugar una carta de la mano a un destino (cuerpo, órgano rival o descarte) con el brazo. */
  const jugar = (es: Escena, seat: number, id: string, t: number, to: Place, dur = 0.42, sonido = 'slap') => {
    es.arm(seat, t - 0.3, {card: id, dy: 0.004}, PINCH);
    es.mv(id, t, dur, to, 0.07, 0.4, easeIO);
    es.arm(seat, t + dur + 0.12, 'off');
    cue(t, 'swish', 0.35);
    cue(t + dur - 0.02, sonido, 0.75);
  };
  const descartar = (es: Escena, ids: string[], t: number, k0: number, stagger = 0.08) => {
    ids.forEach((id, i) => es.mv(id, t + i * stagger, 0.42, pile(k0 + i), 0.08, 1.4, easeIO));
    cue(t + 0.4, 'place', 0.6);
  };

  // ======================================================================== 1. GANCHO
  let boxT = {land: 0.55, open: 1.5};
  {
    const es = new Escena(0, sc.objetivo.start);
    boxT = {land: 0.55, open: W('v01', 'minuto.', -0.5)};
    cue(0.05, 'whoosh', 0.6);
    cue(boxT.land, 'boxhit', 0.9);
    cue(boxT.open, 'pop', 0.8);
    cue(boxT.open + 0.05, 'rain', 0.7);
    // lluvia de cartas
    const lluvia = ['o-rojo', 'v-verde', 'm-azul', 'o-amarillo', 'v-rojo', 't-ladron', 'o-azul', 'v-amarillo', 'm-rojo', 'o-verde', 'v-azul', 'm-multi', 'o-multi', 't-contagio', 'v-multi', 'm-verde', 't-error', 'o-rojo', 'v-verde', 'm-amarillo'];
    lluvia.forEach((c, k) => {
      const x = (hash(k + 1) - 0.5) * 0.7;
      const z = (hash(k + 2) - 0.5) * 0.6 + 0.05;
      const id = es.add(`r${k}`, c, {pos: [0, 0.08, 0.02], rot: [FU, hash(k) * 6, 0]});
      const t = boxT.open + k * 0.05;
      es.mv(id, t, 0.75, {pos: [x, 0.002 + k * 0.0012, z], rot: [FU + (hash(k + 5) > 0.75 ? Math.PI : 0), hash(k + 7) * 6, 0]}, 0.35 + hash(k) * 0.2, 4, easeOut);
      if (k % 4 === 0) cue(t + 0.72, 'place', 0.4);
    });
    fx.push({kind: 'bichos', t0: boxT.open + 0.1, t1: E('v02', 0.3)});
    // amigos → enemigos: el rival infecta tu corazón
    const heart = es.add('heart', 'o-rojo', body(0, 1.5, 4));
    const vir = es.add('vir', 'v-rojo', offTable(2));
    es.mv(heart, A('v02', -0.4), 0.01, body(0, 1.5, 4));
    const tInf = W('v02', 'enemigos.', -0.55);
    es.arm(2, tInf - 0.35, {card: vir, dy: 0.004}, PINCH);
    es.mv(vir, tInf, 0.42, onTop(0, 1.5, 1, 4), 0.1, 0.6, easeIn);
    es.arm(2, tInf + 0.55, 'off');
    cue(tInf + 0.4, 'slap', 0.8);
    cue(tInf + 0.45, 'infect', 0.9);
    es.glow(heart, tInf + 0.45, E('v02', 0.3), '#7dff4a', true);
    fx.push({kind: 'slime', t0: tInf + 0.45, t1: E('v02', 0.3), at: body(0, 1.5, 4).pos});
    fx.push({kind: 'emoji', t0: tInf + 0.5, t1: E('v02', 0.3), at: seatToWorld(2, 0, 0.05, 0.42), text: '😈', size: 120});
    escenas.push(es);
  }

  // ======================================================================== 2. OBJETIVO
  {
    const es = new Escena(sc.objetivo.start, sc.turnos.start);
    const orgs = ['o-rojo', 'o-azul', 'o-verde', 'o-amarillo'];
    const t0 = W('v03', 'cuatro', -0.25);
    const t1 = W('v03', 'color.', -0.1);
    orgs.forEach((c, k) => {
      const id = es.add(`g${k}`, c, {pos: seatToWorld(0, (k - 1.5) * 0.118, 0.25, 0.6), rot: [FU + 0.8, 0, 0]});
      const t = t0 + k * ((t1 - t0) / 4);
      es.mv(id, t, 0.45, body(0, k), 0.05, 0, easeOut);
      cue(t + 0.42, 'place', 0.7);
      cue(t + 0.45, 'pop', 0.4);
      es.glow(id, t + 0.45, E('v03', 0.35), ['#ff6b6b', '#6bb8ff', '#7dff6a', '#ffd24a'][k]);
      fx.push({kind: 'label', t0: t + 0.45, t1: E('v03', 0.35), at: add3(body(0, k).pos, [0, 0.01, -0.1]), text: ['CORAZÓN', 'CEREBRO', 'ESTÓMAGO', 'HUESO'][k], color: ['#ff6b6b', '#6bb8ff', '#7dff6a', '#ffd24a'][k], size: 34});
    });
    fx.push({kind: 'title', t0: W('v03', 'sanos', 0), t1: E('v03', 0.35), text: '4 ÓRGANOS SANOS', sub: 'DE DIFERENTE COLOR', color: '#7dff4a'});
    cue(W('v03', 'sanos', 0), 'whoosh', 0.5);
    escenas.push(es);
  }

  // ======================================================================== 3. TURNOS
  {
    const es = new Escena(sc.turnos.start, sc.virus.start);
    es.deck.push([es.t0, 50]);
    const manos = [['o-verde', 'v-azul', 'm-rojo'], ['r', 'r', 'r'], ['r', 'r', 'r'], ['r', 'r', 'r']];
    const tDeal = A('v04', 0.0);
    const step = Math.max(0.06, (E('v04', 0.15) - tDeal) / 12);
    for (let i = 0; i < 3; i++)
      for (let s = 0; s < 4; s++) {
        const id = es.add(`d${s}-${i}`, s === 0 ? manos[0][i] : 'o-rojo', deckTop(50));
        const t = tDeal + (i * 4 + s) * step;
        es.mv(id, t, 0.3, fan(s, i, 3, s === 0), 0.05, 1.2);
        cue(t, 'deal', 0.4);
      }
    cue(tDeal - 0.2, 'shuffle', 0.6);
    es.deck.push([tDeal, 50], [tDeal + step * 12, 38]);
    for (let s = 0; s < 4; s++) fx.push({kind: 'label', t0: tDeal + 12 * step + 0.1, t1: A('v05', 0.4), at: seatToWorld(s, 0, 0.02, 0.36), text: '3', color: '#ffd84a', size: 60});
    // opción A: jugar UNA carta (el estómago a tu cuerpo)
    fx.push({kind: 'choice', t0: A('v05', 0.2), t1: E('v05', 0.3), focus: 0, focusAt: W('v05', 'juega', 0)});
    const tJ = W('v05', 'juega', 0.05);
    jugar(es, 0, 'd0-0', tJ, body(0, 1.5, 4), 0.42, 'place');
    // opción B: descartar las que quieras (las otras dos)
    const tD = W('v05', 'descarta', 0.05);
    es.arm(0, tD - 0.25, {card: 'd0-1', dy: 0.004}, PINCH);
    descartar(es, ['d0-1', 'd0-2'], tD, 0);
    es.arm(0, tD + 0.6, 'off');
    fx.push({kind: 'choice', t0: tD - 0.05, t1: E('v05', 0.3), focus: 1, focusAt: tD});
    // robar hasta tener 3 de nuevo
    const tR = W('v06', 'roba', -0.1);
    for (let k = 0; k < 3; k++) {
      const id = es.add(`n${k}`, ['v-rojo', 'm-azul', 't-ladron'][k], deckTop(38));
      es.mv(id, tR + k * 0.22, 0.32, fan(0, k, 3, true), 0.06, 0.8);
      cue(tR + k * 0.22, 'deal', 0.5);
    }
    es.arm(0, tR - 0.25, add3(DRAW, [0, 0.02, 0]), PINCH);
    es.arm(0, tR + 0.8, 'off');
    es.deck.push([tR, 35]);
    fx.push({kind: 'label', t0: W('v06', 'tres.', -0.2), t1: E('v06', 0.4), at: seatToWorld(0, 0, 0.03, 0.4), text: 'ROBA HASTA TENER 3', color: '#ffd84a', size: 44});
    escenas.push(es);
  }

  // ======================================================================== 4. VIRUS
  {
    const es = new Escena(sc.virus.start, sc.medicinas.start);
    es.deck.push([es.t0, 32]);
    // cuerpo del rival (asiento 2, enfrente)
    ['o-rojo', 'o-azul', 'o-verde'].forEach((c, k) => es.add(`b${k}`, c, body(2, k, 3)));
    ['v-rojo', 'm-amarillo', 'o-verde'].forEach((c, k) => es.add(`h${k}`, c, fan(0, k, 3, true)));
    const tV1 = W('v07', 'infectar', -0.2);
    es.glow('h0', A('v07', 0.1), tV1, '#ff6b6b');
    es.glow('b0', W('v07', 'color', -0.3), tV1 + 0.4, '#ff6b6b');
    fx.push({kind: 'label', t0: W('v07', 'color', -0.3), t1: E('v07', 0.3), at: add3(body(2, 0, 3).pos, [0, 0.02, 0.1]), text: 'MISMO COLOR', color: '#ff6b6b', size: 40});
    jugar(es, 0, 'h0', tV1, onTop(2, 0, 1, 3), 0.5, 'slap');
    // infectado
    const tEnf = W('v08', 'enferma.', -0.3);
    cue(tV1 + 0.5, 'infect', 0.9);
    es.glow('b0', tV1 + 0.5, A('v09', 1.0), '#7dff4a', true);
    fx.push({kind: 'slime', t0: tV1 + 0.5, t1: A('v09', 1.0), at: body(2, 0, 3).pos});
    fx.push({kind: 'label', t0: tEnf, t1: A('v09', 0.6), at: add3(body(2, 0, 3).pos, [0, 0.02, -0.1]), text: 'INFECTADO', color: '#7dff4a', size: 44});
    fx.push({kind: 'emoji', t0: tEnf, t1: A('v09', 0.8), at: body(2, 0, 3).pos, text: '🤢', size: 110, dy: -130});
    // segundo virus: ¡destruido!
    const v2 = es.add('v2', 'v-rojo', offTable(0));
    const tV2 = W('v09', 'destruyen!', -0.75);
    jugar(es, 0, v2, tV2, onTop(2, 0, 2, 3), 0.42, 'slap');
    const tBoom = tV2 + 0.45;
    cue(tBoom, 'boom', 1);
    cue(tBoom + 0.3, 'sad', 0.5);
    fx.push({kind: 'boom', t0: tBoom, t1: tBoom + 0.9, at: body(2, 0, 3).pos});
    fx.push({kind: 'emoji', t0: tBoom, t1: E('v09', 0.6), at: body(2, 0, 3).pos, text: '💥', size: 150, dy: -40});
    fx.push({kind: 'flash', t0: tBoom, t1: tBoom + 0.25});
    descartar(es, ['b0', 'h0', v2], tBoom + 0.35, 0, 0.07);
    fx.push({kind: 'label', t0: tBoom + 0.3, t1: E('v09', 0.6), at: add3(DISCARD, [0, 0.03, 0.1]), text: '¡DESTRUIDO!', color: '#ff5a5a', size: 52});
    escenas.push(es);
  }

  // ======================================================================== 5. MEDICINAS
  {
    const es = new Escena(sc.medicinas.start, sc.tratamientos.start);
    es.deck.push([es.t0, 30]);
    // tu cuerpo: estómago infectado, cerebro sano, hueso vacunado
    es.add('st', 'o-verde', body(0, 0, 3));
    es.add('stv', 'v-verde', onTop(0, 0, 1, 3));
    es.add('br', 'o-azul', body(0, 1, 3));
    es.add('bo', 'o-amarillo', body(0, 2, 3));
    es.add('bom', 'm-amarillo', onTop(0, 2, 1, 3));
    ['m-verde', 'm-azul', 'm-azul'].forEach((c, k) => es.add(`h${k}`, c, fan(0, k, 3, true)));
    es.glow('st', es.t0, W('v10', 'curan', 0.3), '#7dff4a', true);
    // curar: medicina verde sobre el virus verde → ambas al descarte
    const tC = W('v10', 'curan', -0.4);
    jugar(es, 0, 'h0', tC, onTop(0, 0, 2, 3), 0.4, 'place');
    cue(tC + 0.42, 'bubbles', 0.9);
    fx.push({kind: 'bubbles', t0: tC + 0.42, t1: tC + 1.6, at: body(0, 0, 3).pos});
    descartar(es, ['stv', 'h0'], tC + 0.9, 0);
    es.glow('st', tC + 1.2, E('v10', 0.2), '#a6ffb0');
    fx.push({kind: 'label', t0: tC + 0.9, t1: E('v10', 0.3), at: add3(body(0, 0, 3).pos, [0, 0.02, -0.1]), text: 'CURADO', color: '#7dff4a', size: 44});
    // vacunar el cerebro (1 medicina)
    const tVac = W('v11', 'vacuna', -0.45);
    jugar(es, 0, 'h1', tVac, onTop(0, 1, 1, 3), 0.4, 'place');
    cue(tVac + 0.4, 'chime', 0.6);
    fx.push({kind: 'label', t0: tVac + 0.4, t1: W('v11', 'inmunizan.', -0.3), at: add3(body(0, 1, 3).pos, [0, 0.02, -0.1]), text: 'VACUNADO', color: '#6bb8ff', size: 44});
    // inmunizar (2 medicinas, giradas)
    const tIn = W('v11', 'inmunizan.', -0.5);
    jugar(es, 0, 'h2', tIn, onTop(0, 1, 2, 3), 0.4, 'place');
    es.mv('h1', tIn + 0.5, 0.35, onTop(0, 1, 1, 3, Math.PI / 2 - 0.15), 0.02);
    es.mv('h2', tIn + 0.55, 0.35, onTop(0, 1, 2, 3, Math.PI / 2 + 0.15), 0.02);
    cue(tIn + 0.6, 'shield', 1);
    fx.push({kind: 'shield', t0: tIn + 0.7, t1: E('v12', 0.5), at: body(0, 1, 3).pos});
    fx.push({kind: 'label', t0: tIn + 0.8, t1: E('v12', 0.5), at: add3(body(0, 1, 3).pos, [0, 0.03, -0.12]), text: 'INMUNE', color: '#ffd84a', size: 56});
    // ¡intocable!: un virus rebota en el escudo
    const vb = es.add('vb', 'v-azul', offTable(2));
    const tB = A('v12', 0.15);
    es.arm(2, tB - 0.3, {card: vb, dy: 0.004}, PINCH);
    es.mv(vb, tB, 0.35, {pos: add3(body(0, 1, 3).pos, [0, 0.08, -0.04]), rot: [FU, 0.3, 0]}, 0.06, 0, easeIn);
    es.arm(2, tB + 0.45, 'off');
    es.mv(vb, tB + 0.36, 0.5, {pos: seatToWorld(2, 0.35, 0.3, 0.9), rot: [FD, 4, 1]}, 0.25, 3, easeOut);
    cue(tB + 0.34, 'boing', 0.9);
    fx.push({kind: 'emoji', t0: tB + 0.4, t1: E('v12', 0.4), at: body(0, 1, 3).pos, text: '😎', size: 110, dy: -140});
    // un virus SÍ elimina una vacuna (hueso con una sola medicina)
    const vy = es.add('vy', 'v-amarillo', offTable(2, 0.2));
    const tY = E('v12', 0.05);
    es.arm(2, tY - 0.3, {card: vy, dy: 0.004}, PINCH);
    es.mv(vy, tY, 0.35, onTop(0, 2, 2, 3), 0.06, 0.4, easeIn);
    es.arm(2, tY + 0.45, 'off');
    cue(tY + 0.33, 'slap', 0.7);
    descartar(es, ['bom', vy], tY + 0.55, 3);
    fx.push({kind: 'label', t0: tY + 0.3, t1: sc.tratamientos.start + 0.9, at: add3(body(0, 2, 3).pos, [0, 0.02, -0.11]), text: '1 VIRUS = ADIÓS VACUNA', color: '#ffb020', size: 36});
    escenas.push(es);
  }

  // ======================================================================== 6. TRATAMIENTOS
  {
    const es = new Escena(sc.tratamientos.start, sc.victoria.start);
    es.deck.push([es.t0, 27]);
    // multicolor
    const multis = ['o-multi', 'v-multi', 'm-multi'];
    const tM = W('v13', 'multicolor', -0.4);
    multis.forEach((c, k) => {
      const id = es.add(`mu${k}`, c, {pos: [(k - 1) * 0.13, 0.3, 0.25], rot: [FU + 1.2, 0, 0]});
      es.mv(id, tM + k * 0.12, 0.5, {pos: [(k - 1) * 0.13, 0.004, 0.08], rot: [FU, (k - 1) * -0.15, 0]}, 0.05, 6.28, easeOut);
      es.glow(id, tM + k * 0.12 + 0.5, E('v13', 0.2), ['#ff6bd5', '#ffd84a', '#6bffea'][k]);
      cue(tM + k * 0.12 + 0.45, 'place', 0.5);
    });
    cue(tM, 'sparkle', 0.7);
    fx.push({kind: 'label', t0: W('v13', 'compatibles', -0.2), t1: E('v13', 0.25), at: [0, 0.02, -0.03], text: '🌈 COMODÍN: CUALQUIER COLOR', color: '#ffffff', size: 40});
    multis.forEach((_, k) => es.mv(`mu${k}`, E('v13', 0.2), 0.4, pile(k), 0.05, 1));
    // cuerpos: tú (asiento 0) y rival (asiento 2)
    ['o-rojo', 'o-verde'].forEach((c, k) => es.add(`y${k}`, c, body(0, k, 3)));
    es.add('yv', 'v-verde', onTop(0, 1, 1, 3));
    ['o-azul', 'o-amarillo', 'o-rojo'].forEach((c, k) => es.add(`r${k}`, c, body(2, k, 3)));
    // ladrón de órganos: robas el cerebro azul
    const tL = W('v14', 'robar', -0.45);
    const tl1 = es.add('tl', 't-ladron', fan(0, 1, 3, true));
    jugar(es, 0, tl1, tL, pile(3), 0.35, 'place');
    es.mv('r0', tL + 0.4, 0.55, body(0, 2, 3), 0.12, 3.14);
    cue(tL + 0.45, 'steal', 0.8);
    fx.push({kind: 'label', t0: tL + 0.3, t1: W('v14', 'contagiar', -0.3), at: [0, 0.03, 0.05], text: 'LADRÓN DE ÓRGANOS', color: '#d9a6ff', size: 42});
    // contagio: tu virus verde salta a... (el rival no tiene verde: un virus multicolor serviría; aquí, virus verde → estómago verde rival)
    const rg = es.add('rg', 'o-verde', {pos: body(2, 3, 4).pos, rot: body(2, 3, 4).rot});
    void rg;
    const tCt = W('v14', 'contagiar', -0.4);
    const tc = es.add('tc', 't-contagio', fan(0, 0, 3, true));
    jugar(es, 0, tc, tCt, pile(4), 0.35, 'place');
    es.mv('yv', tCt + 0.4, 0.55, onTop(2, 3, 1, 4), 0.15, 2);
    cue(tCt + 0.5, 'infect', 0.7);
    fx.push({kind: 'label', t0: tCt + 0.3, t1: W('v14', 'intercambiar', -0.3), at: [0, 0.03, 0.05], text: 'CONTAGIO', color: '#7dff4a', size: 46});
    fx.push({kind: 'slime', t0: tCt + 0.95, t1: W('v14', 'intercambiar', -0.2), at: body(2, 3, 4).pos});
    // error médico: intercambian cuerpos completos
    const tE = W('v14', 'intercambiar', -0.3);
    const te = es.add('te', 't-error', fan(0, 2, 3, true));
    jugar(es, 0, te, tE, pile(5), 0.35, 'place');
    const sw = tE + 0.45;
    // mis cartas → lado rival; las del rival → mi lado
    es.mv('y0', sw, 0.7, body(2, 0, 4), 0.18, 3.14);
    es.mv('y1', sw, 0.7, body(2, 1, 4), 0.18, 3.14);
    es.mv('r0', sw + 0.6, 0.7, body(2, 2, 4), 0.18, 3.14);
    es.mv('r1', sw, 0.7, body(0, 0, 3), 0.18, 3.14);
    es.mv('r2', sw, 0.7, body(0, 1, 3), 0.18, 3.14);
    es.mv('rg', sw, 0.7, body(0, 2, 3), 0.18, 3.14);
    es.mv('yv', sw, 0.7, onTop(0, 2, 1, 3), 0.2, 3.14);
    cue(sw, 'swap', 0.9);
    fx.push({kind: 'arrow', t0: sw - 0.1, t1: E('v14', 0.4), from: seatToWorld(0, -0.2, 0.02, 0.27), to: seatToWorld(2, 0.2, 0.02, 0.27), color: '#ffd84a', text: 'ERROR MÉDICO'});
    escenas.push(es);
  }

  // ======================================================================== 7. VICTORIA
  {
    const es = new Escena(sc.victoria.start, tl.total + 1);
    es.deck.push([es.t0, 24]);
    const orgs = ['o-rojo', 'o-azul', 'o-verde', 'o-amarillo'];
    orgs.forEach((c, k) => es.add(`w${k}`, c, body(0, k)));
    es.add('wb1', 'm-azul', onTop(0, 1, 1, 4, Math.PI / 2 - 0.15));
    es.add('wb2', 'm-azul', onTop(0, 1, 2, 4, Math.PI / 2 + 0.15));
    es.add('wg1', 'm-verde', onTop(0, 2, 1, 4));
    // los rivales, a medias
    for (const s of [1, 2, 3]) {
      ['o-rojo', 'o-verde'].forEach((c, k) => es.add(`x${s}${k}`, c, body(s, k, 2)));
      es.add(`xv${s}`, ['v-rojo', 'v-verde', 'v-rojo'][s - 1], onTop(s, s % 2, 1, 2));
    }
    const tC = A('v15', 0.0);
    orgs.forEach((_, k) => {
      const t = tC + 0.3 + k * 0.32;
      es.glow(`w${k}`, t, E('v17', 0.6), '#7dff4a');
      fx.push({kind: 'label', t0: t, t1: W('v15', 'ganas.', -0.1), at: add3(body(0, k).pos, [0, 0.02, -0.1]), text: ['SANO', 'INMUNE', 'VACUNADO', 'SANO'][k], color: ['#7dff4a', '#ffd84a', '#6bb8ff', '#7dff4a'][k], size: 30});
      cue(t, 'chime', 0.5);
    });
    fx.push({kind: 'shield', t0: tC + 0.6, t1: E('v17', 0.5), at: body(0, 1).pos});
    const tW = W('v15', 'ganas.', -0.15);
    fx.push({kind: 'title', t0: tW, t1: E('v16', 0.3), text: '¡VICTORIA!', sub: '4 ÓRGANOS SANOS', color: '#7dff4a'});
    fx.push({kind: 'confetti', t0: tW, t1: E('v17', 0.8)});
    cue(tW, 'win', 1);
    for (const s of [1, 2, 3]) fx.push({kind: 'emoji', t0: A('v17', 0.1 + s * 0.12), t1: E('v17', 0.6), at: seatToWorld(s, 0, 0.05, 0.4), text: ['', '😤', '😡', '🤬'][s], size: 110});
    cue(A('v17', 0.15), 'surprise', 0.5);
    // los rivales golpean la mesa (manos)
    for (const s of [1, 3]) {
      es.arm(s, A('v17', 0.0), seatToWorld(s, 0, 0.1, 0.45), {curl: 1});
      es.arm(s, A('v17', 0.25), seatToWorld(s, 0, 0.01, 0.42), {curl: 1});
      es.arm(s, A('v17', 0.5), seatToWorld(s, 0, 0.1, 0.45), {curl: 1});
      es.arm(s, A('v17', 0.75), seatToWorld(s, 0, 0.01, 0.42), {curl: 1});
      es.arm(s, E('v17', 0.5), 'off');
    }
    cue(A('v17', 0.25), 'thud', 0.6);
    cue(A('v17', 0.75), 'thud', 0.6);
    fx.push({kind: 'endcard', t0: E('v17', 0.25), t1: tl.total + 1});
    cue(E('v17', 0.25), 'stinger', 0.8);
    escenas.push(es);
  }

  ['objetivo', 'turnos', 'virus', 'medicinas', 'tratamientos', 'victoria'].forEach((k) => cue(sc[k].start - 0.1, 'whoosh', 0.4));

  // ======================================================================== cámara
  type Shot = {t0: number; t1: number; a: Cam; b: Cam; ease?: (t: number) => number; shake?: number};
  const shots: Shot[] = [];
  const C = (pos: V3, target: V3, fov = 40): Cam => ({pos, target, fov});
  const shot = (t0: number, t1: number, a: Cam, b: Cam, ease = easeIO, shake = 1) => shots.push({t0, t1, a, b, ease, shake});
  const iso = (ang: number, h: number, d: number, tgt: V3 = [0, 0, 0], fov = 40) => C([tgt[0] + Math.sin(ang) * d, h, tgt[2] + Math.cos(ang) * d], tgt, fov);
  shot(0, boxT.open, iso(0.45, 0.62, 0.75, [0, 0.04, 0.02], 42), iso(0.25, 0.66, 0.66, [0, 0.03, 0.02], 42), easeOut, 1.5);
  shot(boxT.open, A('v02', 0.3), iso(0.3, 0.9, 0.6, [0, 0, 0.05], 46), iso(0.1, 1.0, 0.5, [0, 0, 0.05], 48), easeOut, 1.5);
  shot(A('v02', 0.3), sc.objetivo.start, iso(0.0, 0.6, 0.45, [0, 0, 0.15], 42), iso(-0.15, 0.55, 0.4, [0, 0, 0.2], 40));
  shot(sc.objetivo.start, sc.turnos.start, C([0, 1.1, 0.62], [0, 0, 0.36], 46), C([0.04, 1.0, 0.58], [0, 0, 0.36], 46));
  shot(sc.turnos.start, A('v05', 0), C([0, 1.25, 0.25], [0, 0, 0.02], 50), C([0, 1.15, 0.2], [0, 0, 0.02], 48));
  shot(A('v05', 0), sc.virus.start, iso(-0.15, 0.7, 0.55, [0, 0, 0.25], 42), iso(0.15, 0.65, 0.5, [0.02, 0, 0.22], 42));
  shot(sc.virus.start, W('v09', 'destruyen!', -0.9), iso(0.2, 0.8, 0.55, [0.04, 0, -0.08], 44), iso(0.05, 0.72, 0.42, [0.08, 0, -0.16], 42));
  shot(W('v09', 'destruyen!', -0.9), sc.medicinas.start, iso(-0.1, 0.62, 0.38, [0.1, 0, -0.18], 42), iso(-0.3, 0.7, 0.48, [0.12, 0, -0.08], 44), easeOut, 2.5);
  shot(sc.medicinas.start, W('v11', 'vacuna', -0.6), iso(-0.25, 0.7, 0.45, [-0.05, 0, 0.2], 42), iso(-0.1, 0.64, 0.4, [-0.04, 0, 0.21], 40));
  shot(W('v11', 'vacuna', -0.6), E('v12', 0), iso(0.1, 0.62, 0.4, [0.0, 0, 0.2], 40), iso(0.0, 0.56, 0.36, [0.0, 0, 0.21], 38), easeIO, 1.5);
  shot(E('v12', 0), sc.tratamientos.start, iso(0.35, 0.62, 0.42, [0.1, 0, 0.2], 40), iso(0.45, 0.6, 0.4, [0.11, 0, 0.2], 40));
  shot(sc.tratamientos.start, A('v14', 0), iso(0.0, 0.62, 0.48, [0, 0.02, 0.08], 42), iso(0.1, 0.58, 0.44, [0, 0.02, 0.08], 42));
  shot(A('v14', 0), sc.victoria.start, C([0.0, 1.0, 0.45], [0, 0, 0.03], 50), C([0.05, 0.95, 0.4], [0, 0, 0.02], 50));
  shot(sc.victoria.start, A('v17', 0), C([0, 1.1, 0.62], [0, 0, 0.36], 46), C([0.05, 1.0, 0.58], [0, 0, 0.36], 46));
  shot(A('v17', 0), tl.total + 1, C([0.0, 1.15, 0.5], [0, 0, 0.05], 50), C([0.0, 1.25, 0.55], [0, 0, 0.05], 52), easeOut, 1.5);

  const slams = cues.filter((c) => c.id === 'slap' || c.id === 'boom' || c.id === 'boxhit' || c.id === 'thud').map((c) => c.t);
  const camera = (t: number): Cam => {
    const s = shots.find((x) => t >= x.t0 && t < x.t1) ?? shots[shots.length - 1];
    const k = (s.ease ?? easeIO)(prog(t, s.t0, s.t1));
    const pos = lerp3(s.a.pos, s.b.pos, k);
    const target = lerp3(s.a.target, s.b.target, k);
    let sh = 0;
    for (const st of slams) if (t >= st && t < st + 0.25) sh = Math.max(sh, 1 - (t - st) / 0.25);
    pos[0] += Math.sin(t * 1.3) * 0.004 + Math.sin(t * 47) * 0.007 * sh * (s.shake ?? 1);
    pos[1] += Math.sin(t * 1.1 + 1) * 0.003 + Math.cos(t * 53) * 0.007 * sh * (s.shake ?? 1);
    return {pos, target, fov: lerp(s.a.fov, s.b.fov, k)};
  };

  // ======================================================================== mundo
  const offArm = (seat: number, t: number): V3 => seatToWorld(seat, 0.05 * Math.sin(t + seat), 0.35, 1.0);
  const world = (t: number): World => {
    const es = escenas.find((e) => t >= e.t0 && t < e.t1) ?? escenas[escenas.length - 1];
    const cards = es.ents.map((e) => {
      const p = es.place(e.id, t);
      let glow = 0;
      let glowColor = '#ffe066';
      for (const g of es.glows) {
        if (g.id !== e.id) continue;
        let v = prog(t, g.t0, g.t0 + 0.2) * (1 - prog(t, g.t1 - 0.2, g.t1));
        if (g.pulse) v *= 0.55 + 0.45 * Math.sin(t * 9);
        if (v > glow) {
          glow = v;
          glowColor = g.color;
        }
      }
      let scale = 1;
      for (const s of es.scales) if (s.id === e.id) scale = lerp(1, s.to, prog(t, s.t0, s.t1));
      return {id: e.id, c: e.c, pos: p.pos, rot: p.rot, glow, glowColor, scale};
    });
    const resolve = (k: {target: ArmKey['target']}, seat: number): V3 => {
      if (k.target === 'off') return offArm(seat, t);
      if (Array.isArray(k.target)) return k.target;
      const c = cards.find((x) => x.id === (k.target as {card: string}).card);
      return c ? add3(c.pos, [0, (k.target as {dy?: number}).dy ?? 0.004, 0]) : offArm(seat, t);
    };
    const arms = es.arms.map((keys, seat) => {
      let idx = -1;
      for (let i = 0; i < keys.length; i++) if (t >= keys[i].t) idx = i;
      const OFF: ArmKey = {t: es.t0, target: 'off'};
      const cur = idx >= 0 ? keys[idx] : OFF;
      const prev = idx >= 1 ? keys[idx - 1] : OFF;
      const k = easeIO(prog(t, cur.t, cur.t + 0.26));
      const target = lerp3(resolve(prev, seat), resolve(cur, seat), k);
      const visible = !(prev.target === 'off' && cur.target === 'off' && k >= 1) && keys.length > 0 && !(cur === OFF);
      const ha = {...HAND_RELAX, ...(prev.hand ?? {})};
      const hb = {...HAND_RELAX, ...(cur.hand ?? {})};
      const hand: HandShape = {curl: lerp(ha.curl, hb.curl, k), pinch: lerp(ha.pinch, hb.pinch, k), point: lerp(ha.point, hb.point, k), spread: lerp(ha.spread, hb.spread, k)};
      const toC = seatToWorld(seat, 0, 0, -1);
      return {seat, target, dir: [toC[0], -0.55, toC[2]] as V3, hand, visible};
    });
    let deck = 40;
    for (const [dt, n] of es.deck) if (t >= dt) deck = n;
    // caja del juego: cae, rebota y se abre
    let box = {pos: [0, 0, 0.02] as V3, rot: [0, 0.4, 0] as V3, scale: 0, open: 0};
    if (t < sc.objetivo.start) {
      const kd = prog(t, 0.05, boxT.land);
      const y = kd < 1 ? lerp(0.6, 0, kd * kd) : Math.abs(Math.sin((t - boxT.land) * 14)) * 0.02 * Math.exp(-(t - boxT.land) * 6);
      const gone = prog(t, boxT.open + 0.1, boxT.open + 0.6);
      box = {pos: [0, y, 0.02], rot: [0, 0.4 + (1 - easeOut(kd)) * 2.5, 0], scale: 1 - gone, open: prog(t, boxT.open - 0.1, boxT.open + 0.3)};
    }
    return {cards, arms, deck, box};
  };

  cues.sort((a, b) => a.t - b.t);
  void easeIn;
  return {world, camera, fx, cues};
};
