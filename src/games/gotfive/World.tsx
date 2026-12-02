import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {Person} from '../../explainer/personajes/Person';
import {Cafe} from './cafe';
import {Choreo} from './choreo';
import {LOCAL, PEOPLE, SEAT_YAW, seatToWorld} from './data';
import {Board, Circle, Cross, GameBox, Marker, Screen, Stand, Tile, Written} from './piezas';

/** Cámara: la misma función que usa la capa 2D para proyectar etiquetas. */
const Camera: React.FC<{choreo: Choreo; t: number}> = ({choreo, t}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const c = choreo.camera(t);
    camera.position.set(...c.pos);
    camera.up.set(0, 1, 0);
    camera.fov = c.fov;
    camera.aspect = size.width / size.height;
    camera.near = 0.02;
    camera.far = 40;
    camera.lookAt(...c.target);
    camera.updateProjectionMatrix();
  }, [camera, choreo, t, size]);
  return null;
};

/** Marcas genéricas de rotulador en los tableros (partida en curso). */
const crossOrder = Array.from({length: 60}, (_, i) => ((i * 37 + 11) % 60) + 1);

const SeatGear: React.FC<{seat: number; marks: number; hero: boolean; heroBoard: ReturnType<Choreo['world']>['heroBoard']; markerOnTable: boolean; setup: number}> = ({seat, marks, hero, heroBoard, markerOnTable, setup}) => {
  const yaw = SEAT_YAW[seat];
  return (
    <group position={[0, 0, 0]} rotation={[0, yaw, 0]}>
      <group position={[0, 0, LOCAL.stand]}>
        <Stand />
      </group>
      <group position={[0, 0, LOCAL.screen]} scale={[1, Math.max(0.001, setup), 1]}>
        <Screen open={setup} />
      </group>
      <group position={[0, 0, LOCAL.board + (1 - setup) * 0.12]} rotation={[0, (1 - setup) * 0.4, 0]}>
        <Board />
        {hero
          ? heroBoard.crosses.map((c) => <Cross key={c.n} n={c.n} p={c.p} />)
          : crossOrder.slice(0, marks).map((n) => <Cross key={n} n={n} p={1} />)}
        {hero ? heroBoard.circles.map((c) => <Circle key={c.n} n={c.n} p={c.p} />) : null}
        {hero ? heroBoard.written.map((w) => <Written key={w.i} i={w.i} n={w.n} p={w.p} />) : null}
      </group>
      {markerOnTable ? <Marker position={[0.15, 0.0075, LOCAL.board + 0.02]} rotation={[Math.PI / 2, 0, 0.3]} /> : null}
    </group>
  );
};

export const GotFiveWorld: React.FC<{choreo: Choreo; t: number}> = ({choreo, t}) => {
  const w = choreo.world(t);
  return (
    <>
      <Camera choreo={choreo} t={t} />
      <Cafe />
      {[0, 1, 2, 3].map((s) => (
        <SeatGear key={s} seat={s} marks={w.boardMarks[s]} hero={s === 0} heroBoard={w.heroBoard} markerOnTable={!w.people[s].armR.marker} setup={w.screens} />
      ))}
      {w.tiles.map((tile) => (
        <Tile key={tile.n} n={tile.n} position={tile.pos} rotation={tile.rot} glow={tile.glow} scale={tile.scale} />
      ))}
      {w.people.map((p, s) => (
        <Person key={s} look={PEOPLE[s]} pose={p} />
      ))}
      <GameBox position={w.box.pos} rotation={w.box.rot} scale={w.box.scale} />
    </>
  );
};
void seatToWorld;
