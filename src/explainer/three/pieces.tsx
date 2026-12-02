import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTexture, drawGem, radialTexture, roundRect} from './textures';

type V3 = [number, number, number];

// ------------------------------------------------------------------ Gema 3D facetada
const gemGeometry = (() => {
  let g: THREE.BufferGeometry | null = null;
  return () => {
    if (g) return g;
    const pts = [new THREE.Vector2(0, -0.8), new THREE.Vector2(1, 0), new THREE.Vector2(0.92, 0.12), new THREE.Vector2(0.58, 0.38), new THREE.Vector2(0, 0.38)];
    g = new THREE.LatheGeometry(pts, 8);
    g = g.toNonIndexed();
    g.computeVertexNormals();
    return g;
  };
})();

export const Gem3D: React.FC<{color: THREE.ColorRepresentation; size?: number; position?: V3; rotation?: V3; glow?: number}> = ({color, size = 0.05, position = [0, 0, 0], rotation = [0, 0, 0], glow = 0.15}) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color, roughness: 0.12, metalness: 0.25, flatShading: true, emissive: new THREE.Color(color), emissiveIntensity: glow}), [color, glow]);
  return <mesh geometry={gemGeometry()} material={mat} position={position} rotation={rotation} scale={size} castShadow />;
};

// ------------------------------------------------------------------ Ficha (tipo póker)
export const TOKEN_R = 0.042;
export const TOKEN_H = 0.011;

export type TokenStyle = {fill: string; ring: string; icon: string; edge: string};

const tokenMaterials = new Map<string, THREE.Material[]>();
const tokenGeo = new THREE.CylinderGeometry(TOKEN_R, TOKEN_R, TOKEN_H, 48, 1);
export const tokenMaterialsFor = (s: TokenStyle, iconDraw?: (ctx: CanvasRenderingContext2D, w: number) => void) => {
  const key = `${s.fill}|${s.ring}|${s.icon}|${s.edge}|${iconDraw ? 'custom' : 'gem'}`;
  const hit = tokenMaterials.get(key);
  if (hit) return hit;
  const top = canvasTexture(512, 512, (ctx, w) => {
    const rg = ctx.createRadialGradient(w * 0.4, w * 0.35, w * 0.05, w / 2, w / 2, w / 2);
    rg.addColorStop(0, new THREE.Color(s.fill).lerp(new THREE.Color('#ffffff'), 0.25).getStyle());
    rg.addColorStop(1, new THREE.Color(s.fill).lerp(new THREE.Color('#000000'), 0.2).getStyle());
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2);
    ctx.fill();
    // anillo exterior en relieve
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = w * 0.02;
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, w * 0.47, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = w * 0.01;
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, w * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    // borde con muescas tipo ficha de casino
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(w / 2, w / 2);
      ctx.rotate((i / 8) * Math.PI * 2);
      ctx.fillStyle = s.edge;
      ctx.fillRect(-w * 0.04, -w / 2, w * 0.08, w * 0.09);
      ctx.restore();
    }
    ctx.strokeStyle = s.ring;
    ctx.lineWidth = w * 0.04;
    ctx.setLineDash([w * 0.05, w * 0.03]);
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, w * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (iconDraw) iconDraw(ctx, w);
    else drawGem(ctx, w / 2, w / 2 - 6, w * 0.2, s.icon, 'rgba(255,255,255,0.9)');
  });
  const side = canvasTexture(256, 16, (ctx, w, h) => {
    ctx.fillStyle = s.fill;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = s.edge;
    for (let i = 0; i < 8; i++) ctx.fillRect(i * 32 + 8, 0, 16, h);
  });
  const oro = s.fill.toLowerCase() === '#e8b43a';
  const mk = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({map, roughness: oro ? 0.28 : 0.38, metalness: oro ? 0.55 : 0, clearcoat: 0.7, clearcoatRoughness: 0.2});
  const mats = [mk(side), mk(top), mk(top)];
  tokenMaterials.set(key, mats);
  return mats;
};

