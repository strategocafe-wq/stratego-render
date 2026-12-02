import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {SEAT_DIST, seatToWorld, TABLE} from './data';

/**
 * Ambientación: cafetería de juegos de mesa cálida (paredes de ladrillo, repisas llenas de cajas,
 * ventanal con la calle de noche, lámpara colgante sobre la mesa y guirnalda de luces).
 */
const FLOOR_Y = -0.75;

const seeded = (seed: number) => {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 1000003) / 1000003;
  };
};

const canvasTex = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D, r: () => number) => void, seed: number, repeat: [number, number] = [1, 1]) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  draw(ctx, seeded(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
};

const woodPlanks = (base: string, seed: number, planks = 6, repeat: [number, number] = [1, 1]) =>
  canvasTex(
    1024,
    1024,
    (ctx, r) => {
      const ph = 1024 / planks;
      for (let i = 0; i < planks; i++) {
        const c = new THREE.Color(base).offsetHSL(0, 0, (r() - 0.5) * 0.08);
        ctx.fillStyle = `#${c.getHexString()}`;
        ctx.fillRect(0, i * ph, 1024, ph);
        for (let k = 0; k < 60; k++) {
          ctx.strokeStyle = `rgba(40,20,10,${0.05 + r() * 0.08})`;
          ctx.lineWidth = 1 + r() * 2;
          const y = i * ph + r() * ph;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(300, y + (r() - 0.5) * 10, 700, y + (r() - 0.5) * 10, 1024, y + (r() - 0.5) * 6);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(30,15,8,0.55)';
        ctx.fillRect(0, i * ph, 1024, 3);
      }
    },
    seed,
    repeat,
  );

const bricks = () =>
  canvasTex(
    1024,
    1024,
    (ctx, r) => {
      ctx.fillStyle = '#5a3a2e';
      ctx.fillRect(0, 0, 1024, 1024);
      const bh = 48;
      const bw = 128;
      for (let row = 0; row < 1024 / bh; row++) {
        for (let col = -1; col < 1024 / bw + 1; col++) {
          const x = col * bw + (row % 2 ? bw / 2 : 0);
          const c = new THREE.Color('#9a5a40').offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, (r() - 0.5) * 0.12);
          ctx.fillStyle = `#${c.getHexString()}`;
          ctx.fillRect(x + 4, row * bh + 4, bw - 8, bh - 8);
        }
      }
    },
    7,
    [3, 2],
  );

/** Cajas de juegos genéricas (sin marcas) para las repisas. */
const boxColors = ['#c0392b', '#2e86c1', '#f1c40f', '#27ae60', '#8e44ad', '#e67e22', '#16a085', '#d35400', '#2c3e50', '#e84393', '#f5f0e1', '#1abc9c'];

const Shelf: React.FC<{position: [number, number, number]; rotationY: number; seed: number; width?: number}> = ({position, rotationY, seed, width = 1.8}) => {
  const items = useMemo(() => {
    const r = seeded(seed);
    const out: Array<{p: [number, number, number]; s: [number, number, number]; c: string; rot: number}> = [];
    for (let level = 0; level < 5; level++) {
      let x = -width / 2 + 0.04;
      const y = 0.06 + level * 0.42;
      while (x < width / 2 - 0.1) {
        const flat = r() < 0.35;
        const w = flat ? 0.3 : 0.05 + r() * 0.06;
        const h = flat ? 0.05 + r() * 0.04 : 0.22 + r() * 0.12;
        if (flat) {
          const stack = 1 + Math.floor(r() * 3);
          for (let k = 0; k < stack; k++) out.push({p: [x + w / 2, y + h / 2 + k * h, 0], s: [w, h, 0.28], c: boxColors[Math.floor(r() * boxColors.length)], rot: (r() - 0.5) * 0.08});
        } else out.push({p: [x + w / 2, y + h / 2, 0], s: [w, h, 0.28], c: boxColors[Math.floor(r() * boxColors.length)], rot: 0});
        x += w + 0.008;
      }
    }
    return out;
  }, [seed, width]);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({color: '#6b4428', roughness: 0.7}), []);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[0, 1, 2, 3, 4, 5].map((l) => (
        <mesh key={l} position={[0, l * 0.42 + 0.02, 0]} material={wood} receiveShadow>
          <boxGeometry args={[width, 0.035, 0.34]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * width) / 2, 1.05, 0]} material={wood}>
          <boxGeometry args={[0.04, 2.12, 0.34]} />
        </mesh>
      ))}
      {items.map((b, i) => (
        <mesh key={i} position={b.p} rotation={[0, 0, b.rot]}>
          <boxGeometry args={b.s} />
          <meshStandardMaterial color={b.c} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
};

const Chair: React.FC<{seat: number}> = ({seat}) => {
  const p = seatToWorld(seat, 0, -0.3, SEAT_DIST + 0.02);
  const yaw = [0, -Math.PI / 2, Math.PI, Math.PI / 2][seat];
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      <mesh position={[0, -0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.44, 0.035, 0.42]} />
        <meshStandardMaterial color="#7a4b2b" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.25, 0.2]} castShadow>
        <boxGeometry args={[0.42, 0.1, 0.03]} />
        <meshStandardMaterial color="#7a4b2b" roughness={0.6} />
      </mesh>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * 0.19, sz > 0 ? -0.07 : -0.27, sz * 0.18]}>
            <cylinderGeometry args={[0.018, 0.016, sz > 0 ? 0.76 : 0.4, 10]} />
            <meshStandardMaterial color="#5e3820" roughness={0.6} />
          </mesh>
        )),
      )}
    </group>
  );
};

