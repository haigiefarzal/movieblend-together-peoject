// Salin WASM runtime Rive dari node_modules ke public/rive/runtime/ biar di-host sendiri
// (default runtime-nya ngambil dari unpkg/jsdelivr). Jalan otomatis sebelum `pnpm dev` dan `pnpm build`.
// Hasilnya di-gitignore: versinya harus selalu sama dengan paket yang ke-install.
import { copyFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const reactCanvas = require.resolve('@rive-app/react-canvas');
const canvasDir = path.dirname(require.resolve('@rive-app/canvas/package.json', { paths: [reactCanvas] }));
const outDir = path.join(root, 'public/rive/runtime');

await mkdir(outDir, { recursive: true });
for (const file of ['rive.wasm', 'rive_fallback.wasm']) {
  await copyFile(path.join(canvasDir, file), path.join(outDir, file));
}
console.log(`rive wasm → ${path.relative(root, outDir)}`);
