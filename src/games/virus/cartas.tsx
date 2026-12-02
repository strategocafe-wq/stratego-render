import React from 'react';
import * as THREE from 'three';

/**
 * Cartas de Virus! (juego base, 68 cartas: 21 órganos, 17 virus, 20 medicinas, 10 tratamientos)
 * dibujadas a partir del diseño del juego: borde blanco, fondo del color con rayos, icono del tipo
 * en las esquinas (corazón, virus, píldora, cruz) e ilustración central. Dibujos propios (no se copia el arte).
 */
export type VColor = 'rojo' | 'verde' | 'azul' | 'amarillo' | 'multi';
export type Tratamiento = 'trasplante' | 'ladron' | 'contagio' | 'guante' | 'error';
export type VCarta = {tipo: 'organo' | 'virus' | 'medicina'; color: VColor} | {tipo: 'tratamiento'; t: Tratamiento};
export type V3 = [number, number, number];

export const VCOL: Record<VColor, {fill: string; dark: string; light: string}> = {
  rojo: {fill: '#e3262f', dark: '#9e1218', light: '#ff7a6e'},
  verde: {fill: '#3fae3a', dark: '#1d6e22', light: '#a6e36a'},
  azul: {fill: '#2b73d6', dark: '#163f8a', light: '#7fc3ff'},
  amarillo: {fill: '#f6a81c', dark: '#c26a06', light: '#ffe07a'},
  multi: {fill: '#b34fd1', dark: '#6b2a86', light: '#f0b6ff'},
};
export const CARD = {w: 0.1, h: 0.155, t: 0.0014};

export const vc = (s: string): VCarta => {
  // "o-rojo", "v-azul", "m-multi", "t-ladron"
  const [k, x] = s.split('-');
  if (k === 't') return {tipo: 'tratamiento', t: x as Tratamiento};
  return {tipo: ({o: 'organo', v: 'virus', m: 'medicina'} as const)[k as 'o' | 'v' | 'm'], color: x as VColor};
};
const keyOf = (c: VCarta) => (c.tipo === 'tratamiento' ? `t-${c.t}` : `${c.tipo}-${c.color}`);

const TW = 360;
const TH = 556;
const INK = '#1d1420';

const rr = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const outline = (ctx: CanvasRenderingContext2D, fill: string, lw = 7) => {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke();
};

// ---------------------------------------------------------------------------- iconos de tipo
const icon = (ctx: CanvasRenderingContext2D, tipo: VCarta['tipo'], x: number, y: number, s: number, fill: string) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  if (tipo === 'organo') {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s * 0.6, -s * 0.05, -s * 0.35, -s * 0.5, 0, -s * 0.18);
    ctx.bezierCurveTo(s * 0.35, -s * 0.5, s * 0.6, -s * 0.05, 0, s * 0.35);
    ctx.fill();
  } else if (tipo === 'virus') {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = s * 0.08;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2);
      ctx.lineTo(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.44, Math.sin(a) * s * 0.44, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tipo === 'medicina') {
    ctx.rotate(-Math.PI / 4);
    rr(ctx, -s * 0.18, -s * 0.42, s * 0.36, s * 0.84, s * 0.18);
    ctx.fill();
  } else {
    ctx.fillRect(-s * 0.12, -s * 0.4, s * 0.24, s * 0.8);
    ctx.fillRect(-s * 0.4, -s * 0.12, s * 0.8, s * 0.24);
  }
  ctx.restore();
};

