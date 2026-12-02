import React from 'react';
import {AbsoluteFill} from 'remotion';
import * as THREE from 'three';
import {UI_FONT} from '../../explainer/fonts';
import {BRAND_FONT} from '../../lib/fonts';
import {StrategoLogo} from '../../promo/overlays';
import {Cam, Choreo, Fx} from './choreo';
import {COLORS, PALETTE, colorOf, dotsOf} from './data';
import {Timeline, TimedClip} from './timeline';

/**
 * Capa 2D: subtítulos dinámicos, títulos de las pistas, etiquetas pegadas a objetos 3D,
 * burbujas de respuesta, flechas explicativas, confeti y tarjeta final.
 * Zonas seguras de TikTok/Reels: nada importante por encima de y≈180 ni por debajo de y≈1540,
 * ni en la franja derecha (x > 930) donde están los botones.
 */
const SANS = `"${UI_FONT}", Arial, sans-serif`;
const FUN = `"${BRAND_FONT}", "Arial Black", sans-serif`;
const W = 1080;
const H = 1920;
const SAFE_CX = 500;
const YEL = '#ffd84a';
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t: number, a: number, b: number) => clamp((t - a) / Math.max(1e-4, b - a));
const backOut = (x: number) => {
  const c1 = 1.9;
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const springy = (x: number) => (x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(x * 12));

// ---------------------------------------------------------------------------- proyección 3D → pantalla
const camObj = new THREE.PerspectiveCamera();
const project = (cam: Cam, p: [number, number, number]) => {
  camObj.position.set(...cam.pos);
  camObj.fov = cam.fov;
  camObj.aspect = W / H;
  camObj.near = 0.02;
  camObj.far = 40;
  camObj.up.set(0, 1, 0);
  camObj.lookAt(...cam.target);
  camObj.updateProjectionMatrix();
  camObj.updateMatrixWorld(true);
  const v = new THREE.Vector3(...p).project(camObj);
  return {x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, ok: v.z < 1 && v.z > -1};
};

// ---------------------------------------------------------------------------- subtítulos
const norm = (w: string) =>
  w
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ]/g, '');

const wordsOf = (c: TimedClip) => {
  const words = c.texto.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.6 + (/[,.:;!?…]$/.test(w) ? 2.5 : 0));
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  return words.map((w, i) => {
    const t = c.start + (acc / total) * (c.end - c.start);
    acc += weights[i];
    return {w, t};
  });
};

/** Divide el texto en bloques de máximo 2 líneas (~18 caracteres por línea). */
const blocks = (words: Array<{w: string; t: number}>) => {
  const out: Array<Array<Array<{w: string; t: number; i: number}>>> = [];
  let block: Array<Array<{w: string; t: number; i: number}>> = [[]];
  let lineLen = 0;
  words.forEach((wd, i) => {
    const len = wd.w.length;
    const line = block[block.length - 1];
    if (line.length && lineLen + len > 18) {
      if (block.length === 2) {
        out.push(block);
        block = [[]];
      } else block.push([]);
      lineLen = 0;
    }
    block[block.length - 1].push({...wd, i});
    lineLen += len + 1;
    if (/[.?!…]$/.test(wd.w) && i < words.length - 1) {
      out.push(block);
      block = [[]];
      lineLen = 0;
    }
  });
  if (block[0].length) out.push(block);
  return out;
};

