import React, {useMemo} from 'react';
import * as THREE from 'three';
import {beardGeometry, curlyBall, hairCap, headGeometry, lockGeometry, mouthShapes, noseGeometry, torsoGeometry, wrapOnFace} from './geometria';
import {clothMat, hairMat, irisMap, memoMat, plainMat, skinMat} from './materiales';
import {alignY, BODY, handBasis, HandShape, Pose, spineQuat, twoBone, v, V3} from './rig';

/**
 * Personaje adulto estilizado (proporciones naturales, superficies suaves), animable por completo
 * desde una `Pose` por fotograma: tronco, cabeza, mirada, parpadeo, cejas, boca, brazos con IK,
 * manos con dedos articulados, piernas con IK y respiración.
 */
export type PersonLook = {
  name: string;
  skin: string;
  hair: string;
  hairStyle: 'ondulado' | 'corto' | 'chongo' | 'rizos';
  iris: string;
  top: string;
  topStyle: 'sueter' | 'camisa' | 'blusa' | 'sudadera';
  accent: string;
  pants: string;
  shoes: string;
  glasses?: string;
  beard?: boolean;
  earrings?: string;
  lips: string;
  female: boolean;
};

const UP = new THREE.Vector3(0, 1, 0);
/** Escala de las manos (estilizadas, algo más pequeñas que las reales para que se lean las fichas). */
const HS = 0.86;
const tmpM = new THREE.Matrix4();

// ----------------------------------------------------------------------------- Geometrías compartidas
const G = (() => {
  let cache: Record<string, THREE.BufferGeometry> | null = null;
  return () => {
    if (cache) return cache;
    const eye = new THREE.SphereGeometry(0.0172, 32, 24);
    // casquete del iris mirando a +z con UV planas
    const iris = new THREE.SphereGeometry(0.01745, 32, 12, 0, Math.PI * 2, 0, 0.78);
    iris.rotateX(Math.PI / 2);
    const ip = iris.attributes.position as THREE.BufferAttribute;
    const uv = iris.attributes.uv as THREE.BufferAttribute;
    const span = 0.01745 * Math.sin(0.78);
    for (let i = 0; i < ip.count; i++) uv.setXY(i, ip.getX(i) / span / 2 + 0.5, ip.getY(i) / span / 2 + 0.5);
    const lidUp = new THREE.SphereGeometry(0.0186, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const lidLo = new THREE.SphereGeometry(0.0184, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const lash = new THREE.TorusGeometry(0.0187, 0.0011, 6, 28, Math.PI);
    lash.rotateX(Math.PI / 2);
    const lashF = new THREE.TorusGeometry(0.0188, 0.0017, 6, 28, Math.PI);
    lashF.rotateX(Math.PI / 2);
    // ceja: tubo curvo
    const browCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.016, -0.002, 0), new THREE.Vector3(0, 0.0025, 0.002), new THREE.Vector3(0.017, -0.001, -0.004)]);
    const brow = new THREE.TubeGeometry(browCurve, 16, 0.0026, 8, false);
    const browF = new THREE.TubeGeometry(browCurve, 16, 0.0019, 8, false);
    const nose = new THREE.SphereGeometry(0.0125, 24, 18);
    const noseBridge = new THREE.SphereGeometry(0.009, 20, 16);
    const nostril = new THREE.SphereGeometry(0.0075, 16, 12);
    const ear = new THREE.SphereGeometry(0.026, 24, 18);
    const neck = new THREE.CylinderGeometry(0.043, 0.05, 0.12, 24);
    const joint = new THREE.SphereGeometry(1, 24, 18);
    const upper = new THREE.CylinderGeometry(0.036, 0.047, BODY.upperArm, 20);
    const fore = new THREE.CylinderGeometry(0.027, 0.035, BODY.foreArm, 20);
    const thigh = new THREE.CylinderGeometry(0.056, 0.074, BODY.thigh, 20);
    const shin = new THREE.CylinderGeometry(0.042, 0.054, BODY.shin, 20);
    const palm = new THREE.SphereGeometry(1, 24, 16);
    const phal = new THREE.CapsuleGeometry(0.0078, 0.026, 4, 10);
    const phal2 = new THREE.CapsuleGeometry(0.007, 0.02, 4, 10);
    const thumb = new THREE.CapsuleGeometry(0.0092, 0.024, 4, 10);
    const shoe = new THREE.SphereGeometry(1, 24, 16);
    const pelvis = new THREE.SphereGeometry(1, 32, 24);
    const marker = new THREE.CylinderGeometry(0.0075, 0.0075, 0.12, 16);
    const markerCap = new THREE.CylinderGeometry(0.0082, 0.0082, 0.035, 16);
    const catch_ = new THREE.SphereGeometry(0.0021, 10, 8);
    cache = {eye, iris, lidUp, lidLo, lash, lashF, brow, browF, nose, noseBridge, nostril, ear, neck, joint, upper, fore, thigh, shin, palm, phal, phal2, thumb, shoe, pelvis, marker, markerCap, catch_};
    return cache;
  };
})();

