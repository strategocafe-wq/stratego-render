import * as THREE from 'three';

/** Texturas procedurales (canvas) para piel, tela, cabello y ojos. Deterministas y cacheadas. */
const cache = new Map<string, THREE.Texture>();

const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
};

const make = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, r: () => number) => void, color = true, repeat: [number, number] = [1, 1]) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  let seed = 0;
  for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) | 0;
  draw(ctx, rng(seed));
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
};

/** Punto de tejido (suéter): columnas de «V». Devuelve mapa de relieve (gris). */
export const knitBump = () =>
  make(
    'knit',
    128,
    128,
    (ctx) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 128, 128);
      for (let x = 0; x < 128; x += 16) {
        for (let y = 0; y < 128; y += 12) {
          const g = ctx.createLinearGradient(x, y, x + 8, y + 12);
          g.addColorStop(0, '#c8c8c8');
          g.addColorStop(1, '#404040');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(x + 4, y + 6, 4, 7, 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(x + 12, y + 6, 4, 7, -0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    false,
    [6, 6],
  );

/** Sarga (mezclilla/camisa): diagonales finas. */
export const twillBump = () =>
  make(
    'twill',
    128,
    128,
    (ctx) => {
      ctx.fillStyle = '#7a7a7a';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#b5b5b5';
      ctx.lineWidth = 2;
      for (let i = -128; i < 256; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.stroke();
      }
    },
    false,
    [8, 8],
  );

/** Felpa/algodón: ruido fino. */
export const cottonBump = () =>
  make(
    'cotton',
    128,
    128,
    (ctx, r) => {
      const img = ctx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 110 + r() * 40;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    },
    false,
    [5, 5],
  );

/** Mechones de cabello: líneas largas a lo largo de V (de la coronilla hacia abajo). */
export const hairBump = () =>
  make(
    'hair',
    256,
    256,
    (ctx, r) => {
      ctx.fillStyle = '#7a7a7a';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 700; i++) {
        const x = r() * 256;
        const l = 40 + r() * 140;
        const y = r() * 256;
        const v = Math.floor(60 + r() * 150);
        ctx.strokeStyle = `rgb(${v},${v},${v})`;
        ctx.lineWidth = 0.8 + r() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + (r() - 0.5) * 8, y + l * 0.3, x + (r() - 0.5) * 8, y + l * 0.6, x + (r() - 0.5) * 6, y + l);
        ctx.stroke();
      }
    },
    false,
    [3, 2],
  );

/** Estampado de puntos pequeños (blusa). */
export const dotsMap = (base: string, dot: string) =>
  make(`dots-${base}-${dot}`, 128, 128, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = dot;
    for (let y = 0; y < 128; y += 16) {
      for (let x = (y / 16) % 2 ? 8 : 0; x < 128; x += 16) {
        ctx.beginPath();
        ctx.arc(x + 4, y + 4, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, true, [7, 7]);

/** Iris con fibras, anillo límbico y pupila. Se proyecta en un casquete esférico. */
export const irisMap = (iris: string) =>
  make(`iris-${iris}`, 256, 256, (ctx, r) => {
    ctx.fillStyle = '#f3eee8';
    ctx.fillRect(0, 0, 256, 256);
    const c = 128;
    const R = 96;
    const base = new THREE.Color(iris);
    const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.35);
    const dark = base.clone().multiplyScalar(0.45);
    const g = ctx.createRadialGradient(c, c, 10, c, c, R);
    g.addColorStop(0, `#${dark.getHexString()}`);
    g.addColorStop(0.35, `#${light.getHexString()}`);
    g.addColorStop(0.75, `#${base.getHexString()}`);
    g.addColorStop(0.93, `#${dark.getHexString()}`);
    g.addColorStop(1, 'rgba(40,25,20,0.9)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, R, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 160; i++) {
      const a = r() * Math.PI * 2;
      const r0 = 30 + r() * 20;
      const r1 = 60 + r() * 34;
      ctx.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${0.08 + r() * 0.12})` : `rgba(0,0,0,${0.1 + r() * 0.12})`;
      ctx.lineWidth = 1 + r() * 1.5;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a + 0.05) * r1, c + Math.sin(a + 0.05) * r1);
      ctx.stroke();
    }
    ctx.fillStyle = '#0d0907';
    ctx.beginPath();
    ctx.arc(c, c, 38, 0, Math.PI * 2);
    ctx.fill();
    // suavizado del borde exterior hacia la esclerótica
    const fade = ctx.createRadialGradient(c, c, R - 4, c, c, R + 18);
    fade.addColorStop(0, 'rgba(243,238,232,0)');
    fade.addColorStop(1, 'rgba(243,238,232,1)');
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.arc(c, c, R + 30, 0, Math.PI * 2);
    ctx.fill();
  });

const matCache = new Map<string, THREE.Material>();
export const memoMat = <T extends THREE.Material>(key: string, f: () => T): T => {
  const hit = matCache.get(key);
  if (hit) return hit as T;
  const m = f();
  matCache.set(key, m);
  return m;
};

export const skinMat = (skin: string, vertexColors = false) =>
  memoMat(`skin-${skin}-${vertexColors}`, () => {
    const c = new THREE.Color(skin);
    return new THREE.MeshPhysicalMaterial({
      color: vertexColors ? 0xffffff : c,
      vertexColors,
      roughness: 0.52,
      sheen: 0.6,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#ff8a70'),
      emissive: c.clone().multiplyScalar(0.06),
      clearcoat: 0.08,
      clearcoatRoughness: 0.6,
    });
  });

export const hairMat = (hair: string) =>
  memoMat(`hair-${hair}`, () =>
    new THREE.MeshPhysicalMaterial({
      color: hair,
      roughness: 0.42,
      bumpMap: hairBump(),
      bumpScale: 1.4,
      sheen: 1,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color(hair).lerp(new THREE.Color('#ffe3c0'), 0.45),
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
    }),
  );

export const clothMat = (color: string, kind: 'knit' | 'twill' | 'cotton' | 'dots', accent = '#ffffff') =>
  memoMat(`cloth-${color}-${kind}-${accent}`, () => {
    const bump = kind === 'knit' ? knitBump() : kind === 'twill' ? twillBump() : cottonBump();
    return new THREE.MeshPhysicalMaterial({
      color: kind === 'dots' ? 0xffffff : color,
      map: kind === 'dots' ? dotsMap(color, accent) : null,
      roughness: 0.82,
      bumpMap: bump,
      bumpScale: kind === 'knit' ? 2.2 : 1,
      sheen: 0.7,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4),
    });
  });

export const plainMat = (color: string, roughness = 0.6, metalness = 0) =>
  memoMat(`plain-${color}-${roughness}-${metalness}`, () => new THREE.MeshStandardMaterial({color, roughness, metalness}));
