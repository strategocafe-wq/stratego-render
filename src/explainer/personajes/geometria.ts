import * as THREE from 'three';

/**
 * Geometrías esculpidas por código para los personajes (cabeza, cabello, barba, ropa).
 * Espacio de la cabeza: origen en el centro del cráneo, +z = cara, +y = arriba, unidades en metros.
 */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ruido de valor 3D suave y determinista. */
export const noise3 = (x: number, y: number, z: number) => {
  const h = (i: number, j: number, k: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = x - xi;
  const yf = y - yi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
};

/** Forma del cráneo/cara para una dirección unitaria (devuelve el punto de la superficie). */
export const skullPoint = (dir: THREE.Vector3, female: boolean, out = new THREE.Vector3()) => {
  const R = 0.1;
  let x = dir.x * R * 0.84;
  let y = dir.y * R * 1.1;
  let z = dir.z * R * 0.97;
  // cráneo algo más alto atrás y arriba
  if (y > 0) y *= 1 + 0.05 * smooth(0, 0.1, y) * (z < 0.03 ? 1 : 0.6);
  // mandíbula: se estrecha hacia el mentón, que avanza un poco
  const low = smooth(-0.01, -0.11, y);
  const jaw = female ? 0.4 : 0.32;
  x *= 1 - jaw * Math.pow(low, 1.6);
  if (z > 0) z *= 1 - 0.1 * low + 0.05 * smooth(-0.07, -0.1, y);
  // la parte trasera inferior se mete hacia el cuello
  if (z < 0) z *= 1 - 0.32 * low;
  // frente un poco más plana y cara menos profunda a los lados
  if (z > 0 && y > 0.02) z *= 1 - 0.06 * smooth(0.02, 0.09, y);
  // pómulos
  const cheek = Math.exp(-(((Math.abs(x) - 0.05) / 0.025) ** 2) - ((y + 0.012) / 0.03) ** 2) * (z > 0 ? 1 : 0);
  x += Math.sign(x) * 0.004 * cheek;
  z += 0.003 * cheek;
  // cuencas de los ojos (ligeramente hundidas)
  const socket = Math.exp(-(((Math.abs(x) - 0.036) / 0.02) ** 2) - ((y - 0.006) / 0.016) ** 2) * (z > 0 ? 1 : 0);
  z -= 0.006 * socket;
  // puente/ceja
  const brow = Math.exp(-(((Math.abs(x) - 0.035) / 0.03) ** 2) - ((y - 0.03) / 0.01) ** 2) * (z > 0 ? 1 : 0);
  z += (female ? 0.001 : 0.003) * brow;
  return out.set(x, y, z);
};

/** Cabeza con colores por vértice (rubor en mejillas, labios y orejas más cálidos). */
export const headGeometry = (skin: string, female: boolean) => {
  const g = new THREE.SphereGeometry(1, 72, 56);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const base = new THREE.Color(skin);
  const blush = base.clone().lerp(new THREE.Color('#e0665a'), female ? 0.32 : 0.2);
  const shade = base.clone().multiplyScalar(0.82);
  const d = new THREE.Vector3();
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    skullPoint(d, female, p);
    pos.setXYZ(i, p.x, p.y, p.z);
    const ch = Math.exp(-(((Math.abs(p.x) - 0.048) / 0.022) ** 2) - ((p.y + 0.028) / 0.022) ** 2) * (p.z > 0.04 ? 1 : 0);
    const nose = Math.exp(-((p.x / 0.015) ** 2) - ((p.y + 0.02) / 0.02) ** 2) * (p.z > 0.06 ? 1 : 0);
    const under = smooth(-0.06, -0.11, p.y) * 0.5;
    c.copy(base).lerp(blush, Math.min(1, ch * 0.9 + nose * 0.35)).lerp(shade, under);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
};

export type HairlineFn = (angle: number) => number;

/**
 * Casquete de cabello: el cráneo inflado por encima de la línea del nacimiento del pelo.
 * Por debajo, los vértices se esconden dentro de la cabeza con un borde suave.
 * angle = 0 en la frente, ±π en la nuca.
 */
export const hairCap = (opts: {female: boolean; hairline: HairlineFn; inflate: number; bumps: number; bumpFreq: number; topLift?: number; part?: number; seed?: number; backDrop?: number}) => {
  const {female, hairline, inflate, bumps, bumpFreq, topLift = 0, part = 0, seed = 0, backDrop = 0} = opts;
  const g = new THREE.SphereGeometry(1, 72, 56);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    skullPoint(d, female, p);
    const ang = Math.atan2(p.x, p.z);
    const hl = hairline(ang);
    const inside = smooth(hl - 0.014, hl + 0.006, p.y);
    const n = noise3(d.x * bumpFreq + seed, d.y * bumpFreq, d.z * bumpFreq) - 0.5;
    const lift = topLift * smooth(0.02, 0.1, p.y);
    // raya: un pequeño surco
    const partGroove = part ? Math.exp(-(((ang - part) / 0.06) ** 2)) * smooth(0.04, 0.09, p.y) * 0.004 : 0;
    const scale = 0.93 + (inflate - 0.93 + bumps * n) * inside;
    p.multiplyScalar(scale);
    p.y += lift * inside;
    if (p.z < 0) p.y -= backDrop * inside * smooth(0, -0.08, p.y);
    p.addScaledVector(d, -partGroove);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
};

/** Nariz esculpida: puente fino que se ensancha hacia la punta y las aletas. Origen en la raíz de la nariz. */
export const noseGeometry = (female: boolean) => {
  const g = new THREE.SphereGeometry(1, 40, 32);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const L = female ? 0.024 : 0.027;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = smooth(0.6, -0.75, y); // 0 arriba (puente) … 1 abajo (punta)
    const wings = smooth(-0.35, -0.85, y) * Math.pow(Math.abs(x), 0.7);
    const X = x * ((female ? 0.0045 : 0.0055) + (female ? 0.0075 : 0.0088) * t + 0.0045 * wings);
    const Y = y * L - 0.004 * Math.max(0, z) * t * (y < 0 ? 1 : 0);
    const proj = (female ? 0.006 : 0.0075) + (female ? 0.0105 : 0.012) * Math.pow(t, 1.3) - 0.004 * wings;
    const Z = z > 0 ? z * proj : z * 0.004;
    pos.setXYZ(i, X, Y, Z);
  }
  g.computeVertexNormals();
  return g;
};

