/**
 * Got Five! (Blue Orange, diseño de Yoann Levet) — datos verificados con el reglamento oficial
 * (GOT_FIVE_RULES_USA.pdf, 4 páginas, © 2026 Blue Orange Edition).
 *
 * Componentes: 60 fichas únicas numeradas del 1 al 60 en 5 colores, con 1, 2 o 3 puntos;
 * 4 soportes (5 ranuras + zona de orden con 6 muescas), 4 pantallas, 4 tableros de deducción
 * y 4 rotuladores de borrado en seco. 2–4 jugadores, 8+, 15 minutos.
 *
 * El tablero de deducción del reglamento muestra la distribución exacta:
 *  - Color por filas: verde 1, 6, 11…56 · rosa 2, 7…57 · azul 3, 8…58 · rojo 4, 9…59 · naranja 5, 10…60.
 *  - Puntos por columnas en ciclo 1-2-3: 1→•, 6→••, 11→•••, 16→•, 21→••…
 * Ejemplos del reglamento que lo confirman: 37 rosa ••, 23 azul ••, 29 rojo •••, 17 rosa •, 46 verde •,
 * 35 naranja •, 30 naranja •••, 28 azul •••, 50 naranja •, 21 verde ••, 19 rojo •.
 */

import type {PersonLook} from '../../explainer/personajes/Person';

export type TileColor = 'verde' | 'rosa' | 'azul' | 'rojo' | 'naranja';
export const COLORS: TileColor[] = ['verde', 'rosa', 'azul', 'rojo', 'naranja'];

export const colorOf = (n: number): TileColor => COLORS[(n - 1) % 5];
export const dotsOf = (n: number) => (Math.floor((n - 1) / 5) % 3) + 1;

/** Paleta de las fichas (tomada de las fotos y del reglamento). */
export const PALETTE: Record<TileColor, {fill: string; dark: string; light: string}> = {
  verde: {fill: '#2fa84f', dark: '#1d7a37', light: '#5fd07c'},
  rosa: {fill: '#e58fc4', dark: '#b7629a', light: '#f6b9de'},
  azul: {fill: '#38a9d6', dark: '#217aa3', light: '#78cdee'},
  rojo: {fill: '#e2312f', dark: '#a91f22', light: '#ff6a62'},
  naranja: {fill: '#f39a1e', dark: '#c46f0f', light: '#ffc15a'},
};
export const PURPLE = '#7a1f78';
export const PURPLE_DARK = '#4e1150';
export const MAGENTA = '#b23aa8';
export const CREAM = '#f6e3c0';
export const INK = '#3a0f3d';

// ----------------------------------------------------------------------------- Partida de ejemplo
/**
 * Cuatro jugadores, cada uno con una ficha de cada color ordenada de menor a mayor
 * (vista del dueño: izquierda → derecha; el rival la ve al revés).
 * Todas las fichas son únicas y sus colores/puntos coinciden con colorOf/dotsOf.
 */
export const HERO = 0;
export const STANDS: number[][] = [
  [16, 22, 33, 39, 50], // Valeria (protagonista): verde•, rosa••, azul•, rojo••, naranja•
  [8, 14, 31, 47, 55], // Diego
  [2, 19, 26, 43, 60], // Mariana
  [11, 13, 25, 42, 54], // Andrés
];
/** Fichas descubiertas al preparar (1 de cada color). */
export const FACE_UP_START = [6, 37, 28, 44, 20];
/** Ficha que revela Valeria en su turno (elige el color rojo). */
export const REVEALED = 24;
/** Pista ORDENAR: Valeria elige el 24 → su vecino lo coloca en la muesca entre 22 y 33 (muesca 2). */
export const SORT_TILE = 24;
export const SORT_NOTCH = 2;
/** Pista COMPARAR: elige el 37 (••) y lo sostiene sobre su ficha rosa (22, ••) → «Sí». */
export const COMPARE_TILE = 37;
export const COMPARE_SLOT = 1;
/** Mariana se equivoca en el cuarto número (dice 41, era 43). */
export const WRONG_GUESS = [2, 19, 26, 41, 60];