// ---------------------------------------------------------------------------- ilustraciones
const drawOrgan = (ctx: CanvasRenderingContext2D, color: VColor, cx: number, cy: number) => {
  const col = VCOL[color];
  ctx.save();
  ctx.translate(cx, cy);
  if (color === 'rojo') {
    ctx.beginPath();
    ctx.moveTo(0, 105);
    ctx.bezierCurveTo(-120, 30, -110, -95, -40, -95);
    ctx.bezierCurveTo(-12, -95, 0, -70, 0, -55);
    ctx.bezierCurveTo(0, -70, 20, -100, 55, -95);
    ctx.bezierCurveTo(125, -85, 110, 40, 0, 105);
    outline(ctx, '#e63339', 8);
    // arterias
    ctx.beginPath();
    rr(ctx, -18, -135, 26, 55, 12);
    outline(ctx, '#c41f2a', 6);
    ctx.beginPath();
    rr(ctx, 16, -128, 22, 45, 10);
    outline(ctx, '#2e64c9', 6);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-50, -40, 18, 32, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (color === 'verde') {
    ctx.beginPath();
    ctx.moveTo(-30, -120);
    ctx.bezierCurveTo(-15, -80, -5, -60, 10, -55);
    ctx.bezierCurveTo(90, -50, 110, 60, 40, 95);
    ctx.bezierCurveTo(-10, 120, -80, 100, -95, 60);
    ctx.bezierCurveTo(-60, 70, -20, 60, -30, 20);
    ctx.bezierCurveTo(-45, -20, -55, -70, -55, -120);
    ctx.closePath();
    outline(ctx, '#a9d651', 8);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(45, -10, 14, 34, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (color === 'azul') {
    // cerebro: lóbulos
    const lobes: Array<[number, number, number]> = [[-55, -30, 52], [0, -55, 55], [55, -30, 50], [-45, 30, 50], [10, 30, 55], [60, 25, 42]];
    ctx.beginPath();
    lobes.forEach(([x, y, r]) => {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    });
    outline(ctx, '#f2a7c9', 8);
    lobes.forEach(([x, y, r]) => {
      ctx.fillStyle = '#f7bfd8';
      ctx.beginPath();
      ctx.arc(x, y, r - 4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = '#b25a85';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const [x, y, r] of lobes) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55, 0.4, 2.4);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, -105);
    ctx.bezierCurveTo(10, -40, -10, 20, 5, 80);
    ctx.stroke();
    ctx.beginPath();
    rr(ctx, 15, 70, 26, 55, 12);
    outline(ctx, '#e793b8', 6);
  } else if (color === 'amarillo') {
    ctx.rotate(-0.55);
    ctx.beginPath();
    rr(ctx, -22, -95, 44, 190, 20);
    for (const [x, y] of [[-24, -108], [24, -108], [-24, 108], [24, 108]] as Array<[number, number]>) {
      ctx.moveTo(x + 32, y);
      ctx.arc(x, y, 32, 0, Math.PI * 2);
    }
    outline(ctx, '#fff3d6', 8);
    ctx.fillStyle = '#fff3d6';
    ctx.fillRect(-19, -90, 38, 180);
  } else {
    // multicolor: silueta de cuerpo con los cuatro colores
    const cols = [VCOL.rojo.fill, VCOL.verde.fill, VCOL.azul.fill, VCOL.amarillo.fill];
    ctx.beginPath();
    ctx.arc(0, -95, 34, 0, Math.PI * 2);
    rr(ctx, -45, -55, 90, 110, 30);
    rr(ctx, -40, 50, 30, 80, 14);
    rr(ctx, 10, 50, 30, 80, 14);
    rr(ctx, -78, -50, 26, 95, 12);
    rr(ctx, 52, -50, 26, 95, 12);
    outline(ctx, '#ffffff', 8);
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(i % 2 ? 14 : -14, -25 + Math.floor(i / 2) * 42, 15, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();
  void col;
};

const drawVirus = (ctx: CanvasRenderingContext2D, color: VColor, cx: number, cy: number) => {
  const col = VCOL[color];
  ctx.save();
  ctx.translate(cx, cy);
  // púas
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 70, Math.sin(a) * 70);
    ctx.lineTo(Math.cos(a) * 118, Math.sin(a) * 118);
    ctx.lineWidth = 14;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.strokeStyle = color === 'multi' ? '#b34fd1' : col.fill;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 122, Math.sin(a) * 122, 15, 0, Math.PI * 2);
    outline(ctx, color === 'multi' ? ['#e3262f', '#3fae3a', '#2b73d6', '#f6a81c'][i % 4] : col.fill, 6);
  }
  // cuerpo con bultos
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const r = 88 + Math.sin(a * 7) * 6;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-30, -30, 10, 0, 0, 95);
  g.addColorStop(0, color === 'multi' ? '#e9a6ff' : col.light);
  g.addColorStop(1, color === 'multi' ? '#7a2c96' : col.fill);
  outline(ctx, g as unknown as string, 8);
  // cara malvada
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 32, -15, 22, 18, s * 0.25, 0, Math.PI * 2);
    outline(ctx, '#fffbe8', 6);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(s * 26, -10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 10, -40);
    ctx.lineTo(s * 56, -26);
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-45, 25);
  ctx.quadraticCurveTo(0, 75, 45, 25);
  ctx.closePath();
  outline(ctx, '#3a0d18', 6);
  ctx.fillStyle = '#fff';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 12 - 5, 28);
    ctx.lineTo(i * 12 + 5, 28);
    ctx.lineTo(i * 12, 40);
    ctx.fill();
  }
  ctx.restore();
};

