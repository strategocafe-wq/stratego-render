import React from 'react';
import * as THREE from 'three';

/**
 * Cartas del UNO clásico (108 cartas: 0–9, Salta, Reversa, Toma dos en rojo, amarillo, verde y azul;
 * Comodín y Comodín Toma cuatro) dibujadas con el diseño reconocible: borde blanco, óvalo blanco
 * inclinado, número grande con sombra, índices en las esquinas y reverso negro con óvalo rojo.
 */
export type UnoColor = 'rojo' | 'amarillo' | 'verde' | 'azul';
export type UnoValor = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'salta' | 'reversa' | '+2' | 'comodin' | '+4';
export type Carta = {color: UnoColor | 'negro'; valor: UnoValor};
export type V3 = [number, number, number];

export const COLOR_HEX: Record<UnoColor | 'negro', string> = {rojo: '#e3242b', amarillo: '#f6cf0e', verde: '#2aa84a', azul: '#0b6fc0', negro: '#151515'};
export const CARD = {w: 0.1, h: 0.155, t: 0.0014};

const key = (c: Carta) => `${c.color}-${c.valor}`;
export const carta = (s: string): Carta => {
  // "r7", "a+2", "vsalta", "zreversa", "comodin", "+4"
  if (s === 'comodin' || s === '+4') return {color: 'negro', valor: s};
  const col = ({r: 'rojo', a: 'amarillo', v: 'verde', z: 'azul'} as const)[s[0] as 'r' | 'a' | 'v' | 'z'];
  return {color: col, valor: s.slice(1) as UnoValor};
};

const TW = 360;
const TH = 556;

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const FONT = '"Montserrat", Arial, sans-serif';

/** Símbolos vectoriales (centro o esquina). */
const symbol = (ctx: CanvasRenderingContext2D, c: Carta, cx: number, cy: number, s: number, fill: string, big: boolean) => {
  ctx.save();
  ctx.translate(cx, cy);
  const shadow = () => {
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowOffsetX = s * 0.06;
    ctx.shadowOffsetY = s * 0.06;
    ctx.shadowBlur = 0;
  };
  const stroke = (w: number) => {
    ctx.lineWidth = w;
    ctx.strokeStyle = '#111';
    ctx.lineJoin = 'round';
  };
  if (/^\d$/.test(c.valor)) {
    ctx.font = `italic 900 ${s * 1.25}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    shadow();
    stroke(s * 0.1);
    ctx.strokeText(c.valor, 0, s * 0.04);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = fill;
    ctx.fillText(c.valor, 0, s * 0.04);
    if (big && (c.valor === '6' || c.valor === '9')) {
      ctx.fillStyle = fill;
      ctx.fillRect(-s * 0.3, s * 0.62, s * 0.6, s * 0.08);
    }
  } else if (c.valor === 'salta') {
    shadow();
    ctx.lineWidth = s * 0.2;
    ctx.strokeStyle = '#111';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = s * 0.13;
    ctx.strokeStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.33, s * 0.33);
    ctx.lineTo(s * 0.33, -s * 0.33);
    ctx.stroke();
  } else if (c.valor === 'reversa') {
    for (const k of [1, -1]) {
      ctx.save();
      ctx.rotate(k === 1 ? -Math.PI / 4 : (3 * Math.PI) / 4);
      ctx.translate(0, -s * 0.16);
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, s * 0.06);
      ctx.lineTo(s * 0.12, s * 0.06);
      ctx.lineTo(s * 0.12, s * 0.2);
      ctx.lineTo(s * 0.42, -s * 0.06);
      ctx.lineTo(s * 0.12, -s * 0.32);
      ctx.lineTo(s * 0.12, -s * 0.18);
      ctx.lineTo(-s * 0.32, -s * 0.18);
      ctx.closePath();
      shadow();
      stroke(s * 0.06);
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.restore();
    }
  } else if (c.valor === '+2' || c.valor === '+4') {
    if (big) {
      // cartitas apiladas
      const cols = c.valor === '+2' ? [fill, fill] : [COLOR_HEX.azul, COLOR_HEX.verde, COLOR_HEX.amarillo, COLOR_HEX.rojo];
      const pos = c.valor === '+2' ? [[-0.18, 0.12], [0.14, -0.14]] : [[-0.32, 0.1], [-0.08, -0.2], [0.14, 0.2], [0.36, -0.1]];
      cols.forEach((col, i) => {
        ctx.save();
        ctx.translate(pos[i][0] * s, pos[i][1] * s);
        ctx.rotate(-0.25);
        shadow();
        ctx.fillStyle = '#111';
        roundRect(ctx, -s * 0.2, -s * 0.3, s * 0.4, s * 0.6, s * 0.06);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = col;
        roundRect(ctx, -s * 0.17, -s * 0.27, s * 0.34, s * 0.54, s * 0.05);
        ctx.fill();
        ctx.restore();
      });
    } else {
      ctx.font = `italic 900 ${s * 0.9}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      shadow();
      stroke(s * 0.08);
      ctx.strokeText(c.valor, 0, 0);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = fill;
      ctx.fillText(c.valor, 0, 0);
    }
  } else if (c.valor === 'comodin') {
    // óvalo dividido en cuatro colores
    ctx.save();
    ctx.rotate(-0.55);
    ctx.scale(0.62, 1);
    const cols = [COLOR_HEX.rojo, COLOR_HEX.azul, COLOR_HEX.amarillo, COLOR_HEX.verde];
    cols.forEach((col, i) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, s * (big ? 0.62 : 0.5), (i * Math.PI) / 2 - Math.PI / 2, ((i + 1) * Math.PI) / 2 - Math.PI / 2);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
    });
    ctx.restore();
  }
  ctx.restore();
};

