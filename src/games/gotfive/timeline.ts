import guion from './guion.json';

/**
 * Línea de tiempo dirigida por la narración. scripts/voz_narracion.py genera primero la locución,
 * mide cada frase y escribe public/voz/gotfive/voz.json con el inicio exacto de cada clip; las
 * escenas, los movimientos y los efectos se sincronizan con esos tiempos.
 * Sin locución (vista previa local) se estiman con la misma fórmula que el script (143 ppm).
 */
export type Clip = {id: string; escena: string; pausa: number; texto: string; tts: string; claves: string[]};
export type TimedClip = Clip & {start: number; end: number; file?: string};
export type Voz = {
  voz?: string;
  ppm?: number;
  anunciado: number;
  total: number;
  estimado?: boolean;
  clips: Record<string, {file?: string; start: number; seconds: number}>;
};

export type Timeline = {
  clips: TimedClip[];
  total: number;
  anunciado: number;
  byId: Record<string, TimedClip>;
  scenes: Record<string, {start: number; end: number}>;
  hasVoice: boolean;
};

const CLIPS = guion.clips as Clip[];

export const palabras = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
export const NUMEROS: Record<number, string> = {60: 'sesenta', 70: 'setenta', 80: 'ochenta', 90: 'noventa', 100: 'cien', 110: 'ciento diez', 120: 'ciento veinte'};
export const redondeaAnuncio = (total: number) => Math.ceil((total + 0.25) / 10) * 10;

const estimar = (): Voz => {
  const pps = guion.ppm_objetivo / 60;
  let t = guion.inicio;
  let anunciado = 90;
  for (let iter = 0; iter < 3; iter++) {
    t = guion.inicio;
    const clips: Voz['clips'] = {};
    for (const c of CLIPS) {
      t += c.pausa;
      const sec = (palabras(c.tts.replace('{N}', NUMEROS[anunciado] ?? String(anunciado))) / pps) * 0.86 + 0.1;
      clips[c.id] = {start: t, seconds: sec};
      t += sec;
    }
    const total = t + guion.cola;
    const n = redondeaAnuncio(total);
    if (n === anunciado || iter === 2) return {anunciado: n, total, clips, estimado: true};
    anunciado = n;
  }
  throw new Error('inalcanzable');
};

export const buildTimeline = (voz: Voz | null): Timeline => {
  const v = voz && voz.clips && Object.keys(voz.clips).length === CLIPS.length ? voz : estimar();
  const clips: TimedClip[] = CLIPS.map((c) => {
    const info = v.clips[c.id];
    const n = String(v.anunciado);
    return {
      ...c,
      texto: c.texto.replace('{N}', n),
      claves: c.claves.map((k) => k.replace('{N}', n)),
      start: info.start,
      end: info.start + info.seconds,
      file: info.file,
    };
  });
  const byId = Object.fromEntries(clips.map((c) => [c.id, c]));
  const scenes: Timeline['scenes'] = {};
  clips.forEach((c, i) => {
    const s = scenes[c.escena];
    const nextStart = i + 1 < clips.length ? clips[i + 1].start - clips[i + 1].pausa * 0.5 : v.total;
    if (!s) scenes[c.escena] = {start: i === 0 ? 0 : c.start - c.pausa * 0.5, end: nextStart};
    else s.end = nextStart;
  });
  return {clips, total: v.total, anunciado: v.anunciado, byId, scenes, hasVoice: !v.estimado && clips.some((c) => !!c.file)};
};

/**
 * Tiempo (s) relativo a un clip: `at(tl, 'c08', 0.5)` = 0,5 s después de que empiece c08;
 * con `rel` se usa la fracción de su duración: `at(tl, 'c08', 0, 0.5)` = a la mitad de la frase.
 */
export const at = (tl: Timeline, id: string, offset = 0, rel = 0) => {
  const c = tl.byId[id];
  if (!c) throw new Error(`Clip desconocido: ${id}`);
  return c.start + rel * (c.end - c.start) + offset;
};
export const endOf = (tl: Timeline, id: string, offset = 0) => tl.byId[id].end + offset;
