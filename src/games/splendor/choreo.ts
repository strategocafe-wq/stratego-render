import {Shot} from '../../explainer/camera';
import {arcPoint, CARD_T, TOKEN_H} from '../../explainer/three/pieces';
import {at, Timeline} from '../../explainer/timeline';
import {clamp, ease, progress} from '../../lib/anim';
import {
  BANK_START,
  BANK_X,
  bankZ,
  CardData,
  cardX,
  Coin,
  COINS,
  DECK_X,
  DISPLAY,
  Gem,
  GEMS,
  NOBLE_Z,
  nobleX,
  NOBLES,
  PLAYER_NOBLE_POS,
  PLAYER_TOKEN_Z,
  playerTokenX,
  REFILL,
  RESERVED_POS,
  ROW_Z,
  TABLEAU_Z,
  tableauX,
} from './data';

type V3 = [number, number, number];

export type CardInstance = {key: string; card: CardData; pos: V3; rot: V3; scale: number; discount?: Coin; faceDown?: boolean};
export type Ring = {pos: V3; radius: number; intensity: number; square?: [number, number]; color?: string};
export type Arrow = {from: V3; to: V3; height: number; progress: number; color?: string; opacity: number};

export type WorldState = {
  bank: Record<Coin, number>;
  bankBounce: Record<Coin, number>;
  player: Record<Coin, number>;
  flying: Array<{coin: Coin; pos: V3; rot: V3}>;
  arrows: Arrow[];
  cards: CardInstance[];
  deckScale: number;
  nobles: Array<{index: number; pos: V3; rot: V3; scale: number}>;
  rings: Ring[];
  heroGems: number;
  crown: number;
  seats: number[];
  seatGlow: number[];
  winner: number;
  tableBuild: number;
};

const bankPos = (c: Coin, count: number): V3 => [BANK_X, TOKEN_H * (count + 0.5), bankZ(COINS.indexOf(c))];
const playerPos = (c: Coin, count: number): V3 => [playerTokenX(c), TOKEN_H * (count + 0.5), PLAYER_TOKEN_Z];
export const slotPos = (level: 1 | 2 | 3, i: number): V3 => [cardX(i), CARD_T / 2, ROW_Z[level]];
export const deckPos = (level: 1 | 2 | 3): V3 => [DECK_X, CARD_T * 6, ROW_Z[level]];

type TokenMove = {coin: Coin; dir: 'take' | 'pay'; start: number; dur: number};

