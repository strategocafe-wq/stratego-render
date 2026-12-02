import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import * as THREE from 'three';
import {UI_FONT} from '../../explainer/fonts';
import {BRAND_FONT} from '../../lib/fonts';
import {Cam, Choreo, Fx} from './choreo';
import {Timeline, TimedClip} from './timeline';

/**
 * Capa 2D: subtítulos grandes palabra a palabra, sellos, títulos, etiquetas pegadas a la mesa,
 * emojis (Twemoji, CC-BY 4.0) solo donde suman al chiste, lupa, señal de ALTO, cuenta regresiva,
 * nieve, confeti, marca de agua y tarjeta final. Respeta las zonas seguras de TikTok/Reels.
 */
const SANS = `"${UI_FONT}", Arial, sans-serif`;
const FUN = `"${BRAND_FONT}", "Arial Black", sans-serif`;
const W = 1080;
const H = 1920;
const CX = 500;
const INK = '#160b0b';
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t: number, a: number, b: number) => clamp((t - a) / Math.max(1e-4, b - a));
const backOut = (x: number) => 1 + 2.9 * Math.pow(x - 1, 3) + 1.9 * Math.pow(x - 1, 2);
const springy = (x: number) => (x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(x * 12));

const camObj = new THREE.PerspectiveCamera();
const project = (cam: Cam, p: [number, number, number]) => {
  camObj.position.set(...cam.pos);
  camObj.fov = cam.fov;
  camObj.aspect = W / H;
  camObj.near = 0.01;
  camObj.far = 40;
  camObj.up.set(0, 1, 0);
  camObj.lookAt(...cam.target);
  camObj.updateProjectionMatrix();
  camObj.updateMatrixWorld(true);
  const v = new THREE.Vector3(...p).project(camObj);
  return {x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, ok: v.z < 1 && v.z > -1};
};

// ---------------------------------------------------------------------------- emojis como imagen
const EMOJI = /(\p{Extended_Pictographic}️?)/u;
const Emoji: React.FC<{ch: string; size: number}> = ({ch, size}) => {
  const cp = (ch.codePointAt(0) ?? 0).toString(16);
  return <Img src={staticFile(`emoji/${cp}.svg`)} style={{width: size, height: size, display: 'inline-block', verticalAlign: 'middle'}} />;
};
const Rich: React.FC<{text: string; size: number}> = ({text, size}) => (
  <>
    {text.split(EMOJI).map((part, i) => (EMOJI.test(part) ? <Emoji key={i} ch={part} size={size * 1.05} /> : <span key={i}>{part}</span>))}
  </>
);

// ---------------------------------------------------------------------------- subtítulos
const norm = (w: string) =>
  w
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ+]/g, '');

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

const blocks = (words: Array<{w: string; t: number}>) => {
  const out: Array<Array<Array<{w: string; t: number; i: number}>>> = [];
  let block: Array<Array<{w: string; t: number; i: number}>> = [[]];
  let lineLen = 0;
  words.forEach((wd, i) => {
    const line = block[block.length - 1];
    if (line.length && lineLen + wd.w.length > 15) {
      if (block.length === 2) {
        out.push(block);
        block = [[]];
      } else block.push([]);
      lineLen = 0;
    }
    block[block.length - 1].push({...wd, i});
    lineLen += wd.w.length + 1;
    if (/[.?!…]$/.test(wd.w) && i < words.length - 1) {
      out.push(block);
      block = [[]];
      lineLen = 0;
    }
  });
  if (block[0].length) out.push(block);
  return out;
};

const KEY_COLORS = ['#ffd84a', '#ff7bd5', '#5fd0ff', '#a6ff4a'];

