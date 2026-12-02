import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {Brazo} from '../../explainer/personajes/Brazo';
import {Cafe} from '../gotfive/cafe';
import {CARD, VCard3D} from './cartas';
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

const Deck: React.FC<{n: number}> = ({n}) => {
  const h = Math.max(0.002, n * 0.0011);
  return (
    <group position={DRAW}>
      <mesh position={[0, h / 2, 0]} rotation={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[CARD.w * 0.98, h, CARD.h * 0.98]} />
        <meshStandardMaterial color="#f1efe9" roughness={0.7} />
      </mesh>
      <VCard3D c={{tipo: 'organo', color: 'rojo'}} position={[0, h + 0.0006, 0]} rotation={[Math.PI / 2, 0.08, 0]} />
    </group>
  );
};

/** Caja del juego (arte propio inspirado en la caja: morado, rayos verdes y logo rosa). */
const useBoxMats = () =>
  useMemo(() => {
    const mk = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      draw(cv.getContext('2d') as CanvasRenderingContext2D);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const top = mk(1024, 1024, (c) => {
      const g = c.createRadialGradient(512, 480, 40, 512, 512, 700);
      g.addColorStop(0, '#a8e84f');
      g.addColorStop(1, '#3b8a1b');
      c.fillStyle = g;
      c.fillRect(0, 0, 1024, 1024);
      c.save();
      c.translate(512, 460);
      c.fillStyle = 'rgba(255,255,255,0.16)';
      for (let i = 0; i < 28; i += 2) {
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, 1000, (i / 28) * Math.PI * 2, ((i + 1) / 28) * Math.PI * 2);
        c.closePath();
        c.fill();
      }
      c.rotate(-0.2);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        c.lineWidth = 46;
        c.strokeStyle = '#1d1420';
        c.beginPath();
        c.moveTo(Math.cos(a) * 180, Math.sin(a) * 180);
        c.lineTo(Math.cos(a) * 300, Math.sin(a) * 300);
        c.stroke();
        c.lineWidth = 30;
        c.strokeStyle = '#e8237f';
        c.stroke();
        c.beginPath();
        c.arc(Math.cos(a) * 310, Math.sin(a) * 310, 46, 0, Math.PI * 2);
        c.fillStyle = '#e8237f';
        c.fill();
        c.lineWidth = 14;
        c.strokeStyle = '#1d1420';
        c.stroke();
      }
      c.beginPath();
      c.arc(0, 0, 220, 0, Math.PI * 2);
      c.fillStyle = '#e8237f';
      c.fill();
      c.lineWidth = 16;
      c.strokeStyle = '#1d1420';
      c.stroke();
      c.font = '900 190px "Lilita One", Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 26;
      c.strokeStyle = '#1d1420';
      c.strokeText('VIRUS!', 0, 12);
      c.fillStyle = '#ffffff';
      c.fillText('VIRUS!', 0, 12);
      c.restore();
      c.fillStyle = '#5a1d79';
      c.font = '900 64px "Lilita One", Arial';
      c.textAlign = 'center';
      c.fillText('EL JUEGO DE CARTAS MÁS CONTAGIOSO', 512, 900);
    });
    const side = mk(1024, 160, (c) => {
      c.fillStyle = '#6b2a86';
      c.fillRect(0, 0, 1024, 160);
      c.fillStyle = '#a8e84f';
      c.font = '900 110px "Lilita One", Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('VIRUS!', 512, 86);
    });
    const s = new THREE.MeshStandardMaterial({map: side, roughness: 0.5});
    return [s, s, new THREE.MeshPhysicalMaterial({map: top, roughness: 0.35, clearcoat: 0.6}), new THREE.MeshStandardMaterial({color: '#4a1a5e'}), s, s];
  }, []);

const GameBox: React.FC<{pos: [number, number, number]; rot: [number, number, number]; scale: number; open: number}> = ({pos, rot, scale, open}) => {
  const mats = useBoxMats();
  if (scale <= 0.001) return null;
  const W = 0.26;
  const H = 0.06;
  return (
    <group position={pos} rotation={rot} scale={scale}>
      <mesh position={[0, H * 0.45, 0]} castShadow>
        <boxGeometry args={[W * 0.98, H * 0.9, W * 0.98]} />
        <meshStandardMaterial color="#4a1a5e" roughness={0.6} />
      </mesh>
      <group position={[0, H + open * 0.25, -W / 2]} rotation={[-open * 1.2, 0, 0]}>
        <mesh position={[0, 0, W / 2]} material={mats} castShadow>
          <boxGeometry args={[W, H * 0.5, W]} />
        </mesh>
      </group>
    </group>
  );
};

export const VirusWorld: React.FC<{choreo: Choreo; t: number}> = ({choreo, t}) => {
  const w = choreo.world(t);
  return (
    <>
      <Camera choreo={choreo} t={t} />
      <Cafe sillas={false} />
      <Deck n={w.deck} />
      <GameBox pos={w.box.pos} rot={w.box.rot} scale={w.box.scale} open={w.box.open} />
      {w.cards.map((c) => (
        <VCard3D key={c.id} c={c.c} position={c.pos} rotation={c.rot} glow={c.glow} glowColor={c.glowColor} scale={c.scale} />
      ))}
      {w.arms.map((a) =>
        a.visible ? <Brazo key={a.seat} target={a.target} dir={a.dir} hand={a.hand} side={-1} skin={SEATS[a.seat].skin} sleeve={SEATS[a.seat].sleeve} cuff={SEATS[a.seat].cuff} reach={0.7} /> : null,
      )}
    </>
  );
};