const eyeWhite = () => memoMat('eyewhite', () => new THREE.MeshPhysicalMaterial({color: '#f4efe9', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08}));
const irisMat = (c: string) => memoMat(`iris-${c}`, () => new THREE.MeshPhysicalMaterial({map: irisMap(c), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05}));
const darkMat = (c: string) => memoMat(`dark-${c}`, () => new THREE.MeshStandardMaterial({color: c, roughness: 0.7}));
const catchMat = () => memoMat('catch', () => new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.9}));
const mouthMats = () =>
  memoMat('mouth', () => new THREE.MeshStandardMaterial({color: '#3a1414', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
const teethMat = () => memoMat('teeth', () => new THREE.MeshStandardMaterial({color: '#f7f3ec', roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}));
const tongueMat = () => memoMat('tongue', () => new THREE.MeshStandardMaterial({color: '#c4545a', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}));
const lipMat = (c: string) => memoMat(`lip-${c}`, () => new THREE.MeshPhysicalMaterial({color: c, roughness: 0.4, clearcoat: 0.4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}));

// ----------------------------------------------------------------------------- Cabello por estilo
const useHair = (look: PersonLook) =>
  useMemo(() => {
    const parts: Array<{geo: THREE.BufferGeometry; pos?: V3; rot?: V3}> = [];
    const st = look.hairStyle;
    if (st === 'ondulado') {
      parts.push({
        geo: hairCap({
          female: true,
          inflate: 1.075,
          bumps: 0.02,
          bumpFreq: 7,
          topLift: 0.006,
          part: 0.35,
          hairline: (a) => {
            const x = Math.abs(a);
            return x < 0.5 ? 0.058 + 0.01 * Math.cos(a * 3) : x < 1.35 ? 0.058 - (x - 0.5) * 0.06 : -0.03 - (x - 1.35) * 0.04;
          },
        }),
      });
      // mechones ondulados que caen a los lados y atrás, hasta los hombros
      const locks = 30;
      for (let i = 0; i < locks; i++) {
        const t = i / (locks - 1);
        const a = -2.1 + t * 4.2 + Math.PI; // de un lado al otro por detrás
        const ang = a > Math.PI ? a - Math.PI * 2 : a;
        const side = Math.abs(Math.abs(ang) - Math.PI) > 1.2; // mechones laterales (cerca de la cara)
        const r = 0.098;
        const sx = Math.sin(ang) * r * 0.95;
        const sz = Math.cos(ang) * r * 0.98;
        const pts: THREE.Vector3[] = [];
        const len = side ? 0.25 : 0.3;
        for (let k = 0; k <= 6; k++) {
          const u = k / 6;
          const out = 1 + 0.1 * Math.sin(u * Math.PI * 0.9) + (side ? 0.06 : 0.1) * u;
          const wave = Math.sin(u * 7 + i * 1.3) * 0.012 * u;
          pts.push(new THREE.Vector3(sx * out + Math.cos(ang) * wave, 0.05 - u * len, sz * out - Math.sin(ang) * wave - (side ? 0.0 : 0.02 * u)));
        }
        parts.push({geo: lockGeometry(pts, side ? 0.026 : 0.034, 0.012)});
      }
      // flequillo de lado que enmarca la cara
      const fr = [
        [new THREE.Vector3(0.03, 0.108, 0.06), new THREE.Vector3(-0.02, 0.09, 0.098), new THREE.Vector3(-0.062, 0.05, 0.083), new THREE.Vector3(-0.083, -0.01, 0.055), new THREE.Vector3(-0.09, -0.08, 0.045)],
        [new THREE.Vector3(0.04, 0.105, 0.05), new THREE.Vector3(0.07, 0.07, 0.072), new THREE.Vector3(0.086, 0.01, 0.055), new THREE.Vector3(0.092, -0.07, 0.04)],
      ];
      parts.push({geo: lockGeometry(fr[0], 0.022, 0.009)});
      parts.push({geo: lockGeometry(fr[1], 0.02, 0.009)});
      parts.push({geo: curlyBall(0.075, 0.12, 5, 3, 1.15, 1.1, 0.55), pos: [0, -0.1, -0.075]});
    } else if (st === 'corto') {
      parts.push({
        geo: hairCap({
          female: false,
          inflate: 1.05,
          bumps: 0.035,
          bumpFreq: 11,
          topLift: 0.012,
          hairline: (a) => {
            const x = Math.abs(a);
            return x < 0.55 ? 0.066 : x < 1.3 ? 0.066 - (x - 0.55) * 0.085 : -0.004 - (x - 1.3) * 0.032;
          },
        }),
      });
      parts.push({geo: curlyBall(0.05, 0.25, 6, 1, 1.25, 0.55, 0.95), pos: [0.004, 0.096, 0.03], rot: [0.35, 0, -0.08]});
    } else if (st === 'chongo') {
      parts.push({
        geo: hairCap({
          female: true,
          inflate: 1.06,
          bumps: 0.016,
          bumpFreq: 9,
          backDrop: 0.004,
          hairline: (a) => {
            const x = Math.abs(a);
            return x < 0.6 ? 0.062 : x < 1.4 ? 0.062 - (x - 0.6) * 0.07 : 0.006 - (x - 1.4) * 0.03;
          },
        }),
      });
      parts.push({geo: curlyBall(0.05, 0.38, 7, 2), pos: [0, 0.112, -0.05]});
      // rizos sueltos junto a las sienes
      for (const s of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 24; k++) {
          const u = k / 24;
          pts.push(new THREE.Vector3(s * (0.084 + 0.004 * Math.cos(u * 18)), 0.03 - u * 0.085, 0.045 + 0.004 * Math.sin(u * 18)));
        }
        parts.push({geo: lockGeometry(pts, 0.006, 0.0035, 48, 8)});
      }
    } else {
      parts.push({
        geo: hairCap({
          female: false,
          inflate: 1.13,
          bumps: 0.09,
          bumpFreq: 16,
          topLift: 0.016,
          hairline: (a) => {
            const x = Math.abs(a);
            return x < 0.6 ? 0.06 : x < 1.35 ? 0.06 - (x - 0.6) * 0.07 : 0.0 - (x - 1.35) * 0.03;
          },
        }),
      });
    }
    return parts;
  }, [look.hairStyle]);

// ----------------------------------------------------------------------------- Mano
const Finger: React.FC<{base: THREE.Vector3; m: THREE.Matrix4; curl: number; splay: number; len: number; mat: THREE.Material}> = ({base, m, curl, splay, len, mat}) => {
  const g = G();
  // Falanges en el marco de la mano: +y dedos, −z palma.
  const a1 = curl * 1.25;
  const a2 = curl * 1.45;
  const d1 = new THREE.Vector3(Math.sin(splay), Math.cos(splay) * Math.cos(a1), -Math.sin(a1)).normalize();
  const j1 = base.clone().addScaledVector(d1, 0.034 * len);
  const d2 = new THREE.Vector3(Math.sin(splay) * 0.8, Math.cos(a1 + a2), -Math.sin(a1 + a2)).normalize();
  const tip = j1.clone().addScaledVector(d2, 0.028 * len);
  const seg = (a: THREE.Vector3, b: THREE.Vector3, geo: THREE.BufferGeometry, key: string) => {
    const o = new THREE.Object3D();
    alignY(o, a.clone().applyMatrix4(m), b.clone().applyMatrix4(m));
    return <mesh key={key} geometry={geo} material={mat} position={o.position} quaternion={o.quaternion} scale={[HS, len * HS, HS]} castShadow />;
  };
  return (
    <>
      {seg(base, j1, g.phal, 'a')}
      {seg(j1, tip, g.phal2, 'b')}
    </>
  );
};

export const Hand: React.FC<{wrist: THREE.Vector3; basis: THREE.Matrix4; shape: HandShape; thumbSign: number; skin: string; marker?: boolean}> = ({wrist, basis, shape, thumbSign, skin, marker}) => {
  const g = G();
  const mat = skinMat(skin);
  const m = basis.clone().scale(new THREE.Vector3(HS, HS, HS)).setPosition(wrist);
  const q = new THREE.Quaternion().setFromRotationMatrix(basis);
  const {curl, pinch, point, spread} = shape;
  const fingers = [0, 1, 2, 3].map((i) => {
    const x = thumbSign * (0.024 - i * 0.016);
    const isIndex = i === 0;
    let c = curl;
    if (isIndex) c = c * (1 - point) * (1 - pinch * 0.55) + pinch * 0.42;
    else c = Math.max(c, pinch * 0.75 + point * 0.95);
    const len = i === 0 ? 0.95 : i === 1 ? 1.02 : i === 2 ? 0.96 : 0.8;
    const splay = thumbSign * (0.12 - i * 0.08) * (0.4 + spread * 1.6);
    return <Finger key={i} base={new THREE.Vector3(x, 0.072, -0.003)} m={m} curl={c} splay={splay} len={len} mat={mat} />;
  });
  // pulgar: se cierra hacia el índice al hacer pinza
  const tb = new THREE.Vector3(thumbSign * 0.03, 0.022, -0.012);
  const tAng = 0.6 + pinch * 0.35 + curl * 0.4 - spread * 0.35;
  const td = new THREE.Vector3(thumbSign * Math.cos(tAng) * 0.8, Math.sin(tAng) * 0.9 + 0.3, -0.35 - pinch * 0.4).normalize();
  const tj = tb.clone().addScaledVector(td, 0.03);
  const td2 = td.clone().add(new THREE.Vector3(-thumbSign * 0.4 * (pinch + curl * 0.5), 0.2, -0.2)).normalize();
  const tt = tj.clone().addScaledVector(td2, 0.026);
  const seg = (a: THREE.Vector3, b: THREE.Vector3, key: string) => {
    const o = new THREE.Object3D();
    alignY(o, a.clone().applyMatrix4(m), b.clone().applyMatrix4(m));
    return <mesh key={key} geometry={g.thumb} material={mat} position={o.position} quaternion={o.quaternion} scale={HS} castShadow />;
  };
  const palmC = new THREE.Vector3(0, 0.038, -0.002).applyMatrix4(m);
  return (
    <group>
      <mesh geometry={g.palm} material={mat} position={palmC} quaternion={q} scale={[0.037 * HS, 0.046 * HS, 0.0145 * HS]} castShadow />
      {fingers}
      {seg(tb, tj, 't1')}
      {seg(tj, tt, 't2')}
      {marker ? (
        <group position={new THREE.Vector3(thumbSign * 0.006, 0.075, -0.026).applyMatrix4(m)} quaternion={q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9, 0, 0)))}>
          <mesh geometry={g.marker} material={plainMat('#f4f4f2', 0.35)} castShadow />
          <mesh geometry={g.markerCap} material={plainMat('#1b1b1f', 0.4)} position={[0, -0.06, 0]} />
        </group>
      ) : null}
    </group>
  );
};