/** Barba corta: capa sobre mandíbula y mentón, dejando libre la boca. */
export const beardGeometry = (female: boolean) => {
  const g = new THREE.SphereGeometry(1, 64, 48);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    skullPoint(d, female, p);
    const ang = Math.atan2(p.x, p.z);
    const a = Math.abs(ang);
    // línea de la barba: baja en las mejillas, sube por las patillas hacia las orejas
    const line = a < 0.5 ? -0.03 : a < 1.25 ? -0.03 + (a - 0.5) * 0.03 : -0.008 + (a - 1.25) * 0.02;
    const jaw = smooth(line + 0.006, line - 0.008, p.y) * smooth(1.75, 1.45, a);
    const mouth = Math.exp(-((p.x / 0.026) ** 2) - ((p.y + 0.053) / 0.0085) ** 2) * (p.z > 0 ? 1 : 0);
    const m = Math.max(0, Math.min(1, jaw - mouth * 1.6));
    const n = noise3(d.x * 40, d.y * 40, d.z * 40) - 0.5;
    p.multiplyScalar(0.95 + (0.07 + 0.01 * n) * m);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
};

/** Mechón: tubo cónico a lo largo de una curva. */
export const lockGeometry = (pts: THREE.Vector3[], r0: number, r1: number, segs = 28, radial = 10) => {
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  // ajustar el radio a lo largo (TubeGeometry usa radio constante): escalamos cada anillo
  const pos = g.attributes.position as THREE.BufferAttribute;
  const ringSize = radial + 1;
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const c = curve.getPointAt(t);
    const r = r0 + (r1 - r0) * Math.pow(t, 0.8);
    for (let k = 0; k < ringSize; k++) {
      const i = s * ringSize + k;
      const x = pos.getX(i) - c.x;
      const y = pos.getY(i) - c.y;
      const z = pos.getZ(i) - c.z;
      pos.setXYZ(i, c.x + x * r, c.y + y * r, c.z + z * r);
    }
  }
  g.computeVertexNormals();
  return g;
};

