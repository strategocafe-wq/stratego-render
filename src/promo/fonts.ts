import {continueRender, delayRender, staticFile} from 'remotion';
import {fontsReady} from '../explainer/fonts';

/** Tipografía de marca (estilo gótico, similar al logotipo de Stratego) + Montserrat del kit. */
export const BRAND_FONT = 'Pirata One';
let p: Promise<void> | null = null;
export const promoFontsReady = () => {
  if (p) return p;
  if (typeof document === 'undefined') return Promise.resolve();
  const h = delayRender('Cargando Pirata One');
  const faces = [
    new FontFace(BRAND_FONT, `url(${staticFile('fonts/pirata/latin.woff2')}) format('woff2')`, {unicodeRange: 'U+0000-00FF, U+2000-206F'}),
    new FontFace(BRAND_FONT, `url(${staticFile('fonts/pirata/latin-ext.woff2')}) format('woff2')`, {unicodeRange: 'U+0100-024F, U+1E00-1EFF'}),
  ];
  p = Promise.all([fontsReady(), ...faces.map((f) => f.load().then((ff) => document.fonts.add(ff)))])
    .then(() => undefined)
    .catch((e) => console.warn('Fuentes', e))
    .finally(() => continueRender(h));
  return p;
};