const drawMedicine = (ctx: CanvasRenderingContext2D, color: VColor, cx: number, cy: number) => {
  ctx.save();
  ctx.translate(cx, cy);
  if (color === 'rojo') {
    ctx.rotate(0.7);
    ctx.beginPath();
    rr(ctx, -26, -100, 52, 150, 10);
    outline(ctx, 'rgba(240,250,255,0.95)', 7);
    ctx.fillStyle = '#e3262f';
    ctx.fillRect(-20, -40, 40, 84);
    ctx.beginPath();
    rr(ctx, -40, 48, 80, 16, 6);
    outline(ctx, '#d8dde6', 6);
    ctx.beginPath();
    rr(ctx, -8, 62, 16, 60, 6);
    outline(ctx, '#d8dde6', 6);
    ctx.beginPath();
    ctx.moveTo(-3, -100);
    ctx.lineTo(0, -150);
    ctx.lineTo(3, -100);
    outline(ctx, '#c9ced8', 5);
  } else if (color === 'verde') {
    ctx.beginPath();
    rr(ctx, -60, -60, 120, 160, 26);
    outline(ctx, '#2f8a3a', 8);
    ctx.beginPath();
    rr(ctx, -32, -110, 64, 55, 10);
    outline(ctx, '#f4f4f4', 7);
    ctx.beginPath();
    rr(ctx, -44, -10, 88, 70, 8);
    outline(ctx, '#e9f7d5', 6);
    ctx.fillStyle = '#2f8a3a';
    ctx.fillRect(-8, 0, 16, 50);
    ctx.fillRect(-25, 17, 50, 16);
  } else if (color === 'azul') {
    for (const [x, y, a] of [[-40, -20, -0.7], [40, 30, 0.4]] as Array<[number, number, number]>) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      rr(ctx, -32, -75, 64, 150, 32);
      outline(ctx, '#ffffff', 8);
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.lineTo(28, 0);
      ctx.lineTo(28, 45);
      ctx.arc(0, 43, 28, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = '#2b73d6';
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(55, -60, 26, 0, Math.PI * 2);
    outline(ctx, '#eaf2ff', 6);
  } else if (color === 'amarillo') {
    for (const a of [0.75, -0.75]) {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      rr(ctx, -34, -120, 68, 240, 34);
      outline(ctx, '#f2b25c', 7);
      ctx.beginPath();
      rr(ctx, -24, -32, 48, 64, 10);
      outline(ctx, '#f7d39a', 5);
      ctx.restore();
    }
  } else {
    ctx.beginPath();
    rr(ctx, -95, -55, 190, 130, 18);
    outline(ctx, '#f3f3f3', 8);
    ctx.beginPath();
    rr(ctx, -40, -85, 80, 40, 12);
    ctx.lineWidth = 12;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#e3262f';
    ctx.fillRect(-14, -35, 28, 90);
    ctx.fillRect(-45, -4, 90, 28);
  }
  ctx.restore();
};

const drawTreatment = (ctx: CanvasRenderingContext2D, t: Tratamiento, cx: number, cy: number) => {
  ctx.save();
  ctx.translate(cx, cy);
  const arrow = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    ctx.lineWidth = 18;
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 - 60, x1, y1);
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.strokeStyle = c;
    ctx.stroke();
    const a = Math.atan2(y1 - ((y0 + y1) / 2 - 60), x1 - (x0 + x1) / 2);
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-22, -20);
    ctx.lineTo(-22, 20);
    ctx.closePath();
    outline(ctx, c, 6);
    ctx.restore();
  };
  const miniHeart = (x: number, y: number, s: number, c: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.bezierCurveTo(-45, 0, -30, -35, 0, -12);
    ctx.bezierCurveTo(30, -35, 45, 0, 0, 30);
    outline(ctx, c, 6 / s);
    ctx.restore();
  };
  if (t === 'ladron') {
    miniHeart(-20, 30, 1.6, '#e63339');
    // mano que agarra
    ctx.beginPath();
    ctx.ellipse(55, -40, 48, 34, -0.6, 0, Math.PI * 2);
    outline(ctx, '#2c2c34', 7);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      rr(ctx, 10 + i * 18, -10 + i * 6, 16, 50, 8);
      outline(ctx, '#2c2c34', 5);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px Arial';
    ctx.fillText('?!', 70, -90);
  } else if (t === 'trasplante') {
    miniHeart(-55, 55, 1, '#e63339');
    ctx.beginPath();
    ctx.arc(55, -55, 34, 0, Math.PI * 2);
    outline(ctx, '#f2a7c9', 6);
    arrow(-50, 15, 30, -85, '#ffe066');
    arrow(55, -10, -25, 85, '#7fe0ff');
  } else if (t === 'contagio') {
    for (const [x, y, s] of [[-50, 40, 0.55], [55, -55, 0.4], [60, 70, 0.35]] as Array<[number, number, number]>) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      drawVirus(ctx, 'verde', 0, 0);
      ctx.restore();
    }
    arrow(-20, 10, 40, -40, '#a6e36a');
    arrow(-10, 50, 40, 60, '#a6e36a');
  } else if (t === 'guante') {
    ctx.beginPath();
    rr(ctx, -50, -10, 100, 110, 30);
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(-45 + i * 28, -10);
      rr(ctx, -46 + i * 28, -95 + Math.abs(i - 1.5) * 12, 24, 100, 12);
    }
    rr(ctx, 42, 10, 60, 24, 12);
    outline(ctx, '#e8f6ff', 7);
  } else {
    // error médico: dos cuerpos que se intercambian
    for (const [x, c] of [[-55, '#ffb3b3'], [55, '#b3d7ff']] as Array<[number, string]>) {
      ctx.beginPath();
      ctx.arc(x, -60, 24, 0, Math.PI * 2);
      rr(ctx, x - 30, -30, 60, 90, 22);
      outline(ctx, c, 6);
    }
    arrow(-50, 90, 50, 90, '#ffe066');
    arrow(50, -110, -50, -110, '#ffe066');
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px Arial';
    ctx.fillText('?', -12, 20);
  }
  ctx.restore();
};

