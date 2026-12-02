// Empaqueta el proyecto UNA sola vez; los trozos y la mezcla de audio reutilizan esta carpeta.
import {bundle} from '@remotion/bundler';
import path from 'node:path';
const outDir = path.resolve(process.argv[2] ?? 'build');
await bundle({entryPoint: path.resolve('src/index.ts'), outDir});
console.log(`Bundle listo en ${outDir}`);
