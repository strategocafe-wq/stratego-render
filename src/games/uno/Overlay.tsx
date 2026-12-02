import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import * as THREE from 'three';
import {UI_FONT} from '../../explainer/fonts';
import {BRAND_FONT} from '../../lib/fonts';
import {Cam, Choreo, Fx, seatToWorld} from './choreo';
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
const YEL = '#ffd84a';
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

const KEY_COLORS = ['#ffd84a', '#ff5a5a', '#5fd0ff', '#4cff8a'];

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
            const isKey = keys.includes(norm(w.w));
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
                  color: isKey ? keyColor : '#ffffff',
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

const MarkIcon: React.FC<{good: boolean; size: number}> = ({good, size}) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="11" fill={good ? '#2fd16b' : '#ff2a2a'} stroke={INK} strokeWidth={1.6} />
    {good ? <path d="M6.5 12.5l3.5 3.5 7.5-8" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /> : <path d="M7.5 7.5l9 9M16.5 7.5l-9 9" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" />}
  </svg>
);

const FxLayer: React.FC<{f: Fx; t: number; cam: Cam}> = ({f, t, cam}) => {
  if (t < f.t0 || t > f.t1) return null;
  const k = prog(t, f.t0, f.t0 + 0.3);
  const out = 1 - prog(t, f.t1 - 0.22, f.t1);
  switch (f.kind) {
    case 'stamp': {
      const a = prog(t, f.t0, f.t0 + 0.16);
      const s = 2.6 - 1.6 * a;
      return (
        <div style={{position: 'absolute', left: CX, top: f.y ?? 700, transform: `translate(-50%, -50%) scale(${s}) rotate(${f.rot ?? -10}deg)`, opacity: clamp(a * 2) * out}}>
          <div style={{border: `16px solid ${f.color}`, borderRadius: 24, padding: '4px 34px 10px', background: 'rgba(255,255,255,0.08)', boxShadow: `0 0 0 6px ${INK}, inset 0 0 0 6px ${INK}`}}>
            <div style={{fontFamily: FUN, fontSize: f.text.length > 8 ? 112 : 140, color: f.color, letterSpacing: 3, WebkitTextStroke: `6px ${INK}`, paintOrder: 'stroke fill', lineHeight: 1}}>{f.text}</div>
          </div>
        </div>
      );
    }
    case 'title': {
      const a = springy(prog(t, f.t0, f.t0 + 0.55));
      return (
        <div style={{position: 'absolute', left: 0, width: W, top: 260, display: 'flex', justifyContent: 'center', opacity: out}}>
          <div style={{transform: `translateY(${(1 - a) * -260}px) rotate(${-3 + (1 - a) * 10}deg)`, background: f.color, border: `8px solid ${INK}`, borderRadius: 30, boxShadow: `0 14px 0 ${INK}`, padding: '12px 40px 18px', textAlign: 'center'}}>
            <div style={{fontFamily: FUN, fontSize: 124, lineHeight: 1, color: '#fff', WebkitTextStroke: `10px ${INK}`, paintOrder: 'stroke fill'}}>{f.text}</div>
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
    case 'counter': {
      let cur = '';
      let since = 99;
      for (const s of f.steps) if (t >= s.t) {
        cur = s.text;
        since = t - s.t;
      }
      if (!cur) return null;
      const pop = since < 0.25 ? 1 + Math.sin((since / 0.25) * Math.PI) * 0.3 : 1;
      return (
        <div style={{position: 'absolute', left: CX, top: 330, transform: `translate(-50%, -50%) scale(${pop}) rotate(${Math.sin(t * 20) * (since < 0.25 ? 6 : 1)}deg)`, opacity: out, fontFamily: FUN, fontSize: 210, color: f.color, WebkitTextStroke: `14px ${INK}`, paintOrder: 'stroke fill', textShadow: `0 14px 0 ${INK}`}}>
          {cur}
        </div>
      );
    }
    case 'mark': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const a = springy(prog(t, f.t0, f.t0 + 0.4));
      return (
        <div style={{position: 'absolute', left: p.x, top: p.y + (f.dy ?? 0), transform: `translate(-50%, -50%) scale(${a * out})`}}>
          <MarkIcon good={f.good} size={170} />
        </div>
      );
    }
    case 'snow': {
      const u = t - f.t0;
      return (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: clamp(k * 2) * out}}>
          {Array.from({length: 70}, (_, i) => {
            const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
            const r2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
            const x = (r * W + Math.sin(u * 1.5 + i) * 30) % W;
            const y = ((r2 * H + u * (120 + r * 160)) % (H + 40)) - 20;
            return <circle key={i} cx={x} cy={y} r={4 + r * 7} fill="#fff" opacity={0.85} />;
          })}
        </svg>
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
            const col = ['#e3242b', '#f6cf0e', '#2aa84a', '#0b6fc0', '#ffffff'][i % 5];
            return <rect key={i} x={x} y={y} width={16} height={28} fill={col} transform={`rotate(${u * 500 * (r2 - 0.5) + i * 20} ${x + 8} ${y + 14})`} />;
          })}
        </svg>
      );
    }
    case 'stop': {
      const a = springy(prog(t, f.t0, f.t0 + 0.45));
      const pts = Array.from({length: 8}, (_, i) => {
        const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
        return `${Math.cos(ang) * 230},${Math.sin(ang) * 230}`;
      }).join(' ');
      return (
        <div style={{position: 'absolute', left: CX, top: 640, transform: `translate(-50%, -50%) scale(${a * out}) rotate(${(1 - a) * -30}deg)`}}>
          <svg width={520} height={520} viewBox="-260 -260 520 520">
            <polygon points={pts} fill="#e3242b" stroke="#fff" strokeWidth={18} />
            <polygon points={pts} fill="none" stroke={INK} strokeWidth={6} transform="scale(1.06)" />
            <text x={0} y={42} textAnchor="middle" fontFamily={FUN} fontSize={150} fill="#fff">ALTO</text>
          </svg>
        </div>
      );
    }
    case 'lupa': {
      const u = prog(t, f.t0, f.t1);
      const seg = u * (f.path.length - 1);
      const i = Math.min(f.path.length - 2, Math.floor(seg));
      const kk = seg - i;
      const a = project(cam, f.path[i]);
      const b = project(cam, f.path[i + 1]);
      const x = a.x + (b.x - a.x) * kk;
      const y = a.y + (b.y - a.y) * kk;
      return (
        <div style={{position: 'absolute', left: x, top: y, transform: `translate(-30%, -30%) scale(${springy(k) * out}) rotate(-20deg)`}}>
          <svg width={330} height={330} viewBox="0 0 100 100">
            <circle cx="38" cy="38" r="28" fill="rgba(180,220,255,0.25)" stroke={INK} strokeWidth={10} />
            <circle cx="38" cy="38" r="28" fill="none" stroke="#c9a44c" strokeWidth={6} />
            <path d="M58 58 L88 88" stroke={INK} strokeWidth={16} strokeLinecap="round" />
            <path d="M58 58 L88 88" stroke="#7a3b1f" strokeWidth={10} strokeLinecap="round" />
            <path d="M24 26 Q30 18 40 18" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" />
          </svg>
        </div>
      );
    }
    case 'countdown': {
      const n = 3 - Math.floor(prog(t, f.t0, f.t1) * 3 - 1e-6);
      const local = (prog(t, f.t0, f.t1) * 3) % 1;
      return (
        <div style={{position: 'absolute', left: CX, top: 560, transform: `translate(-50%, -50%) scale(${1.4 - local * 0.5})`, opacity: (1 - local * 0.6) * out, textAlign: 'center'}}>
          <div style={{fontFamily: FUN, fontSize: 300, lineHeight: 1, color: '#fff', WebkitTextStroke: `16px ${INK}`, paintOrder: 'stroke fill'}}>{Math.max(1, n)}</div>
          <div style={{fontFamily: SANS, fontWeight: 900, fontSize: 34, color: '#fff', WebkitTextStroke: `7px ${INK}`, paintOrder: 'stroke fill'}}>ANTES DEL SIGUIENTE TURNO</div>
        </div>
      );
    }
    case 'tia': {
      const a = springy(prog(t, f.t0, f.t0 + 0.5));
      const items = ['Acumular +2 y +4', 'Robar hasta poder tirar', 'No ganar con especial'];
      return (
        <div style={{position: 'absolute', left: CX, top: 640, transform: `translate(-50%, -50%) scale(${a * out}) rotate(-4deg)`}}>
          <div style={{width: 700, background: '#fffaf0', border: `7px solid ${INK}`, borderRadius: 22, boxShadow: `0 14px 0 ${INK}`, padding: '24px 36px', backgroundImage: 'repeating-linear-gradient(transparent 0 58px, #b9d3f0 58px 61px)'}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 16, fontFamily: FUN, fontSize: 64, color: '#7a3b69'}}>
              <Emoji ch="👵" size={78} /> REGLAS DE LA TÍA
            </div>
            {items.map((it, i) => {
              const c = prog(t, f.cross[i], f.cross[i] + 0.35);
              return (
                <div key={i} style={{position: 'relative', fontFamily: SANS, fontWeight: 800, fontSize: 44, color: '#333', marginTop: 10}}>
                  {i + 1}. {it}
                  <div style={{position: 'absolute', left: 0, top: 26, height: 9, width: `${c * 100}%`, background: '#ff2a2a', borderRadius: 6, transform: 'rotate(-2deg)'}} />
                </div>
              );
            })}
            <div style={{marginTop: 12, fontFamily: FUN, fontSize: 52, color: '#ff2a2a', transform: `scale(${springy(prog(t, f.cross[2] + 0.3, f.cross[2] + 0.7))})`, transformOrigin: 'left'}}>NO OFICIAL</div>
          </div>
        </div>
      );
    }
    case 'bubble': {
      const p = project(cam, f.at);
      if (!p.ok) return null;
      const a = springy(prog(t, f.t0, f.t0 + 0.45));
      return (
        <div style={{position: 'absolute', left: clamp(p.x, 200, 800), top: clamp(p.y - 150, 240, 1100), transform: `translate(-50%, -50%) scale(${a * out}) rotate(-4deg)`}}>
          <div style={{background: f.color, border: `7px solid ${INK}`, borderRadius: 40, padding: '10px 36px 16px', boxShadow: `0 10px 0 ${INK}`, fontFamily: FUN, fontSize: 96, color: '#fff', WebkitTextStroke: `8px ${INK}`, paintOrder: 'stroke fill', position: 'relative'}}>
            {f.text}
            <div style={{position: 'absolute', left: '42%', bottom: -40, width: 0, height: 0, borderLeft: '22px solid transparent', borderRight: '22px solid transparent', borderTop: `40px solid ${INK}`}} />
          </div>
        </div>
      );
    }
    case 'turn': {
      const a = project(cam, seatToWorld(f.from, 0, 0.02, 0.34));
      const b = project(cam, seatToWorld(f.to, 0, 0.02, 0.34));
      const d = clamp(prog(t, f.t0, f.t0 + 0.6));
      const mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.25;
      const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.25;
      const path = `M${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
      return (
        <>
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: out}}>
            <path d={path} stroke={INK} strokeWidth={28} fill="none" strokeLinecap="round" strokeDasharray={`${d * 1400} 1400`} />
            <path d={path} stroke="#ffd84a" strokeWidth={14} fill="none" strokeLinecap="round" strokeDasharray={`${d * 1400} 1400`} />
            {d > 0.95 ? <circle cx={b.x} cy={b.y} r={26} fill="#ffd84a" stroke={INK} strokeWidth={8} /> : null}
          </svg>
          {f.text ? <Pill x={mx} y={my} text={f.text} color="#ffd84a" k={prog(t, f.t0 + 0.3, f.t0 + 0.6) * out} size={44} /> : null}
        </>
      );
    }
    case 'ff': {
      return (
        <div style={{position: 'absolute', right: 150, top: 240, opacity: (0.6 + 0.4 * Math.sin(t * 20)) * out, fontFamily: FUN, fontSize: 90, color: '#fff', WebkitTextStroke: `8px ${INK}`, paintOrder: 'stroke fill'}}>
          ▶▶
        </div>
      );
    }
    case 'flash':
      return <AbsoluteFill style={{background: '#fff', opacity: (1 - prog(t, f.t0, f.t1)) * 0.75}} />;
    case 'endcard': {
      const a = prog(t, f.t0, f.t0 + 0.45);
      const ti = springy(prog(t, f.t0 + 0.1, f.t0 + 0.8));
      const lo = springy(prog(t, f.t0 + 0.4, f.t0 + 1.1));
      const ct = springy(prog(t, f.t0 + 1.0, f.t0 + 1.6));
      return (
        <div style={{position: 'absolute', inset: 0}}>
          <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 32%, rgba(90,30,20,0.92), rgba(18,6,4,0.97))', opacity: a}} />
          <div style={{position: 'absolute', left: 0, width: W, top: 210, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <div style={{width: 560, height: 560, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,246,228,0.95) 0%, rgba(255,240,210,0.85) 45%, rgba(255,240,210,0) 70%)', transform: `scale(${lo})`}}>
              <Img src={staticFile('logos/stratego.png')} style={{width: 500, height: 500}} />
            </div>
            <div style={{marginTop: 20, transform: `scale(${ti}) rotate(-3deg)`, textAlign: 'center', fontFamily: FUN, fontSize: 118, lineHeight: 0.98, color: '#fff', WebkitTextStroke: `12px ${INK}`, paintOrder: 'stroke fill', textShadow: `0 12px 0 ${INK}`}}>
              ¿CUÁNTAS REGLAS
              <br />
              <span style={{color: YEL}}>JUGABAS MAL?</span>
            </div>
            <div style={{marginTop: 46, transform: `scale(${ct})`, display: 'flex', alignItems: 'center', gap: 14, background: YEL, border: `6px solid ${INK}`, borderRadius: 999, padding: '10px 30px', fontFamily: SANS, fontWeight: 900, fontSize: 38, color: INK}}>
              CONFIÉSALO EN LOS COMENTARIOS <Emoji ch="👀" size={56} />
            </div>
          </div>
        </div>
      );
    }
    default:
      return null;
  }
};

export const UnoOverlay: React.FC<{tl: Timeline; choreo: Choreo; t: number}> = ({tl, choreo, t}) => {
  const cam = choreo.camera(t);
  const end = choreo.fx.find((f) => f.kind === 'endcard');
  const inEnd = end ? t > end.t0 + 0.4 : false;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(8,3,2,0.55) 100%)'}} />
      {choreo.fx.map((f, i) => (
        <FxLayer key={i} f={f} t={t} cam={cam} />
      ))}
      {!inEnd ? <Subtitles tl={tl} t={t} /> : null}
      {/* marca de agua discreta */}
      {!inEnd ? (
        <Img src={staticFile('logos/stratego.png')} style={{position: 'absolute', left: 36, top: 170, width: 150, height: 150, opacity: 0.8, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.5))'}} />
      ) : null}
    </AbsoluteFill>
  );
};