const Subtitles: React.FC<{tl: Timeline; t: number; hide: boolean}> = ({tl, t, hide}) => {
  const clip = tl.clips.find((c) => t >= c.start - 0.05 && t < c.end + Math.min(0.6, c.pausa + 0.5)) ?? null;
  if (!clip || hide) return null;
  const words = wordsOf(clip);
  const keys = new Set(clip.claves.map(norm));
  const bl = blocks(words);
  let cur = 0;
  words.forEach((w, i) => {
    if (t >= w.t - 0.02) cur = i;
  });
  const block = bl.find((b) => b.some((l) => l.some((w) => w.i === cur))) ?? bl[0];
  const fade = 1 - prog(t, clip.end + 0.3, clip.end + 0.55);
  return (
    <div style={{position: 'absolute', left: 70, width: 860, top: 1300, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: fade}}>
      {block.map((line, li) => (
        <div key={li} style={{display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'nowrap'}}>
          {line.map((w) => {
            const appear = prog(t, w.t - 0.06, w.t + 0.1);
            const isKey = keys.has(norm(w.w));
            const active = t >= w.t && (w.i === words.length - 1 || t < words[w.i + 1].t);
            const sc = 0.6 + 0.4 * backOut(appear) + (isKey && active ? 0.08 : 0);
            return (
              <span
                key={w.i}
                style={{
                  fontFamily: SANS,
                  fontWeight: 900,
                  fontSize: 72,
                  lineHeight: 1.05,
                  letterSpacing: -1,
                  color: isKey ? YEL : '#ffffff',
                  opacity: appear,
                  transform: `translateY(${(1 - appear) * 26}px) scale(${sc}) rotate(${isKey && active ? -2 : 0}deg)`,
                  display: 'inline-block',
                  WebkitTextStroke: '10px #1b0b1e',
                  paintOrder: 'stroke fill',
                  textShadow: '0 8px 0 rgba(27,11,30,0.85), 0 14px 26px rgba(0,0,0,0.45)',
                }}
              >
                {w.w}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};


const Check: React.FC<{size: number; color?: string}> = ({size, color = '#fff'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#1b0b1e" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4 12.5l5 5L20 6.5" fill="none" stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Cross: React.FC<{size: number; color?: string}> = ({size, color = '#fff'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#1b0b1e" strokeWidth={6} strokeLinecap="round" />
    <path d="M6 6l12 12M18 6L6 18" fill="none" stroke={color} strokeWidth={3.2} strokeLinecap="round" />
  </svg>
);
const IconPeople = () => (
  <svg width={64} height={52} viewBox="0 0 32 26">
    <circle cx="11" cy="7" r="5" fill="#1b0b1e" />
    <circle cx="22" cy="8" r="4.2" fill="#1b0b1e" />
    <path d="M1 25c0-6 4.5-10 10-10s10 4 10 10z" fill="#1b0b1e" />
    <path d="M18 25c0-5 2-8.5 5-8.5 4 0 8 3 8 8.5z" fill="#1b0b1e" />
  </svg>
);
const IconClock = () => (
  <svg width={56} height={56} viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" fill="none" stroke="#1b0b1e" strokeWidth={3} />
    <path d="M12 6v6l4 3" fill="none" stroke="#1b0b1e" strokeWidth={3} strokeLinecap="round" />
  </svg>
);
const IconAge = () => (
  <svg width={56} height={56} viewBox="0 0 24 24">
    <path d="M4 21h16v-8H4z" fill="#1b0b1e" />
    <path d="M7 13V9M12 13V8M17 13V9" stroke="#1b0b1e" strokeWidth={2.4} />
    <path d="M7 6.5c-1-1 0-2.5 0-2.5s1 1.5 0 2.5zM12 5.5c-1-1 0-2.5 0-2.5s1 1.5 0 2.5zM17 6.5c-1-1 0-2.5 0-2.5s1 1.5 0 2.5z" fill="#ff6a3d" />
  </svg>
);
const IconFlame = () => (
  <svg width={46} height={46} viewBox="0 0 24 24">
    <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 3s1-4 0-7z" fill="#ffd84a" stroke="#1b0b1e" strokeWidth={1.6} />
  </svg>
);

// ---------------------------------------------------------------------------- elementos
const Pill: React.FC<{x: number; y: number; text: string; color?: string; k: number; size?: number}> = ({x, y, text, color = '#ffffff', k, size = 40}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      transform: `translate(-50%, -50%) scale(${backOut(k)})`,
      opacity: clamp(k * 3),
      fontFamily: SANS,
      fontWeight: 900,
      fontSize: size,
      color: '#1b0b1e',
      background: color,
      padding: '10px 26px 12px',
      borderRadius: 999,
      boxShadow: '0 10px 0 rgba(27,11,30,0.55), 0 18px 40px rgba(0,0,0,0.35)',
      whiteSpace: 'nowrap',
      border: '5px solid #1b0b1e',
    }}
  >
    {text}
  </div>
);

const TileIcon: React.FC<{n?: number; color: string; size: number; label?: string}> = ({n, color, size, label}) => (
  <div style={{width: size, height: size * 1.18, background: color, borderRadius: `${size * 0.36}px ${size * 0.36}px ${size * 0.1}px ${size * 0.1}px`, border: '5px solid #1b0b1e', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 0 rgba(27,11,30,0.5)'}}>
    {n !== undefined ? (
      <>
        <div style={{fontFamily: FUN, fontSize: size * 0.56, color: '#fbf1df', WebkitTextStroke: `${size * 0.06}px #3a0f3d`, paintOrder: 'stroke fill', lineHeight: 1}}>{n}</div>
        <div style={{display: 'flex', gap: size * 0.06, marginTop: size * 0.04}}>
          {Array.from({length: dotsOf(n)}, (_, i) => (
            <div key={i} style={{width: size * 0.11, height: size * 0.11, borderRadius: 99, background: '#fbf1df', border: `${size * 0.03}px solid #3a0f3d`}} />
          ))}
        </div>
      </>
    ) : (
      <div style={{fontFamily: FUN, fontSize: size * 0.5, color: '#fbf1df'}}>{label}</div>
    )}
  </div>
);

const ClueIcon: React.FC<{kind: 0 | 1; size: number}> = ({kind, size}) =>
  kind === 0 ? (
    <svg width={size} height={size * 0.6} viewBox="0 0 100 60">
      <path d="M4 10 L30 30 L4 50 Z" fill="#fff" />
      <text x="50" y="44" textAnchor="middle" fontFamily={FUN} fontSize="44" fill="#fff">A</text>
      <path d="M96 10 L70 30 L96 50 Z" fill="#fff" />
    </svg>
  ) : (
    <svg width={size} height={size * 0.6} viewBox="0 0 100 60">
      <circle cx="14" cy="30" r="11" fill="#fff" />
      <text x="50" y="44" textAnchor="middle" fontFamily={FUN} fontSize="44" fill="#fff">B</text>
      <circle cx="86" cy="30" r="11" fill="#fff" />
    </svg>
  );

const FxLayer: React.FC<{f: Fx; t: number; cam: Cam}> = ({f, t, cam}) => {
  const k = prog(t, f.t0, f.t0 + 0.35);
  const out = 1 - prog(t, f.t1 - 0.25, f.t1);
  if (t < f.t0 || t > f.t1) return null;
  switch (f.kind) {
    case 'hook': {
      const a = springy(prog(t, f.t0, f.t0 + 0.7));
      const b = springy(prog(t, f.t0 + 0.25, f.t0 + 0.95));
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 210, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: out}}>
          <div style={{transform: `translateY(${(1 - a) * -200}px) rotate(-3deg) scale(${0.6 + a * 0.4})`, background: '#ff3d6e', color: '#fff', fontFamily: SANS, fontWeight: 900, fontSize: 50, padding: '12px 34px', borderRadius: 18, border: '6px solid #1b0b1e', boxShadow: '0 10px 0 #1b0b1e', display: 'flex', alignItems: 'center', gap: 12}}>
            <IconFlame /> EL JUEGO DE MODA
          </div>
          <div style={{marginTop: 18, transform: `scale(${b}) rotate(2deg)`, fontFamily: FUN, fontSize: 168, lineHeight: 1, color: YEL, WebkitTextStroke: '14px #1b0b1e', paintOrder: 'stroke fill', textShadow: '0 14px 0 #1b0b1e'}}>DEL 2026</div>
        </div>
      );
    }
    case 'title': {
      const a = springy(prog(t, f.t0, f.t0 + 0.6));
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 250, display: 'flex', justifyContent: 'center', opacity: out}}>
          <div style={{transform: `translateX(${(1 - a) * -700}px) rotate(${(1 - a) * -12 - 2}deg)`, background: f.color, padding: '18px 44px 22px', borderRadius: 34, border: '8px solid #1b0b1e', boxShadow: '0 14px 0 #1b0b1e', display: 'flex', alignItems: 'center', gap: 26}}>
            <ClueIcon kind={f.text === 'ORDENAR' ? 0 : 1} size={110} />
            <div>
              <div style={{fontFamily: SANS, fontWeight: 900, fontSize: 34, color: '#1b0b1e', letterSpacing: 4}}>{f.sub}</div>
              <div style={{fontFamily: FUN, fontSize: 120, lineHeight: 0.95, color: '#fff', WebkitTextStroke: '10px #1b0b1e', paintOrder: 'stroke fill'}}>{f.text}</div>
            </div>
          </div>
        </div>
      );
    }
    case 'clues': {
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 230, display: 'flex', justifyContent: 'center', gap: 30, opacity: out}}>
          {(['ORDENAR', 'COMPARAR'] as const).map((txt, i) => {
            const a = springy(prog(t, f.t0 + i * 0.25, f.t0 + i * 0.25 + 0.6));
            const foc = t >= f.focusAt ? (i === f.focus ? 1 : -1) : 0;
            return (
              <div key={txt} style={{transform: `translateY(${(1 - a) * -300}px) scale(${1 + foc * 0.12})`, opacity: foc < 0 ? 0.35 : 1, background: i === 0 ? '#38a9d6' : '#e58fc4', borderRadius: 26, border: '6px solid #1b0b1e', boxShadow: '0 10px 0 #1b0b1e', padding: '14px 26px', display: 'flex', alignItems: 'center', gap: 14}}>
                <ClueIcon kind={i as 0 | 1} size={74} />
                <div style={{fontFamily: FUN, fontSize: 56, color: '#fff', WebkitTextStroke: '7px #1b0b1e', paintOrder: 'stroke fill'}}>{txt}</div>
              </div>
            );
          })}
        </div>
      );
    }
    case 'colors': {
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 240, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, opacity: out}}>
          <div style={{display: 'flex', gap: 18}}>
            {COLORS.map((c, i) => {
              const a = springy(prog(t, f.t0 + i * 0.09, f.t0 + i * 0.09 + 0.55));
              return (
                <div key={c} style={{transform: `translateY(${(1 - a) * -120 + Math.sin(t * 6 + i) * 5}px) rotate(${Math.sin(t * 3 + i) * 5}deg)`}}>
                  <TileIcon color={PALETTE[c].fill} size={92} label="?" />
                </div>
              );
            })}
          </div>
          <Pill x={0} y={0} text="1 DE CADA COLOR" color={YEL} k={prog(t, f.t0 + 0.4, f.t0 + 0.75)} />
        </div>
      );
    }
    case 'label': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      return <Pill x={p.x} y={p.y + (f.dy ?? 0)} text={f.text} color={f.color ?? '#ffffff'} k={k * out} size={f.size ?? 38} />;
    }
    case 'pop': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const a = springy(prog(t, f.t0, f.t0 + 0.5));
      if (f.text === 'CHECK')
        return (
          <div style={{position: 'absolute', left: p.x, top: p.y + (f.dy ?? -60) - a * 20, transform: `translate(-50%, -50%) scale(${a * out})`, background: '#3ccf6e', borderRadius: 99, border: '6px solid #1b0b1e', width: 70, height: 70, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <Check size={50} />
          </div>
        );
      return (
        <div style={{position: 'absolute', left: p.x, top: p.y + (f.dy ?? -60) - a * 20, transform: `translate(-50%, -50%) scale(${a * out})`, fontFamily: FUN, fontSize: f.text.length > 3 ? 110 : 76, color: f.color ?? YEL, WebkitTextStroke: '9px #1b0b1e', paintOrder: 'stroke fill', textShadow: '0 8px 0 #1b0b1e'}}>
          {f.text}
        </div>
      );
    }
    case 'qmarks': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      return (
        <>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = springy(prog(t, f.t0 + i * 0.12, f.t0 + i * 0.12 + 0.6));
            const ang = -2.4 + i * 0.6;
            const r = 120 + (i % 2) * 40;
            return (
              <div key={i} style={{position: 'absolute', left: p.x + Math.cos(ang) * r, top: p.y + Math.sin(ang) * r * 0.7 + Math.sin(t * 4 + i) * 10, transform: `translate(-50%, -50%) scale(${a * out}) rotate(${Math.sin(t * 3 + i) * 14}deg)`, fontFamily: FUN, fontSize: 90 + (i % 3) * 18, color: ['#ffd84a', '#ff7bd5', '#5fd0ff', '#ff6a62', '#7dff8a'][i], WebkitTextStroke: '8px #1b0b1e', paintOrder: 'stroke fill'}}>
                ?
              </div>
            );
          })}
        </>
      );
    }
    case 'bubble': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const a = springy(prog(t, f.t0, f.t0 + 0.5));
      const x = clamp(p.x + (f.dim ? 150 : -150), 160, 860);
      return (
        <div style={{position: 'absolute', left: x, top: p.y - 120, transform: `translate(-50%, -50%) scale(${a * out}) rotate(${f.good ? -4 : 4}deg)`, opacity: f.dim ? 0.92 : 1}}>
          <div style={{background: f.good ? '#3ccf6e' : '#ff4d4d', border: '8px solid #1b0b1e', borderRadius: 40, padding: '10px 36px 14px', boxShadow: '0 12px 0 #1b0b1e', display: 'flex', alignItems: 'center', gap: 14}}>
            {f.good ? <Check size={96} /> : <Cross size={96} />}
            <span style={{fontFamily: FUN, fontSize: 100, color: '#fff', WebkitTextStroke: '8px #1b0b1e', paintOrder: 'stroke fill'}}>{f.text}</span>
          </div>
        </div>
      );
    }
    case 'order': {
      const a = project(cam, f.from);
      const b = project(cam, f.to);
      if (!a.ok || !b.ok) return null;
      const d = prog(t, f.t0, f.t0 + 0.8);
      const y = Math.max(330, Math.min(a.y, b.y) - 150);
      a.x = clamp(a.x, 110, 880);
      b.x = clamp(b.x, 110, 880);
      const x0 = a.x;
      const x1 = a.x + (b.x - a.x) * d;
      return (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: out}}>
          <path d={`M${x0} ${y} L${x1} ${y}`} stroke="#1b0b1e" strokeWidth={30} strokeLinecap="round" />
          <path d={`M${x0} ${y} L${x1} ${y}`} stroke={YEL} strokeWidth={16} strokeLinecap="round" />
          {d > 0.9 ? <path d={`M${x1} ${y} l${b.x > a.x ? -40 : 40} -30 M${x1} ${y} l${b.x > a.x ? -40 : 40} 30`} stroke={YEL} strokeWidth={16} strokeLinecap="round" /> : null}
          {[[x0, '−'], [b.x, '+']].map(([x, s], i) => (
            <g key={i} opacity={i === 0 ? 1 : d}>
              <circle cx={x as number} cy={y} r={42} fill="#fff" stroke="#1b0b1e" strokeWidth={8} />
              <text x={x as number} y={y + 20} textAnchor="middle" fontFamily={FUN} fontSize={64} fill="#7a1f78">{s}</text>
            </g>
          ))}
          <text x={(a.x + b.x) / 2} y={y - 60} textAnchor="middle" fontFamily={SANS} fontWeight={900} fontSize={54} fill="#fff" stroke="#1b0b1e" strokeWidth={12} paintOrder="stroke" opacity={k}>
            {f.text}
          </text>
        </svg>
      );
    }
    case 'between': {
      const a = project(cam, f.a);
      const b = project(cam, f.b);
      const c = project(cam, f.c);
      if (!a.ok || !b.ok || !c.ok) return null;
      const d = springy(prog(t, f.t0, f.t0 + 0.7));
      const yTop = Math.min(a.y, c.y) - 170;
      return (
        <>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: out}}>
            {[a, c].map((p, i) => (
              <g key={i}>
                <path d={`M${p.x} ${yTop + 40} Q ${(p.x + b.x) / 2} ${yTop + 10} ${b.x + (i ? 18 : -18)} ${b.y - 40}`} fill="none" stroke="#1b0b1e" strokeWidth={22} strokeLinecap="round" strokeDasharray={`${d * 900} 900`} />
                <path d={`M${p.x} ${yTop + 40} Q ${(p.x + b.x) / 2} ${yTop + 10} ${b.x + (i ? 18 : -18)} ${b.y - 40}`} fill="none" stroke={i ? '#5fd0ff' : '#ff9ad8'} strokeWidth={11} strokeLinecap="round" strokeDasharray={`${d * 900} 900`} />
              </g>
            ))}
          </svg>
          <Pill x={b.x} y={yTop - 30} text={f.text} color={YEL} k={prog(t, f.t0 + 0.3, f.t0 + 0.6) * out} size={56} />
        </>
      );
    }
    case 'dots': {
      const a = project(cam, f.a);
      const b = project(cam, f.b);
      if (!a.ok || !b.ok) return null;
      const d = springy(prog(t, f.t0, f.t0 + 0.6));
      const ring = (p: {x: number; y: number}, delay: number) => (
        <div style={{position: 'absolute', left: p.x, top: p.y, width: 200, height: 96, transform: `translate(-50%, -50%) scale(${springy(prog(t, f.t0 + delay, f.t0 + delay + 0.5))})`, border: '10px solid #ffd84a', borderRadius: 80, boxShadow: '0 0 0 6px #1b0b1e'}} />
      );
      return (
        <div style={{opacity: out}}>
          {ring(a, 0)}
          {ring(b, 0.2)}
          <div style={{position: 'absolute', left: Math.min(860, Math.max(a.x, b.x) + 210), top: (a.y + b.y) / 2 + 40, transform: `translate(-50%, -50%) scale(${d})`, display: 'flex', alignItems: 'center', gap: 10}}>
            <TileIcon n={37} color={PALETTE[colorOf(37)].fill} size={78} />
            <span style={{fontFamily: FUN, fontSize: 90, color: '#fff', WebkitTextStroke: '9px #1b0b1e', paintOrder: 'stroke fill'}}>=</span>
            <span style={{fontFamily: FUN, fontSize: 90, color: '#fff', WebkitTextStroke: '9px #1b0b1e', paintOrder: 'stroke fill'}}>?</span>
          </div>
        </div>
      );
    }
    case 'guesses': {
      const enter = springy(prog(t, f.t0, f.t0 + 0.5));
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 220, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, transform: `translateY(${(1 - enter) * -260}px)`, opacity: out}}>
          <div style={{fontFamily: SANS, fontWeight: 900, fontSize: 40, color: '#fff', WebkitTextStroke: '8px #1b0b1e', paintOrder: 'stroke fill'}}>{f.who.toUpperCase()} DICE…</div>
          <div style={{display: 'flex', gap: 14}}>
            {f.nums.map((n, i) => {
              const shown = t >= f.stepT[i];
              const a = springy(prog(t, f.stepT[i], f.stepT[i] + 0.45));
              const ok = n === f.truth[i];
              return (
                <div key={i} style={{position: 'relative', width: 140, height: 160, borderRadius: 26, background: shown ? (ok ? '#fff7e6' : '#ffd9d9') : 'rgba(255,255,255,0.25)', border: '7px solid #1b0b1e', boxShadow: '0 10px 0 #1b0b1e', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                  {shown ? (
                    <div style={{transform: `scale(${a})`, fontFamily: FUN, fontSize: 92, color: PALETTE[colorOf(n)].dark}}>{n}</div>
                  ) : (
                    <div style={{fontFamily: FUN, fontSize: 80, color: '#fff', opacity: 0.8}}>?</div>
                  )}
                  {shown ? (
                    <div style={{position: 'absolute', right: -18, top: -22, width: 62, height: 62, borderRadius: 99, background: ok ? '#3ccf6e' : '#ff3b3b', border: '6px solid #1b0b1e', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${springy(prog(t, f.stepT[i] + 0.15, f.stepT[i] + 0.55))})`, fontFamily: FUN, fontSize: 40, color: '#fff'}}>
                      {ok ? <Check size={44} /> : <Cross size={44} />}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      );
    }
    case 'gotfive': {
      const a = springy(prog(t, f.t0, f.t0 + 0.55));
      const rays = Array.from({length: 18}, (_, i) => i);
      return (
        <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: out}}>
          <svg width={W} height={H} style={{position: 'absolute'}}>
            {rays.map((i) => {
              const ang = (i / 18) * Math.PI * 2 + t * 0.6;
              const r0 = 260 * a;
              const r1 = 430 * a;
              return <path key={i} d={`M${SAFE_CX + Math.cos(ang) * r0} ${430 + Math.sin(ang) * r0} L${SAFE_CX + Math.cos(ang + 0.07) * r1} ${430 + Math.sin(ang + 0.07) * r1} L${SAFE_CX + Math.cos(ang - 0.07) * r1} ${430 + Math.sin(ang - 0.07) * r1} Z`} fill={["#ffd84a", "#ff7bd5", "#5fd0ff"][i % 3]} opacity={0.42} />;
            })}
          </svg>
          <div style={{position: 'absolute', left: SAFE_CX, top: 430, transform: `translate(-50%, -50%) scale(${a}) rotate(-6deg)`, textAlign: 'center'}}>
            <div style={{fontFamily: FUN, fontSize: 180, lineHeight: 0.9, color: '#fff3d6', WebkitTextStroke: '16px #4a0f4a', paintOrder: 'stroke fill', textShadow: '0 18px 0 #4a0f4a'}}>
              ¡GOT
              <br />
              FIVE!
            </div>
          </div>
        </div>
      );
    }
    case 'confetti': {
      const u = t - f.t0;
      return (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: out}}>
          {Array.from({length: 110}, (_, i) => {
            const h1 = Math.sin(i * 12.9898) * 43758.5453;
            const r = h1 - Math.floor(h1);
            const h2 = Math.sin(i * 78.233) * 12345.678;
            const r2 = h2 - Math.floor(h2);
            // lluvia desde los bordes superiores (no tapa las caras del centro)
            const side = i % 2 ? 1 : -1;
            const x0 = SAFE_CX + side * (260 + r * 300);
            const x = x0 - side * u * (120 + r2 * 260) + Math.sin(u * 5 + i) * 30;
            const y = -60 - r2 * 500 + u * (700 + r * 500);
            const col = ['#ffd84a', '#ff7bd5', '#5fd0ff', '#3ccf6e', '#ff6a62', '#f39a1e'][i % 6];
            return <rect key={i} x={x} y={y} width={16} height={28} fill={col} transform={`rotate(${u * 500 * (r2 - 0.5) + i * 20} ${x + 8} ${y + 14})`} />;
          })}
        </svg>
      );
    }
    case 'eliminated': {
      const a = springy(prog(t, f.t0, f.t0 + 0.45));
      return (
        <div style={{position: 'absolute', left: SAFE_CX, top: 560, transform: `translate(-50%, -50%) scale(${2.2 - a * 1.2}) rotate(-10deg)`, opacity: clamp(a * 2) * out, border: '14px solid #ff2d2d', borderRadius: 22, padding: '8px 40px', background: 'rgba(30,0,0,0.25)'}}>
          <div style={{fontFamily: FUN, fontSize: 130, color: '#ff2d2d', letterSpacing: 6}}>ELIMINADA</div>
        </div>
      );
    }
    case 'badges': {
      const items = [
        {icon: <IconPeople />, big: '2–4', small: 'JUGADORES', c: '#5fd0ff'},
        {icon: <IconClock />, big: '15', small: 'MINUTOS', c: '#ffd84a'},
        {icon: <IconAge />, big: '8+', small: 'AÑOS', c: '#ff9ad8'},
      ];
      const span = f.t1 - f.t0;
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 250, display: 'flex', justifyContent: 'center', gap: 24, opacity: out}}>
          {items.map((it, i) => {
            const a = springy(prog(t, f.t0 + span * (0.12 + i * 0.3), f.t0 + span * (0.12 + i * 0.3) + 0.55));
            return (
              <div key={i} style={{transform: `scale(${a}) rotate(${(i - 1) * 3}deg)`, width: 250, background: it.c, border: '7px solid #1b0b1e', borderRadius: 34, boxShadow: '0 12px 0 #1b0b1e', padding: '14px 8px', textAlign: 'center'}}>
                <div style={{height: 60, display: 'flex', justifyContent: 'center', alignItems: 'center'}}>{it.icon}</div>
                <div style={{fontFamily: FUN, fontSize: 96, lineHeight: 1, color: '#fff', WebkitTextStroke: '8px #1b0b1e', paintOrder: 'stroke fill'}}>{it.big}</div>
                <div style={{fontFamily: SANS, fontWeight: 900, fontSize: 30, color: '#1b0b1e'}}>{it.small}</div>
              </div>
            );
          })}
        </div>
      );
    }
    case 'endcard': {
      const a = prog(t, f.t0, f.t0 + 0.5);
      const ti = springy(prog(t, f.t0 + 0.1, f.t0 + 0.8));
      const li = springy(prog(t, f.t0 + 0.45, f.t0 + 1.1));
      const lo = springy(prog(t, f.t0 + 0.75, f.t0 + 1.5));
      return (
        <div style={{position: 'absolute', inset: 0}}>
          <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 42%, rgba(122,31,120,0.82), rgba(40,8,42,0.94))', opacity: a}} />
          <div style={{position: 'absolute', left: 0, width: W, top: 250, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <div style={{display: 'flex', gap: 12, marginBottom: 20, transform: `translateY(${(1 - ti) * -100}px)`, opacity: ti}}>
              {COLORS.map((c, i) => (
                <div key={c} style={{transform: `translateY(${Math.sin(t * 5 + i) * 8}px)`}}>
                  <TileIcon color={PALETTE[c].fill} size={70} n={[16, 22, 33, 39, 50][[0, 1, 2, 3, 4][i]]} />
                </div>
              ))}
            </div>
            <div style={{transform: `scale(${ti}) rotate(-3deg)`, fontFamily: FUN, fontSize: 200, lineHeight: 0.9, color: '#fff3d6', WebkitTextStroke: '16px #3a0a3c', paintOrder: 'stroke fill', textShadow: '0 16px 0 #3a0a3c', textAlign: 'center'}}>
              GOT FIVE!
            </div>
            <div style={{marginTop: 34, transform: `scale(${li})`, fontFamily: SANS, fontWeight: 900, fontSize: 48, color: '#1b0b1e', background: YEL, borderRadius: 999, padding: '12px 36px', border: '6px solid #1b0b1e'}}>2–4 jugadores | 15 minutos | 8+</div>
            <div style={{marginTop: 70, transform: `translateY(${(1 - lo) * 80}px)`, opacity: lo, fontFamily: SANS, fontWeight: 900, fontSize: 50, color: '#fff', textAlign: 'center', lineHeight: 1.15}}>
              Ven a jugarlo a<br />
              <span style={{color: YEL}}>Stratego Café y Juegos</span>
            </div>
            <div style={{marginTop: 18, transform: `scale(${lo})`, background: '#fff8ee', borderRadius: 40, padding: '26px 40px 18px', border: '6px solid #1b0b1e', boxShadow: '0 14px 0 rgba(0,0,0,0.4)'}}>
              <StrategoLogo width={390} />
            </div>
          </div>
        </div>
      );
    }
    case 'ask': {
      const a = springy(prog(t, f.t0, f.t0 + 0.6));
      const b = springy(prog(t, f.t0 + 0.9, f.t0 + 1.4));
      return (
        <div style={{position: 'absolute', left: SAFE_CX, top: 1460, transform: `translate(-50%, -50%) scale(${a}) rotate(${-2 + Math.sin(t * 3) * 1}deg)`}}>
          <div style={{position: 'relative', background: '#ffffff', border: '7px solid #1b0b1e', borderRadius: 40, padding: '20px 40px 24px', boxShadow: '0 12px 0 #1b0b1e', textAlign: 'center', width: 760}}>
            <div style={{fontFamily: SANS, fontWeight: 900, fontSize: 50, lineHeight: 1.1, color: '#1b0b1e'}}>¿Qué otro juego quieres que te expliquemos?</div>
            <div style={{marginTop: 14, display: 'inline-block', transform: `scale(${b})`, background: YEL, border: '5px solid #1b0b1e', borderRadius: 999, padding: '6px 30px', fontFamily: FUN, fontSize: 52, color: '#1b0b1e'}}>¡COMENTA!</div>
            <div style={{position: 'absolute', left: 90, bottom: -42, width: 0, height: 0, borderLeft: '22px solid transparent', borderRight: '22px solid transparent', borderTop: '40px solid #1b0b1e'}} />
          </div>
        </div>
      );
    }
    case 'flash':
      return <AbsoluteFill style={{background: '#fff', opacity: (1 - prog(t, f.t0, f.t1)) * 0.6}} />;
    default:
      return null;
  }
};

export const GotFiveOverlay: React.FC<{tl: Timeline; choreo: Choreo; t: number}> = ({tl, choreo, t}) => {
  const cam = choreo.camera(t);
  const end = choreo.fx.find((f) => f.kind === 'endcard');
  const hideSubs = false;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {/* viñeta cinematográfica */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(10,4,2,0.55) 100%)'}} />
      {choreo.fx.map((f, i) => (
        <FxLayer key={i} f={f} t={t} cam={cam} />
      ))}
      <Subtitles tl={tl} t={t} hide={hideSubs || (end ? t > end.t0 + 0.35 : false)} />
    </AbsoluteFill>
  );
};
