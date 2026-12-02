// ARSIP: pipeline 3D diparkir sejak 2 Des 2026 (karakter pindah ke 2D Rive, docs/characters.md).
/**
 * Kompres GLB karakter / item / klip dari Blender buat web, lalu cek kontrak (three/contract.ts).
 *
 *   pnpm models:optimize <input.glb> [output.glb] [--simplify 0.25] [--texture 1024] [--clips]
 *
 *   output      default: public/models/<nama-input>.glb
 *   --simplify  sisain rasio verteks segini (0–1). Buat ngejar anggaran 8 ribu segitiga.
 *   --texture   ukuran tekstur maks (px), default 1024. Tekstur dikonversi ke WebP.
 *   --clips     file klip animasi (tanpa mesh): cek nama klip, lewati cek mesh/material.
 *
 * Kompresi pakai meshopt (EXT_meshopt_compression): decoder-nya kecil dan udah ikut bundle three,
 * jadi nggak perlu ambil decoder Draco dari CDN.
 */
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { checkCharacterContract, missingClips, type ModelInfo } from '../three/contract';

const ROOT = path.resolve(import.meta.dirname, '..');

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--')) {
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[a.slice(2)] = next;
        i++;
      } else flags[a.slice(2)] = true;
    } else positional.push(a);
  }
  return { positional, flags };
}

export function modelInfo(doc: Document): ModelInfo {
  const root = doc.getRoot();
  let triangles = 0;
  const meshNames: string[] = [];
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    // Blender export: nama node = nama objek (yang dipakai Character.tsx), mesh-nya bisa beda.
    meshNames.push(node.getName());
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      triangles += Math.floor((idx ? idx.getCount() : (pos?.getCount() ?? 0)) / 3);
    }
  }
  return {
    triangles,
    meshNames,
    materialNames: root.listMaterials().map((m) => m.getName()),
    nodeNames: root.listNodes().map((n) => n.getName()),
    jointNames: root.listSkins().flatMap((s) => s.listJoints().map((j) => j.getName())),
    animationNames: root.listAnimations().map((a) => a.getName()),
  };
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const input = positional[0];
  if (!input) {
    console.error('Pakai: pnpm models:optimize <input.glb> [output.glb] [--simplify 0.25] [--texture 1024] [--clips]');
    process.exit(1);
  }
  const output = positional[1] ?? path.join(ROOT, 'public/models', path.basename(input));
  const ratio = typeof flags.simplify === 'string' ? Number(flags.simplify) : undefined;
  const textureSize = typeof flags.texture === 'string' ? Number(flags.texture) : 1024;
  const isClips = flags.clips === true;

  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

  const doc = await io.read(input);
  const before = modelInfo(doc);

  await doc.transform(
    dedup(),
    prune({ keepLeaves: true }), // keepLeaves: empty socket_* jangan ikut kebuang
    weld(),
    ...(ratio !== undefined && ratio > 0 && ratio < 1
      ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01 })]
      : []),
    resample(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [textureSize, textureSize] }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );

  await mkdir(path.dirname(output), { recursive: true });
  await io.write(output, doc);

  const after = modelInfo(doc);
  const [inSize, outSize] = await Promise.all([stat(input), stat(output)]);
  const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;
  console.log(`\n${path.relative(ROOT, output)}`);
  console.log(`  ukuran     ${kb(inSize.size)} → ${kb(outSize.size)}`);
  console.log(`  segitiga   ${before.triangles} → ${after.triangles}`);
  console.log(`  tulang     ${after.jointNames.length}`);
  console.log(`  mesh       ${after.meshNames.join(', ') || '-'}`);
  console.log(`  material   ${after.materialNames.join(', ') || '-'}`);
  console.log(`  klip       ${after.animationNames.join(', ') || '-'}`);

  const issues = isClips
    ? missingClips(after.animationNames).map((n) => ({ level: 'warn' as const, message: `Klip belum ada: ${n}` }))
    : checkCharacterContract(after);
  if (issues.length) {
    console.log('\nCek kontrak (docs/characters.md):');
    for (const i of issues) console.log(`  ${i.level === 'error' ? 'ERROR' : 'warn '}  ${i.message}`);
  } else {
    console.log('\nCek kontrak: lolos.');
  }
  if (issues.some((i) => i.level === 'error')) process.exitCode = 2;
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
