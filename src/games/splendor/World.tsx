import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {applyCamera} from '../../explainer/camera';
import {ArcArrow, Card3D, CARD_T, DioramaTable, Gem3D, HighlightRing, Tile3D, Token, TokenStack} from '../../explainer/three/pieces';
import {CinematicLights} from '../../lighting/CinematicLights';
import {SplendorArt, tokenMaterials} from './art';
import {Choreo, SEAT_COLOR, SEAT_POS, deckPos} from './choreo';
import {BANK_X, bankZ, COINS, GEM_COLOR, GEMS, NOBLES, PLAYER_TOKEN_Z, playerTokenX, TABLE} from './data';

/** Fondo en degradado oscuro y elegante (dentro de la escena). */
const Backdrop: React.FC = () => {
  const scene = useThree((s) => s.scene);
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#222b4a');
    g.addColorStop(0.6, '#141a2e');
    g.addColorStop(1, '#0b0e19');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);
    const r = ctx.createRadialGradient(256, 430, 40, 256, 430, 520);
    r.addColorStop(0, 'rgba(255, 211, 107, 0.10)');
    r.addColorStop(1, 'rgba(255, 211, 107, 0)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, 512, 1024);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useLayoutEffect(() => {
    scene.background = tex;
    return () => {
      scene.background = null;
    };
  }, [scene, tex]);
  return null;
};

/** Cámara controlada por la coreografía (misma función que usan las etiquetas HTML). */
const ExplainerCamera: React.FC<{choreo: Choreo; frame: number; fps: number}> = ({choreo, frame, fps}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    applyCamera(camera, choreo.shots, frame, fps, size.width / size.height);
  }, [camera, choreo, frame, fps, size]);
  return null;
};

const Crown3D: React.FC<{position: [number, number, number]; scale: number; spin: number}> = ({position, scale, spin}) => {
  if (scale <= 0.001) return null;
  return (
    <group position={position} scale={scale} rotation={[0.25, spin, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.07, 0.065, 0.045, 32, 1, true]} />
        <meshStandardMaterial color="#f2c14e" metalness={0.75} roughness={0.25} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({length: 6}, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * 0.066, 0.045, Math.sin(a) * 0.066]}>
            <mesh castShadow>
              <coneGeometry args={[0.016, 0.05, 8]} />
              <meshStandardMaterial color="#f2c14e" metalness={0.75} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <sphereGeometry args={[0.009, 12, 12]} />
              <meshStandardMaterial color={GEM_COLOR[GEMS[i % 5]].fill} emissive={GEM_COLOR[GEMS[i % 5]].fill} emissiveIntensity={0.4} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

const SeatMarker: React.FC<{position: [number, number, number]; color: string; scale: number; glow: number; frame: number}> = ({position, color, scale, glow, frame}) => {
  if (scale <= 0.001) return null;
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.03, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.045, 0.06, 24]} />
        <meshStandardMaterial color={color} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.085, 0]} castShadow>
        <sphereGeometry args={[0.03, 24, 24]} />
        <meshStandardMaterial color={color} roughness={0.35} />
      </mesh>
      <HighlightRing position={[0, 0, 0]} radius={0.07} intensity={glow} color={color} frame={frame} />
    </group>
  );
};

type Props = {choreo: Choreo; frame: number; fps: number; art: SplendorArt};

