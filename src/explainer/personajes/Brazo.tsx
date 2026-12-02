import React from 'react';
import * as THREE from 'three';
import {Hand} from './Person';
import {clothMat} from './materiales';
import {BODY, handBasis, HandShape, V3} from './rig';

/**
 * Brazo suelto (manga + mano) para escenas sin personajes completos: entra desde fuera
 * de cuadro hasta el punto de contacto. Reutiliza la mano articulada del kit.
 */
export const Brazo: React.FC<{
  /** Punto de contacto de la mano (pinza / yema) en el mundo. */
  target: V3;
  /** Dirección de los dedos (mundo). */
  dir: V3;
  /** Normal del dorso (mundo). */
  back?: V3;
  hand: HandShape;
  /** 1 = mano izquierda, −1 = derecha. */
  side?: 1 | -1;
  skin: string;
  sleeve: string;
  cuff?: string;
  /** Largo visible del antebrazo + brazo (m). */
  reach?: number;
  /** Dirección por la que entra el brazo (mundo); por defecto, opuesta a los dedos. */
  from?: V3;
}> = ({target, dir, back = [0, 1, 0], hand, side = -1, skin, sleeve, cuff, reach = 0.6, from}) => {
  const d = new THREE.Vector3(...dir).normalize();
  const basis = handBasis(d, new THREE.Vector3(...back));
  const fwd = new THREE.Vector3().setFromMatrixColumn(basis, 1);
  const zb = new THREE.Vector3().setFromMatrixColumn(basis, 2);
  const wrist = new THREE.Vector3(...target).addScaledVector(fwd, -BODY.pinchFwd * 0.92).addScaledVector(zb, BODY.pinchDown);
  const inDir = from ? new THREE.Vector3(...from).normalize() : d.clone().multiplyScalar(-1).add(new THREE.Vector3(0, 0.25, 0)).normalize();
  const elbow = wrist.clone().addScaledVector(inDir, reach * 0.48);
  const shoulder = elbow.clone().addScaledVector(inDir.clone().add(new THREE.Vector3(0, 0.15, 0)).normalize(), reach * 0.6);
  const mat = clothMat(sleeve, 'cotton');
  const seg = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: THREE.Material, k: string) => {
    const len = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return (
      <mesh key={k} position={mid} quaternion={q} material={m} castShadow receiveShadow>
        <cylinderGeometry args={[r1, r0, len, 22]} />
      </mesh>
    );
  };
  const cuffMat = clothMat(cuff ?? sleeve, 'knit');
  const cuffA = wrist.clone().addScaledVector(inDir, 0.012);
  const cuffB = wrist.clone().addScaledVector(inDir, 0.05);
  return (
    <group>
      {seg(shoulder, elbow, 0.05, 0.046, mat, 'u')}
      <mesh position={elbow} material={mat} castShadow>
        <sphereGeometry args={[0.046, 20, 14]} />
      </mesh>
      {seg(elbow, cuffB, 0.046, 0.038, mat, 'f')}
      {seg(cuffB, cuffA, 0.038, 0.034, cuffMat, 'c')}
      <Hand wrist={wrist} basis={basis} shape={hand} thumbSign={side} skin={skin} />
    </group>
  );
};
