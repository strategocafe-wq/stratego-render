import {continueRender, delayRender, staticFile} from 'remotion';

/** Carga la tipografía de marca (incluida en /public/fonts) antes de renderizar. */
export const BRAND_FONT = 'Lilita One';
let loaded = false;
export const loadBrandFont = () => {
  if (loaded || typeof document === 'undefined') return;
  loaded = true;
  const handle = delayRender('Cargando tipografía');
  const faces = [
    new FontFace(BRAND_FONT, `url(${staticFile('fonts/LilitaOne-latin.woff2')}) format('woff2')`, {unicodeRange: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'}),
    new FontFace(BRAND_FONT, `url(${staticFile('fonts/LilitaOne-latin-ext.woff2')}) format('woff2')`, {unicodeRange: 'U+0100-024F, U+0259, U+1E00-1EFF, U+2020, U+20A0-20AB, U+20AD-20CF, U+2113, U+2C60-2C7F, U+A720-A7FF'}),
  ];
  Promise.all(faces.map((f) => f.load()))
    .then((fs) => fs.forEach((f) => document.fonts.add(f)))
    .catch((e) => console.warn('No se pudo cargar la tipografía', e))
    .finally(() => continueRender(handle));
};
