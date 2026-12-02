import React from 'react';
import {Composition} from 'remotion';
import {calculateGotFiveMetadata, defaultGotFiveProps, GOTFIVE_FPS, GotFiveExplainer} from './games/gotfive/GotFiveExplainer';
import {GotFivePersonajes} from './games/gotfive/Personajes';
import {calculateSplendorMetadata, defaultSplendorProps, SPLENDOR_FPS, SplendorExplainer} from './games/splendor/SplendorExplainer';
import {calculateUnoMetadata, defaultUnoProps, UNO_FPS, UnoExplainer} from './games/uno/UnoExplainer';
import {calculateVirusMetadata, defaultVirusProps, VIRUS_FPS, VirusExplainer} from './games/virus/VirusExplainer';

/**
 * Videos que se renderizan en este repositorio público (motor de render de Stratego Café y Juegos).
 * Para añadir un video nuevo: crea su carpeta en src/games/<juego>/ y regístralo aquí.
 */
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="SplendorExplicado" component={SplendorExplainer} durationInFrames={1800} fps={SPLENDOR_FPS} width={1080} height={1920} defaultProps={defaultSplendorProps} calculateMetadata={calculateSplendorMetadata} />
    <Composition id="VirusReglas" component={VirusExplainer} durationInFrames={1800} fps={VIRUS_FPS} width={1080} height={1920} defaultProps={defaultVirusProps} calculateMetadata={calculateVirusMetadata} />
    <Composition id="VirusReglasPrueba" component={VirusExplainer} durationInFrames={450} fps={VIRUS_FPS} width={1080} height={1920} defaultProps={{...defaultVirusProps, hasta: 15}} calculateMetadata={calculateVirusMetadata} />
    <Composition id="UnoReglas" component={UnoExplainer} durationInFrames={3900} fps={UNO_FPS} width={1080} height={1920} defaultProps={defaultUnoProps} calculateMetadata={calculateUnoMetadata} />
    <Composition id="UnoReglasPrueba" component={UnoExplainer} durationInFrames={450} fps={UNO_FPS} width={1080} height={1920} defaultProps={{...defaultUnoProps, hasta: 15}} calculateMetadata={calculateUnoMetadata} />
    <Composition id="GotFiveExplicado" component={GotFiveExplainer} durationInFrames={2700} fps={GOTFIVE_FPS} width={1080} height={1920} defaultProps={defaultGotFiveProps} calculateMetadata={calculateGotFiveMetadata} />
    <Composition id="GotFivePersonajes" component={GotFivePersonajes} durationInFrames={1200} fps={30} width={1080} height={1920} />
  </>
);
