import React from 'react';
import {AbsoluteFill, interpolate, spring, useVideoConfig} from 'remotion';
import {UI_FONT} from '../explainer/fonts';
import {TimedScene} from '../explainer/timeline';
import {BRAND_FONT} from './fonts';

export const SANS = `"${UI_FONT}", Arial, sans-serif`;
export const GOTHIC = `"${BRAND_FONT}", serif`;
export const YELLOW = '#ffd53d';
export const RED = '#c8102e';
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const norm = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]/g, '');

/** Palabras de una escena con el fotograma (local) en que se pronuncian. */
export const wordTimes = (scene: TimedScene) => {
  const words = scene.text.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => w.length + 2);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  return words.map((w, i) => {
    const f = scene.speechDelay + (acc / total) * scene.speechFrames;
    acc += weights[i];
    return {word: w, key: norm(w), frame: f};
  });
};
/** Fotograma global en que se dice una palabra (o un tiempo relativo si no aparece). */
export const wordAt = (scene: TimedScene, word: string, fallback = 0.5) => {
  const hit = wordTimes(scene).find((w) => w.key === norm(word));
  return scene.from + (hit ? hit.frame : fallback * scene.duration);
};

/**
 * Subtítulos dinámicos estilo reel: aparecen palabra a palabra con un pequeño
 * "pop"; las palabras clave se pintan de amarillo.
 */
