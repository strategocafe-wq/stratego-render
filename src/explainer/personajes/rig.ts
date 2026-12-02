import * as THREE from 'three';

/**
 * Esqueleto de un personaje sentado/de pie (metros, +z = hacia delante, +y = arriba, +x = su izquierda).
 * Todo se resuelve de forma analítica y determinista a partir de la pose de cada fotograma.
 */
export type V3 = [number, number, number];

export type Expr = {
  /** −1 (tristeza) … 1 (sonrisa amplia) */
  smile: number;
  /** 0 … 1 abrir la boca (mandíbula) */
  open: number;
  /** boca en «O» (sorpresa) */
  oh: number;
  /** cejas arriba (curiosidad/sorpresa) */
  browUp: number;
  /** cejas fruncidas (concentración/frustración) */
  frown: number;
  /** cejas tristes/preocupadas (interior arriba) */
  worry: number;
  /** entrecerrar ojos */
  squint: number;
  /** ojos muy abiertos */
  wide: number;
  /** comisura torcida (duda): −1 izq … 1 der */
  smirk: number;
};

export const NEUTRAL: Expr = {smile: 0.08, open: 0, oh: 0, browUp: 0, frown: 0, worry: 0, squint: 0, wide: 0, smirk: 0};

export const EXPRESSIONS: Record<string, Partial<Expr>> = {
  neutral: {},
  amable: {smile: 0.45, browUp: 0.15},
  curiosa: {smile: 0.2, browUp: 0.55, smirk: 0.35, wide: 0.15},
  concentrada: {smile: -0.05, frown: 0.65, squint: 0.4},
  pensativa: {smile: -0.1, frown: 0.3, worry: 0.2, smirk: -0.5, squint: 0.15},
  sorpresa: {smile: 0.05, open: 0.55, oh: 0.8, browUp: 1, wide: 0.9},
  desconcierto: {smile: -0.25, frown: 0.2, worry: 0.75, smirk: 0.6, wide: 0.2},
  frustrada: {smile: -0.7, frown: 0.85, worry: 0.3, squint: 0.35, open: 0.12},
  emocion: {smile: 1, open: 0.55, browUp: 0.6, squint: 0.15},
  grito: {smile: 0.75, open: 1, browUp: 0.8, wide: 0.35},
  risa: {smile: 1, open: 0.4, browUp: 0.3, squint: 0.55},
  triste: {smile: -0.8, worry: 1, open: 0.08},
};

export const mixExpr = (a: Partial<Expr>, b: Partial<Expr>, t: number): Expr => {
  const out = {...NEUTRAL};
  (Object.keys(NEUTRAL) as Array<keyof Expr>).forEach((k) => {
    const va = a[k] ?? NEUTRAL[k];
    const vb = b[k] ?? NEUTRAL[k];
    out[k] = va + (vb - va) * t;
  });
  return out;
};

export type HandShape = {
  /** 0 mano relajada … 1 puño */
  curl: number;
  /** 0 … 1 pinza (pulgar + índice) para sostener una ficha */
  pinch: number;
  /** 0 … 1 índice extendido (señalar) */
  point: number;
  /** 0 … 1 dedos separados (mano abierta, sorpresa) */
  spread: number;
};
export const HAND_RELAX: HandShape = {curl: 0.35, pinch: 0, point: 0, spread: 0.1};

export type ArmPose = {
  /** Punto de contacto de la mano (centro de la pinza o de la palma) en el MUNDO. */
  target: V3;
  /** Dirección de los dedos en el mundo (se normaliza). */
  dir?: V3;
  /** Normal del dorso de la mano en el mundo (arriba = palma hacia abajo). */
  back?: V3;
  hand: HandShape;
  /** Sostiene un rotulador. */
  marker?: boolean;
};

export type Pose = {
  /** Pelvis en el mundo y orientación (yaw) del cuerpo. */
  pos: V3;
  yaw: number;
  lean: number;
  twist: number;
  side: number;
  /** Punto que mira la cabeza (mundo). */
  look: V3;
  /** Punto que miran los ojos (mundo); por defecto = look. */
  eyes?: V3;
  /** Ajustes extra de la cabeza (rad): asentir/negar/ladear. */
  nod: number;
  shake: number;
  tilt: number;
  blink: number;
  expr: Expr;
  armL: ArmPose;
  armR: ArmPose;
  footL: V3;
  footR: V3;
  /** Respiración: fase en radianes. */
  breath: number;
};

// ----------------------------------------------------------------------------- Medidas
export const BODY = {
  upperArm: 0.285,
  foreArm: 0.255,
  thigh: 0.45,
  shin: 0.44,
  spine: 0.44,
  shoulderW: 0.172,
  hipW: 0.092,
  /** Del centro de la muñeca al punto de pinza. */
  pinchFwd: 0.092,
  pinchDown: 0.016,
};

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

export const v = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);

/** IK de dos huesos: devuelve la articulación media (codo/rodilla) y el extremo alcanzable. */
export const twoBone = (root: THREE.Vector3, target: THREE.Vector3, a: number, b: number, pole: THREE.Vector3) => {
  const dir = target.clone().sub(root);
  let d = dir.length();
  dir.normalize();
  d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, d));
  const end = root.clone().addScaledVector(dir, d);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const n = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (n.lengthSq() < 1e-8) n.set(0, -1, 0);
  n.normalize();
  const mid = root.clone().addScaledVector(dir, a * cosA).addScaledVector(n, a * sinA);
  return {mid, end};
};

/** Rotación del tronco (inclinar, girar, ladear). */
export const spineQuat = (lean: number, twist: number, side: number) => {
  tmpE.set(lean, twist, side, 'YXZ');
  return tmpQ.setFromEuler(tmpE).clone();
};

/** Orienta un objeto cuyo eje +Y debe ir de `a` a `b`. */
export const alignY = (obj: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) => {
  const d = b.clone().sub(a);
  const len = d.length();
  obj.position.copy(a).addScaledVector(d, 0.5);
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return len;
};

/** Base ortonormal de la mano a partir de la dirección de los dedos y la normal del dorso. */
export const handBasis = (dir: THREE.Vector3, back: THREE.Vector3) => {
  const y = dir.clone().normalize();
  const z = back.clone().addScaledVector(y, -back.dot(y));
  if (z.lengthSq() < 1e-6) z.set(0, 1, 0);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z);
};
