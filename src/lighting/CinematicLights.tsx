import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';

type Props = {
  /** Dirección desde la que llega el sol (se normaliza). */
  sunFrom?: [number, number, number];
  sunColor?: THREE.ColorRepresentation;
  sunIntensity?: number;
  skyColor?: THREE.ColorRepresentation;
  groundColor?: THREE.ColorRepresentation;
  ambient?: number;
  lamps?: Array<{position: [number, number, number]; color: THREE.ColorRepresentation; intensity: number; distance?: number}>;
  shadowMapSize?: number;
  /** Semilado de la caja de sombras (m). */
  shadowExtent?: number;
  fog?: {color: THREE.ColorRepresentation; near: number; far: number};
  /** PCF con radio da sombras suaves y controlables; PCFSoft es el valor clásico. */
  shadowType?: 'pcf' | 'pcfsoft';
  shadowRadius?: number;
  exposure?: number;
  /** Centro de la caja de sombras. */
  shadowCenter?: [number, number, number];
};

/**
 * Iluminación de "hora dorada": sol cálido con sombras suaves, cielo/rebote
 * hemisférico y lámparas puntuales. Tone mapping neutro (Khronos PBR Neutral): conserva el tono de los colores de marca.
 */
export const CinematicLights: React.FC<Props> = ({
  sunFrom = [2, 6, -8],
  sunColor = 0xffd6a8,
  sunIntensity = 3.2,
  skyColor = 0xd4e4ff,
  groundColor = 0xa08068,
  ambient = 0.9,
  lamps = [],
  shadowMapSize = 2048,
  shadowExtent = 4.5,
  fog,
  shadowType = 'pcfsoft',
  shadowRadius = 3,
  exposure = 1.0,
  shadowCenter = [0, 0, 0],
}) => {
  const {gl, scene} = useThree();
  const sun = useMemo(() => {
    const l = new THREE.DirectionalLight(sunColor, sunIntensity);
    l.castShadow = true;
    l.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    const c = l.shadow.camera;
    c.left = -shadowExtent;
    c.right = shadowExtent;
    c.top = shadowExtent;
    c.bottom = -shadowExtent;
    c.near = 0.5;
    c.far = 40;
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.02;
    l.shadow.radius = shadowRadius;
    return l;
  }, [sunColor, sunIntensity, shadowMapSize, shadowExtent, shadowRadius]);

  useLayoutEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = exposure;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = shadowType === 'pcf' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    scene.fog = fog ? new THREE.Fog(fog.color, fog.near, fog.far) : null;
  }, [gl, scene, fog, shadowType, exposure]);

  const c = new THREE.Vector3(...shadowCenter);
  const dir = new THREE.Vector3(...sunFrom).normalize().multiplyScalar(14).add(c);
  return (
    <>
      <primitive object={sun} position={dir.toArray()} />
      <primitive object={sun.target} position={c.toArray()} />
      <hemisphereLight args={[skyColor, groundColor, ambient]} />
      <ambientLight intensity={0.15} color={0xfff0e0} />
      {lamps.map((l, i) => (
        <pointLight key={i} position={l.position} color={l.color} intensity={l.intensity} distance={l.distance ?? 5} decay={1.6} />
      ))}
    </>
  );
};
