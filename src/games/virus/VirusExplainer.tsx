import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, CalculateMetadataFunction, continueRender, delayRender, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {fontsReady} from '../../explainer/fonts';
import {BRAND_FONT} from '../../lib/fonts';
import {promoFontsReady} from '../../promo/fonts';
import {prepareVirusCards} from './cartas';
import {makeChoreo} from './choreo';
import {VirusOverlay} from './Overlay';
import {buildTimeline, Voz} from './timeline';
import {VirusWorld} from './World';

export type VirusProps = {voz: Voz | null; musica: boolean; hasta?: number};
export const defaultVirusProps: VirusProps = {voz: null, musica: false};
export const VIRUS_FPS = 30;

export const calculateVirusMetadata: CalculateMetadataFunction<VirusProps> = async ({props}) => {
  let voz = props.voz;
  let musica = props.musica;
  try {
    if (!voz) {
      const r = await fetch(staticFile('narracion/virus/voz.json'));
      if (r.ok) voz = (await r.json()) as Voz;
    }
  } catch {
    voz = null;
  }
  try {
    musica = (await fetch(staticFile('voz/virus/musica.wav'), {method: 'HEAD'})).ok;
  } catch {
    musica = false;
  }
  const tl = buildTimeline(voz);
  const total = props.hasta ? Math.min(props.hasta, tl.total) : tl.total;
  return {durationInFrames: Math.ceil(total * VIRUS_FPS), props: {...props, voz, musica}};
};

let lilita: Promise<void> | null = null;
const lilitaReady = () => {
  if (lilita) return lilita;
  const faces = [
    new FontFace(BRAND_FONT, `url(${staticFile('fonts/LilitaOne-latin.woff2')}) format('woff2')`, {unicodeRange: 'U+0000-00FF, U+2000-206F, U+2190-21FF, U+2212, U+25B6'}),
    new FontFace(BRAND_FONT, `url(${staticFile('fonts/LilitaOne-latin-ext.woff2')}) format('woff2')`, {unicodeRange: 'U+0100-024F, U+1E00-1EFF'}),
  ];
  lilita = Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff)))).then(() => undefined);
  return lilita;
};

const useReady = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('Virus: tipografías y cartas'));
  useEffect(() => {
    Promise.all([fontsReady(), promoFontsReady(), lilitaReady()])
      .catch((e) => console.warn(e))
      .then(() => {
        prepareVirusCards();
        setReady(true);
        continueRender(handle);
      });
  }, [handle]);
  return ready;
};

export const VirusExplainer: React.FC<VirusProps> = ({voz, musica}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const tl = useMemo(() => buildTimeline(voz), [voz]);
  const choreo = useMemo(() => makeChoreo(tl), [tl]);
  const ready = useReady();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{background: '#1a0f0a'}}>
      <AbsoluteFill>
        {ready ? (
          <ThreeCanvas width={width} height={height} shadows gl={{antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping}} camera={{fov: 40, position: [0, 1, 1], near: 0.01, far: 40}}>
            <VirusWorld choreo={choreo} t={t} />
          </ThreeCanvas>
        ) : null}
      </AbsoluteFill>
      {ready ? <VirusOverlay tl={tl} choreo={choreo} t={t} /> : null}
      {tl.clips.map((c) =>
        c.file ? (
          <Sequence key={c.id} from={Math.round(c.start * fps)} durationInFrames={Math.ceil((c.end - c.start) * fps) + 8} layout="none">
            <Audio src={staticFile(c.file)} />
          </Sequence>
        ) : null,
      )}
      {musica ? <Audio src={staticFile('voz/virus/musica.wav')} /> : null}
      {choreo.cues.map((c, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(c.t * fps))} durationInFrames={Math.round(4 * fps)} layout="none">
          <Audio src={staticFile(`sfx/virus/${c.id}.wav`)} volume={c.vol * 0.55} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
