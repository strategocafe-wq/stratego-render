import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Person} from '../../explainer/personajes/Person';
import {EXPRESSIONS, HAND_RELAX, mixExpr, Pose} from '../../explainer/personajes/rig';
import {PEOPLE} from './data';

/**
 * Hoja de personajes: los cuatro jugadores de frente recorriendo sus expresiones.
 * Sirve para revisar rostros, cabello, ropa y manos antes de usarlos en el video.
 */
const EXPR = ['amable', 'curiosa', 'concentrada', 'sorpresa', 'desconcierto', 'frustrada', 'emocion', 'grito'];

const Cam: React.FC<{who: number; close: boolean}> = ({who, close}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    const x = close ? (who - 1.5) * 0.9 : 0;
    camera.position.set(x + (close ? 0.25 : 0), close ? 0.42 : 0.3, close ? 1.35 : 4.6);
    camera.fov = close ? 17 : 30;
    camera.lookAt(x, close ? 0.27 : 0.0, 0);
    camera.updateProjectionMatrix();
  }, [camera, who, close]);
  return null;
};

export const GotFivePersonajes: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const ex = EXPR[Math.floor(frame / 30) % EXPR.length];
  const mode = Math.floor(frame / 240);
  const close = mode >= 1;
  const who = mode - 1;
  return (
    <AbsoluteFill style={{background: '#2a1d1a'}}>
      <ThreeCanvas width={width} height={height} shadows gl={{antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.NeutralToneMapping}} camera={{fov: 30, position: [0, 0.6, 3], near: 0.02, far: 40}}>
        <Cam who={who} close={close} />
        <hemisphereLight args={['#ffe9d6', '#5a4030', 1.1]} />
        <directionalLight position={[1.2, 2.5, 2.2]} intensity={2.2} color="#ffe2c4" castShadow />
        <directionalLight position={[-2, 1.5, -1]} intensity={1.2} color="#9fc4ff" />
        <mesh position={[0, -0.75, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[10, 10]} />
          <meshStandardMaterial color="#6b4a36" />
        </mesh>
        {PEOPLE.map((look, i) => {
          const x = (i - 1.5) * 0.9;
          const pose: Pose = {
            pos: [x, -0.23, 0],
            yaw: 0,
            lean: 0.08,
            twist: 0,
            side: 0,
            look: [x + Math.sin(frame / 20 + i) * 0.3, 0.55, 1.2],
            nod: 0,
            shake: 0,
            tilt: 0,
            blink: frame % 70 > 62 ? 1 : 0,
            expr: mixExpr({}, EXPRESSIONS[ex], 1),
            armL: {target: [x + 0.18, 0.02, 0.38], hand: HAND_RELAX},
            armR: {target: [x - 0.14, 0.12, 0.42], dir: [0.3, 0.2, 1], hand: {curl: 0.1, pinch: 0.9, point: 0, spread: 0}},
            footL: [x + 0.13, -0.75, 0.42],
            footR: [x - 0.13, -0.75, 0.42],
            breath: frame / 12,
          };
          return <Person key={look.name} look={look} pose={pose} />;
        })}
      </ThreeCanvas>
      <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', color: 'white', fontSize: 60, fontFamily: 'sans-serif'}}>{ex}</div>
    </AbsoluteFill>
  );
};