/** Esfera con relieve rizado (moño, rizos). */
export const curlyBall = (r: number, amp: number, freq: number, seed = 0, sx = 1, sy = 1, sz = 1) => {
  const g = new THREE.SphereGeometry(1, 48, 36);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const n = noise3(d.x * freq + seed, d.y * freq, d.z * freq);
    const n2 = noise3(d.x * freq * 2.3, d.y * freq * 2.3 + seed, d.z * freq * 2.3);
    const rr = r * (1 + amp * (n * 0.7 + n2 * 0.3 - 0.5));
    pos.setXYZ(i, d.x * rr * sx, d.y * rr * sy, d.z * rr * sz);
  }
  g.computeVertexNormals();
  return g;
};

/** Torso de revolución aplanado (perfil: [altura, radio]). */
export const torsoGeometry = (profile: Array<[number, number]>, depth: number) => {
  const pts = profile.map(([y, r]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 48);
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
};

/** Boca: forma 2D de la abertura en función de la expresión; se curva sobre la cara. */
export const mouthShapes = (smile: number, open: number, oh: number, smirk: number, female: boolean) => {
  const w = (female ? 0.034 : 0.038) * (1 + 0.22 * Math.max(0, smile) - 0.38 * oh + 0.06 * open);
  const N = 22;
  const up: THREE.Vector2[] = [];
  const lo: THREE.Vector2[] = [];
  const corner = 0.0075 * smile;
  const openH = 0.0016 + 0.024 * open + 0.006 * oh;
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1;
    const x = (u * w) / 2;
    const bend = (1 - u * u);
    const sk = smirk * 0.003 * u;
    const center = -corner * bend + corner * 0.35 + sk;
    const shapeO = oh > 0 ? Math.pow(Math.max(0, bend), 0.5 + 0.5 * (1 - oh)) : Math.sqrt(Math.max(0, bend));
    const h = openH * shapeO;
    up.push(new THREE.Vector2(x, center + h * 0.32 + 0.0006 * bend));
    lo.push(new THREE.Vector2(x, center - h * 1.0 - 0.0006 * bend));
  }
  const opening = new THREE.Shape([...up, ...lo.slice().reverse()]);
  // labios: contorno más grueso alrededor de la abertura
  const lipT = female ? 0.0042 : 0.0028;
  const lipUp = up.map((p, i) => new THREE.Vector2(p.x * 1.08, p.y + lipT * (0.35 + 0.65 * (1 - Math.abs((i / N) * 2 - 1) ** 2))));
  const lipLo = lo.map((p, i) => new THREE.Vector2(p.x * 1.08, p.y - lipT * 1.25 * (0.3 + 0.7 * (1 - Math.abs((i / N) * 2 - 1) ** 2))));
  const lips = new THREE.Shape([...lipUp, ...lipLo.slice().reverse()]);
  // dientes superiores y lengua (solo si la boca está abierta)
  const teethH = Math.min(openH * 0.4, 0.005);
  const teeth = open + oh > 0.08 ? new THREE.Shape([...up.map((p) => new THREE.Vector2(p.x * 0.9, p.y - 0.0004)), ...up.slice().reverse().map((p) => new THREE.Vector2(p.x * 0.9, p.y - teethH * Math.sqrt(Math.max(0, 1 - ((p.x / (w / 2)) ** 2)))))]) : null;
  const tongue = open > 0.25 ? new THREE.Shape([...lo.map((p) => new THREE.Vector2(p.x * 0.7, p.y + 0.0003)), ...lo.slice().reverse().map((p) => new THREE.Vector2(p.x * 0.7, p.y + openH * 0.35 * Math.sqrt(Math.max(0, 1 - ((p.x / (w / 2)) ** 2)))))]) : null;
  return {opening, lips, teeth, tongue, w};
};

/** Curva una geometría plana (x, y) sobre la superficie de la cara. */
export const wrapOnFace = (g: THREE.BufferGeometry, female: boolean, lift: number) => {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // proyecta (x, y) sobre el cráneo buscando la z de la superficie
    const zz = Math.sqrt(Math.max(0.0001, 1 - (x / 0.086) ** 2 - (y / 0.11) ** 2));
    d.set(x / 0.086, y / 0.11, zz).normalize();
    skullPoint(d, female, p);
    pos.setXYZ(i, x, y, p.z + lift);
  }
  g.computeVertexNormals();
  return g;
};
