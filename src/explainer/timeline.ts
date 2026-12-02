/**
 * Línea de tiempo de un video explicativo: lista de escenas con su narración.
 * Si hay audio de voz (duraciones medidas), cada escena dura lo que su locución
 * más un pequeño margen; si no, usa su duración mínima.
 */
export type SceneDef = {
  id: string;
  /** Etiqueta corta de la sección (aparece arriba). */
  section: string;
  /** Texto de la narración (voz en off y subtítulos). */
  text: string;
  /** Duración mínima/por defecto en segundos. */
  seconds: number;
};

export type TimedScene = SceneDef & {
  index: number;
  from: number;
  duration: number;
  /** Fotogramas que dura la locución (para sincronizar subtítulos). */
  speechFrames: number;
  /** Retardo de la voz dentro de la escena. */
  speechDelay: number;
  audioFile?: string;
};

export type Timeline = {scenes: TimedScene[]; total: number; fps: number};

export type VoiceInfo = {files: Record<string, {file: string; seconds: number}>};

export const buildTimeline = (defs: SceneDef[], fps: number, voice?: VoiceInfo | null, pad = 0.3, lead = 0.1): Timeline => {
  let from = 0;
  const scenes = defs.map((d, index) => {
    const v = voice?.files[d.id];
    const speech = v ? v.seconds : d.seconds - pad;
    const seconds = v ? Math.max(d.seconds * 0.75, v.seconds + pad + lead) : d.seconds;
    const duration = Math.round(seconds * fps);
    const s: TimedScene = {
      ...d,
      index,
      from,
      duration,
      speechFrames: Math.max(1, Math.round(speech * fps)),
      speechDelay: Math.round(lead * fps),
      audioFile: v?.file,
    };
    from += duration;
    return s;
  });
  return {scenes, total: from, fps};
};

/** Escena activa en un fotograma y su tiempo local. */
export const sceneAt = (tl: Timeline, frame: number) => {
  const s = tl.scenes.find((x) => frame >= x.from && frame < x.from + x.duration) ?? tl.scenes[tl.scenes.length - 1];
  const local = frame - s.from;
  return {scene: s, local, t: Math.min(1, Math.max(0, local / s.duration))};
};

/** Progreso 0..1 de una escena concreta (0 antes, 1 después). */
export const sceneProgress = (tl: Timeline, id: string, frame: number) => {
  const s = tl.scenes.find((x) => x.id === id);
  if (!s) return 0;
  return Math.min(1, Math.max(0, (frame - s.from) / s.duration));
};

/** Convierte un tiempo normalizado de una escena (0..1) en fotograma global. */
export const at = (tl: Timeline, id: string, t: number) => {
  const s = tl.scenes.find((x) => x.id === id);
  if (!s) throw new Error(`Escena desconocida: ${id}`);
  return s.from + t * s.duration;
};
