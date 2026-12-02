import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, CalculateMetadataFunction, continueRender, delayRender, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {fontsReady} from '../../explainer/fonts';
import {buildTimeline, VoiceInfo} from '../../explainer/timeline';
import {createArt, SplendorArt} from './art';
import {makeChoreo} from './choreo';
import {SCENES} from './data';
import {buildFoley} from './foley';
import {SplendorOverlay} from './Overlay';
import {SplendorWorld} from './World';

export type SplendorProps = {
  /** Información de la voz en off (la rellena calculateMetadata si existen los audios). */
  voz: VoiceInfo | null;
  subtitulos: boolean;
  /** Hay música generada (public/voz/splendor/musica.wav, scripts/musica_splendor.py). */
  musica?: boolean;
};

export const defaultSplendorProps: SplendorProps = {voz: null, subtitulos: true};
export const SPLENDOR_FPS = 30;

/**
 * Narración: public/narracion/splendor/voz.json (ElevenLabs, voz de Chris; scripts/voz_elevenlabs.py).
 * Si no existe, usa la antigua de Piper (public/voz/splendor/voz.json) o duraciones fijas.
 */
export const calculateSplendorMetadata: CalculateMetadataFunction<SplendorProps> = async ({props}) => {
  let voz: VoiceInfo | null = props.voz;
  let musica = props.musica;
  if (!voz) {
    try {
      const r = await fetch(staticFile('narracion/splendor/voz.json'));
      if (r.ok) {
        const j = (await r.json()) as {clips: Record<string, {file: string; seconds: number}>};
        voz = {files: Object.fromEntries(Object.entries(j.clips).map(([k, c]) => [k, {file: c.file, seconds: c.seconds}]))};
      }
    } catch {
      voz = null;
    }
  }
  if (!voz) {
    try {
      const res = await fetch(staticFile('voz/splendor/voz.json'));
      if (res.ok) voz = (await res.json()) as VoiceInfo;
    } catch {
      voz = null;
    }
  }
  try {
    musica = (await fetch(staticFile('voz/splendor/musica.wav'), {method: 'HEAD'})).ok;
  } catch {
    musica = false;
  }
  const tl = buildTimeline(SCENES, SPLENDOR_FPS, voz);
  return {durationInFrames: tl.total, props: {...props, voz, musica}};
};

/** Las texturas se dibujan cuando la tipografía ya está cargada. */
const useArt = () => {
  const [art, setArt] = useState<SplendorArt | null>(null);
  const [handle] = useState(() => delayRender('Preparando texturas de Splendor'));
  useEffect(() => {
    fontsReady().then(() => setArt(createArt()));
  }, []);
  useEffect(() => {
    if (art) continueRender(handle);
  }, [art, handle]);
  return art;
};

/** Video explicativo: "Cómo jugar Splendor en 1 minuto". */
export const SplendorExplainer: React.FC<SplendorProps> = ({voz, subtitulos, musica}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const timeline = useMemo(() => buildTimeline(SCENES, fps, voz), [fps, voz]);
  const choreo = useMemo(() => makeChoreo(timeline), [timeline]);
  const foley = useMemo(() => buildFoley(choreo, timeline, timeline.total), [choreo, timeline]);
  // ventanas de voz para agachar la música
  const habla = useMemo(() => timeline.scenes.filter((x) => x.audioFile).map((x) => [x.from + x.speechDelay, x.from + x.speechDelay + x.speechFrames] as const), [timeline]);
  const art = useArt();
  return (
    <AbsoluteFill style={{background: '#141a2e'}}>
      {art ? (
        <ThreeCanvas width={width} height={height} shadows gl={{antialias: true, preserveDrawingBuffer: true}} camera={{fov: 40, position: [0, 3, 3], near: 0.02, far: 60}}>
          <SplendorWorld choreo={choreo} frame={frame} fps={fps} art={art} />
        </ThreeCanvas>
      ) : null}
      <SplendorOverlay timeline={timeline} choreo={choreo} frame={frame} showSubtitles={subtitulos} />
      {timeline.scenes.map((s) =>
        s.audioFile ? (
          <Sequence key={s.id} from={s.from + s.speechDelay} durationInFrames={s.duration} layout="none">
            <Audio src={staticFile(s.audioFile)} />
          </Sequence>
        ) : null,
      )}
      {musica ? (
        <Audio
          src={staticFile('voz/splendor/musica.wav')}
          volume={(f) => {
            let d = 99;
            for (const [a, b] of habla) d = Math.min(d, f < a ? a - f : f > b ? f - b : 0);
            return 0.35 + 0.65 * Math.min(1, d / 8);
          }}
        />
      ) : null}
      {foley.map((c, i) => (
        <Sequence key={`fx${i}`} from={c.f} durationInFrames={90} layout="none">
          <Audio src={staticFile(`sfx/splendor/${c.id}.wav`)} volume={c.vol * 0.6} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