/** Construye la coreografía completa a partir de la línea de tiempo (que depende de la voz). */
export const makeChoreo = (tl: Timeline) => {
  const T = (id: string, t: number) => at(tl, id, t);
  const D = (id: string, t: number) => t * (tl.scenes.find((s) => s.id === id)?.duration ?? 0);

  // ------------------------------------------------ Movimientos de fichas
  const moves: TokenMove[] = [];
  const take = (coin: Coin, id: string, t: number, dur = 0.24) => moves.push({coin, dir: 'take', start: T(id, t), dur: D(id, dur)});
  const pay = (coin: Coin, id: string, t: number, dur = 0.22) => moves.push({coin, dir: 'pay', start: T(id, t), dur: D(id, dur)});
  take('verde', 'accion1', 0.36);
  take('azul', 'accion1', 0.46);
  take('rojo', 'accion1', 0.56);
  take('azul', 'accion2', 0.45);
  take('azul', 'accion2', 0.56);
  take('oro', 'accion3', 0.55);
  pay('azul', 'accion4', 0.3);
  pay('azul', 'accion4', 0.38);
  pay('verde', 'accion4', 0.46);

  // Montaje "más adelante": en la regla del límite el jugador ya tiene 10 fichas
  const LIMIT_SET: Record<Coin, number> = {verde: 2, azul: 2, rojo: 2, blanco: 2, negro: 1, oro: 1};
  const limitStart = T('limite', 0);
  const extraIn = {start: T('limite', 0.22), dur: D('limite', 0.18)};
  const extraOut = {start: T('limite', 0.62), dur: D('limite', 0.18)};

  const SHOTS: Array<[string, number, Omit<Shot, 'frame'>]> = [
    ['hook', 0, {target: [0, 0, -0.1], az: -38, el: 54, dist: 4.2, fov: 40}],
    ['hook', 1, {target: [0, 0, -0.05], az: 8, el: 46, dist: 3.6, fov: 42}],
    ['que_es', 0.6, {target: [0, 0, 0], az: 20, el: 50, dist: 3.5, fov: 42}],
    ['objetivo', 0.45, {target: [0, 0.1, 0.4], az: 10, el: 38, dist: 2.0, fov: 38}],
    ['fichas', 0.15, {target: [0.45, 0.04, -0.4], az: 30, el: 34, dist: 1.25, fov: 36}],
    ['fichas', 0.95, {target: [0.45, 0.04, -0.12], az: 36, el: 30, dist: 1.2, fov: 36}],
    ['cartas', 0.25, {target: [-0.1, 0, -0.04], az: 6, el: 60, dist: 2.25, fov: 38}],
    ['cartas', 0.62, {target: [-0.1, 0, -0.3], az: 0, el: 64, dist: 2.3, fov: 38}],
    ['cartas', 0.98, {target: [-0.05, 0, -0.6], az: -4, el: 54, dist: 1.6, fov: 38}],
    ['accion1', 0.25, {target: [0, 0, 0.02], az: 8, el: 60, dist: 2.75, fov: 46}],
    ['accion2', 0.5, {target: [0.05, 0, -0.06], az: 16, el: 56, dist: 2.6, fov: 46}],
    ['accion3', 0.5, {target: [0.05, 0, 0.08], az: 4, el: 60, dist: 2.8, fov: 46}],
    ['accion4', 0.5, {target: [-0.02, 0, 0.12], az: -6, el: 58, dist: 2.6, fov: 46}],
    ['bonos', 0.3, {target: [-0.12, 0, 0.22], az: 4, el: 54, dist: 1.75, fov: 38}],
    ['bonos', 0.95, {target: [-0.1, 0, -0.05], az: 10, el: 58, dist: 1.95, fov: 38}],
    ['nobles', 0.3, {target: [-0.18, 0, 0.5], az: 0, el: 50, dist: 1.6, fov: 38}],
    ['nobles', 0.8, {target: [0, 0, 0.05], az: 0, el: 58, dist: 2.6, fov: 40}],
    ['limite', 0.5, {target: [-0.2, 0.02, 0.33], az: 12, el: 44, dist: 1.25, fov: 36}],
    ['fin', 0.35, {target: [0, 0, 0], az: 0, el: 66, dist: 3.6, fov: 42}],
    ['fin', 0.95, {target: [0, 0, 0], az: 26, el: 56, dist: 3.8, fov: 42}],
    ['cierre', 1, {target: [0, 0, -0.1], az: 55, el: 40, dist: 4.0, fov: 40}],
  ];
  const shots: Shot[] = SHOTS.map(([id, t, s]) => ({...s, frame: T(id, t)}));

  // ------------------------------------------------ Estado del mundo por fotograma
  const worldAt = (f: number): WorldState => {
    const build = progress(f, T('hook', 0.05), T('hook', 0.75));

    // Fichas: banco y jugador
    const bank = {} as Record<Coin, number>;
    const player = {} as Record<Coin, number>;
    COINS.forEach((c, i) => {
      bank[c] = BANK_START[c] * clamp(build * 1.6 - i * 0.08);
      player[c] = 0;
    });
    const flying: WorldState['flying'] = [];
    const arrows: Arrow[] = [];
    for (const m of moves) {
      const p = (f - m.start) / m.dur;
      if (p < 0) continue;
      if (m.dir === 'take') {
        bank[m.coin] -= 1;
        if (p >= 1) player[m.coin] += 1;
      } else {
        player[m.coin] -= 1;
        if (p >= 1) bank[m.coin] += 1;
      }
      if (p < 1) {
        const a = m.dir === 'take' ? bankPos(m.coin, bank[m.coin]) : playerPos(m.coin, player[m.coin]);
        const b = m.dir === 'take' ? playerPos(m.coin, player[m.coin]) : bankPos(m.coin, bank[m.coin]);
        const e = ease.inOutCubic(p);
        flying.push({coin: m.coin, pos: arcPoint(a, b, 0.16, e), rot: [Math.sin(e * Math.PI) * 0.6, e * 4, 0]});
      }
      const op = clamp((m.start + m.dur * 1.3 - f) / (m.dur * 0.4)) * 0.85;
      if (p < 1.3) {
        const a = m.dir === 'take' ? bankPos(m.coin, BANK_START[m.coin] - 1) : playerPos(m.coin, 0);
        const b = m.dir === 'take' ? playerPos(m.coin, 0) : bankPos(m.coin, 0);
        arrows.push({from: [a[0], 0.02, a[2]], to: [b[0], 0.02, b[2]], height: 0.18, progress: ease.outCubic(clamp(p * 1.4)), opacity: op, color: m.coin === 'oro' ? '#ffd36b' : '#cfe0ff'});
      }
    }
    if (f >= limitStart) {
      COINS.forEach((c) => (player[c] = LIMIT_SET[c]));
      const pin = (f - extraIn.start) / extraIn.dur;
      const pout = (f - extraOut.start) / extraOut.dur;
      if (pin >= 1) player.negro += 1;
      if (pout >= 0) player.negro -= 1;
      if (pin > 0 && pin < 1) {
        const e = ease.inOutCubic(pin);
        flying.push({coin: 'negro', pos: arcPoint(bankPos('negro', bank.negro), playerPos('negro', 1), 0.16, e), rot: [0, e * 4, 0]});
        bank.negro -= 1;
      }
      if (pout > 0 && pout < 1) {
        const e = ease.inOutCubic(pout);
        flying.push({coin: 'negro', pos: arcPoint(playerPos('negro', 1), bankPos('negro', bank.negro), 0.16, e), rot: [0, e * 4, 0]});
        arrows.push({from: [playerTokenX('negro'), 0.02, PLAYER_TOKEN_Z], to: [BANK_X, 0.02, bankZ(4)], height: 0.2, progress: ease.outCubic(clamp(pout * 1.4)), opacity: 1, color: '#ff6b6b'});
      }
    }

    // Rebote de las pilas al presentarlas
    const bankBounce = {} as Record<Coin, number>;
    COINS.forEach((c, i) => {
      const a = T('fichas', 0.12 + i * 0.13);
      bankBounce[c] = f >= a ? Math.sin(clamp((f - a) / 10) * Math.PI) * 0.05 : 0;
    });

    // ------------------------------------------------ Cartas
    const cards: CardInstance[] = [];
    let k = 0;
    ([1, 2, 3] as const).forEach((lv, li) =>
      DISPLAY[lv - 1].forEach((card, i) => {
        const s = ease.outBack(clamp((build * 20 - (li * 4 + i) - 4) / 3));
        const deal = s < 1 ? 1 - s : 0;
        const from = deckPos(lv);
        const to = slotPos(lv, i);
        let pos: V3 = [from[0] + (to[0] - from[0]) * (1 - deal), to[1] + deal * 0.1, from[2] + (to[2] - from[2]) * (1 - deal)];
        let rot: V3 = [0, 0, 0];
        let scale = Math.min(1, s * 1.5);
        let discount: Coin | undefined;
        // Reservar (nivel 2, carta 4)
        if (lv === 2 && i === 3) {
          const p = ease.inOutCubic(progress(f, T('accion3', 0.28), T('accion3', 0.58)));
          if (p > 0) {
            pos = arcPoint(to, RESERVED_POS, 0.22, p);
            rot = [0, -0.35 * p, 0];
          }
        }
        // Comprar (nivel 1, carta 1) → columna roja del jugador
        if (lv === 1 && i === 0) {
          const p = ease.inOutCubic(progress(f, T('accion4', 0.56), T('accion4', 0.82)));
          if (p > 0) {
            const dest: V3 = [tableauX('rojo'), CARD_T / 2, TABLEAU_Z];
            pos = arcPoint(to, dest, 0.2, p);
          }
        }
        // Descuento visible en "bonos"
        if (lv === 2 && i === 1 && f >= T('bonos', 0.42) && f < T('nobles', 0)) discount = 'rojo';
        // Levitar una carta para mostrar sus puntos
        if (lv === 3 && i === 2) {
          const p = Math.sin(clamp(progress(f, T('bonos', 0.62), T('bonos', 1.0))) * Math.PI);
          pos = [pos[0], pos[1] + p * 0.06, pos[2]];
          rot = [-p * 0.35, 0, 0];
        }
        cards.push({key: `d${k++}`, card, pos, rot, scale, discount});
      }),
    );
    // Reposiciones desde el mazo
    const refill = (card: CardData, lv: 1 | 2 | 3, i: number, id: string, a: number, b: number) => {
      const p = ease.inOutCubic(progress(f, T(id, a), T(id, b)));
      if (p <= 0) return;
      const from = deckPos(lv);
      const to = slotPos(lv, i);
      cards.push({key: `r${lv}${i}`, card, pos: arcPoint(from, to, 0.12, p), rot: [0, 0, Math.PI * (1 - p)], scale: 1});
    };
    refill(REFILL[1], 2, 3, 'accion3', 0.66, 0.9);
    refill(REFILL[0], 1, 0, 'accion4', 0.84, 1.0);

    // Montaje de la escena de nobles: el jugador ya tiene 3 verdes, 3 azules y 3 rojas
    const extra: Array<[Gem, number]> = [['verde', 0], ['verde', 1], ['verde', 2], ['azul', 0], ['azul', 1], ['azul', 2], ['rojo', 1], ['rojo', 2]];
    extra.forEach(([g, n], j) => {
      const p = ease.outCubic(progress(f, T('nobles', 0.04 + j * 0.035), T('nobles', 0.16 + j * 0.035)));
      if (p <= 0) return;
      const card: CardData = {level: 1, points: n === 2 && g === 'azul' ? 1 : 0, bonus: g, cost: {[GEMS[(GEMS.indexOf(g) + 1) % 5]]: 3}};
      const dest: V3 = [tableauX(g), CARD_T / 2 + n * CARD_T * 1.2, TABLEAU_Z + n * 0.04];
      cards.push({key: `t${j}`, card, pos: [dest[0], dest[1] + (1 - p) * 0.3, dest[2] - (1 - p) * 0.25], rot: [0, 0, 0], scale: p});
    });

    // ------------------------------------------------ Nobles
    const nobles = NOBLES.map((_, i) => {
      const s = ease.outBack(clamp((build * 10 - i - 6) / 2.5));
      let pos: V3 = [nobleX(i), 0.004, NOBLE_Z];
      let rot: V3 = [0, 0, 0];
      if (i === 0) {
        const p = ease.inOutCubic(progress(f, T('nobles', 0.58), T('nobles', 0.84)));
        if (p > 0) {
          pos = arcPoint(pos, PLAYER_NOBLE_POS, 0.35, p);
          rot = [0, p * Math.PI * 2, 0];
        }
      }
      return {index: i, pos, rot, scale: s};
    });

    // ------------------------------------------------ Resaltados
    const rings: Ring[] = [];
    const win = (id: string, a: number, b: number) => Math.min(clamp((f - T(id, a)) / 8), clamp((T(id, b) - f) / 8));
    COINS.forEach((c, i) => {
      const v = win('fichas', 0.1 + i * 0.13, 0.1 + i * 0.13 + 0.2);
      if (v > 0) rings.push({pos: [BANK_X, 0, bankZ(i)], radius: 0.06, intensity: v, color: c === 'oro' ? '#ffd36b' : '#ffffff'});
    });
    rings.push({pos: [BANK_X, 0, bankZ(5)], radius: 0.065, intensity: win('fichas', 0.78, 1.05), color: '#ffd36b'});
    ([1, 2, 3] as const).forEach((lv, i) => rings.push({pos: [-0.135, 0, ROW_Z[lv]], radius: 0, square: [0.76, 0.2], intensity: win('cartas', 0.08 + i * 0.2, 0.3 + i * 0.2)}));
    rings.push({pos: [0, 0, NOBLE_Z], radius: 0, square: [0.62, 0.14], intensity: win('cartas', 0.7, 1.05)});
    rings.push({pos: [BANK_X, 0, bankZ(1)], radius: 0.065, intensity: win('accion2', 0.08, 0.7)});
    rings.push({pos: slotPos(2, 3), radius: 0, square: [0.14, 0.19], intensity: win('accion3', 0.05, 0.32)});
    rings.push({pos: slotPos(1, 0), radius: 0, square: [0.14, 0.19], intensity: win('accion4', 0.05, 0.58)});
    rings.push({pos: [tableauX('rojo'), 0, TABLEAU_Z], radius: 0, square: [0.14, 0.19], intensity: win('bonos', 0.05, 0.6)});
    rings.push({pos: slotPos(2, 1), radius: 0, square: [0.14, 0.19], intensity: win('bonos', 0.38, 0.66), color: '#ff9aa8'});
    rings.push({pos: [nobleX(0), 0, NOBLE_Z], radius: 0, square: [0.13, 0.13], intensity: win('nobles', 0.32, 0.6)});
    rings.push({pos: [-0.17, 0, PLAYER_TOKEN_Z], radius: 0, square: [0.62, 0.1], intensity: win('limite', 0.2, 0.95), color: f > extraIn.start + extraIn.dur && f < extraOut.start ? '#ff6b6b' : '#ffd36b'});

    // Flecha "bonificación → descuento" en la escena de bonos
    if (f >= T('bonos', 0.18) && f < T('nobles', 0)) {
      const p = progress(f, T('bonos', 0.18), T('bonos', 0.45));
      const op = clamp((T('nobles', 0) - f) / 8);
      arrows.push({from: [tableauX('rojo'), 0.02, TABLEAU_Z - 0.05], to: [cardX(1), 0.02, ROW_Z[2] + 0.05], height: 0.12, progress: ease.outCubic(p), opacity: op, color: '#ff9aa8'});
    }

    // ------------------------------------------------ Otros
    const heroGems = 1 - ease.inOutCubic(progress(f, T('hook', 0.7), T('que_es', 0.1)));
    const crown = Math.min(ease.outBack(progress(f, T('objetivo', 0.05), T('objetivo', 0.3))), 1 - progress(f, T('objetivo', 0.9), T('fichas', 0.05)));
    const seats = [0, 1, 2, 3].map((i) => ease.outBack(progress(f, T('que_es', 0.25 + i * 0.1), T('que_es', 0.4 + i * 0.1))));
    const seatGlow = [0, 1, 2, 3].map((i) => (f >= T('fin', 0.3 + i * 0.12) ? 1 : 0));
    const winner = ease.outBack(progress(f, T('fin', 0.8), T('fin', 0.95)));

    return {
      bank,
      bankBounce,
      player,
      flying,
      arrows,
      cards,
      deckScale: clamp(build * 3),
      nobles,
      rings,
      heroGems,
      crown,
      seats,
      seatGlow,
      winner,
      tableBuild: ease.outCubic(clamp(build * 4)),
    };
  };

  return {shots, worldAt, T, D, extraIn, extraOut};
};

export type Choreo = ReturnType<typeof makeChoreo>;
export const SEAT_POS: V3[] = [
  [0, 0, 0.9],
  [-0.72, 0, 0.1],
  [0, 0, -0.95],
  [0.72, 0, 0.1],
];
export const SEAT_COLOR = ['#ffd36b', '#7fc8ff', '#ff9aa8', '#9be7c4'];