// ----------------------------------------------------------------------------- Cabeza
const Head: React.FC<{look: PersonLook; pose: Pose; eyeTargetLocal: THREE.Vector3}> = ({look, pose, eyeTargetLocal}) => {
  const g = G();
  const headGeo = useMemo(() => headGeometry(look.skin, look.female), [look.skin, look.female]);
  const beard = useMemo(() => (look.beard ? beardGeometry(look.female) : null), [look.beard, look.female]);
  const noseGeo = useMemo(() => noseGeometry(look.female), [look.female]);
  const hair = useHair(look);
  const skinV = skinMat(look.skin, true);
  const skin = skinMat(look.skin);
  const hm = hairMat(look.hair);
  const e = pose.expr;
  const browMat = darkMat(new THREE.Color(look.hair).multiplyScalar(0.8).getStyle());

  // ----- ojos
  const eyes = [1, -1].map((s) => {
    const center = new THREE.Vector3(s * 0.0355, 0.004, 0.0705);
    const d = eyeTargetLocal.clone().sub(center).normalize();
    const yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(d.x, d.z)));
    const pitch = Math.max(-0.4, Math.min(0.35, Math.atan2(-d.y, Math.hypot(d.x, d.z))));
    const open = Math.max(0, 1 - pose.blink);
    const upOpen = (0.5 + 0.22 * e.wide + 0.12 * e.browUp - 0.32 * e.squint - 0.18 * Math.max(0, e.frown)) * open + (-0.42) * (1 - open);
    const upAng = -Math.max(-0.42, Math.min(0.9, upOpen + pitch * 0.4));
    const loAng = 0.82 - 0.38 * e.squint - 0.3 * Math.max(0, e.smile) + 0.12 * e.wide + (1 - open) * -0.35 - pitch * 0.15;
    return (
      <group key={s} position={center}>
        <group rotation={[pitch, yaw, 0]}>
          <mesh geometry={g.eye} material={eyeWhite()} />
          <mesh geometry={g.iris} material={irisMat(look.iris)} />
        </group>
        <mesh geometry={g.catch_} material={catchMat()} position={[0.005 - s * 0.001, 0.006, 0.0168]} />
        <group rotation={[upAng, 0, s * 0.06]}>
          <mesh geometry={g.lidUp} material={skin} />
          <mesh geometry={look.female ? g.lashF : g.lash} material={darkMat('#1a1210')} />
        </group>
        <group rotation={[loAng, 0, -s * 0.05]}>
          <mesh geometry={g.lidLo} material={skin} />
        </group>
      </group>
    );
  });

  // ----- cejas
  const brows = [1, -1].map((s) => {
    const inner = 0.004 * e.browUp + 0.007 * e.worry - 0.006 * e.frown;
    const outer = 0.007 * e.browUp - 0.002 * e.worry + 0.0015 * e.frown + (e.smirk * s > 0 ? 0.004 * Math.abs(e.smirk) : 0);
    const y = 0.034 + (inner + outer) / 2 + (look.female ? 0.002 : 0);
    const rotZ = s * (Math.atan2(outer - inner, 0.034) + (look.female ? 0.04 : 0));
    return <mesh key={s} geometry={look.female ? g.browF : g.brow} material={browMat} position={[s * 0.035 - s * 0.002 * e.frown, y, 0.0905]} rotation={[-0.2, s * 0.18, rotZ]} scale={[s, 1, 1]} />;
  });

  // ----- boca (se reconstruye cada fotograma)
  const mouth = useMemo(() => {
    const ms = mouthShapes(e.smile, e.open, e.oh, e.smirk, look.female);
    const mk = (s: THREE.Shape | null, lift: number) => (s ? wrapOnFace(new THREE.ShapeGeometry(s, 3).translate(0, -0.053, 0), look.female, lift) : null);
    return {opening: mk(ms.opening, 0.0012), lips: mk(ms.lips, 0.0006), teeth: mk(ms.teeth, 0.0016), tongue: mk(ms.tongue, 0.0015)};
  }, [e.smile, e.open, e.oh, e.smirk, look.female]);

  return (
    <group>
      <mesh geometry={headGeo} material={skinV} castShadow receiveShadow />
      {/* nariz */}
      <mesh geometry={noseGeo} material={skin} position={[0, -0.0115, 0.0865]} rotation={[0.08, 0, 0]} castShadow />
      {[1, -1].map((s) => (
        <mesh key={s} geometry={g.nostril} material={darkMat('#5a2a22')} position={[s * 0.0058, -0.0345, 0.0915]} scale={[0.32, 0.16, 0.25]} />
      ))}
      {/* orejas */}
      {[1, -1].map((s) => (
        <mesh key={s} geometry={g.ear} material={skin} position={[s * 0.084, -0.008, -0.004]} rotation={[0, s * 0.35, 0]} scale={[0.35, 1, 0.62]} castShadow />
      ))}
      {eyes}
      {brows}
      {mouth.lips ? <mesh geometry={mouth.lips} material={lipMat(look.lips)} /> : null}
      {mouth.opening ? <mesh geometry={mouth.opening} material={mouthMats()} /> : null}
      {mouth.teeth ? <mesh geometry={mouth.teeth} material={teethMat()} /> : null}
      {mouth.tongue ? <mesh geometry={mouth.tongue} material={tongueMat()} /> : null}
      {beard ? <mesh geometry={beard} material={hairMat(new THREE.Color(look.hair).lerp(new THREE.Color(look.skin), 0.18).getStyle())} castShadow /> : null}
      {look.beard
        ? [1, -1].map((s) => <mesh key={s} geometry={g.brow} material={hm} position={[s * 0.0125, -0.0405, 0.0925]} rotation={[0, s * 0.2, s * -0.32]} scale={[s * 0.8, 1.25, 1.2]} />)
        : null}
      {hair.map((h, i) => (
        <mesh key={i} geometry={h.geo} material={hm} position={h.pos ?? [0, 0, 0]} rotation={h.rot ?? [0, 0, 0]} castShadow receiveShadow />
      ))}
      {look.glasses ? <Glasses color={look.glasses} /> : null}
      {look.earrings
        ? [1, -1].map((s) => (
            <mesh key={s} position={[s * 0.086, -0.038, 0.002]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.009, 0.0016, 8, 24]} />
              <meshStandardMaterial color={look.earrings} metalness={0.9} roughness={0.25} />
            </mesh>
          ))
        : null}
    </group>
  );
};

