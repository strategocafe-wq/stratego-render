// Renderiza un trozo (o el video entero) de una composición, sin audio.
// Uso: node scripts/render-chunk.mjs <Composicion> <indice> <totalTrozos> <salida.mp4>
// Permite repartir un video largo entre varios trabajos de GitHub Actions en paralelo.
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const [id = 'SplendorExplicado', idxS = '0', totalS = '1', out = 'out/chunk-0.mp4'] = process.argv.slice(2);
const idx = Number(idxS);
const total = Number(totalS);
const browserExecutable = process.env.BROWSER_EXECUTABLE || null;
const chromiumOptions = {gl: 'swangle'};
const crf = Number(process.env.CRF ?? 18);

// SERVE_URL: carpeta de un bundle ya hecho (scripts/bundle.mjs); si no, se empaqueta aquí.
const serveUrl = process.env.SERVE_URL ? path.resolve(process.env.SERVE_URL) : await bundle({entryPoint: path.resolve('src/index.ts')});
const composition = await selectComposition({serveUrl, id, inputProps: {}, browserExecutable, chromiumOptions});
const n = composition.durationInFrames;
const size = Math.ceil(n / total);
const start = idx * size;
const end = Math.min(n - 1, start + size - 1);
console.log(`${id}: ${n} fotogramas (${(n / composition.fps).toFixed(1)} s). Trozo ${idx + 1}/${total}: ${start}–${end}`);
fs.mkdirSync(path.dirname(out), {recursive: true});
fs.writeFileSync(path.join(path.dirname(out), 'duracion.txt'), String(n));
let last = 0;
await renderMedia({
  composition,
  serveUrl,
  codec: 'h264',
  crf,
  pixelFormat: 'yuv420p',
  muted: true,
  frameRange: [start, end],
  outputLocation: out,
  imageFormat: 'jpeg',
  jpegQuality: 92,
  concurrency: Number(process.env.CONCURRENCY || os.cpus().length),
  browserExecutable,
  chromiumOptions,
  timeoutInMilliseconds: 120000,
  onProgress: ({progress}) => {
    const p = Math.floor(progress * 20);
    if (p !== last) {
      last = p;
      console.log(`  ${Math.round(progress * 100)} %`);
    }
  },
});
console.log(`Listo: ${out}`);