export const PromoSubtitles: React.FC<{scene: TimedScene; local: number; keywords: string[]; top?: number}> = ({scene, local, keywords, top = 1180}) => {
  const words = wordTimes(scene);
  const keys = new Set(keywords.map(norm));
  // Bloques de hasta ~22 caracteres; se muestra el bloque de la palabra actual
  const groups: number[][] = [];
  let cur: number[] = [];
  let len = 0;
  words.forEach((w, i) => {
    if (cur.length && (len + w.word.length > 22 || /[.?!,]$/.test(words[cur[cur.length - 1]].word))) {
      groups.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(i);
    len += w.word.length + 1;
  });
  if (cur.length) groups.push(cur);
  let current = 0;
  words.forEach((w, i) => {
    if (local >= w.frame) current = i;
  });
  if (local < words[0].frame - 2) return null;
  const g = groups.find((gr) => gr.includes(current)) ?? groups[0];
  return (
    <AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
      <div style={{marginTop: top, width: 940, textAlign: 'center', lineHeight: 1.12}}>
        {g.map((i) => {
          const w = words[i];
          const age = local - w.frame;
          if (age < 0) return null;
          const s = clamp01(age / 4);
          const isKey = keys.has(w.key);
          return (
            <span
              key={i}
              style={{
                display: 'inline-block',
                margin: '0 12px',
                fontFamily: SANS,
                fontWeight: 900,
                fontSize: isKey ? 92 : 84,
                textTransform: 'uppercase',
                color: isKey ? YELLOW : '#ffffff',
                transform: `scale(${0.6 + 0.4 * s + (i === current ? 0.06 : 0)})`,
                opacity: s,
                WebkitTextStroke: '3px rgba(0,0,0,0.85)',
                textShadow: '0 6px 0 rgba(0,0,0,0.55), 0 0 28px rgba(0,0,0,0.6)',
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Etiqueta tipo sticker que salta en un fotograma dado. */
export const Sticker: React.FC<{
  frame: number;
  at: number;
  until: number;
  children: React.ReactNode;
  x: number;
  y: number;
  rotate?: number;
  bg?: string;
  color?: string;
  size?: number;
}> = ({frame, at, until, children, x, y, rotate = -4, bg = YELLOW, color = '#1a1205', size = 54}) => {
  const {fps} = useVideoConfig();
  if (frame < at || frame > until) return null;
  const s = spring({frame: frame - at, fps, config: {damping: 9, stiffness: 180}});
  const out = clamp01((until - frame) / 6);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) rotate(${rotate}deg) scale(${s * (0.4 + 0.6 * out)})`,
        opacity: out,
        background: bg,
        color,
        fontFamily: SANS,
        fontWeight: 900,
        fontSize: size,
        padding: '14px 30px',
        borderRadius: 22,
        boxShadow: '0 14px 40px rgba(0,0,0,0.5)',
        whiteSpace: 'nowrap',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        textTransform: 'uppercase',
      }}
    >
      {children}
    </div>
  );
};

/** Título de apertura: «Lugares que no sabías que existían en ORIZABA». */
export const IntroTitle: React.FC<{frame: number; from: number; to: number}> = ({frame, from, to}) => {
  const {fps} = useVideoConfig();
  if (frame < from || frame > to) return null;
  const a = spring({frame: frame - from, fps, config: {damping: 14}});
  const b = spring({frame: frame - from - 10, fps, config: {damping: 8, stiffness: 120}});
  const c = spring({frame: frame - from - 22, fps, config: {damping: 12}});
  const out = clamp01((to - frame) / 10);
  const glow = 0.75 + 0.25 * Math.sin(frame * 0.4);
  return (
    <AbsoluteFill style={{alignItems: 'center', opacity: out}}>
      <div style={{marginTop: 250, textAlign: 'center', fontFamily: SANS}}>
        <div style={{fontWeight: 900, fontSize: 66, color: '#fff', lineHeight: 1.08, transform: `translateY(${(1 - a) * -60}px)`, opacity: a, textShadow: '0 6px 24px rgba(0,0,0,0.8)', padding: '0 70px'}}>
          LUGARES QUE NO SABÍAS
          <br />
          QUE EXISTÍAN EN
        </div>
        <div
          style={{
            fontWeight: 900,
            fontSize: 170,
            letterSpacing: 6,
            color: YELLOW,
            marginTop: 10,
            transform: `scale(${0.3 + 0.7 * b})`,
            textShadow: `0 0 ${30 * glow}px rgba(255,213,61,0.9), 0 0 ${80 * glow}px rgba(255,160,0,0.6), 0 8px 0 #7a4b00`,
          }}
        >
          ORIZABA
        </div>
        <div style={{display: 'inline-block', marginTop: 16, fontWeight: 900, fontSize: 46, color: '#1a1205', background: '#fff', borderRadius: 40, padding: '8px 34px', transform: `scale(${c})`}}>PARTE 1</div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Logotipo de Stratego Café y Juegos reconstruido en vectores a partir del vinil
 * del local (taza roja con dos dados, «STRATEGO» gótico, «CAFÉ Y JUEGOS» en rojo).
 * Si existe un archivo original del logo se puede usar `src` en su lugar.
 */
export const StrategoLogo: React.FC<{width?: number; src?: string}> = ({width = 520, src}) => {
  if (src) return <img src={src} style={{width}} />;
  const die = (x: number, y: number, r: number, pips: Array<[number, number]>) => (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <rect x={-26} y={-26} width={52} height={52} rx={9} fill="#fff" stroke="#1d1b1a" strokeWidth={4} />
      {pips.map(([px, py], i) => (
        <circle key={i} cx={px} cy={py} r={5} fill="#1d1b1a" />
      ))}
    </g>
  );
  return (
    <svg width={width} viewBox="0 0 520 430">
      {die(258, 48, 22, [[-12, -12], [0, 0], [12, 12]])}
      {die(232, 118, -16, [[-12, -12], [12, -12], [-12, 12], [12, 12]])}
      {/* taza */}
      <path d="M170 130 h150 l-14 120 q-4 26 -30 26 h-62 q-26 0 -30 -26 z" fill={RED} />
      <path d="M318 160 q48 -4 46 40 q-2 40 -56 44" fill="none" stroke={RED} strokeWidth={16} strokeLinecap="round" />
      <ellipse cx={245} cy={132} rx={75} ry={12} fill="#8e0b1f" />
      <text x={260} y={360} textAnchor="middle" fontFamily={GOTHIC} fontSize={112} fill="#141414">
        STRATEGO
      </text>
      <text x={260} y={412} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={36} letterSpacing={6} fill={RED}>
        CAFÉ Y JUEGOS
      </text>
    </svg>
  );
};

const Icon: React.FC<{d: string; size?: number}> = ({d, size = 56}) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path d={d} fill="none" stroke="#1a1205" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const ICON_SAVE = 'M6 3h12v18l-6-4-6 4z';
export const ICON_SHARE = 'M4 12v7h16v-7M12 3v12M7 8l5-5 5 5';
export const ICON_PIN = 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z';
export const PromoIcon = Icon;

/** Tarjeta final: logo + pregunta + llamada a guardar y compartir. */
export const EndCard: React.FC<{frame: number; from: number; ctaFrom: number; logoSrc?: string}> = ({frame, from, ctaFrom, logoSrc}) => {
  const {fps} = useVideoConfig();
  if (frame < from) return null;
  const a = spring({frame: frame - from, fps, config: {damping: 13}});
  const q = spring({frame: frame - from - 12, fps, config: {damping: 10}});
  const c1 = spring({frame: frame - ctaFrom, fps, config: {damping: 9, stiffness: 160}});
  const c2 = spring({frame: frame - ctaFrom - 8, fps, config: {damping: 9, stiffness: 160}});
  const bounce = 1 + Math.max(0, Math.sin((frame - ctaFrom) * 0.25)) * 0.05;
  return (
    <AbsoluteFill style={{alignItems: 'center'}}>
      <div style={{marginTop: 300, background: 'rgba(255,250,240,0.96)', borderRadius: 40, padding: '34px 40px 20px', transform: `scale(${a}) rotate(${(1 - a) * -6}deg)`, boxShadow: '0 30px 80px rgba(0,0,0,0.55)'}}>
        <StrategoLogo width={560} src={logoSrc} />
      </div>
      <div
        style={{
          marginTop: 60,
          fontFamily: SANS,
          fontWeight: 900,
          fontSize: 78,
          color: '#fff',
          textAlign: 'center',
          lineHeight: 1.05,
          transform: `scale(${q})`,
          textShadow: '0 6px 0 rgba(0,0,0,0.5), 0 0 30px rgba(0,0,0,0.6)',
        }}
      >
        ¿YA CONOCÍAS
        <br />
        <span style={{color: YELLOW}}>ESTE LUGAR?</span>
      </div>
      {frame >= ctaFrom ? (
        <div style={{display: 'flex', gap: 30, marginTop: 50}}>
          {[
            [ICON_SAVE, 'Guárdalo', c1],
            [ICON_SHARE, 'Compártelo', c2],
          ].map(([d, label, s]) => (
            <div
              key={label as string}
              style={{display: 'flex', alignItems: 'center', gap: 14, background: YELLOW, borderRadius: 30, padding: '16px 30px', fontFamily: SANS, fontWeight: 900, fontSize: 44, color: '#1a1205', transform: `scale(${(s as number) * bounce})`}}
            >
              <Icon d={d as string} />
              {label as string}
            </div>
          ))}
        </div>
      ) : null}
      <div style={{position: 'absolute', bottom: 120, display: 'flex', alignItems: 'center', gap: 10, fontFamily: SANS, fontWeight: 800, fontSize: 40, color: '#fff', opacity: interpolate(frame, [from + 20, from + 35], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
        <svg width={44} height={44} viewBox="0 0 24 24">
          <path d={ICON_PIN} fill="none" stroke={YELLOW} strokeWidth={2.4} />
        </svg>
        Orizaba, Veracruz
      </div>
    </AbsoluteFill>
  );
};
