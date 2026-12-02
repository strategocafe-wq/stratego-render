import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {Brazo} from '../../explainer/personajes/Brazo';
import {Cafe} from '../gotfive/cafe';
import {Card3D, CARD} from './cartas';
import {Choreo, DRAW, SEATS} from './choreo';

const Camera: React.FC<{choreo: Choreo; t: number}> = ({choreo, t}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const c = choreo.camera(t);
    camera.position.set(...c.pos);
    camera.up.set(0, 1, 0);
    camera.fov = c.fov;
    camera.aspect = size.width / size.height;
    camera.near = 0.01;
    camera.far = 40;
    camera.lookAt(...c.target);
    camera.updateProjectionMatrix();
  }, [camera, choreo, t, size]);
  return null;
};

/** Mazo para robar: bloque de cartas con el reverso arriba. */
const Deck: React.FC<{n: number}> = ({n}) => {
  const h = Math.max(0.002, n * 0.0011);
  return (
    <group position={DRAW}>
      <mesh position={[0, h / 2, 0]} rotation={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[CARD.w * 0.98, h, CARD.h * 0.98]} />
        <meshStandardMaterial color="#efece4" roughness={0.7} />
      </mesh>
      <Card3D c={{color: 'negro', valor: '+4'}} position={[0, h + 0.0006, 0]} rotation={[Math.PI / 2, 0.08, 0]} />
    </group>
  );
};

export const UnoWorld: React.FC<{choreo: Choreo; t: number}> = ({choreo, t}) => {
  const w = choreo.world(t);
  return (
    <>
      <Camera choreo={choreo} t={t} />
      <Cafe lamp={1 - w.dim * 0.55} sillas={false} />
      <Deck n={w.deck} />
      {w.cards.map((c) => (
        <Card3D key={c.id} c={c.c} position={c.pos} rotation={c.rot} glow={c.glow} glowColor={c.glowColor} scale={c.scale} />
      ))}
      {w.arms.map((a) =>
        a.visible ? (
          <Brazo key={a.seat} target={a.target} dir={a.dir} hand={a.hand} side={-1} skin={SEATS[a.seat].skin} sleeve={SEATS[a.seat].sleeve} cuff={SEATS[a.seat].cuff} reach={0.7} />
        ) : null,
      )}
    </>
  );
};
