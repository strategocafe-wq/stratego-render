import React, {useMemo} from 'react';
import * as THREE from 'three';
import {BRAND_FONT} from '../../lib/fonts';
import {BOARD, colorOf, COLORS, CREAM, dotsOf, INK, MAGENTA, PALETTE, PURPLE, PURPLE_DARK, SCREEN, STAND, TILE, TileColor, notchX, slotX} from './data';

/**
 * Componentes 3D de Got Five! reproducidos a partir del reglamento oficial:
 * fichas gruesas con la parte superior redondeada (número + puntos al frente, ojos detrás),
 * soporte con flecha −/+, 5 ranuras y 6 muescas, pantalla triple, tablero de deducción y caja.
 */
export type V3 = [number, number, number];
const FONT = `"${BRAND_FONT}", "Arial Black", sans-serif`;

/** Aleatorio determinista (las texturas deben ser idénticas en cada trozo del render). */
const seeded = (seed: number) => {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 1000003) / 1000003;
  };
};

const tex = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const rr = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, rb = r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - rb);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rb, y + h);
  ctx.lineTo(x + rb, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rb);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

/** Número con contorno grueso, como en las fichas reales. */
const outlined = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill = CREAM, stroke = INK, lw = 0.16) => {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * lw;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
};

const dotsRow = (ctx: CanvasRenderingContext2D, n: number, cx: number, cy: number, r: number, gap: number, fill = CREAM, stroke = INK) => {
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * gap;
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = stroke;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, cy, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
};

/** Ojos de cada color (reverso de la ficha), inspirados en las fichas del juego. */
export const drawEyes = (ctx: CanvasRenderingContext2D, color: TileColor, cx: number, cy: number, s: number) => {
  const white = '#fbf6ee';
  const dark = '#2a0d2c';
  for (const side of [-1, 1]) {
    const x = cx + side * s * 0.3;
    ctx.save();
    if (color === 'verde') {
      // ojos somnolientos: párpado verde que tapa la mitad superior
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.ellipse(x, cy, s * 0.17, s * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(x + s * 0.04, cy + s * 0.03, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.verde.dark;
      ctx.beginPath();
      ctx.ellipse(x, cy - s * 0.02, s * 0.19, s * 0.08, side * 0.15, Math.PI, Math.PI * 2);
      ctx.fill();
    } else if (color === 'rosa') {
      // ojos de flor
      ctx.fillStyle = white;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * s * 0.09, cy + Math.sin(a) * s * 0.09, s * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, cy, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(x, cy, s * 0.055, 0, Math.PI * 2);
      ctx.fill();
    } else if (color === 'azul') {
      // ojos de diamante
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.moveTo(x, cy - s * 0.13);
      ctx.lineTo(x + s * 0.15, cy);
      ctx.lineTo(x, cy + s * 0.13);
      ctx.lineTo(x - s * 0.15, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(x, cy - s * 0.06);
      ctx.lineTo(x + s * 0.07, cy);
      ctx.lineTo(x, cy + s * 0.06);
      ctx.lineTo(x - s * 0.07, cy);
      ctx.closePath();
      ctx.fill();
    } else if (color === 'rojo') {
      // mirada de reojo, con ceño
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.ellipse(x, cy, s * 0.16, s * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(x + s * 0.08, cy + s * 0.01, s * 0.065, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.rojo.dark;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.2, cy - s * (side > 0 ? 0.02 : 0.12));
      ctx.lineTo(x + s * 0.2, cy - s * (side > 0 ? 0.12 : 0.02));
      ctx.lineTo(x + s * 0.2, cy - s * 0.2);
      ctx.lineTo(x - s * 0.2, cy - s * 0.2);
      ctx.closePath();
      ctx.fill();
    } else {
      // ojos ovalados que miran arriba
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.ellipse(x, cy, s * 0.1, s * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(x, cy - s * 0.05, s * 0.055, s * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
};

// ----------------------------------------------------------------------------- Fichas
const tileShape = () => {
  const {w, h, r} = TILE;
  const rb = 0.0022;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + rb, -h / 2);
  s.lineTo(w / 2 - rb, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + rb);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + rb);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + rb, -h / 2);
  return s;
};

const TileAssets = (() => {
  let cache: {body: THREE.BufferGeometry; face: THREE.BufferGeometry; fronts: Map<number, THREE.Material>; backs: Map<TileColor, THREE.Material>; sides: Map<TileColor, THREE.Material>} | null = null;
  return () => {
    if (cache) return cache;
    const shape = tileShape();
    const bev = 0.0016;
    const body = new THREE.ExtrudeGeometry(shape, {depth: TILE.d - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 3, curveSegments: 10});
    body.translate(0, 0, -(TILE.d - bev * 2) / 2);
    const face = new THREE.ShapeGeometry(shape, 10);
    const pos = face.attributes.position as THREE.BufferAttribute;
    const uv = face.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / TILE.w + 0.5, pos.getY(i) / TILE.h + 0.5);
    face.scale(0.97, 0.97, 1);
    cache = {body, face, fronts: new Map(), backs: new Map(), sides: new Map()};
    return cache;
  };
})();

const frontMat = (n: number) => {
  const a = TileAssets();
  const hit = a.fronts.get(n);
  if (hit) return hit;
  const col = PALETTE[colorOf(n)];
  const t = tex(256, 306, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, col.light);
    g.addColorStop(0.25, col.fill);
    g.addColorStop(1, col.dark);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    outlined(ctx, String(n), w / 2, h * 0.47, n >= 10 ? 150 : 170, CREAM, INK, 0.17);
    dotsRow(ctx, dotsOf(n), w / 2, h * 0.82, 15, 36);
  });
  const m = new THREE.MeshPhysicalMaterial({map: t, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1});
  a.fronts.set(n, m);
  return m;
};
const backMat = (c: TileColor) => {
  const a = TileAssets();
  const hit = a.backs.get(c);
  if (hit) return hit;
  const col = PALETTE[c];
  const t = tex(256, 306, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, col.light);
    g.addColorStop(0.25, col.fill);
    g.addColorStop(1, col.dark);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    drawEyes(ctx, c, w / 2, h * 0.42, w);
  });
  const m = new THREE.MeshPhysicalMaterial({map: t, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1});
  a.backs.set(c, m);
  return m;
};
const sideMat = (c: TileColor) => {
  const a = TileAssets();
  const hit = a.sides.get(c);
  if (hit) return hit;
  const m = new THREE.MeshPhysicalMaterial({color: PALETTE[c].fill, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35});
  a.sides.set(c, m);
  return m;
};