const Glasses: React.FC<{color: string}> = ({color}) => {
  const geo = useMemo(() => {
    const rim = (cx: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const x = Math.cos(a);
        const y = Math.sin(a);
        const k = 1 / Math.pow(Math.pow(Math.abs(x), 3) + Math.pow(Math.abs(y), 3), 1 / 3);
        pts.push(new THREE.Vector3(cx + x * k * 0.0205, 0.004 + y * k * 0.0155, 0.103 - Math.abs(cx + x * 0.02) * 0.12));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 60, 0.0018, 6, true);
    };
    const bridge = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.0145, 0.009, 0.1015), new THREE.Vector3(0, 0.012, 0.104), new THREE.Vector3(0.0145, 0.009, 0.1015)]), 10, 0.0015, 6, false);
    const temple = (s: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.057, 0.01, 0.094), new THREE.Vector3(s * 0.083, 0.01, 0.06), new THREE.Vector3(s * 0.088, 0.004, -0.01), new THREE.Vector3(s * 0.08, -0.012, -0.03)]), 16, 0.0016, 6, false);
    return [rim(0.036), rim(-0.036), bridge, temple(1), temple(-1)];
  }, []);
  const mat = plainMat(color, 0.35, 0.2);
  return (
    <group>
      {geo.map((g, i) => (
        <mesh key={i} geometry={g} material={mat} castShadow />
      ))}
      {[1, -1].map((s) => (
        <mesh key={s} position={[s * 0.036, 0.004, 0.099]} rotation={[0, s * 0.12, 0]}>
          <planeGeometry args={[0.04, 0.03]} />
          <meshPhysicalMaterial color="#cfe6ff" transparent opacity={0.08} roughness={0.05} clearcoat={1} />
        </mesh>
      ))}
    </group>
  );
};