const Mug: React.FC<{position: [number, number, number]; color: string; drink?: string}> = ({position, color, drink = '#3b2212'}) => {
  const geo = useMemo(() => new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.036, 0), new THREE.Vector2(0.04, 0.01), new THREE.Vector2(0.042, 0.09), new THREE.Vector2(0.037, 0.09), new THREE.Vector2(0.035, 0.012), new THREE.Vector2(0, 0.012)], 32), []);
  return (
    <group position={position}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.078, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.036, 24]} />
        <meshStandardMaterial color={drink} roughness={0.2} />
      </mesh>
      <mesh position={[0.046, 0.048, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.02, 0.006, 8, 20, Math.PI]} />
        <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={0.8} />
      </mesh>
    </group>
  );
};

const Frappe: React.FC<{position: [number, number, number]}> = ({position}) => (
  <group position={position}>
    <mesh position={[0, 0.07, 0]} castShadow>
      <cylinderGeometry args={[0.038, 0.03, 0.14, 24, 1, true]} />
      <meshPhysicalMaterial color="#e8d9c4" transparent opacity={0.55} roughness={0.1} transmission={0} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, 0.06, 0]}>
      <cylinderGeometry args={[0.034, 0.028, 0.12, 24]} />
      <meshStandardMaterial color="#9a6a45" roughness={0.5} />
    </mesh>
    <mesh position={[0, 0.145, 0]}>
      <sphereGeometry args={[0.038, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color="#fbf4ea" roughness={0.6} />
    </mesh>
    <mesh position={[0.012, 0.19, 0]} rotation={[0, 0, -0.2]}>
      <cylinderGeometry args={[0.004, 0.004, 0.14, 8]} />
      <meshStandardMaterial color="#e74c3c" roughness={0.5} />
    </mesh>
  </group>
);

const Plant: React.FC<{position: [number, number, number]; scale?: number}> = ({position, scale = 1}) => {
  const leaves = useMemo(() => {
    const r = seeded(Math.floor(position[0] * 100 + position[2] * 7) + 99);
    return Array.from({length: 22}, () => ({a: r() * Math.PI * 2, t: 0.3 + r() * 0.9, l: 0.25 + r() * 0.25}));
  }, [position]);
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.17, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.12, 0.34, 24]} />
        <meshStandardMaterial color="#c9b79a" roughness={0.8} />
      </mesh>
      {leaves.map((l, i) => (
        <mesh key={i} position={[Math.cos(l.a) * 0.08, 0.35 + l.l * 0.5, Math.sin(l.a) * 0.08]} rotation={[Math.sin(l.a) * l.t, l.a, Math.cos(l.a) * l.t]} scale={[0.07, l.l, 0.012]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color={i % 3 ? '#2f6b3a' : '#3f8a48'} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
};

const Window: React.FC<{position: [number, number, number]; rotationY: number}> = ({position, rotationY}) => {
  const t = useMemo(
    () =>
      canvasTex(
        512,
        640,
        (ctx, r) => {
          const g = ctx.createLinearGradient(0, 0, 0, 640);
          g.addColorStop(0, '#16233f');
          g.addColorStop(0.7, '#2a3c66');
          g.addColorStop(1, '#4a3a55');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 512, 640);
          ctx.filter = 'blur(6px)';
          for (let i = 0; i < 40; i++) {
            ctx.fillStyle = ['#ffcf7a', '#ff9f6b', '#9fd3ff', '#fff1c4'][i % 4];
            ctx.globalAlpha = 0.5 + r() * 0.5;
            ctx.beginPath();
            ctx.arc(r() * 512, 300 + r() * 300, 6 + r() * 16, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.filter = 'none';
        },
        5,
      ),
    [],
  );
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh>
        <planeGeometry args={[1.3, 1.6]} />
        <meshBasicMaterial map={t} toneMapped={false} />
      </mesh>
      {[-0.66, 0, 0.66].map((x) => (
        <mesh key={x} position={[x, 0, 0.02]}>
          <boxGeometry args={[0.05, 1.66, 0.05]} />
          <meshStandardMaterial color="#2b1d16" />
        </mesh>
      ))}
      {[-0.81, 0.81].map((y) => (
        <mesh key={y} position={[0, y, 0.02]}>
          <boxGeometry args={[1.36, 0.05, 0.05]} />
          <meshStandardMaterial color="#2b1d16" />
        </mesh>
      ))}
    </group>
  );
};

const StringLights: React.FC<{from: [number, number, number]; to: [number, number, number]; n?: number}> = ({from, to, n = 14}) => {
  const pts = useMemo(() => {
    const out: Array<[number, number, number]> = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      out.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.18, from[2] + (to[2] - from[2]) * t]);
    }
    return out;
  }, [from, to, n]);
  return (
    <>
      {pts.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.025, 10, 8]} />
          <meshBasicMaterial color={i % 2 ? '#ffd27a' : '#ffb35c'} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
};