const drawFront = (ctx: CanvasRenderingContext2D, c: VCarta) => {
  const color: VColor | null = c.tipo === 'tratamiento' ? null : c.color;
  const base = color ? VCOL[color] : {fill: '#8f5bb5', dark: '#5a2f7a', light: '#e6d3f5'};
  ctx.fillStyle = '#ffffff';
  rr(ctx, 0, 0, TW, TH, 30);
  ctx.fill();
  ctx.save();
  rr(ctx, 16, 16, TW - 32, TH - 32, 22);
  ctx.clip();
  // fondo: degradado + rayos
  if (color === 'multi') {
    const g = ctx.createLinearGradient(0, 0, TW, TH);
    ['#e3262f', '#f6a81c', '#3fae3a', '#2b73d6', '#b34fd1'].forEach((cc, i) => g.addColorStop(i / 4, cc));
    ctx.fillStyle = g;
  } else if (c.tipo === 'tratamiento') {
    const g = ctx.createRadialGradient(TW / 2, TH / 2, 20, TW / 2, TH / 2, TH * 0.7);
    g.addColorStop(0, '#fbf6ff');
    g.addColorStop(1, '#c9a6e6');
    ctx.fillStyle = g;
  } else {
    const g = ctx.createRadialGradient(TW / 2, TH / 2, 20, TW / 2, TH / 2, TH * 0.75);
    g.addColorStop(0, base.light);
    g.addColorStop(0.6, base.fill);
    g.addColorStop(1, base.dark);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, TW, TH);
  ctx.save();
  ctx.translate(TW / 2, TH / 2);
  ctx.fillStyle = c.tipo === 'tratamiento' ? 'rgba(143,91,181,0.18)' : 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 24; i += 2) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, TH, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
  // marco interior del color
  ctx.lineWidth = 6;
  ctx.strokeStyle = base.dark;
  rr(ctx, 16, 16, TW - 32, TH - 32, 22);
  ctx.stroke();
  // ilustración
  if (c.tipo === 'organo') drawOrgan(ctx, c.color, TW / 2, TH / 2 + 10);
  else if (c.tipo === 'virus') drawVirus(ctx, c.color, TW / 2, TH / 2 + 10);
  else if (c.tipo === 'medicina') drawMedicine(ctx, c.color, TW / 2, TH / 2 + 10);
  else if (c.tipo === 'tratamiento') drawTreatment(ctx, c.t, TW / 2, TH / 2 + 10);
  // iconos de tipo en esquinas
  const tipo = c.tipo;
  for (const [x, y] of [[46, 46], [TW - 46, TH - 46]] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fillStyle = base.dark;
    ctx.fill();
    icon(ctx, tipo, x, y, 40, '#ffffff');
  }
};

