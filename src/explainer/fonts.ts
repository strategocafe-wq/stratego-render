import {continueRender, delayRender, staticFile} from 'remotion';

/**
 * Tipografía del kit explicativo (Montserrat, incluida en /public/fonts/montserrat).
 * `fontsReady` se resuelve cuando todas las variantes están cargadas: las texturas
 * de cartas/fichas se dibujan después, para que los números salgan con la fuente correcta.
 */
export const UI_FONT = 'Montserrat';
const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const LATIN_EXT = 'U+0100-024F, U+0259, U+1E00-1EFF, U+2020, U+20A0-20AB, U+20AD-20CF, U+2113, U+2C60-2C7F, U+A720-A7FF';

let promise: Promise<void> | null = null;
export const fontsReady = (): Promise<void> => {
  if (promise) return promise;
  if (typeof document === 'undefined') return Promise.resolve();
  const handle = delayRender('Cargando Montserrat');
  const faces: FontFace[] = [];
  for (const w of [500, 700, 800, 900]) {
    faces.push(new FontFace(UI_FONT, `url(${staticFile(`fonts/montserrat/latin-${w}.woff2`)}) format('woff2')`, {weight: String(w), unicodeRange: LATIN}));
    faces.push(new FontFace(UI_FONT, `url(${staticFile(`fonts/montserrat/latin-ext-${w}.woff2`)}) format('woff2')`, {weight: String(w), unicodeRange: LATIN_EXT}));
  }
  promise = Promise.all(faces.map((f) => f.load()))
    .then((fs) => fs.forEach((f) => document.fonts.add(f)))
    .catch((e) => console.warn('No se pudo cargar Montserrat', e))
    .finally(() => continueRender(handle));
  return promise;
};
