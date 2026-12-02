import React from 'react';
import {AbsoluteFill, interpolate, spring, useVideoConfig} from 'remotion';
import {Shot, projectPoint} from '../camera';
import {UI_FONT} from '../fonts';
import {TimedScene, Timeline} from '../timeline';

export const THEME = {
  font: `"${UI_FONT}", "Helvetica Neue", Arial, sans-serif`,
  ink: '#ffffff',
  accent: '#ffd36b',
  panel: 'rgba(14, 18, 32, 0.78)',
  panelBorder: 'rgba(255, 211, 107, 0.35)',
  shadow: '0 18px 50px rgba(0,0,0,0.45)',
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// ------------------------------------------------------------------ Subtítulos
/** Divide un texto en bloques legibles (máx. caracteres por bloque). */
export const chunkText = (text: string, maxChars = 30) => {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[][] = [];
  let cur: string[] = [];
  for (const w of words) {
    const len = [...cur, w].join(' ').length;
    if (cur.length && (len > maxChars || /[.?!:]$/.test(cur[cur.length - 1]))) {
      chunks.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) chunks.push(cur);
  return chunks;
};

/**
 * Subtítulos animados sincronizados con la locución: el texto se reparte en
 * bloques y cada palabra se ilumina cuando "se dice" (tiempo proporcional a sus letras).
 */
export const Subtitles: React.FC<{scene: TimedScene; local: number; bottom?: number}> = ({scene, local, bottom = 250}) => {
  const chunks = chunkText(scene.text);
  const all = chunks.flat();
  const weights = all.map((w) => w.length + 2);
  const total = weights.reduce((a, b) => a + b, 0);
  const t = (local - scene.speechDelay) / scene.speechFrames;
  // índice de palabra actual
  let acc = 0;
  let wordIdx = all.length - 1;
  for (let i = 0; i < all.length; i++) {
    acc += weights[i] / total;
    if (t < acc) {
      wordIdx = i;
      break;
    }
  }
  if (t < 0) wordIdx = 0;
  let chunkIdx = 0;
  let count = 0;
  for (let c = 0; c < chunks.length; c++) {
    if (wordIdx < count + chunks[c].length) {
      chunkIdx = c;
      break;
    }
    count += chunks[c].length;
  }
  const firstWord = chunks.slice(0, chunkIdx).flat().length;
  const appear = clamp01((local - 2) / 6);
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: bottom, pointerEvents: 'none'}}>
      <div
        key={chunkIdx}
        style={{
          fontFamily: THEME.font,
          fontWeight: 800,
          fontSize: 58,
          lineHeight: 1.2,
          color: THEME.ink,
          textAlign: 'center',
          maxWidth: 900,
          padding: '22px 36px',
          borderRadius: 28,
          background: THEME.panel,
          boxShadow: THEME.shadow,
          border: `2px solid ${THEME.panelBorder}`,
          opacity: appear,
          transform: `translateY(${(1 - appear) * 20}px)`,
        }}
      >
        {chunks[chunkIdx].map((w, i) => {
          const gi = firstWord + i;
          const said = gi <= wordIdx;
          return (
            <span key={i} style={{color: gi === wordIdx ? THEME.accent : said ? '#ffffff' : 'rgba(255,255,255,0.55)', transition: 'none'}}>
              {w}
              {i < chunks[chunkIdx].length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ Cabecera de sección + progreso
export const SectionHeader: React.FC<{timeline: Timeline; frame: number; scene: TimedScene; local: number; hideOn?: string[]}> = ({timeline, frame, scene, local, hideOn = []}) => {
  const {fps} = useVideoConfig();
  const sp = spring({frame: local, fps, config: {damping: 16, stiffness: 140}});
  const progress = frame / timeline.total;
  const hidden = hideOn.includes(scene.id);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {/* barra de progreso */}
      <div style={{position: 'absolute', top: 70, left: 70, right: 70, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.15)'}}>
        <div style={{width: `${progress * 100}%`, height: '100%', borderRadius: 4, background: THEME.accent}} />
      </div>
      {!hidden ? (
        <div
          style={{
            position: 'absolute',
            top: 112,
            left: 70,
            fontFamily: THEME.font,
            fontWeight: 800,
            fontSize: 34,
            letterSpacing: 3,
            color: '#141a2b',
            background: THEME.accent,
            padding: '12px 26px',
            borderRadius: 40,
            textTransform: 'uppercase',
            transform: `translateX(${(1 - sp) * -60}px)`,
            opacity: sp,
            boxShadow: THEME.shadow,
          }}
        >
          {scene.section}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ Etiqueta anclada a un punto 3D
export type Label3DProps = {
  point: [number, number, number];
  text: string;
  shots: Shot[];
  frame: number;
  /** Fotograma (global) en que aparece y desaparece. */
  from: number;
  to: number;
  /** Desplazamiento del rótulo respecto al punto (píxeles). */
  offset?: [number, number];
  color?: string;
  textColor?: string;
  size?: number;
  icon?: React.ReactNode;
};

export const Label3D: React.FC<Label3DProps> = ({point, text, shots, frame, from, to, offset = [0, -120], color = '#ffffff', textColor = '#141a2b', size = 38, icon}) => {
  const {width, height, fps} = useVideoConfig();
  if (frame < from || frame > to) return null;
  const p = projectPoint(point, shots, frame, fps, width, height);
  if (!p.visible) return null;
  const inT = spring({frame: frame - from, fps, config: {damping: 14, stiffness: 160}});
  const outT = clamp01((to - frame) / 6);
  const k = Math.min(inT, outT);
  const lx = p.x + offset[0];
  const ly = p.y + offset[1];
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <svg width={width} height={height} style={{position: 'absolute', left: 0, top: 0, opacity: k}}>
        <line x1={p.x} y1={p.y} x2={p.x + (lx - p.x) * k} y2={p.y + (ly - p.y) * k} stroke={color} strokeWidth={4} strokeLinecap="round" />
        <circle cx={p.x} cy={p.y} r={10 * k} fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth={3} />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: lx,
          top: ly,
          transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * k})`,
          opacity: k,
          fontFamily: THEME.font,
          fontWeight: 800,
          fontSize: size,
          color: textColor,
          background: color,
          padding: '10px 22px',
          borderRadius: 18,
          whiteSpace: 'nowrap',
          boxShadow: THEME.shadow,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        {icon}
        {text}
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ Rótulo grande / contador
export const Callout: React.FC<{
  frame: number;
  from: number;
  to: number;
  children: React.ReactNode;
  top?: number;
  sub?: string;
  accent?: string;
}> = ({frame, from, to, children, top = 330, sub, accent = THEME.accent}) => {
  const {fps} = useVideoConfig();
  if (frame < from || frame > to) return null;
  const s = spring({frame: frame - from, fps, config: {damping: 12, stiffness: 150}});
  const out = clamp01((to - frame) / 8);
  return (
    <AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
      <div
        style={{
          marginTop: top,
          fontFamily: THEME.font,
          fontWeight: 900,
          fontSize: 92,
          color: accent,
          textAlign: 'center',
          lineHeight: 1,
          transform: `scale(${0.5 + 0.5 * s})`,
          opacity: Math.min(s, out),
          textShadow: '0 8px 30px rgba(0,0,0,0.55)',
        }}
      >
        {children}
        {sub ? (
          <div>
          <div style={{display: 'inline-block', fontSize: 40, fontWeight: 700, color: '#ffffff', marginTop: 18, letterSpacing: 1, background: THEME.panel, padding: '10px 26px', borderRadius: 22, textShadow: 'none'}}>{sub}</div>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/** Número que cuenta de `fromValue` a `toValue` entre dos fotogramas. */
export const countUp = (frame: number, a: number, b: number, fromValue: number, toValue: number) => {
  const t = clamp01((frame - a) / Math.max(1, b - a));
  const e = 1 - Math.pow(1 - t, 3);
  return Math.round(fromValue + (toValue - fromValue) * e);
};

/** Píldora de "Acción n/4" con título. */
export const StepBadge: React.FC<{frame: number; from: number; to: number; step: string; title: string; top?: number}> = ({frame, from, to, step, title, top = 210}) => {
  const {fps} = useVideoConfig();
  if (frame < from || frame > to) return null;
  const s = spring({frame: frame - from, fps, config: {damping: 14, stiffness: 140}});
  const out = clamp01((to - frame) / 6);
  return (
    <AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
      <div
        style={{
          marginTop: top,
          display: 'flex',
          alignItems: 'center',
          gap: 22,
          fontFamily: THEME.font,
          opacity: Math.min(s, out),
          transform: `translateY(${(1 - s) * -30}px)`,
          background: THEME.panel,
          border: `2px solid ${THEME.panelBorder}`,
          borderRadius: 30,
          padding: '18px 30px',
          boxShadow: THEME.shadow,
        }}
      >
        <div style={{fontWeight: 900, fontSize: 40, color: '#141a2b', background: THEME.accent, borderRadius: 20, padding: '6px 18px'}}>{step}</div>
        <div style={{fontWeight: 800, fontSize: 44, color: '#fff'}}>{title}</div>
      </div>
    </AbsoluteFill>
  );
};

/** Fundido para transiciones entre escenas. */
export const fade = (local: number, duration: number, inF = 8, outF = 8) =>
  Math.min(interpolate(local, [0, inF], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), interpolate(local, [duration - outF, duration], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