const drawBack = (ctx: CanvasRenderingContext2D) => {
  ctx.translate(TW, TH);
  ctx.rotate(Math.PI);
  ctx.fillStyle = '#ffffff';
  rr(ctx, 0, 0, TW, TH, 30);
  ctx.fill();
  ctx.save();
  rr(ctx, 16, 16, TW - 32, TH - 32, 22);
  ctx.clip();
  const g = ctx.createRadialGradient(TW / 2, TH / 2, 20, TW / 2, TH / 2, TH * 0.7);
  g.addColorStop(0, '#9ee04a');
  g.addColorStop(1, '#3d8a1d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TW, TH);
  ctx.translate(TW / 2, TH / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  for (let i = 0; i < 24; i += 2) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, TH, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
  // logotipo: virus rosa con «VIRUS!»
  ctx.rotate(-0.25);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 70, Math.sin(a) * 70);
    ctx.lineTo(Math.cos(a) * 120, Math.sin(a) * 120);
    ctx.lineWidth = 20;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#e8237f';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 124, Math.sin(a) * 124, 20, 0, Math.PI * 2);
    outline(ctx, '#e8237f', 7);
  }
  ctx.beginPath();
  ctx.arc(0, 0, 90, 0, Math.PI * 2);
  outline(ctx, '#e8237f', 8);
  ctx.font = '900 84px "Lilita One", Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = INK;
  ctx.strokeText('VIRUS!', 0, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('VIRUS!', 0, 6);
};

const texCache = new Map<string, THREE.Texture>();
const tex = (k: string, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const hit = texCache.get(k);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = TW;
  cv.height = TH;
  const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
  draw(ctx);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  texCache.set(k, t);
  return t;
};
const matCache = new Map<string, THREE.Material>();
const faceMat = (c: VCarta | 'back') => {
  const k = c === 'back' ? 'back' : keyOf(c);
  const hit = matCache.get(k);
  if (hit) return hit;
  const t = c === 'back' ? tex('back', drawBack) : tex(k, (ctx) => drawFront(ctx, c));
  const m = new THREE.MeshPhysicalMaterial({map: t, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3, transparent: true, alphaTest: 0.5});
  matCache.set(k, m);
  return m;
};

export const prepareVirusCards = () => {
  faceMat('back');
  (['rojo', 'verde', 'azul', 'amarillo', 'multi'] as VColor[]).forEach((col) => (['organo', 'virus', 'medicina'] as const).forEach((tipo) => faceMat({tipo, color: col})));
  (['trasplante', 'ladron', 'contagio', 'guante', 'error'] as Tratamiento[]).forEach((t) => faceMat({tipo: 'tratamiento', t}));
};

const planeGeo = new THREE.PlaneGeometry(CARD.w, CARD.h);
const edgeGeo = new THREE.BoxGeometry(CARD.w * 0.985, CARD.h * 0.985, CARD.t);
const edgeMat = new THREE.MeshStandardMaterial({color: '#f4f1ec', roughness: 0.6});

export const VCard3D: React.FC<{c: VCarta; position: V3; rotation: V3; scale?: number; glow?: number; glowColor?: string; tint?: number}> = ({c, position, rotation, scale = 1, glow = 0, glowColor = '#ffe066'}) => (
  <group position={position} rotation={new THREE.Euler(...rotation, 'YXZ')} scale={scale}>
    <mesh geometry={edgeGeo} material={edgeMat} castShadow receiveShadow />
    <mesh geometry={planeGeo} material={faceMat(c)} position={[0, 0, CARD.t / 2 + 0.0002]} />
    <mesh geometry={planeGeo} material={faceMat('back')} position={[0, 0, -CARD.t / 2 - 0.0002]} rotation={[0, Math.PI, 0]} />
    {glow > 0.01 ? (
      <mesh position={[0, 0, -0.0008]} scale={[1.18, 1.13, 1]}>
        <planeGeometry args={[CARD.w, CARD.h]} />
        <meshBasicMaterial color={glowColor} transparent opacity={0.6 * glow} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    ) : null}
  </group>
);