const drawFront = (ctx: CanvasRenderingContext2D, c: Carta) => {
  const fill = COLOR_HEX[c.color];
  ctx.fillStyle = '#fbfbf8';
  roundRect(ctx, 0, 0, TW, TH, 34);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, 18, 18, TW - 36, TH - 36, 24);
  ctx.fill();
  // brillo sutil
  const g = ctx.createLinearGradient(0, 0, TW, TH);
  g.addColorStop(0, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = g;
  roundRect(ctx, 18, 18, TW - 36, TH - 36, 24);
  ctx.fill();
  // óvalo blanco inclinado
  ctx.save();
  ctx.translate(TW / 2, TH / 2);
  ctx.rotate(0.55);
  ctx.beginPath();
  ctx.ellipse(0, 0, TW * 0.36, TH * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = c.color === 'negro' ? '#fbfbf8' : '#fbfbf8';
  ctx.fill();
  ctx.restore();
  if (c.color === 'negro') {
    ctx.save();
    ctx.translate(TW / 2, TH / 2);
    ctx.rotate(0.55);
    ctx.beginPath();
    ctx.ellipse(0, 0, TW * 0.32, TH * 0.36, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#151515';
    ctx.fillRect(-TW, -TH, TW * 2, TH * 2);
    ctx.restore();
  }
  // centro
  const centerFill = c.color === 'negro' ? '#fff' : fill;
  symbol(ctx, c, TW / 2, TH / 2, 170, centerFill, true);
  // esquinas
  const cornerC: Carta = c.valor === 'comodin' ? c : c;
  symbol(ctx, cornerC, 62, 74, 66, '#fff', false);
  ctx.save();
  ctx.translate(TW, TH);
  ctx.rotate(Math.PI);
  symbol(ctx, cornerC, 62, 74, 66, '#fff', false);
  ctx.restore();
};

const drawBack = (ctx: CanvasRenderingContext2D) => {
  // las cartas boca abajo muestran el reverso girado 180°: se dibuja girado para que «UNO» se lea bien
  ctx.translate(TW, TH);
  ctx.rotate(Math.PI);
  ctx.fillStyle = '#fbfbf8';
  roundRect(ctx, 0, 0, TW, TH, 34);
  ctx.fill();
  ctx.fillStyle = '#141414';
  roundRect(ctx, 18, 18, TW - 36, TH - 36, 24);
  ctx.fill();
  ctx.save();
  ctx.translate(TW / 2, TH / 2);
  ctx.rotate(0.55);
  ctx.beginPath();
  ctx.ellipse(0, 0, TW * 0.36, TH * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e3242b';
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(TW / 2, TH / 2);
  ctx.rotate(-0.42);
  ctx.font = `italic 900 140px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#111';
  ctx.shadowOffsetX = 10;
  ctx.shadowOffsetY = 10;
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#111';
  ctx.strokeText('UNO', 0, 0);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#f6cf0e';
  ctx.fillText('UNO', 0, 0);
  ctx.restore();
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
const faceMat = (c: Carta | 'back') => {
  const k = c === 'back' ? 'back' : key(c);
  const hit = matCache.get(k);
  if (hit) return hit;
  const t = c === 'back' ? tex('back', drawBack) : tex(k, (ctx) => drawFront(ctx, c));

  const m = new THREE.MeshPhysicalMaterial({map: t, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, transparent: true, alphaTest: 0.5});
  matCache.set(k, m);
  return m;
};

/** Precarga todas las texturas (tras cargar la tipografía). */
export const prepareCards = () => {
  faceMat('back');
  (['rojo', 'amarillo', 'verde', 'azul'] as UnoColor[]).forEach((col) =>
    (['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'salta', 'reversa', '+2'] as UnoValor[]).forEach((v) => faceMat({color: col, valor: v})),
  );
  faceMat({color: 'negro', valor: 'comodin'});
  faceMat({color: 'negro', valor: '+4'});
};

const planeGeo = new THREE.PlaneGeometry(CARD.w, CARD.h);
const edgeGeo = new THREE.BoxGeometry(CARD.w * 0.985, CARD.h * 0.985, CARD.t);
const edgeMat = new THREE.MeshStandardMaterial({color: '#f1efe9', roughness: 0.6});

/**
 * Carta 3D. Origen en el centro; acostada boca arriba con rotation [-π/2, 0, 0].
 * `glow` añade un halo del color indicado.
 */
export const Card3D: React.FC<{c: Carta; position: V3; rotation: V3; scale?: number; glow?: number; glowColor?: string}> = ({c, position, rotation, scale = 1, glow = 0, glowColor = '#ffe066'}) => (
  <group position={position} rotation={new THREE.Euler(...rotation, 'YXZ')} scale={scale}>
    <mesh geometry={edgeGeo} material={edgeMat} castShadow receiveShadow />
    <mesh geometry={planeGeo} material={faceMat(c)} position={[0, 0, CARD.t / 2 + 0.0002]} />
    <mesh geometry={planeGeo} material={faceMat('back')} position={[0, 0, -CARD.t / 2 - 0.0002]} rotation={[0, Math.PI, 0]} />
    {glow > 0.01 ? (
      <mesh position={[0, 0, -0.0008]} scale={[1.18, 1.13, 1]}>
        <planeGeometry args={[CARD.w, CARD.h]} />
        <meshBasicMaterial color={glowColor} transparent opacity={0.55 * glow} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    ) : null}
  </group>
);
