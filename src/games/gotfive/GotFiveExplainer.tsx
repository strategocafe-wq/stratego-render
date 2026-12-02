import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, CalculateMetadataFunction, continueRender, delayRender, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {fontsReady} from '../../explainer/fonts';
import {BRAND_FONT} from '../../lib/fonts';
import {promoFontsReady} from '../../promo/fonts';
import {makeChoreo} from './choreo';
import {GotFiveOverlay} from './Overlay';
import {prepareTiles} from './piezas';
import {buildTimeline, Voz} from './timeline';
import {GotFiveWorld} from './World';

export type GotFiveProps = {
  /** Locución medida (la rellena calculateMetadata desde public/voz/gotfive/voz.json). */
  voz: Voz | null;
  /** Hay pista musical/ambiente generada (public/voz/gotfive/musica.wav). */
  musica: boolean;
};
export const defaultGotFiveProps: GotFiveProps = {voz: null, musica: false};
export const GOTFIVE_FPS = 30;

export const calculateGotFiveMetadata: CalculateMetadataFunction<GotFiveProps> = async ({props}) => {
  let voz = props.voz;
  let musica = props.musica;
  try {
    if (!voz) {
      const r = await fetch(staticFile('voz/gotfive/voz.json'));
      if (r.ok) voz = (await r.json()) as Voz;
    }
  } catch {
    voz = null;
  }
  try {
    const m = await fetch(staticFile('voz/gotfive/musica.wav'), {method: 'HEAD'});
    musica = m.ok;
  } catch {
    musica = false;
  }
  const tl = buildTimeline(voz);
  return {durationInFrames: Math.ceil(tl.total * GOTFIVE_FPS), props: {...props, voz, musica}};
};

/** Lilita One (números de las fichas) + Montserrat + Pirata One (logo) antes de dibujar texturas. */
let lilita: Promise<void> | null = null;
const lilitaReady = () => {
  if (lilita) return lilita;
  const faces = [
    new FontFace(BRAND_FONT, `url(${staticFile('fonts/LilitaOne-latin.woff2')}) format('woff2')`, {unicodeRange: 'U+0000-00FF, U+2000-206F, U+2190-21FF, U+2212'}),
    new FontFace(BRAND_FONT, `url(${staticFile('fonts/LilitaOne-latin-ext.woff2')}) format('woff2')`, {unicodeRange: 'U+0100-024F, U+1E00-1EFF'}),
  ];
  lilita = Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff)))).then(() => undefined);
  return lilita;
};

const useReady = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('Got Five!: tipografías y texturas'));
  useEffect(() => {
    Promise.all([fontsReady(), promoFontsReady(), lilitaReady()])
      .catch((e) => console.warn(e))
      .then(() => {
        prepareTiles();
        setReady(true);
        continueRender(handle);
      });
  }, [handle]);
  return ready;
};

export const GotFiveExplainer: React.FC<GotFiveProps> = ({voz, musica}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const tl = useMemo(() => buildTimeline(voz), [voz]);
  const choreo = useMemo(() => makeChoreo(tl), [tl]);
  const ready = useReady();
  const t = frame / fps;
  const grey = choreo.world(t).grey;
  return (
    <AbsoluteFill style={{background: '#1a0f0a'}}>
      <AbsoluteFill style={{filter: grey > 0 ? `grayscale(${grey * 0.85}) brightness(${1 - grey * 0.25})` : undefined}}>
        {ready ? (
          <ThreeCanvas width={width} height={height} shadows gl={{antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping}} camera={{fov: 36, position: [1, 1, 1], near: 0.02, far: 40}}>
            <GotFiveWorld choreo={choreo} t={t} />
          </ThreeCanvas>
        ) : null}
      </AbsoluteFill>
      {ready ? <GotFiveOverlay tl={tl} choreo={choreo} t={t} /> : null}

      {/* Locución (una pista por frase, en su tiempo medido) */}
      {tl.clips.map((c) =>
        c.file ? (
          <Sequence key={c.id} from={Math.round(c.start * fps)} durationInFrames={Math.ceil((c.end - c.start) * fps) + 6} layout="none">
            <Audio src={staticFile(c.file)} volume={1} />
          </Sequence>
        ) : null,
      )}
      {/* Música original + ambiente de cafetería (generados por scripts/musica_gotfive.py) */}
      {musica ? <Audio src={staticFile('voz/gotfive/musica.wav')} volume={1} /> : null}
      {/* Efectos sincronizados con cada movimiento */}
      {choreo.cues.map((c, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(c.t * fps))} durationInFrames={Math.round(4 * fps)} layout="none">
          <Audio src={staticFile(`sfx/gotfive/${c.id}.wav`)} volume={c.vol * 0.62} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