export const Token: React.FC<{materials: THREE.Material[]; position?: V3; rotation?: V3; scale?: number}> = ({materials, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1}) =>
  scale <= 0.001 ? null : <mesh geometry={tokenGeo} material={materials} position={position} rotation={rotation} scale={scale} castShadow receiveShadow />;

/** Pila de fichas; `count` puede ser fraccionario para animar que crece/decrece. */
export const TokenStack: React.FC<{materials: THREE.Material[]; count: number; position: V3; jitter?: number}> = ({materials, count, position, jitter = 0.0025}) => {
  const n = Math.ceil(count);
  return (
    <group position={position}>
      {Array.from({length: n}, (_, i) => {
        const s = Math.min(1, count - i);
        return <Token key={i} materials={materials} position={[Math.sin(i * 2.3) * jitter, TOKEN_H * (i + 0.5), Math.cos(i * 1.7) * jitter]} rotation={[0, i * 0.4, 0]} scale={Math.max(0, s)} />;
      })}
    </group>
  );
};

// ------------------------------------------------------------------ Cartas y losetas
export const CARD_W = 0.13;
export const CARD_H = 0.18;
export const CARD_T = 0.004;

const cardGeo = new THREE.BoxGeometry(CARD_W, CARD_T, CARD_H);
/** Carta: la cara (+y) y el dorso (-y) son texturas; los cantos, color sólido. */
export const Card3D: React.FC<{
  face: THREE.Texture;
  back: THREE.Texture;
  position?: V3;
  rotation?: V3;
  scale?: number;
  edge?: string;
}> = ({face, back, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, edge = '#f4efe6'}) => {
  const mats = useMemo(() => {
    const e = new THREE.MeshStandardMaterial({color: edge, roughness: 0.6});
    return [e, e, new THREE.MeshPhysicalMaterial({map: face, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3}), new THREE.MeshPhysicalMaterial({map: back, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3}), e, e];
  }, [face, back, edge]);
  if (scale <= 0.001) return null;
  return <mesh geometry={cardGeo} material={mats} position={position} rotation={rotation} scale={scale} castShadow receiveShadow />;
};

/** Loseta cuadrada (p. ej. nobles). */
export const TILE_S = 0.12;
const tileGeo = new THREE.BoxGeometry(TILE_S, 0.01, TILE_S);
export const Tile3D: React.FC<{face: THREE.Texture; position?: V3; rotation?: V3; scale?: number; edge?: string}> = ({face, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, edge = '#3a2a3f'}) => {
  const mats = useMemo(() => {
    const e = new THREE.MeshStandardMaterial({color: edge, roughness: 0.5});
    return [e, e, new THREE.MeshPhysicalMaterial({map: face, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25}), e, e, e];
  }, [face, edge]);
  if (scale <= 0.001) return null;
  return <mesh geometry={tileGeo} material={mats} position={position} rotation={rotation} scale={scale} castShadow receiveShadow />;
};

// ------------------------------------------------------------------ Mesa-maqueta
const roundedSlab = (w: number, d: number, r: number, h: number, bevel: number) => {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, {depth: h, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 12});
  g.rotateX(-Math.PI / 2);
  return g;
};