// ----------------------------------------------------------------------------- Cuerpo
const TORSO: Record<PersonLook['topStyle'], Array<[number, number]>> = {
  sueter: [[-0.02, 0.0], [-0.01, 0.15], [0.06, 0.15], [0.14, 0.142], [0.25, 0.158], [0.33, 0.168], [0.385, 0.165], [0.42, 0.135], [0.445, 0.085], [0.455, 0.0]],
  camisa: [[-0.02, 0.0], [-0.01, 0.152], [0.06, 0.152], [0.14, 0.148], [0.25, 0.165], [0.33, 0.178], [0.385, 0.175], [0.42, 0.142], [0.445, 0.085], [0.455, 0.0]],
  blusa: [[-0.02, 0.0], [-0.01, 0.152], [0.06, 0.15], [0.14, 0.132], [0.24, 0.15], [0.32, 0.158], [0.38, 0.155], [0.415, 0.13], [0.44, 0.08], [0.45, 0.0]],
  sudadera: [[-0.02, 0.0], [-0.01, 0.16], [0.06, 0.162], [0.14, 0.158], [0.25, 0.172], [0.33, 0.182], [0.385, 0.178], [0.42, 0.146], [0.445, 0.09], [0.455, 0.0]],
};

const topMaterial = (look: PersonLook) =>
  look.topStyle === 'sueter' ? clothMat(look.top, 'knit') : look.topStyle === 'camisa' ? clothMat(look.top, 'twill') : look.topStyle === 'blusa' ? clothMat(look.top, 'dots', look.accent) : clothMat(look.top, 'cotton');