export const SplendorWorld: React.FC<Props> = ({choreo, frame, fps, art}) => {
  const w = choreo.worldAt(frame);
  const mats = useMemo(() => Object.fromEntries(COINS.map((c) => [c, tokenMaterials(c)])) as Record<(typeof COINS)[number], THREE.Material[]>, []);
  const t = frame / fps;
  return (
    <>
      <Backdrop />
      <ExplainerCamera choreo={choreo} frame={frame} fps={fps} />
      <CinematicLights
        sunFrom={[1.6, 4.2, 2.4]}
        sunColor={0xfff3e2}
        sunIntensity={2.6}
        skyColor={0xdfe8ff}
        groundColor={0x6a5a4a}
        ambient={1.2}
        shadowMapSize={2048}
        shadowExtent={1.3}
        shadowType="pcfsoft"
        exposure={1.0}
        lamps={[
          {position: [-1.2, 1.2, -0.8], color: 0x8fb5ff, intensity: 2.2, distance: 5},
          {position: [1.1, 0.9, 1.4], color: 0xffd9a0, intensity: 1.6, distance: 5},
        ]}
      />

      <group scale={[w.tableBuild, 1, w.tableBuild]}>
        <DioramaTable width={TABLE.width} depth={TABLE.depth} wood="#5e3a22" top="#1f6247" />
      </group>

      {/* Mazos */}
      {([1, 2, 3] as const).map((lv) => {
        const p = deckPos(lv);
        return (
          <group key={lv} scale={w.deckScale}>
            {Array.from({length: 5}, (_, i) => (
              <Card3D key={i} face={art.back(lv)} back={art.back(lv)} position={[p[0] + i * 0.0015, CARD_T * (i + 0.5), p[2] - i * 0.001]} />
            ))}
          </group>
        );
      })}

      {/* Cartas */}
      {w.cards.map((c) => (
        <Card3D key={c.key} face={art.face(c.card, c.discount)} back={art.back(c.card.level)} position={c.pos} rotation={c.rot} scale={c.scale} />
      ))}

      {/* Nobles */}
      {w.nobles.map((n) => (
        <Tile3D key={n.index} face={art.noble(NOBLES[n.index])} position={n.pos} rotation={n.rot} scale={n.scale} />
      ))}

      {/* Banco y fichas del jugador */}
      {COINS.map((c, i) => (
        <TokenStack key={`b${c}`} materials={mats[c]} count={Math.max(0, w.bank[c])} position={[BANK_X, w.bankBounce[c], bankZ(i)]} />
      ))}
      {COINS.map((c) => (w.player[c] > 0 ? <TokenStack key={`p${c}`} materials={mats[c]} count={w.player[c]} position={[playerTokenX(c), 0, PLAYER_TOKEN_Z]} /> : null))}
      {w.flying.map((fl, i) => (
        <Token key={`f${i}`} materials={mats[fl.coin]} position={fl.pos} rotation={fl.rot} />
      ))}

      {/* Gráficos explicativos */}
      {w.arrows.map((a, i) => (
        <ArcArrow key={`a${i}`} from={a.from} to={a.to} height={a.height} progress={a.progress} color={a.color} opacity={a.opacity} />
      ))}
      {w.rings.map((r, i) => (
        <HighlightRing key={`r${i}`} position={r.pos} radius={r.radius} square={r.square} intensity={r.intensity} color={r.color} frame={frame} />
      ))}

      {/* Jugadores */}
      {SEAT_POS.map((p, i) => (
        <SeatMarker key={i} position={p} color={SEAT_COLOR[i]} scale={w.seats[i]} glow={w.seatGlow[i] * 0.9} frame={frame} />
      ))}
      <Crown3D position={[SEAT_POS[0][0], 0.2 + Math.sin(t * 3) * 0.01, SEAT_POS[0][2]]} scale={w.winner} spin={t * 1.5} />
      <Crown3D position={[0, 0.16 + Math.sin(t * 2.5) * 0.015, 0.5]} scale={w.crown * 0.9} spin={t * 1.2} />

      {/* Gemas protagonistas del gancho */}
      {w.heroGems > 0.001
        ? GEMS.map((g, i) => {
            const a = (i / 5) * Math.PI * 2 + t * 0.9;
            return (
              <Gem3D
                key={g}
                color={GEM_COLOR[g].fill}
                size={0.075 * w.heroGems}
                position={[Math.cos(a) * 0.32, 0.32 + Math.sin(t * 2 + i) * 0.03, -0.1 + Math.sin(a) * 0.32]}
                rotation={[0.3, t * 1.4 + i, 0.1]}
                glow={0.25}
              />
            );
          })
        : null}
    </>
  );
};