const Poster: React.FC<{position: [number, number, number]; rotationY: number; kind: number}> = ({position, rotationY, kind}) => {
  const t = useMemo(
    () =>
      canvasTex(
        400,
        560,
        (ctx) => {
          ctx.fillStyle = ['#2c3e50', '#e9dcc4', '#7b2d26'][kind % 3];
          ctx.fillRect(0, 0, 400, 560);
          ctx.strokeStyle = ['#f1c40f', '#c0392b', '#f5e6c8'][kind % 3];
          ctx.lineWidth = 14;
          ctx.strokeRect(24, 24, 352, 512);
          // dado y meeples genéricos
          ctx.fillStyle = ['#f1c40f', '#2c3e50', '#f5e6c8'][kind % 3];
          ctx.save();
          ctx.translate(200, 250);
          ctx.rotate(0.2 + kind);
          ctx.fillRect(-90, -90, 180, 180);
          ctx.fillStyle = ['#2c3e50', '#e9dcc4', '#7b2d26'][kind % 3];
          for (const [x, y] of [[-45, -45], [45, 45], [0, 0], [45, -45], [-45, 45]].slice(0, 3 + kind)) {
            ctx.beginPath();
            ctx.arc(x, y, 16, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        },
        30 + kind,
      ),
    [kind],
  );
  return (
    <mesh position={position} rotation={[0, rotationY, 0]}>
      <planeGeometry args={[0.5, 0.7]} />
      <meshStandardMaterial map={t} roughness={0.7} />
    </mesh>
  );
};

/** Luces y niebla de la escena. */
const Lights: React.FC<{lamp: number}> = ({lamp}) => {
  const {gl, scene} = useThree();
  const spot = useMemo(() => {
    const s = new THREE.SpotLight('#ffcf96', 5, 5, 0.85, 0.8, 1.2);
    s.position.set(0.05, 1.42, 0.08);
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.bias = -0.00025;
    s.shadow.normalBias = 0.012;
    s.shadow.radius = 4;
    s.shadow.camera.near = 0.2;
    s.shadow.camera.far = 3.5;
    s.target.position.set(0, -0.2, 0);
    return s;
  }, []);
  useLayoutEffect(() => {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.95;
    scene.fog = new THREE.Fog('#2a1a14', 3.2, 8.5);
    scene.background = new THREE.Color('#24160f');
    scene.add(spot.target);
    return () => {
      scene.fog = null;
      scene.remove(spot.target);
    };
  }, [gl, scene, spot]);
  spot.intensity = 5 * lamp;
  return (
    <>
      <primitive object={spot} />
      <hemisphereLight args={['#ffe2c2', '#3a2418', 0.32]} />
      <directionalLight position={[-3, 2.4, -1.5]} intensity={0.55} color="#8fb4ff" />
      <directionalLight position={[2.5, 1.8, 2.8]} intensity={0.3} color="#ffd9b0" />
      <pointLight position={[-2.2, 1.2, -2.1]} intensity={1.6} distance={4} color="#ffb877" />
      <pointLight position={[2.2, 1.3, 2.0]} intensity={1.4} distance={4} color="#ffb877" />
      <pointLight position={[2.1, 1.1, -2.2]} intensity={1.2} distance={4} color="#ffc98f" />
    </>
  );
};

export const Cafe: React.FC<{lamp?: number; sillas?: boolean}> = ({lamp = 1, sillas = true}) => {
  const floor = useMemo(() => woodPlanks('#6b4530', 3, 8, [6, 6]), []);
  const top = useMemo(() => woodPlanks('#a66d3f', 4, 5), []);
  const brick = useMemo(() => bricks(), []);
  const W = 2.8;
  return (
    <>
      <Lights lamp={lamp} />
      {/* suelo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={floor} roughness={0.55} />
      </mesh>
      {/* paredes */}
      {[0, 1, 2, 3].map((k) => {
        const a = (k * Math.PI) / 2;
        return (
          <mesh key={k} position={[Math.sin(a) * W, 0.9, Math.cos(a) * W]} rotation={[0, a + Math.PI, 0]}>
            <planeGeometry args={[W * 2, 3.4]} />
            <meshStandardMaterial map={brick} roughness={0.9} />
          </mesh>
        );
      })}
      {/* mesa */}
      <mesh position={[0, -TABLE.thick / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TABLE.half * 2, TABLE.thick, TABLE.half * 2]} />
        <meshStandardMaterial attach="material-0" color="#7d4f2c" roughness={0.6} />
        <meshStandardMaterial attach="material-1" color="#7d4f2c" roughness={0.6} />
        <meshStandardMaterial attach="material-2" map={top} roughness={0.45} />
        <meshStandardMaterial attach="material-3" color="#5a3720" roughness={0.6} />
        <meshStandardMaterial attach="material-4" color="#7d4f2c" roughness={0.6} />
        <meshStandardMaterial attach="material-5" color="#7d4f2c" roughness={0.6} />
      </mesh>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (TABLE.half - 0.06), -0.4, sz * (TABLE.half - 0.06)]} castShadow>
            <boxGeometry args={[0.06, 0.72, 0.06]} />
            <meshStandardMaterial color="#5a3720" roughness={0.6} />
          </mesh>
        )),
      )}
      {sillas
        ? [0, 1, 2, 3].map((s) => (
            <Chair key={s} seat={s} />
          ))
        : null}
      {/* lámpara colgante */}
      <group position={[0.05, 1.58, 0.08]}>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 1.2, 6]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh>
          <coneGeometry args={[0.2, 0.16, 32, 1, true]} />
          <meshStandardMaterial color="#1f3a2f" roughness={0.4} metalness={0.3} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, -0.06, 0]}>
          <sphereGeometry args={[0.045, 16, 12]} />
          <meshBasicMaterial color="#fff1d0" toneMapped={false} />
        </mesh>
      </group>
      {/* repisas, ventana, pósters, plantas */}
      <Shelf position={[-0.6, FLOOR_Y, -W + 0.2]} rotationY={0} seed={1} width={2} />
      <Shelf position={[0.9, FLOOR_Y, W - 0.2]} rotationY={Math.PI} seed={2} width={2.2} />
      <Shelf position={[W - 0.2, FLOOR_Y, -0.8]} rotationY={-Math.PI / 2} seed={3} width={1.6} />
      <Shelf position={[-W + 0.2, FLOOR_Y, 0.9]} rotationY={Math.PI / 2} seed={4} width={1.6} />
      <Window position={[-W + 0.03, 1.0, -1.2]} rotationY={Math.PI / 2} />
      <Window position={[1.5, 1.0, -W + 0.03]} rotationY={0} />
      <Poster position={[-1.0, 1.3, W - 0.02]} rotationY={Math.PI} kind={0} />
      <Poster position={[W - 0.02, 1.25, 1.1]} rotationY={-Math.PI / 2} kind={1} />
      <Poster position={[-W + 0.02, 1.25, -0.2]} rotationY={Math.PI / 2} kind={2} />
      <Plant position={[-W + 0.4, FLOOR_Y, -W + 0.4]} scale={1.6} />
      <Plant position={[W - 0.45, FLOOR_Y, W - 0.45]} scale={1.4} />
      <Plant position={[W - 0.4, FLOOR_Y, -W + 0.5]} scale={1.2} />
      <StringLights from={[-W + 0.05, 1.9, -W + 0.05]} to={[W - 0.05, 1.9, -W + 0.05]} n={18} />
      <StringLights from={[-W + 0.05, 1.9, W - 0.05]} to={[W - 0.05, 1.9, W - 0.05]} n={18} />
      <StringLights from={[W - 0.05, 1.9, -W + 0.05]} to={[W - 0.05, 1.9, W - 0.05]} n={18} />
      <StringLights from={[-W + 0.05, 1.9, -W + 0.05]} to={[-W + 0.05, 1.9, W - 0.05]} n={18} />
      {/* bebidas en la mesa */}
      <Mug position={seatToWorld(0, -0.37, 0, 0.4)} color="#e9e4dc" />
      <Mug position={seatToWorld(1, -0.37, 0, 0.38)} color="#2f5d8a" />
      <Frappe position={seatToWorld(2, 0.37, 0, 0.38)} />
      <Mug position={seatToWorld(3, 0.37, 0, 0.4)} color="#c0563b" drink="#5a3a22" />
    </>
  );
};