/** Precarga las 60 texturas (se llama una vez, con la tipografía lista). */
export const prepareTiles = () => {
  for (let n = 1; n <= 60; n++) frontMat(n);
  COLORS.forEach((c) => {
    backMat(c);
    sideMat(c);
  });
};

/** Ficha. Origen en el centro del volumen; frente (+z) con número, reverso (−z) con ojos, arriba (+y) redondeado. */
export const Tile: React.FC<{n: number; position: V3; quaternion?: THREE.Quaternion; rotation?: V3; scale?: number; glow?: number}> = ({n, position, quaternion, rotation, scale = 1, glow = 0}) => {
  const a = TileAssets();
  const c = colorOf(n);
  return (
    <group position={position} quaternion={quaternion} rotation={quaternion ? undefined : rotation ? new THREE.Euler(...rotation, 'YXZ') : undefined} scale={scale}>
      <mesh geometry={a.body} material={sideMat(c)} castShadow receiveShadow />
      <mesh geometry={a.face} material={frontMat(n)} position={[0, 0, TILE.d / 2 + 0.0002]} />
      <mesh geometry={a.face} material={backMat(c)} position={[0, 0, -TILE.d / 2 - 0.0002]} rotation={[0, Math.PI, 0]} />
      {glow > 0.01 ? (
        <mesh position={[0, 0, 0]} scale={[1.25, 1.2, 1.6]}>
          <boxGeometry args={[TILE.w, TILE.h, TILE.d]} />
          <meshBasicMaterial color="#fff2a8" transparent opacity={0.22 * glow} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
};

// ----------------------------------------------------------------------------- Soporte
const StandAssets = (() => {
  let cache: {body: THREE.BufferGeometry; top: THREE.Material; wood: THREE.Material; slot: THREE.Material} | null = null;
  return () => {
    if (cache) return cache;
    const {len, depth, notchW, notchD} = STAND;
    // Contorno visto desde arriba: s = −z local (positivo hacia el centro). Muescas en el borde s = +depth/2.
    const sh = new THREE.Shape();
    sh.moveTo(-len / 2, -depth / 2);
    sh.lineTo(len / 2, -depth / 2);
    sh.lineTo(len / 2, depth / 2);
    for (let k = 5; k >= 0; k--) {
      const x = notchX(k);
      sh.lineTo(x + notchW / 2, depth / 2);
      sh.lineTo(x + notchW / 2 - 0.002, depth / 2 - notchD);
      sh.lineTo(x - notchW / 2 + 0.002, depth / 2 - notchD);
      sh.lineTo(x - notchW / 2, depth / 2);
    }
    sh.lineTo(-len / 2, depth / 2);
    sh.closePath();
    const body = new THREE.ExtrudeGeometry(sh, {depth: STAND.thick, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2});
    body.rotateX(-Math.PI / 2);
    // UV de la cara superior: x → u, s → v
    const pos = body.attributes.position as THREE.BufferAttribute;
    const uv = body.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / len + 0.5, -pos.getZ(i) / depth + 0.5);
    const top = tex(1536, 270, (ctx, w, h) => {
      const r = seeded(11);
      ctx.fillStyle = '#e8cf9f';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = `rgba(${150 + r() * 60},${110 + r() * 40},60,${0.08 + r() * 0.1})`;
        ctx.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 2);
      }
      // banda morada con flecha hacia la derecha del dueño (+x)
      const y0 = h * 0.18;
      const bh = h * 0.42;
      ctx.fillStyle = PURPLE;
      ctx.beginPath();
      ctx.moveTo(w * 0.04, y0);
      ctx.lineTo(w * 0.9, y0);
      ctx.lineTo(w * 0.9, y0 - h * 0.1);
      ctx.lineTo(w * 0.975, y0 + bh / 2);
      ctx.lineTo(w * 0.9, y0 + bh + h * 0.1);
      ctx.lineTo(w * 0.9, y0 + bh);
      ctx.lineTo(w * 0.04, y0 + bh);
      ctx.closePath();
      ctx.fill();
      // − y +
      for (const [x, sign] of [[w * 0.07, '−'], [w * 0.925, '+']] as Array<[number, string]>) {
        ctx.fillStyle = CREAM;
        ctx.beginPath();
        ctx.arc(x, y0 + bh / 2, bh * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PURPLE;
        ctx.font = `${bh * 0.62}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sign, x, y0 + bh / 2 + 2);
      }
      // ranuras
      for (let i = 0; i < 5; i++) {
        const x = (slotX(i) / len + 0.5) * w;
        const sw = ((TILE.w + 0.004) / len) * w;
        ctx.fillStyle = PURPLE_DARK;
        rr(ctx, x - sw / 2, y0 + bh * 0.2, sw, bh * 0.6, 8);
        ctx.fill();
      }
    });
    cache = {
      body,
      top: new THREE.MeshStandardMaterial({map: top, roughness: 0.75}),
      wood: new THREE.MeshStandardMaterial({color: '#dcbf8c', roughness: 0.8}),
      slot: new THREE.MeshStandardMaterial({color: PURPLE_DARK, roughness: 0.9}),
    };
    return cache;
  };
})();

/** Soporte en el marco local del asiento (lo coloca el padre). */
export const Stand: React.FC = () => {
  const a = StandAssets();
  return <mesh geometry={a.body} material={[a.top, a.wood]} castShadow receiveShadow />;
};

// ----------------------------------------------------------------------------- Pantalla
const ScreenAssets = (() => {
  let cache: {outside: THREE.Material; inside: THREE.Material; edge: THREE.Material} | null = null;
  return () => {
    if (cache) return cache;
    const outside = tex(512, 460, (ctx, w, h) => {
      ctx.fillStyle = MAGENTA;
      ctx.fillRect(0, 0, w, h);
      let k = 7;
      for (let y = -20; y < h; y += 92) {
        for (let x = -30 + ((y / 92) % 2) * 46; x < w; x += 92) {
          k = (k * 37 + 11) % 61;
          ctx.fillStyle = k % 3 ? '#9d2c95' : '#c24fb7';
          rr(ctx, x, y, 84, 84, 22);
          ctx.fill();
          if (k % 4 === 0) {
            ctx.fillStyle = 'rgba(60,10,60,0.35)';
            ctx.font = `46px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String((k % 60) + 1), x + 42, y + 46);
          }
        }
      }
    });
    const inside = tex(512, 460, (ctx, w, h) => {
      ctx.fillStyle = '#8a2a83';
      ctx.fillRect(0, 0, w, h);
      // ayuda de juego: tres viñetas (1 revelar, 2-A ordenar, 2-B comparar)
      const boxes: Array<[number, number, number, number, string]> = [
        [20, 24, 200, 200, '1'],
        [240, 24, 252, 196, '2·A'],
        [240, 236, 252, 196, '2·B'],
      ];
      boxes.forEach(([x, y, bw, bh, label]) => {
        ctx.fillStyle = '#f5e6c6';
        rr(ctx, x, y, bw, bh, 18);
        ctx.fill();
        ctx.fillStyle = PURPLE;
        rr(ctx, x + 10, y + 10, 62, 40, 10);
        ctx.fill();
        ctx.fillStyle = CREAM;
        ctx.font = `30px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + 41, y + 31);
        // mini fichas
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = PALETTE[COLORS[i]].fill;
          rr(ctx, x + 22 + i * 30, y + bh - 70, 24, 30, 7, 3);
          ctx.fill();
        }
      });
    });
    cache = {
      outside: new THREE.MeshStandardMaterial({map: outside, roughness: 0.7}),
      inside: new THREE.MeshStandardMaterial({map: inside, roughness: 0.75}),
      edge: new THREE.MeshStandardMaterial({color: '#6e1d68', roughness: 0.8}),
    };
    return cache;
  };
})();

const Panel: React.FC<{w: number; h: number}> = ({w, h}) => {
  const a = ScreenAssets();
  // BoxGeometry: [+x, −x, +y, −y, +z (hacia el dueño = interior), −z (exterior)]
  return (
    <mesh position={[0, h / 2, 0]} material={[a.edge, a.edge, a.edge, a.edge, a.inside, a.outside]} castShadow receiveShadow>
      <boxGeometry args={[w, h, 0.0025]} />
    </mesh>
  );
};

/** Pantalla triple; el centro en el origen, alas plegadas hacia el dueño (+z). */
export const Screen: React.FC<{open?: number}> = ({open = 1}) => {
  const {w, h, wing, wingAngle} = SCREEN;
  const ang = wingAngle * open + (1 - open) * 1.5;
  return (
    <group>
      <Panel w={w} h={h} />
      {[1, -1].map((s) => (
        <group key={s} position={[(s * w) / 2, 0, 0]} rotation={[0, -s * ang, 0]}>
          <group position={[(s * wing) / 2, 0, 0]}>
            <Panel w={wing} h={h} />
          </group>
        </group>
      ))}
    </group>
  );
};

// ----------------------------------------------------------------------------- Tablero de deducción
/** Centro de la casilla de un número en coordenadas locales del tablero (x a la derecha, y hacia arriba/lejos). */
export const cellPos = (n: number): [number, number] => {
  const row = (n - 1) % 5;
  const col = Math.floor((n - 1) / 5);
  const cw = (BOARD.w * 0.86) / 12;
  const ch = (BOARD.h * 0.62) / 5;
  const x = -BOARD.w * 0.43 + cw * (col + 0.5) + BOARD.w * 0.03;
  const y = BOARD.h * 0.5 - BOARD.h * 0.335 - ch * (row + 0.5);
  return [x, y];
};
export const boxPos = (i: number): [number, number] => [-BOARD.w * 0.34 + i * BOARD.w * 0.17, BOARD.h * 0.5 - BOARD.h * 0.165];

let boardTex: THREE.Texture | null = null;
const boardTexture = () => {
  if (boardTex) return boardTex;
  const W = 1200;
  const H = Math.round((W * BOARD.h) / BOARD.w);
  boardTex = tex(W, H, (ctx, w, h) => {
    ctx.fillStyle = '#ead2a4';
    rr(ctx, 0, 0, w, h, 40);
    ctx.fill();
    const r = seeded(23);
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = `rgba(150,110,60,${r() * 0.08})`;
      ctx.fillRect(r() * w, r() * h, 3, 3);
    }
    const toPx = (x: number, y: number): [number, number] => [(x / BOARD.w + 0.5) * w, (0.5 - y / BOARD.h) * h];
    // banda con flecha y 5 casillas blancas
    const [bx0, by] = toPx(-BOARD.w * 0.46, boxPos(0)[1]);
    ctx.fillStyle = PURPLE;
    ctx.beginPath();
    ctx.moveTo(bx0, by - 22);
    ctx.lineTo(w * 0.9, by - 22);
    ctx.lineTo(w * 0.9, by - 44);
    ctx.lineTo(w * 0.96, by);
    ctx.lineTo(w * 0.9, by + 44);
    ctx.lineTo(w * 0.9, by + 22);
    ctx.lineTo(bx0, by + 22);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const [x, y] = toPx(...boxPos(i));
      ctx.fillStyle = PURPLE;
      rr(ctx, x - 88, y - 82, 176, 164, 40, 14);
      ctx.fill();
      ctx.fillStyle = '#f7f3ee';
      rr(ctx, x - 76, y - 70, 152, 140, 34, 10);
      ctx.fill();
    }
    // celdas
    const cw = ((BOARD.w * 0.86) / 12 / BOARD.w) * w;
    const ch = ((BOARD.h * 0.62) / 5 / BOARD.h) * h;
    for (let n = 1; n <= 60; n++) {
      const [x, y] = toPx(...cellPos(n));
      const col = PALETTE[colorOf(n)];
      ctx.fillStyle = col.fill;
      rr(ctx, x - cw / 2 + 3, y - ch / 2 + 3, cw - 6, ch - 6, 22, 6);
      ctx.fill();
      outlined(ctx, String(n), x, y - ch * 0.1, ch * 0.5, CREAM, INK, 0.16);
      dotsRow(ctx, dotsOf(n), x, y + ch * 0.3, ch * 0.065, ch * 0.16);
    }
    // iconos de color a la izquierda
    COLORS.forEach((c, r) => {
      const [x, y] = toPx(-BOARD.w * 0.465, cellPos(r + 1)[1]);
      ctx.fillStyle = PALETTE[c].fill;
      rr(ctx, x - 26, y - 30, 52, 60, 18, 6);
      ctx.fill();
      drawEyes(ctx, c, x, y - 4, 52);
    });
  });
  return boardTex;
};

/** Tablero plano (en el plano xz, mirando hacia arriba; +y del tablero = −z local, lejos del dueño). */
export const Board: React.FC = () => {
  const t = boardTexture();
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0015, 0]} receiveShadow castShadow>
      <boxGeometry args={[BOARD.w, BOARD.h, 0.003]} />
      <meshStandardMaterial attach="material-4" map={t} roughness={0.5} />
      <meshStandardMaterial attach="material-0" color="#d9bd8b" />
      <meshStandardMaterial attach="material-1" color="#d9bd8b" />
      <meshStandardMaterial attach="material-2" color="#d9bd8b" />
      <meshStandardMaterial attach="material-3" color="#d9bd8b" />
      <meshStandardMaterial attach="material-5" color="#d9bd8b" />
    </mesh>
  );
};

const inkMat = new THREE.MeshStandardMaterial({color: '#141018', roughness: 0.5});
/** Tachón de rotulador sobre la casilla `n` (progreso 0..1 del trazo). */
export const Cross: React.FC<{n: number; p: number}> = ({n, p}) => {
  if (p <= 0) return null;
  const [x, y] = cellPos(n);
  const L = 0.019 * Math.min(1, p);
  return (
    <group position={[x, 0.0034, -y]} rotation={[0, 0.72, 0]}>
      <mesh position={[-0.0095 + L / 2, 0, 0]} material={inkMat}>
        <boxGeometry args={[L, 0.0005, 0.0022]} />
      </mesh>
    </group>
  );
};

const ringCache = new Map<number, THREE.BufferGeometry>();
export const Circle: React.FC<{n: number; p: number; color?: string}> = ({n, p, color = '#141018'}) => {
  if (p <= 0) return null;
  const k = Math.max(1, Math.round(Math.min(1, p) * 24));
  let g = ringCache.get(k);
  if (!g) {
    g = new THREE.TorusGeometry(0.0108, 0.0009, 6, 40, (k / 24) * Math.PI * 2.05);
    ringCache.set(k, g);
  }
  const [x, y] = cellPos(n);
  return (
    <mesh geometry={g} position={[x, 0.0034, -y]} rotation={[-Math.PI / 2, 0, 1.2]}>
      <meshStandardMaterial color={color} roughness={0.5} />
    </mesh>
  );
};

const handCache = new Map<number, THREE.Texture>();
/** Número escrito a mano en una casilla blanca superior. */
export const Written: React.FC<{i: number; n: number; p: number}> = ({i, n, p}) => {
  if (p <= 0) return null;
  let t = handCache.get(n);
  if (!t) {
    t = tex(256, 200, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#141018';
      ctx.font = `italic 800 150px Montserrat, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), w / 2, h / 2 + 8);
    });
    handCache.set(n, t);
  }
  const [x, y] = boxPos(i);
  const q = Math.min(1, p);
  return (
    <mesh position={[x - 0.013 * (1 - q), 0.0035, -y]} rotation={[-Math.PI / 2, 0, 0]} scale={[q, 1, 1]}>
      <planeGeometry args={[0.026, 0.02]} />
      <meshBasicMaterial map={t} transparent toneMapped={false} />
    </mesh>
  );
};

