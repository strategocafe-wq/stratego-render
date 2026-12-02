import guion from './guion.json';

/**
 * Línea de tiempo dirigida por la narración (public/narracion/uno/voz.json, la genera
 * scripts/voz_elevenlabs.py). Sin narración se estiman tiempos a 150 ppm.
 */
export type Clip = {id: string; escena: string; pausa: number; texto: string; tts: string; claves: string[]};
export type TimedClip = Clip & {start: number; end: number; file?: string};
export type Voz = {total: number; clips: Record<string, {file?: string; start: number; seconds: number}>};
export type Timeline = {clips: TimedClip[]; byId: Record<string, TimedClip>; total: number; scenes: Record<string, {start: number; end: number}>};

const CLIPS = guion.clips as unknown as Clip[];

const estimar = (): Voz => {
  let t = guion.inicio;
  const clips: Voz['clips'] = {};
  for (const c of CLIPS) {
    t += c.pausa;
    const s = c.texto.split(/\s+/).length / 2.5 + 0.2;
    clips[c.id] = {start: t, seconds: s};
    t += s;
  }
  return {total: t + guion.cola, clips};
};

export const buildTimeline = (voz: Voz | null): Timeline => {
  const v = voz && Object.keys(voz.clips).length === CLIPS.length ? voz : estimar();
  const clips = CLIPS.map((c) => ({...c, start: v.clips[c.id].start, end: v.clips[c.id].start + v.clips[c.id].seconds, file: v.clips[c.id].file}));
  const byId = Object.fromEntries(clips.map((c) => [c.id, c]));
  const scenes: Timeline['scenes'] = {};
  clips.forEach((c, i) => {
    const next = i + 1 < clips.length ? clips[i + 1].start - clips[i + 1].pausa * 0.5 : v.total;
    if (!scenes[c.escena]) scenes[c.escena] = {start: i === 0 ? 0 : c.start - c.pausa * 0.5, end: next};
    else scenes[c.escena].end = next;
  });
  return {clips, byId, total: v.total, scenes};
};

/** Momento (s) en que se pronuncia una palabra del clip (estimación por longitud de las palabras). */
export const wordTime = (c: TimedClip, word: string) => {
  const words = c.texto.split(/\s+/);
  const w = words.map((x) => x.replace(/[^\p{L}\p{N}]/gu, '').length + 1.6 + (/[,.:;!?…]$/.test(x) ? 2.5 : 0));
  const tot = w.reduce((a, b) => a + b, 0);
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ+]/g, '');
  let acc = 0;
  for (let i = 0; i < words.length; i++) {
    if (norm(words[i]) === norm(word)) return c.start + (acc / tot) * (c.end - c.start);
    acc += w[i];
  }
  return c.start + (c.end - c.start) * 0.5;
};