const Subtitles: React.FC<{tl: Timeline; t: number}> = ({tl, t}) => {
  const clip = tl.clips.find((c) => t >= c.start - 0.05 && t < c.end + Math.min(0.5, c.pausa + 0.4)) ?? null;
  if (!clip) return null;
  const words = wordsOf(clip);
  const keys = clip.claves.map(norm);
  const bl = blocks(words);
  let cur = 0;
  words.forEach((w, i) => {
    if (t >= w.t - 0.02) cur = i;
  });
  const block = bl.find((b) => b.some((l) => l.some((w) => w.i === cur))) ?? bl[0];
  const fade = 1 - prog(t, clip.end + 0.25, clip.end + 0.5);
  const keyColor = KEY_COLORS[tl.clips.indexOf(clip) % KEY_COLORS.length];
  return (
    <div style={{position: 'absolute', left: 60, width: 880, top: 1250, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, opacity: fade}}>
      {block.map((line, li) => (
        <div key={li} style={{display: 'flex', gap: 18, justifyContent: 'center'}}>
          {line.map((w) => {
            const appear = prog(t, w.t - 0.05, w.t + 0.09);
            const isKey = keys.includes(norm(w.w)) || /virus|medicin|inmun|intocable|vacuna|ganas|victoria/.test(norm(w.w));
            const special = /virus/.test(norm(w.w)) ? '#7dff4a' : /medicin|vacuna/.test(norm(w.w)) ? '#6bb8ff' : /inmun|intocable/.test(norm(w.w)) ? '#ffd84a' : /ganas|victoria/.test(norm(w.w)) ? '#ff6bd5' : null;
            const active = t >= w.t && (w.i === words.length - 1 || t < words[w.i + 1].t);
            const sc = 0.55 + 0.45 * backOut(appear) + (isKey && active ? 0.05 : 0);
            return (
              <span
                key={w.i}
                style={{
                  fontFamily: SANS,
                  fontWeight: 900,
                  fontSize: isKey ? 92 : 80,
                  lineHeight: 1.04,
                  letterSpacing: -1.5,
                  textTransform: 'uppercase',
                  color: isKey ? special ?? keyColor : '#ffffff',
                  opacity: appear,
                  transform: `translateY(${(1 - appear) * 30}px) scale(${sc}) rotate(${isKey && active ? -3 : 0}deg)`,
                  display: 'inline-block',
                  WebkitTextStroke: '12px #120707',
                  paintOrder: 'stroke fill',
                  textShadow: '0 9px 0 rgba(18,7,7,0.9), 0 16px 30px rgba(0,0,0,0.45)',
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

// ---------------------------------------------------------------------------- piezas
const Pill: React.FC<{x: number; y: number; text: string; color: string; k: number; size: number}> = ({x, y, text, color, k, size}) => {
  const hw = Math.min(440, text.length * size * 0.36 + 40);
  return (
  <div
    style={{
      position: 'absolute',
      left: clamp(x, hw + 20, 960 - hw),
      top: clamp(y, 200, 1200),
      transform: `translate(-50%, -50%) scale(${backOut(clamp(k))}) rotate(-2deg)`,
      opacity: clamp(k * 3),
      fontFamily: SANS,
      fontWeight: 900,
      fontSize: size,
      color: INK,
      background: color,
      padding: '8px 26px 10px',
      borderRadius: 22,
      border: `6px solid ${INK}`,
      boxShadow: `0 10px 0 ${INK}`,
      whiteSpace: 'nowrap',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
    }}
  >
    <Rich text={text} size={size} />
  </div>
  );
};


const VirusBlob: React.FC<{size: number; color: string; mood?: number}> = ({size, color, mood = 0}) => (
  <svg width={size} height={size} viewBox="-60 -60 120 120">
    {Array.from({length: 8}, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return (
        <g key={i}>
          <line x1={Math.cos(a) * 28} y1={Math.sin(a) * 28} x2={Math.cos(a) * 46} y2={Math.sin(a) * 46} stroke={INK} strokeWidth={9} />
          <line x1={Math.cos(a) * 28} y1={Math.sin(a) * 28} x2={Math.cos(a) * 46} y2={Math.sin(a) * 46} stroke={color} strokeWidth={5} />
          <circle cx={Math.cos(a) * 48} cy={Math.sin(a) * 48} r={7} fill={color} stroke={INK} strokeWidth={3} />
        </g>
      );
    })}
    <circle r={32} fill={color} stroke={INK} strokeWidth={4} />
    <ellipse cx={-11} cy={-6} rx={7} ry={8} fill="#fff" stroke={INK} strokeWidth={2} />
    <ellipse cx={11} cy={-6} rx={7} ry={8} fill="#fff" stroke={INK} strokeWidth={2} />
    <circle cx={-9 + mood} cy={-4} r={3} fill={INK} />
    <circle cx={13 + mood} cy={-4} r={3} fill={INK} />
    <path d="M-16 -17 L-4 -12 M16 -17 L4 -12" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    <path d="M-12 10 Q0 22 12 10 Z" fill={INK} />
  </svg>
);

const FxLayer: React.FC<{f: Fx; t: number; cam: Cam}> = ({f, t, cam}) => {
  if (t < f.t0 || t > f.t1) return null;
  const k = prog(t, f.t0, f.t0 + 0.3);
  const out = 1 - prog(t, f.t1 - 0.22, f.t1);
  switch (f.kind) {
    case 'title': {
      const a = springy(prog(t, f.t0, f.t0 + 0.55));
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 250, display: 'flex', justifyContent: 'center', opacity: out}}>
          <div style={{transform: `translateY(${(1 - a) * -260}px) rotate(${-3 + (1 - a) * 10}deg)`, background: f.color, border: `8px solid ${INK}`, borderRadius: 30, boxShadow: `0 14px 0 ${INK}`, padding: '12px 40px 18px', textAlign: 'center'}}>
            <div style={{fontFamily: FUN, fontSize: 104, lineHeight: 1, color: '#fff', WebkitTextStroke: `10px ${INK}`, paintOrder: 'stroke fill'}}>{f.text}</div>
            {f.sub ? <div style={{fontFamily: SANS, fontWeight: 900, fontSize: 36, color: INK, letterSpacing: 2}}>{f.sub}</div> : null}
          </div>
        </div>
      );
    }
    case 'label': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      return <Pill x={p.x} y={p.y + (f.dy ?? 0)} text={f.text} color={f.color ?? '#fff'} k={k * out} size={f.size ?? 46} />;
    }
    case 'emoji': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const a = springy(prog(t, f.t0, f.t0 + 0.5));
      const ch = f.text.match(EMOJI)?.[0] ?? '';
      return (
        <div style={{position: 'absolute', left: clamp(p.x, 120, 860), top: clamp(p.y + (f.dy ?? -60), 220, 1150), transform: `translate(-50%, -50%) scale(${a * out}) rotate(${Math.sin(t * 6) * 8}deg)`, filter: 'drop-shadow(0 8px 0 rgba(0,0,0,0.35))'}}>
          <Emoji ch={ch} size={f.size ?? 110} />
        </div>
      );
    }
    case 'slime': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const u = t - f.t0;
      return (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: clamp(k * 2) * out}}>
          {Array.from({length: 14}, (_, i) => {
            const a = (i / 14) * Math.PI * 2 + u * 0.8;
            const r = 70 + ((u * 60 + i * 23) % 70);
            const s = 10 + ((i * 7) % 12) - ((u * 60 + i * 23) % 70) / 10;
            return <circle key={i} cx={p.x + Math.cos(a) * r} cy={p.y + Math.sin(a) * r * 0.7} r={Math.max(2, s)} fill="#7dff4a" stroke="#1f5e12" strokeWidth={3} opacity={0.85} />;
          })}
          <ellipse cx={p.x} cy={p.y} rx={110 + Math.sin(u * 8) * 8} ry={80 + Math.cos(u * 7) * 6} fill="rgba(125,255,74,0.18)" />
        </svg>
      );
    }
    case 'bubbles': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const u = t - f.t0;
      return (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: out}}>
          {Array.from({length: 22}, (_, i) => {
            const r0 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
            const x = p.x + (r0 - 0.5) * 220 + Math.sin(u * 6 + i) * 10;
            const y = p.y + 40 - u * (180 + r0 * 200);
            const rr = 8 + r0 * 18;
            return <circle key={i} cx={x} cy={y} r={rr} fill="rgba(200,240,255,0.35)" stroke="#e8fbff" strokeWidth={3} />;
          })}
          <path d={`M${p.x - 20} ${p.y - 120 - u * 40} h40 M${p.x} ${p.y - 140 - u * 40} v40`} stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={clamp(1 - u)} />
        </svg>
      );
    }
    case 'boom': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const u = prog(t, f.t0, f.t1);
      const pts = Array.from({length: 24}, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        const r = (i % 2 ? 80 : 170) * (0.4 + u * 1.2);
        return `${p.x + Math.cos(a) * r},${p.y + Math.sin(a) * r}`;
      }).join(' ');
      return (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: 1 - u}}>
          <polygon points={pts} fill="#ffcc33" stroke="#ff4a1c" strokeWidth={14} />
          {Array.from({length: 12}, (_, i) => {
            const a = (i / 12) * Math.PI * 2 + 0.3;
            const r = 60 + u * 360;
            return <circle key={i} cx={p.x + Math.cos(a) * r} cy={p.y + Math.sin(a) * r} r={12 * (1 - u) + 3} fill={i % 2 ? '#ff4a1c' : '#7dff4a'} />;
          })}
        </svg>
      );
    }
    case 'shield': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const a = springy(prog(t, f.t0, f.t0 + 0.6));
      const pulse = 1 + Math.sin(t * 5) * 0.03;
      return (
        <div style={{position: 'absolute', left: p.x, top: p.y, transform: `translate(-50%, -55%) scale(${a * pulse * out})`}}>
          <svg width={300} height={340} viewBox="-150 -170 300 340">
            <defs>
              <radialGradient id="sh" cx="50%" cy="35%" r="70%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
                <stop offset="100%" stopColor="rgba(120,200,255,0.15)" />
              </radialGradient>
            </defs>
            <path d="M0 -150 L120 -105 L110 40 Q90 120 0 160 Q-90 120 -110 40 L-120 -105 Z" fill="url(#sh)" stroke="#ffd84a" strokeWidth={12} />
            <path d="M0 -150 L120 -105 L110 40 Q90 120 0 160 Q-90 120 -110 40 L-120 -105 Z" fill="none" stroke={INK} strokeWidth={4} transform="scale(1.06)" />
            {Array.from({length: 6}, (_, i) => {
              const ang = t * 2 + i;
              return <circle key={i} cx={Math.cos(ang) * 120} cy={Math.sin(ang) * 140} r={6} fill="#fff8c8" />;
            })}
          </svg>
        </div>
      );
    }
    case 'bichos': {
      const u = t - f.t0;
      const cols = ['#e3262f', '#3fae3a', '#2b73d6', '#f6a81c', '#b34fd1'];
      return (
        <>
          {Array.from({length: 9}, (_, i) => {
            const r0 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
            const x = 90 + ((r0 * 860 + u * (i % 2 ? 90 : -70)) % 860 + 860) % 860;
            const y = 300 + ((i * 131) % 850) + Math.abs(Math.sin(u * 4 + i)) * -90;
            const a = springy(prog(t, f.t0 + i * 0.07, f.t0 + i * 0.07 + 0.5));
            return (
              <div key={i} style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${a * out}) rotate(${Math.sin(u * 5 + i) * 20}deg)`}}>
                <VirusBlob size={110 + (i % 3) * 30} color={cols[i % 5]} mood={Math.sin(u * 3 + i) * 3} />
              </div>
            );
          })}
        </>
      );
    }
    case 'choice': {
      const a = springy(prog(t, f.t0, f.t0 + 0.5));
      const opts = [
        {t: 'JUEGA 1 CARTA', c: '#7dff4a'},
        {t: 'O DESCARTA LAS QUE QUIERAS', c: '#ff7bd5'},
      ];
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 250, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, opacity: out}}>
          {opts.map((o, i) => {
            const foc = t >= f.focusAt ? (i === f.focus ? 1 : -1) : 0;
            return (
              <div key={i} style={{transform: `translateX(${(1 - a) * (i ? 600 : -600)}px) scale(${1 + foc * 0.08})`, opacity: foc < 0 ? 0.4 : 1, background: o.c, border: `6px solid ${INK}`, borderRadius: 24, boxShadow: `0 10px 0 ${INK}`, padding: '10px 30px', fontFamily: FUN, fontSize: 58, color: '#fff', WebkitTextStroke: `7px ${INK}`, paintOrder: 'stroke fill'}}>
                {o.t}
              </div>
            );
          })}
        </div>
      );
    }
    case 'arrow': {
      const a = project(cam, f.from);
      const b = project(cam, f.to);
      const d = clamp(prog(t, f.t0, f.t0 + 0.5));
      const mx = (a.x + b.x) / 2 + 160;
      const my = (a.y + b.y) / 2;
      const path1 = `M${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
      const path2 = `M${b.x} ${b.y} Q ${2 * ((a.x + b.x) / 2) - mx} ${my} ${a.x} ${a.y}`;
      return (
        <>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: out}}>
            {[path1, path2].map((pp, i) => (
              <g key={i}>
                <path d={pp} stroke={INK} strokeWidth={26} fill="none" strokeLinecap="round" strokeDasharray={`${d * 1600} 1600`} />
                <path d={pp} stroke={f.color} strokeWidth={13} fill="none" strokeLinecap="round" strokeDasharray={`${d * 1600} 1600`} />
              </g>
            ))}
          </svg>
          {f.text ? <Pill x={(a.x + b.x) / 2} y={my} text={f.text} color={f.color} k={prog(t, f.t0 + 0.3, f.t0 + 0.6) * out} size={50} /> : null}
        </>
      );
    }
    case 'confetti': {
      const u = t - f.t0;
      return (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: out}}>
          {Array.from({length: 110}, (_, i) => {
            const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
            const r2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
            const side = i % 2 ? 1 : -1;
            const x = CX + side * (250 + r * 320) - side * u * (130 + r2 * 280) + Math.sin(u * 5 + i) * 30;
            const y = -60 - r2 * 500 + u * (700 + r * 500);
            const col = ['#e3262f', '#f6a81c', '#3fae3a', '#2b73d6', '#b34fd1', '#ffffff'][i % 6];
            return <rect key={i} x={x} y={y} width={16} height={28} fill={col} transform={`rotate(${u * 500 * (r2 - 0.5) + i * 20} ${x + 8} ${y + 14})`} />;
          })}
        </svg>
      );
    }
    case 'flash':
      return <AbsoluteFill style={{background: '#fff', opacity: (1 - prog(t, f.t0, f.t1)) * 0.7}} />;
    case 'endcard': {
      const a = prog(t, f.t0, f.t0 + 0.45);
      const lo = springy(prog(t, f.t0 + 0.2, f.t0 + 0.9));
      const tx = springy(prog(t, f.t0 + 0.6, f.t0 + 1.2));
      return (
        <div style={{position: 'absolute', inset: 0}}>
          <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 38%, rgba(90,30,110,0.92), rgba(18,6,22,0.97))', opacity: a}} />
          <div style={{position: 'absolute', left: 0, width: W, top: 260, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <div style={{width: 620, height: 620, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,246,228,0.95) 0%, rgba(255,240,210,0.85) 45%, rgba(255,240,210,0) 70%)', transform: `scale(${lo})`}}>
              <Img src={staticFile('logos/stratego.png')} style={{width: 560, height: 560}} />
            </div>
            <div style={{marginTop: 20, transform: `scale(${tx}) rotate(-2deg)`, textAlign: 'center', fontFamily: FUN, fontSize: 74, lineHeight: 1.05, color: '#fff', WebkitTextStroke: `9px ${INK}`, paintOrder: 'stroke fill'}}>
              VEN A JUGAR <span style={{color: '#a6ff4a'}}>VIRUS!</span>
            </div>
          </div>
        </div>
      );
    }
    default:
      return null;
  }
};

export const VirusOverlay: React.FC<{tl: Timeline; choreo: Choreo; t: number}> = ({tl, choreo, t}) => {
  const cam = choreo.camera(t);
  const end = choreo.fx.find((f) => f.kind === 'endcard');
  const inEnd = end ? t > end.t0 + 0.4 : false;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(8,3,2,0.5) 100%)'}} />
      {choreo.fx.map((f, i) => (
        <FxLayer key={i} f={f} t={t} cam={cam} />
      ))}
      {!inEnd ? <Subtitles tl={tl} t={t} /> : null}
      {!inEnd ? <Img src={staticFile('logos/stratego.png')} style={{position: 'absolute', left: 36, top: 170, width: 150, height: 150, opacity: 0.8, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.5))'}} /> : null}
    </AbsoluteFill>
  );
};