// ----------------------------------------------------------------------------- Rotulador suelto
export const Marker: React.FC<{position: V3; rotation?: V3}> = ({position, rotation = [0, 0, Math.PI / 2]}) => (
  <group position={position} rotation={rotation}>
    <mesh castShadow>
      <cylinderGeometry args={[0.0075, 0.0075, 0.12, 16]} />
      <meshStandardMaterial color="#f4f4f2" roughness={0.35} />
    </mesh>
    <mesh position={[0, -0.06, 0]} castShadow>
      <cylinderGeometry args={[0.0082, 0.0082, 0.035, 16]} />
      <meshStandardMaterial color="#1b1b1f" roughness={0.4} />
    </mesh>
  </group>
);

// ----------------------------------------------------------------------------- Caja
const BoxAssets = (() => {
  let cache: THREE.Material[] | null = null;
  return () => {
    if (cache) return cache;
    const lid = tex(1024, 1024, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h * 0.45, 60, w / 2, h / 2, w * 0.75);
      g.addColorStop(0, '#a12a9c');
      g.addColorStop(1, '#5e125e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // patrón de fichas
      let k = 3;
      for (let y = -40; y < h; y += 150) {
        for (let x = -60 + ((y / 150) % 2) * 75; x < w; x += 150) {
          k = (k * 29 + 7) % 97;
          ctx.fillStyle = `rgba(200,80,190,${0.18 + (k % 5) * 0.03})`;
          rr(ctx, x, y, 130, 130, 34);
          ctx.fill();
        }
      }
      // números de colores en las esquinas (como en la portada)
      const deco: Array<[number, number, number, number]> = [[23, 120, 150, -0.08], [6, 880, 140, 0.06], [45, 900, 420, 0.1], [34, 130, 450, -0.12], [12, 140, 860, 0.05], [2, 900, 700, -0.06]];
      deco.forEach(([n, x, y, rot]) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = PALETTE[colorOf(n)].fill;
        rr(ctx, -70, -70, 140, 140, 30);
        ctx.fill();
        ctx.fillStyle = PURPLE_DARK;
        ctx.font = `92px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(n), 0, 6);
        ctx.restore();
      });
      // rayos
      ctx.save();
      ctx.translate(w / 2, h * 0.42);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        ctx.strokeStyle = ['#ffd54a', '#5ad1ff', '#ff6b6b', '#7dff8a'][i % 4];
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 300, Math.sin(a) * 260);
        ctx.lineTo(Math.cos(a) * 380, Math.sin(a) * 330);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      // título
      const title = (text: string, y: number, size: number, rot: number) => {
        ctx.save();
        ctx.translate(w / 2, y);
        ctx.rotate(rot);
        ctx.font = `${size}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = size * 0.12;
        ctx.strokeStyle = '#4a0f4a';
        ctx.strokeText(text, 0, 0);
        ctx.fillStyle = '#f7e2bd';
        ctx.fillText(text, 0, 0);
        ctx.restore();
      };
      title('GOT', h * 0.27, 250, -0.03);
      title('FIVE!', h * 0.5, 270, -0.02);
      // flecha crema con las 5 fichas-personaje
      ctx.fillStyle = '#f2d9ae';
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.75);
      ctx.quadraticCurveTo(w * 0.5, h * 0.67, w * 0.84, h * 0.72);
      ctx.lineTo(w * 0.83, h * 0.69);
      ctx.lineTo(w * 0.9, h * 0.735);
      ctx.lineTo(w * 0.84, h * 0.78);
      ctx.lineTo(w * 0.84, h * 0.76);
      ctx.quadraticCurveTo(w * 0.5, h * 0.72, w * 0.17, h * 0.8);
      ctx.closePath();
      ctx.fill();
      COLORS.forEach((c, i) => {
        const x = w * (0.28 + i * 0.11);
        const y = h * (0.665 - Math.sin((i / 4) * Math.PI) * 0.02);
        ctx.fillStyle = PALETTE[c].dark;
        rr(ctx, x - 44, y - 40, 88, 92, 26, 8);
        ctx.fill();
        ctx.fillStyle = PALETTE[c].fill;
        rr(ctx, x - 44, y - 48, 88, 88, 26, 8);
        ctx.fill();
        drawEyes(ctx, c, x, y - 12, 90);
      });
      ctx.fillStyle = CREAM;
      ctx.font = `30px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('8+  ·  2–4 JUGADORES  ·  15′', 70, h * 0.95);
      ctx.textAlign = 'right';
      ctx.fillText('YOANN LEVET', w - 70, h * 0.95);
    });
    const side = tex(1024, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f1dcb4';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = PURPLE;
      ctx.font = `150px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOT FIVE!', w / 2, h / 2 + 6);
      COLORS.forEach((c, i) => {
        ctx.fillStyle = PALETTE[c].fill;
        rr(ctx, 40 + i * 34, h - 70, 26, 34, 8, 3);
        ctx.fill();
      });
    });
    const sideMatl = new THREE.MeshStandardMaterial({map: side, roughness: 0.55});
    cache = [sideMatl, sideMatl, new THREE.MeshPhysicalMaterial({map: lid, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25}), new THREE.MeshStandardMaterial({color: '#e8d2a8'}), sideMatl, sideMatl];
    return cache;
  };
})();

export const BOX = {w: 0.27, h: 0.075};
/** Caja del juego (origen en el centro de la base). */
export const GameBox: React.FC<{position: V3; rotation?: V3; scale?: number}> = ({position, rotation = [0, 0, 0], scale = 1}) => {
  const mats = useMemo(() => BoxAssets(), []);
  if (scale <= 0.001) return null;
  return (
    <group position={position} rotation={new THREE.Euler(...rotation, 'YXZ')} scale={scale}>
      <mesh position={[0, BOX.h / 2, 0]} material={mats} castShadow receiveShadow>
        <boxGeometry args={[BOX.w, BOX.h, BOX.w]} />
      </mesh>
    </group>
  );
};