// Comprobaciones en tiempo de carga: si alguien cambia los datos y rompe las reglas, falla el render.
(() => {
  const all = [...STANDS.flat(), ...FACE_UP_START, REVEALED];
  if (new Set(all).size !== all.length) throw new Error('Got Five!: hay fichas repetidas en la partida de ejemplo');
  for (const s of STANDS) {
    if (new Set(s.map(colorOf)).size !== 5) throw new Error(`Got Five!: el soporte ${s} no tiene una ficha de cada color`);
    if (s.some((n, i) => i > 0 && n < s[i - 1])) throw new Error(`Got Five!: el soporte ${s} no está ordenado`);
  }
  if (new Set(FACE_UP_START.map(colorOf)).size !== 5) throw new Error('Got Five!: las 5 fichas descubiertas deben ser de colores distintos');
  const h = STANDS[HERO];
  if (!(h[SORT_NOTCH - 1] < SORT_TILE && SORT_TILE < h[SORT_NOTCH])) throw new Error('Got Five!: muesca de ORDENAR incorrecta');
  if (dotsOf(COMPARE_TILE) !== dotsOf(h[COMPARE_SLOT])) throw new Error('Got Five!: el ejemplo de COMPARAR debería responder «Sí»');
})();

// ----------------------------------------------------------------------------- Personajes
export type Look = PersonLook;

export const PEOPLE: Look[] = [
  {name: 'Valeria', skin: '#e2a982', hair: '#3b2219', hairStyle: 'ondulado', iris: '#6b3e1f', top: '#d89a2b', topStyle: 'sueter', accent: '#f3e6cf', pants: '#2c3346', shoes: '#efe6da', lips: '#b65a52', female: true},
  {name: 'Diego', skin: '#c68a62', hair: '#1f1714', hairStyle: 'corto', iris: '#4a2e1a', top: '#3d5f8e', topStyle: 'camisa', accent: '#f2f0ea', pants: '#3a3430', shoes: '#5a3a26', glasses: '#2a2a2e', beard: true, lips: '#9a5b4c', female: false},
  {name: 'Mariana', skin: '#f0c2a0', hair: '#7a3b1e', hairStyle: 'chongo', iris: '#4f6b3a', top: '#2e8c80', topStyle: 'blusa', accent: '#f6d9a8', pants: '#1f2a33', shoes: '#c94f4a', earrings: '#e8c25a', lips: '#c65c62', female: true},
  {name: 'Andrés', skin: '#8d5a3b', hair: '#18110e', hairStyle: 'rizos', iris: '#2e1a10', top: '#c4553b', topStyle: 'sudadera', accent: '#f4e4cf', pants: '#4a5a3a', shoes: '#f2f2f2', lips: '#6e3a30', female: false},
];

// ----------------------------------------------------------------------------- Mesa (metros)
/**
 * Mesa cuadrada; la superficie está en y = 0. Marco local de cada asiento: +z apunta hacia el jugador
 * (desde el centro), +x es la derecha del jugador. Asiento 0 = Valeria (+z). El turno pasa a la izquierda
 * (sentido horario): 1 = Diego (−x), 2 = Mariana (−z), 3 = Andrés (+x). Vecinos de Valeria: 1 y 3.
 */
export const TABLE = {half: 0.5, thick: 0.04};
export const SEAT_YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
/** Distancia del centro de la mesa a la pelvis de cada jugador. */
export const SEAT_DIST = 0.74;

// Medidas de los componentes (algo mayores que las reales para que se lean en un móvil).
export const TILE = {w: 0.026, h: 0.031, d: 0.015, r: 0.009};
export const STAND = {len: 0.3, depth: 0.052, thick: 0.009, slotGap: 0.05, notchW: 0.03, notchD: 0.013};
export const SCREEN = {w: 0.17, h: 0.15, wing: 0.085, wingAngle: 0.62};
export const BOARD = {w: 0.2, h: 0.135};

/** Posiciones locales de cada asiento (x hacia la derecha del jugador, z hacia el centro). */
export const LOCAL = {
  stand: 0.285, // z local del eje del soporte (las muescas miran al centro)
  screen: 0.355,
  board: 0.43,
  compareRow: 0.334, // fichas de COMPARAR: entre el soporte y la pantalla
};

/** Convierte un punto del marco local de un asiento al mundo. */
export const seatToWorld = (seat: number, x: number, y: number, z: number): [number, number, number] => {
  const a = SEAT_YAW[seat];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c * x + s * z, y, -s * x + c * z];
};

/** x local de la ranura i (0..4) del soporte, de izquierda a derecha según el dueño. */
export const slotX = (i: number) => (i - 2) * STAND.slotGap;
/** x local de la muesca k (0..5): antes de la ranura 0, entre ranuras, y después de la 4. */
export const notchX = (k: number) => (k - 2.5) * STAND.slotGap;

/** Fichas descubiertas junto a la reserva: fila de 6 posiciones. */
export const FACE_UP_ROW = (i: number): [number, number, number] => [(i - 2.5) * 0.036, 0, 0.13];
export const SUPPLY_CENTER: [number, number, number] = [0, 0, -0.06];
