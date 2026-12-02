// Renderiza fotogramas de prueba y una hoja de contactos (contact sheet).
// Uso: node scripts/stills.mjs [fotogramas separados por comas] [carpeta de salida]
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition, openBrowser} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const frames = (process.argv[2] ?? '0,30,60,90,120,150,180,210,240,270,299').split(',').map(Number);
const outDir = process.argv[3] ?? 'out/stills';
const compositionId = process.env.COMPOSITION ?? 'NinoJugando';
const browserExecutable = process.env.BROWSER_EXECUTABLE || null;
const inputProps = process.env.PROPS ? JSON.parse(process.env.PROPS) : {};

fs.mkdirSync(outDir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const browser = await openBrowser('chrome', {browserExecutable, chromiumOptions: {gl: 'swangle'}});
const composition = await selectComposition({serveUrl, id: compositionId, inputProps, puppeteerInstance: browser, browserExecutable});
const files = [];
for (const frame of frames) {
  const output = path.join(outDir, `frame-${String(frame).padStart(3, '0')}.jpg`);
  const t = Date.now();
  await renderStill({composition, serveUrl, frame, output, imageFormat: 'jpeg', jpegQuality: 88, inputProps, puppeteerInstance: browser, chromiumOptions: {gl: 'swangle'}, browserExecutable});
  console.log(`fotograma ${frame} → ${output} (${Date.now() - t} ms)`);
  files.push(output);
}
await browser.close({silent: true});

// Hoja de contactos con ffmpeg (si está disponible).
try {
  const cols = Math.min(6, files.length);
  const rows = Math.ceil(files.length / cols);
  const args = [];
  files.forEach((f) => args.push('-i', f));
  const filter = files.map((_, i) => `[${i}:v]scale=240:426[s${i}]`).join(';') +
    ';' + files.map((_, i) => `[s${i}]`).join('') +
    `xstack=inputs=${files.length}:layout=` +
    files.map((_, i) => `${(i % cols) * 240}_${Math.floor(i / cols) * 426}`).join('|') +
    `:fill=black[out]`;
  if (files.length > 1) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, '-filter_complex', filter, '-map', '[out]', path.join(outDir, 'contact-sheet.jpg')]);
    console.log(`hoja de contactos → ${path.join(outDir, 'contact-sheet.jpg')} (${cols}×${rows})`);
  }
} catch (e) {
  console.warn('No se pudo crear la hoja de contactos:', e.message);
}
