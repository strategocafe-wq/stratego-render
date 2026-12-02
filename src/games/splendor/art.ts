import * as THREE from 'three';
import {UI_FONT} from '../../explainer/fonts';
import {tokenMaterialsFor} from '../../explainer/three/pieces';
import {canvasTexture, drawGem, roundRect} from '../../explainer/three/textures';
import {CardData, Coin, GEM_COLOR, GEMS, NobleData} from './data';

/**
 * Arte genérico (no oficial) para fichas, cartas y nobles, dibujado en canvas:
 * formas simples, gemas facetadas y números grandes para que se lea en el celular.
 */
const F = (w: number, px: number) => `${w} ${px}px "${UI_FONT}", Arial, sans-serif`;

const drawCrown = (ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, fill: string) => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-s, s * 0.55);
  ctx.lineTo(-s, -s * 0.35);
  ctx.lineTo(-s * 0.5, s * 0.05);
  ctx.lineTo(0, -s * 0.6);
  ctx.lineTo(s * 0.5, s * 0.05);
  ctx.lineTo(s, -s * 0.35);
  ctx.lineTo(s, s * 0.55);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  for (const [x, y] of [[-s, -s * 0.35], [0, -s * 0.6], [s, -s * 0.35]]) {
    ctx.beginPath();
    ctx.arc(x, y, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-s, s * 0.35, s * 2, s * 0.2);
  ctx.restore();
};

export const tokenMaterials = (c: Coin) => {
  const col = GEM_COLOR[c];
  if (c === 'oro') {
    return tokenMaterialsFor({fill: col.fill, ring: col.light, icon: col.light, edge: '#fff4cf'}, (ctx, w) => drawCrown(ctx, w / 2, w / 2 + 4, w * 0.17, '#fff4cf'));
  }
  return tokenMaterialsFor({fill: col.fill, ring: c === 'blanco' ? '#c9ccd6' : col.light, icon: c === 'blanco' ? '#cfe3ff' : col.light, edge: c === 'blanco' ? '#9aa0ad' : '#ffffff'});
};

const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  return `#${(k >= 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.lerp(new THREE.Color('#000000'), -k)).getHexString()}`;
};

/** Gema facetada con brillo y sombra (vista frontal). */
const gem = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, base: string) => {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = r * 0.35;
  ctx.shadowOffsetY = r * 0.12;
  drawGem(ctx, cx, cy, r, base, shade(base, 0.6), r * 0.06);
  ctx.restore();
  // facetas claras y oscuras
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy - r * 0.45);
  ctx.lineTo(cx - r * 0.1, cy - r * 0.45);
  ctx.lineTo(cx - r * 0.3, cy + r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.2, cy - r * 0.1);
  ctx.lineTo(cx + r * 0.55, cy - r * 0.1);
  ctx.lineTo(cx, cy + r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // destello
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.35, cy - r * 0.52, r * 0.12, r * 0.06, -0.4, 0, Math.PI * 2);
  ctx.fill();
};

/** Círculo de costo: gema redonda con relieve y número. */
const costPip = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, g: Coin, n: number, crossed = false) => {
  const col = GEM_COLOR[g];
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  const rg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  rg.addColorStop(0, shade(col.fill, 0.45));
  rg.addColorStop(0.7, col.fill);
  rg.addColorStop(1, shade(col.fill, -0.35));
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.strokeStyle = g === 'blanco' ? '#9aa0ad' : '#f7e6b5';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = F(900, r * 1.25);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = r * 0.22;
  ctx.strokeStyle = g === 'blanco' ? '#ffffff' : 'rgba(0,0,0,0.55)';
  ctx.strokeText(String(n), x, y + r * 0.08);
  ctx.fillStyle = col.text;
  ctx.fillText(String(n), x, y + r * 0.08);
  if (crossed) {
    ctx.strokeStyle = '#ffd36b';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 1.1, y + r * 1.1);
    ctx.lineTo(x + r * 1.1, y - r * 1.1);
    ctx.stroke();
  }
};

const LEVEL_FRAME: Record<number, [string, string]> = {1: ['#3f8f63', '#e9f5ec'], 2: ['#c4902f', '#fbf1db'], 3: ['#3a63b4', '#e7eefb']};