/** Tablero de mesa flotante: base de madera + tapete, con sombra suave debajo. */
export const DioramaTable: React.FC<{width: number; depth: number; wood?: string; top?: string; rim?: number}> = ({width, depth, wood = '#5a3b26', top = '#efe6d6', rim = 0.05}) => {
  const base = useMemo(() => roundedSlab(width, depth, 0.08, 0.07, 0.012), [width, depth]);
  const mat = useMemo(() => roundedSlab(width - rim * 2, depth - rim * 2, 0.05, 0.004, 0.003), [width, depth, rim]);
  const shadow = useMemo(() => radialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)'), []);
  return (
    <group>
      <mesh geometry={base} position={[0, -0.082, 0]} receiveShadow castShadow>
        <meshStandardMaterial color={wood} roughness={0.55} />
      </mesh>
      <mesh geometry={mat} position={[0, -0.006, 0]} receiveShadow>
        <meshStandardMaterial color={top} roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width * 1.6, depth * 1.8]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={0.7} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ Gráficos explicativos 3D
/** Punto de un arco parabólico entre a y b (para fichas que "vuelan"). */
export const arcPoint = (a: V3, b: V3, h: number, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t + 4 * h * t * (1 - t),
  a[2] + (b[2] - a[2]) * t,
];

/** Flecha curva que se dibuja progresivamente (progress 0..1). */
export const ArcArrow: React.FC<{from: V3; to: V3; height?: number; progress: number; color?: string; radius?: number; opacity?: number}> = ({
  from,
  to,
  height = 0.15,
  progress,
  color = '#ffd36b',
  radius = 0.003,
  opacity = 1,
}) => {
  const {geo, curve} = useMemo(() => {
    const pts = Array.from({length: 40}, (_, i) => new THREE.Vector3(...arcPoint(from, to, height, i / 39)));
    const c = new THREE.CatmullRomCurve3(pts);
    return {geo: new THREE.TubeGeometry(c, 80, radius, 8, false), curve: c};
  }, [from, to, height, radius]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({color, transparent: true, toneMapped: false}), [color]);
  mat.opacity = opacity;
  if (progress <= 0.001 || opacity <= 0.001) return null;
  const p = Math.min(1, progress);
  const idx = geo.index ? geo.index.count : 0;
  geo.setDrawRange(0, Math.floor((idx * Math.min(0.97, p)) / 6) * 6);
  const tip = curve.getPointAt(Math.min(0.999, p));
  const dir = curve.getTangentAt(Math.min(0.999, p));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return (
    <group>
      <mesh geometry={geo} material={mat} renderOrder={5} />
      <mesh position={tip} quaternion={q} material={mat} renderOrder={5}>
        <coneGeometry args={[radius * 3.2, radius * 8, 16]} />
      </mesh>
    </group>
  );
};

/** Anillo luminoso pulsante sobre la mesa para resaltar algo. */
export const HighlightRing: React.FC<{position: V3; radius: number; intensity: number; color?: string; frame: number; square?: [number, number]}> = ({position, radius, intensity, color = '#ffd36b', frame, square}) => {
  if (intensity <= 0.001) return null;
  const pulse = 1 + Math.sin(frame * 0.25) * 0.04;
  return (
    <group position={position}>
      {square ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} scale={pulse} renderOrder={4}>
          <shapeGeometry args={[squareOutline(square[0], square[1], 0.008)]} />
          <meshBasicMaterial color={color} transparent opacity={intensity} toneMapped={false} depthWrite={false} />
        </mesh>
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} scale={pulse} renderOrder={4}>
          <ringGeometry args={[radius * 0.9, radius, 64]} />
          <meshBasicMaterial color={color} transparent opacity={intensity} toneMapped={false} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
};

const outlineCache = new Map<string, THREE.Shape>();
const squareOutline = (w: number, h: number, t: number) => {
  const key = `${w}|${h}|${t}`;
  const hit = outlineCache.get(key);
  if (hit) return hit;
  const r = 0.012;
  const shape = new THREE.Shape();
  const rr = (s: THREE.Shape | THREE.Path, x: number, y: number, ww: number, hh: number, rad: number) => {
    s.moveTo(x + rad, y);
    s.lineTo(x + ww - rad, y);
    s.quadraticCurveTo(x + ww, y, x + ww, y + rad);
    s.lineTo(x + ww, y + hh - rad);
    s.quadraticCurveTo(x + ww, y + hh, x + ww - rad, y + hh);
    s.lineTo(x + rad, y + hh);
    s.quadraticCurveTo(x, y + hh, x, y + hh - rad);
    s.lineTo(x, y + rad);
    s.quadraticCurveTo(x, y, x + rad, y);
  };
  rr(shape, -w / 2 - t, -h / 2 - t, w + 2 * t, h + 2 * t, r + t);
  const hole = new THREE.Path();
  rr(hole, -w / 2, -h / 2, w, h, r);
  shape.holes.push(hole);
  outlineCache.set(key, shape);
  return shape;
};

export {roundRect};