export const Person: React.FC<{look: PersonLook; pose: Pose}> = ({look, pose}) => {
  const g = G();
  const torsoGeo = useMemo(() => torsoGeometry(TORSO[look.topStyle], look.female ? 0.64 : 0.66), [look.topStyle, look.female]);
  const top = topMaterial(look);
  const pants = clothMat(look.pants, 'twill');
  const skin = skinMat(look.skin);
  const shoe = plainMat(look.shoes, 0.55);

  // ---- marco local del cuerpo
  const rootPos = v(pose.pos);
  const rootQ = new THREE.Quaternion().setFromAxisAngle(UP, pose.yaw);
  const inv = rootQ.clone().invert();
  const toLocal = (p: V3) => v(p).sub(rootPos).applyQuaternion(inv);
  const dirLocal = (p: V3) => v(p).applyQuaternion(inv);

  const breath = Math.sin(pose.breath);
  const qs = spineQuat(pose.lean, pose.twist, pose.side);
  const chestScale = 1 + 0.012 * breath;
  const S = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(qs);
  const shoulderY = 0.385 + 0.004 * breath;
  const shL = S(BODY.shoulderW, shoulderY, -0.012);
  const shR = S(-BODY.shoulderW, shoulderY, -0.012);
  const neckBase = S(0, 0.445, -0.008);

  // ---- cabeza: mira al objetivo con límites anatómicos
  const lookL = toLocal(pose.look);
  const neckPivot = neckBase.clone().add(S(0, 0.02, 0));
  const ld = lookL.clone().sub(neckPivot.clone().add(new THREE.Vector3(0, 0.1, 0)));
  const spineYaw = pose.twist;
  let hy = Math.atan2(ld.x, ld.z);
  hy = spineYaw + Math.max(-1.05, Math.min(1.05, hy - spineYaw));
  const hp = Math.max(-0.5, Math.min(0.75, Math.atan2(-ld.y, Math.hypot(ld.x, ld.z))));
  const qHead = new THREE.Quaternion().setFromEuler(new THREE.Euler(hp + pose.nod, hy + pose.shake, pose.tilt + pose.side * 0.5, 'YXZ'));
  const headC = neckPivot.clone().add(new THREE.Vector3(0, 0.1, 0.016).applyQuaternion(qHead));
  const eyeTarget = toLocal(pose.eyes ?? pose.look).sub(headC).applyQuaternion(qHead.clone().invert());

  // ---- brazos
  const arm = (side: 1 | -1) => {
    const ap = side === 1 ? pose.armL : pose.armR;
    const shoulder = side === 1 ? shL : shR;
    const target = toLocal(ap.target);
    const dir = ap.dir ? dirLocal(ap.dir).normalize() : target.clone().sub(shoulder).setY(0).normalize().add(new THREE.Vector3(0, -0.35, 0)).normalize();
    const back = ap.back ? dirLocal(ap.back).normalize() : new THREE.Vector3(side * 0.25, 1, 0).normalize();
    const basis = handBasis(dir, back);
    const fwd = new THREE.Vector3().setFromMatrixColumn(basis, 1);
    const zb = new THREE.Vector3().setFromMatrixColumn(basis, 2);
    const wristT = target.clone().addScaledVector(fwd, -BODY.pinchFwd * 0.92).addScaledVector(zb, BODY.pinchDown);
    const pole = new THREE.Vector3(side * 0.9, -0.7, -0.45);
    const {mid: elbow, end: wrist} = twoBone(shoulder, wristT, BODY.upperArm, BODY.foreArm, pole);
    return {shoulder, elbow, wrist, basis, ap, side};
  };
  const arms = [arm(1), arm(-1)];

  // ---- piernas
  const leg = (side: 1 | -1) => {
    const hip = S(side * BODY.hipW, -0.01, 0.02);
    const foot = toLocal(side === 1 ? pose.footL : pose.footR);
    const {mid: knee, end: ankle} = twoBone(hip, foot.clone().add(new THREE.Vector3(0, 0.07, 0)), BODY.thigh, BODY.shin, new THREE.Vector3(side * 0.12, 0.6, 1));
    return {hip, knee, ankle, side};
  };
  const legs = [leg(1), leg(-1)];

  const bone = (a: THREE.Vector3, b: THREE.Vector3, geo: THREE.BufferGeometry, mat: THREE.Material, key: string) => {
    const o = new THREE.Object3D();
    alignY(o, b, a); // cilindros: radio mayor (abajo) en el extremo proximal
    return <mesh key={key} geometry={geo} material={mat} position={o.position} quaternion={o.quaternion} castShadow receiveShadow />;
  };
  const ball = (p: THREE.Vector3, r: number, mat: THREE.Material, key: string, s: V3 = [1, 1, 1]) => (
    <mesh key={key} geometry={g.joint} material={mat} position={p} scale={[r * s[0], r * s[1], r * s[2]]} castShadow receiveShadow />
  );

  const isHoodie = look.topStyle === 'sudadera';
  return (
    <group position={rootPos} quaternion={rootQ}>
      {/* pelvis y tronco */}
      <mesh geometry={g.pelvis} material={pants} position={S(0, 0.0, 0.0)} quaternion={qs} scale={[0.165, 0.11, 0.12]} castShadow receiveShadow />
      <group quaternion={qs}>
        <mesh geometry={torsoGeo} material={top} scale={[chestScale, 1, chestScale]} castShadow receiveShadow />
        {look.topStyle === 'camisa' ? (
          <>
            {/* camiseta blanca por dentro y cuello de la camisa */}
            <mesh position={[0, 0.39, 0.088]} rotation={[0.25, 0, 0]}>
              <cylinderGeometry args={[0.058, 0.064, 0.05, 24, 1, true, -0.55, 1.1]} />
              <meshStandardMaterial color={look.accent} roughness={0.8} side={THREE.DoubleSide} />
            </mesh>
            {[1, -1].map((s) => (
              <mesh key={s} position={[s * 0.052, 0.432, 0.035]} rotation={[0.6, s * 0.5, s * 0.5]}>
                <boxGeometry args={[0.06, 0.004, 0.05]} />
                <meshStandardMaterial color={look.top} roughness={0.8} />
              </mesh>
            ))}
            {[0.3, 0.22, 0.14].map((y) => (
              <mesh key={y} position={[0.012, y, 0.108 - Math.abs(y - 0.25) * 0.05]}>
                <sphereGeometry args={[0.0045, 10, 8]} />
                <meshStandardMaterial color="#e8dcc8" roughness={0.4} />
              </mesh>
            ))}
          </>
        ) : null}
        {look.topStyle === 'sueter' ? (
          <mesh position={[0, 0.438, 0.0]} rotation={[Math.PI / 2 - 0.12, 0, 0]} scale={[1, 0.75, 1]}>
            <torusGeometry args={[0.07, 0.014, 10, 32]} />
            <primitive object={top} attach="material" />
          </mesh>
        ) : null}
        {look.topStyle === 'blusa' ? (
          <>
            <mesh position={[0, 0.405, 0.075]} rotation={[0.2, 0, 0]}>
              <torusGeometry args={[0.05, 0.0013, 6, 32, Math.PI]} />
              <meshStandardMaterial color="#e8c25a" metalness={0.9} roughness={0.25} />
            </mesh>
          </>
        ) : null}
        {isHoodie ? (
          <>
            <mesh position={[0, 0.43, -0.04]} rotation={[Math.PI / 2 + 0.35, 0, 0]} scale={[1.15, 1, 0.8]}>
              <torusGeometry args={[0.075, 0.032, 14, 36]} />
              <primitive object={top} attach="material" />
            </mesh>
            {[1, -1].map((s) => (
              <mesh key={s} position={[s * 0.025, 0.33, 0.112]} rotation={[0.12, 0, 0]}>
                <cylinderGeometry args={[0.0028, 0.0028, 0.12, 8]} />
                <meshStandardMaterial color={look.accent} roughness={0.7} />
              </mesh>
            ))}
            <mesh position={[0, 0.1, 0.098]} rotation={[-0.05, 0, 0]} scale={[1, 0.62, 0.2]}>
              <sphereGeometry args={[0.1, 24, 16]} />
              <primitive object={top} attach="material" />
            </mesh>
          </>
        ) : null}
      </group>
      {/* cuello */}
      {bone(neckBase, headC.clone().add(new THREE.Vector3(0, -0.07, -0.015).applyQuaternion(qHead)), g.neck, skin, 'neck')}
      {/* cabeza */}
      <group position={headC} quaternion={qHead}>
        <Head look={look} pose={pose} eyeTargetLocal={eyeTarget} />
      </group>
      {/* brazos */}
      {arms.map((a) => (
        <group key={a.side}>
          {ball(a.shoulder, 0.054, top, 's')}
          {bone(a.shoulder, a.elbow, g.upper, top, 'u')}
          {ball(a.elbow, 0.038, top, 'e')}
          {bone(a.elbow, a.wrist, g.fore, top, 'f')}
          {ball(a.wrist.clone().lerp(a.elbow, 0.06), 0.031, top, 'cuff', [1, 0.7, 1])}
          <Hand wrist={a.wrist} basis={a.basis} shape={a.ap.hand} thumbSign={a.side === 1 ? 1 : -1} skin={look.skin} marker={a.ap.marker} />
        </group>
      ))}
      {/* piernas */}
      {legs.map((l) => (
        <group key={l.side}>
          {ball(l.hip, 0.074, pants, 'h')}
          {bone(l.hip, l.knee, g.thigh, pants, 't')}
          {ball(l.knee, 0.057, pants, 'k')}
          {bone(l.knee, l.ankle, g.shin, pants, 's')}
          <mesh geometry={g.shoe} material={shoe} position={l.ankle.clone().add(new THREE.Vector3(0, -0.045, 0.045))} scale={[0.05, 0.04, 0.12]} castShadow />
        </group>
      ))}
    </group>
  );
};

/** Matriz mundo de la cabeza (para encuadres de cámara en primer plano). */
export const headWorld = (pose: Pose) => {
  const q = new THREE.Quaternion().setFromAxisAngle(UP, pose.yaw);
  const qs = spineQuat(pose.lean, pose.twist, pose.side);
  const nb = new THREE.Vector3(0, 0.48, -0.008).applyQuaternion(qs).add(new THREE.Vector3(0, 0.108, 0.012));
  return nb.applyQuaternion(q).add(v(pose.pos));
};
void tmpM;
