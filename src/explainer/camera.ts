import * as THREE from 'three';
import {catmullRom, deg, wobble} from '../lib/anim';

/**
 * Cámara del kit explicativo. Una única función calcula la cámara para un
 * fotograma; la usa el canvas 3D y también las etiquetas HTML (proyección 3D→pantalla),
 * así ambos quedan perfectamente alineados.
 */
export type Shot = {
  frame: number;
  target: [number, number, number];
  az: number;
  el: number;
  dist: number;
  fov: number;
};

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export const sampleShots = (keys: Shot[], frame: number) => {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && frame > keys[i + 1].frame) i++;
  const k1 = keys[i];
  const k2 = keys[Math.min(n - 1, i + 1)];
  const k0 = keys[Math.max(0, i - 1)];
  const k3 = keys[Math.min(n - 1, i + 2)];
  const raw = Math.min(1, Math.max(0, (frame - k1.frame) / Math.max(1, k2.frame - k1.frame)));
  const t = smoother(raw);
  const cr = (f: (k: Shot) => number) => catmullRom(f(k0), f(k1), f(k2), f(k3), t);
  const logD = catmullRom(Math.log(k0.dist), Math.log(k1.dist), Math.log(k2.dist), Math.log(k3.dist), t);
  return {
    target: new THREE.Vector3(cr((k) => k.target[0]), cr((k) => k.target[1]), cr((k) => k.target[2])),
    az: cr((k) => k.az),
    el: cr((k) => k.el),
    dist: Math.exp(logD),
    fov: cr((k) => k.fov),
  };
};

/** Configura una PerspectiveCamera para el fotograma dado. */
export const applyCamera = (cam: THREE.PerspectiveCamera, keys: Shot[], frame: number, fps: number, aspect: number, drift = 1) => {
  const s = sampleShots(keys, frame);
  const t = frame / fps;
  const a = deg(s.az + wobble(t * 0.5, 1) * 0.8 * drift);
  const e = deg(s.el + wobble(t * 0.5, 2) * 0.5 * drift);
  cam.position.set(
    s.target.x + s.dist * Math.sin(a) * Math.cos(e),
    s.target.y + s.dist * Math.sin(e),
    s.target.z + s.dist * Math.cos(a) * Math.cos(e),
  );
  cam.up.set(0, 1, 0);
  cam.fov = s.fov;
  cam.aspect = aspect;
  cam.near = 0.02;
  cam.far = 60;
  cam.lookAt(s.target);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
};

const scratch = new THREE.PerspectiveCamera();
/** Proyecta un punto 3D a píxeles de pantalla (x, y) y devuelve si está delante de la cámara. */
export const projectPoint = (p: THREE.Vector3 | [number, number, number], keys: Shot[], frame: number, fps: number, width: number, height: number) => {
  applyCamera(scratch, keys, frame, fps, width / height);
  const v = (Array.isArray(p) ? new THREE.Vector3(...p) : p.clone()).project(scratch);
  return {x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, visible: v.z < 1};
};
