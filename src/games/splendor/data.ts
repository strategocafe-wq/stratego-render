import guion from './guion.json';
import {SceneDef} from '../../explainer/timeline';

/** Escenas (narración + secciones) leídas del guion, fuente única para voz y subtítulos. */
export const SCENES: SceneDef[] = guion.escenas;

export type Gem = 'verde' | 'azul' | 'rojo' | 'blanco' | 'negro';
export type Coin = Gem | 'oro';
export const GEMS: Gem[] = ['verde', 'azul', 'rojo', 'blanco', 'negro'];
export const COINS: Coin[] = [...GEMS, 'oro'];

export const GEM_NAME: Record<Coin, string> = {
  verde: 'Esmeralda',
  azul: 'Zafiro',
  rojo: 'Rubí',
  blanco: 'Diamante',
  negro: 'Ónix',
  oro: 'Oro · comodín',
};

/** Colores de cada gema: relleno, contraste, icono y borde. */
export const GEM_COLOR: Record<Coin, {fill: string; dark: string; light: string; text: string}> = {
  verde: {fill: '#1f9d6b', dark: '#0f6a47', light: '#7fe0b3', text: '#ffffff'},
  azul: {fill: '#2a63d4', dark: '#173f93', light: '#8fb5ff', text: '#ffffff'},
  rojo: {fill: '#d4354b', dark: '#8f1d2e', light: '#ff9aa8', text: '#ffffff'},
  blanco: {fill: '#f3f1ec', dark: '#9aa0ad', light: '#ffffff', text: '#1e2433'},
  negro: {fill: '#2b2a33', dark: '#121117', light: '#8d8a9c', text: '#ffffff'},
  oro: {fill: '#e8b43a', dark: '#a8761a', light: '#fff0b8', text: '#2a1d05'},
};

export type CardData = {level: 1 | 2 | 3; points: number; bonus: Gem; cost: Partial<Record<Gem, number>>};

/** Cartas boca arriba (valores inventados, inspirados en la mecánica). */
export const DISPLAY: CardData[][] = [
  [
    {level: 1, points: 0, bonus: 'rojo', cost: {azul: 2, verde: 1}},
    {level: 1, points: 1, bonus: 'verde', cost: {negro: 4}},
    {level: 1, points: 0, bonus: 'blanco', cost: {rojo: 2, negro: 1}},
    {level: 1, points: 0, bonus: 'azul', cost: {blanco: 1, verde: 1, rojo: 1, negro: 1}},
  ],
  [
    {level: 2, points: 2, bonus: 'azul', cost: {azul: 5}},
    {level: 2, points: 1, bonus: 'negro', cost: {verde: 3, rojo: 2, blanco: 2}},
    {level: 2, points: 2, bonus: 'rojo', cost: {blanco: 1, azul: 4, verde: 2}},
    {level: 2, points: 3, bonus: 'verde', cost: {verde: 6}},
  ],
  [
    {level: 3, points: 4, bonus: 'blanco', cost: {negro: 7}},
    {level: 3, points: 3, bonus: 'negro', cost: {blanco: 3, azul: 3, verde: 5, rojo: 3}},
    {level: 3, points: 5, bonus: 'azul', cost: {blanco: 7, azul: 3}},
    {level: 3, points: 4, bonus: 'rojo', cost: {verde: 7}},
  ],
];

/** Cartas que se reponen desde el mazo (cuando se compra o reserva una). */
export const REFILL: CardData[] = [
  {level: 1, points: 0, bonus: 'negro', cost: {blanco: 2, azul: 1}},
  {level: 2, points: 2, bonus: 'blanco', cost: {rojo: 5}},
];

export type NobleData = {req: Partial<Record<Gem, number>>};
export const NOBLES: NobleData[] = [{req: {verde: 3, azul: 3, rojo: 3}}, {req: {blanco: 4, negro: 4}}, {req: {rojo: 4, verde: 4}}, {req: {azul: 3, blanco: 3, negro: 3}}];

// ------------------------------------------------------------------ Distribución en la mesa (metros)
export const TABLE = {width: 1.3, depth: 1.75};
export const NOBLE_Z = -0.68;
export const nobleX = (i: number) => -0.3 + i * 0.16;
export const ROW_Z: Record<1 | 2 | 3, number> = {3: -0.45, 2: -0.23, 1: -0.01};
export const DECK_X = -0.44;
export const cardX = (i: number) => -0.26 + i * 0.152;
export const BANK_X = 0.47;
export const bankZ = (i: number) => -0.6 + i * 0.112;
export const BANK_START: Record<Coin, number> = {verde: 7, azul: 7, rojo: 7, blanco: 7, negro: 7, oro: 5};

/** Zona del jugador (parte delantera de la mesa). */
export const PLAYER_TOKEN_Z = 0.33;
export const playerTokenX = (c: Coin) => -0.47 + COINS.indexOf(c) * 0.105;
export const TABLEAU_Z = 0.56;
export const tableauX = (g: Gem) => -0.47 + GEMS.indexOf(g) * 0.15;
export const RESERVED_POS: [number, number, number] = [0.42, 0.004, 0.6];
export const PLAYER_NOBLE_POS: [number, number, number] = [0.33, 0.006, 0.72];