/** Paisaje del color de la gema: cielo, montañas, mina y cristales. */
const landscape = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, seed: number) => {
  const r = (k: number) => {
    const v = Math.sin(seed * 91.7 + k * 12.3) * 43758.5;
    return v - Math.floor(v);
  };
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, shade(base, 0.75));
  sky.addColorStop(1, shade(base, 0.25));
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  // sol
  ctx.fillStyle = 'rgba(255,248,220,0.8)';
  ctx.beginPath();
  ctx.arc(x + w * (0.25 + r(1) * 0.5), y + h * 0.28, h * 0.1, 0, Math.PI * 2);
  ctx.fill();
  // tres capas de montañas
  [0.45, 0.6, 0.75].forEach((lvl, k) => {
    ctx.fillStyle = shade(base, 0.1 - k * 0.25);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    for (let i = 0; i <= 6; i++) ctx.lineTo(x + (w * i) / 6, y + h * (lvl - 0.18 * r(i + k * 7)));
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
  });
  // entrada de mina con vigas
  const mx = x + w * (0.2 + r(9) * 0.5);
  const my = y + h * 0.82;
  ctx.fillStyle = '#1a120c';
  ctx.beginPath();
  ctx.arc(mx, my, h * 0.11, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#7a5532';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(mx - h * 0.12, my);
  ctx.lineTo(mx - h * 0.12, my - h * 0.12);
  ctx.lineTo(mx + h * 0.12, my - h * 0.12);
  ctx.lineTo(mx + h * 0.12, my);
  ctx.stroke();
  // cristales
  for (let i = 0; i < 4; i++) {
    const cx = x + w * (0.12 + r(i + 20) * 0.76);
    const cy = y + h * (0.82 + r(i + 30) * 0.12);
    const s = h * (0.06 + r(i + 40) * 0.06);
    ctx.fillStyle = shade(base, 0.35);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 1.6);
    ctx.lineTo(cx + s * 0.6, cy - s * 0.4);
    ctx.lineTo(cx + s * 0.3, cy + s * 0.2);
    ctx.lineTo(cx - s * 0.3, cy + s * 0.2);
    ctx.lineTo(cx - s * 0.6, cy - s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
};

/** Cara de una carta de desarrollo con más detalle: marco del nivel, ilustración, gema facetada y costos con relieve. */
export const cardFace = (card: CardData, discount?: Coin) =>
  canvasTexture(520, 720, (ctx, w, h) => {
    const col = GEM_COLOR[card.bonus];
    const [frame, paper] = LEVEL_FRAME[card.level];
    // fondo de papel con textura
    roundRect(ctx, 0, 0, w, h, 40);
    ctx.fillStyle = paper;
    ctx.fill();
    for (let i = 0; i < 900; i++) {
      const v = Math.sin(i * 12.9898 + card.points * 7 + card.level) * 43758.5;
      const rr = v - Math.floor(v);
      ctx.fillStyle = `rgba(120,100,70,${0.04 + rr * 0.05})`;
      ctx.fillRect(rr * w, ((i * 37) % h), 2, 2);
    }
    // ilustración
    ctx.save();
    roundRect(ctx, 22, 22, w - 44, h - 44, 28);
    ctx.clip();
    landscape(ctx, 22, 22, w - 44, h - 44, card.bonus === 'blanco' ? '#b9c3d6' : card.bonus === 'negro' ? '#5b566e' : col.fill, card.points * 3 + card.level * 11 + w);
    ctx.restore();
    // marco doble del nivel
    ctx.lineWidth = 14;
    ctx.strokeStyle = frame;
    roundRect(ctx, 16, 16, w - 32, h - 32, 32);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f7e6b5';
    roundRect(ctx, 28, 28, w - 56, h - 56, 24);
    ctx.stroke();
    // cabecera translúcida
    const hg = ctx.createLinearGradient(0, 28, 0, 190);
    hg.addColorStop(0, 'rgba(255,255,255,0.92)');
    hg.addColorStop(1, 'rgba(255,255,255,0.65)');
    ctx.fillStyle = hg;
    roundRect(ctx, 28, 28, w - 56, 160, 24);
    ctx.fill();
    if (card.points > 0) {
      ctx.font = F(900, 140);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(String(card.points), 56, 112);
      const tg = ctx.createLinearGradient(0, 50, 0, 170);
      tg.addColorStop(0, '#3a3f52');
      tg.addColorStop(1, '#11131c');
      ctx.fillStyle = tg;
      ctx.fillText(String(card.points), 56, 112);
    }
    gem(ctx, w - 110, 106, 66, col.fill);
    // costos
    const entries = GEMS.filter((g) => card.cost[g]).map((g) => [g, card.cost[g] as number] as const);
    entries.forEach(([g, n], i) => {
      const y = h - 92 - (entries.length - 1 - i) * 118;
      costPip(ctx, 92, y, 50, g, n, discount === g);
    });
    // canto exterior
    roundRect(ctx, 4, 4, w - 8, h - 8, 38);
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(30,36,51,0.35)';
    ctx.stroke();
  });

const DECK_COLOR: Record<number, [string, string]> = {1: ['#2f7d5b', '#123d2b'], 2: ['#c58b2b', '#5e3c0d'], 3: ['#2f56a3', '#132650']};
export const cardBack = (level: number) =>
  canvasTexture(520, 720, (ctx, w, h) => {
    const [a, b] = DECK_COLOR[level];
    roundRect(ctx, 0, 0, w, h, 40);
    const g = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, h * 0.7);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.fill();
    // mosaico de rombos
    ctx.strokeStyle = 'rgba(255,230,170,0.18)';
    ctx.lineWidth = 3;
    for (let x = -h; x < w + h; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h * 0.6, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + h * 0.6, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // marco dorado
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#e7c46a';
    roundRect(ctx, 30, 30, w - 60, h - 60, 26);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff1c4';
    roundRect(ctx, 48, 48, w - 96, h - 96, 18);
    ctx.stroke();
    // medallón central
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 20, 130, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#e7c46a';
    ctx.stroke();
    ctx.font = F(900, 150);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f7e6b5';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillText(['I', 'II', 'III'][level - 1], w / 2, h / 2 - 14);
    ctx.shadowBlur = 0;
    for (let i = 0; i < level; i++) gem(ctx, w / 2 + (i - (level - 1) / 2) * 70, h / 2 + 180, 26, '#f3f1ec');
  });

export const nobleFace = (n: NobleData) =>
  canvasTexture(600, 600, (ctx, w, h) => {
    roundRect(ctx, 0, 0, w, h, 50);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#6b2d63');
    g.addColorStop(1, '#2a1030');
    ctx.fillStyle = g;
    ctx.fill();
    // damasco
    ctx.fillStyle = 'rgba(255,220,160,0.07)';
    for (let y = 30; y < h; y += 70) for (let x = 30 + ((y / 70) % 2) * 35; x < w; x += 70) {
      ctx.beginPath();
      ctx.ellipse(x, y, 16, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // retrato: busto con sombrero
    const cx = w * 0.64;
    ctx.fillStyle = '#1b0f1d';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.92, 150, 130, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e8b99a';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.58, 66, 80, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3eee6';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.76, 90, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20141f';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.42, 120, 30, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.36, 72, 46, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e7c46a';
    ctx.fillRect(cx - 72, h * 0.37, 144, 10);
    // panel de requisitos
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, 34, 34, 160, h - 68, 26);
    ctx.fill();
    const req = GEMS.filter((g) => n.req[g]).map((g) => [g, n.req[g] as number] as const);
    req.forEach(([g, k], i) => {
      const y = h - 130 - (req.length - 1 - i) * 150;
      const col = GEM_COLOR[g];
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 10;
      roundRect(ctx, 60, y - 60, 108, 124, 18);
      const cg = ctx.createLinearGradient(0, y - 60, 0, y + 64);
      cg.addColorStop(0, shade(col.fill, 0.3));
      cg.addColorStop(1, shade(col.fill, -0.2));
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = 6;
      ctx.strokeStyle = g === 'blanco' ? '#9aa0ad' : '#f7e6b5';
      roundRect(ctx, 60, y - 60, 108, 124, 18);
      ctx.stroke();
      ctx.font = F(900, 76);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 10;
      ctx.strokeStyle = g === 'blanco' ? '#ffffff' : 'rgba(0,0,0,0.5)';
      ctx.strokeText(String(k), 114, y + 4);
      ctx.fillStyle = col.text;
      ctx.fillText(String(k), 114, y + 4);
    });
    // medallón de 3 puntos
    ctx.beginPath();
    ctx.arc(w - 100, 100, 62, 0, Math.PI * 2);
    const mg = ctx.createRadialGradient(w - 120, 80, 10, w - 100, 100, 62);
    mg.addColorStop(0, '#fff3c4');
    mg.addColorStop(1, '#c48c1f');
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#7a4f0c';
    ctx.stroke();
    ctx.fillStyle = '#4a2d05';
    ctx.font = F(900, 84);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('3', w - 100, 104);
    // marco dorado
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#e7c46a';
    roundRect(ctx, 14, 14, w - 28, h - 28, 40);
    ctx.stroke();
  });

/** Caché de texturas del juego (se crean una vez, cuando la fuente ya está cargada). */
export type SplendorArt = {
  face: (c: CardData, discount?: Coin) => THREE.Texture;
  back: (level: number) => THREE.Texture;
  noble: (n: NobleData) => THREE.Texture;
};
export const createArt = (): SplendorArt => {
  const faces = new Map<string, THREE.Texture>();
  const backs = new Map<number, THREE.Texture>();
  const nobles = new Map<string, THREE.Texture>();
  return {
    face: (c, d) => {
      const k = JSON.stringify(c) + (d ?? '');
      if (!faces.has(k)) faces.set(k, cardFace(c, d));
      return faces.get(k) as THREE.Texture;
    },
    back: (l) => {
      if (!backs.has(l)) backs.set(l, cardBack(l));
      return backs.get(l) as THREE.Texture;
    },
    noble: (n) => {
      const k = JSON.stringify(n);
      if (!nobles.has(k)) nobles.set(k, nobleFace(n));
      return nobles.get(k) as THREE.Texture;
    },
  };
};
