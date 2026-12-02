import * as THREE from 'three';

/** Crea una textura a partir de un dibujo en canvas 2D (texto nítido, iconos, etc.). */
export const canvasTexture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

export const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

/** Icono de gema facetada (vista frontal) en 2D. */
export const drawGem = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string, stroke = 'rgba(255,255,255,0.85)', lineWidth = r * 0.08) => {
  const pts: Array<[number, number]> = [
    [-0.62, -0.55],
    [0.62, -0.55],
    [1, -0.1],
    [0, 1],
    [-1, -0.1],
  ];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // facetas
  ctx.beginPath();
  ctx.moveTo(-1 * r, -0.1 * r);
  ctx.lineTo(1 * r, -0.1 * r);
  ctx.moveTo(-0.62 * r, -0.55 * r);
  ctx.lineTo(-0.3 * r, -0.1 * r);
  ctx.lineTo(0, -0.55 * r);
  ctx.lineTo(0.3 * r, -0.1 * r);
  ctx.lineTo(0.62 * r, -0.55 * r);
  ctx.moveTo(-0.3 * r, -0.1 * r);
  ctx.lineTo(0, 1 * r);
  ctx.lineTo(0.3 * r, -0.1 * r);
  ctx.lineWidth = lineWidth * 0.6;
  ctx.stroke();
  ctx.restore();
};

/** Textura radial suave (sombras de contacto, halos). */
export const radialTexture = (inner: string, outer: string) =>
  canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
