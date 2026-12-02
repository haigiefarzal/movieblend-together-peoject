// ARSIP: pipeline 3D diparkir sejak 2 Des 2026 (karakter pindah ke 2D Rive, docs/characters.md).
import type { Socket } from '@/lib/types';

/**
 * Kontrak GLB karakter "Kru MovieBlend" (docs/characters.md). Satu rig bersama buat semua karakter,
 * jadi klip berpasangan pas sinkron dan item 3D bisa ditempel ke soket yang sama.
 * File ini murni data + fungsi murni: dipakai Character.tsx (browser) dan scripts/optimize-glb.ts (Node).
 */

export const MODEL_URL = '/models/character.glb';
/** Klip animasi bersama (rig sama, tanpa mesh). Opsional: klip juga boleh ikut di MODEL_URL. */
export const CLIPS_URL = '/models/clips.glb';

/** Anggaran segitiga per karakter (PLAN: 6–8 ribu biar enteng di HP). */
export const TRIANGLE_BUDGET = 8000;
export const TRIANGLE_HARD_LIMIT = 12000;

/**
 * Nama tulang rig Mixamo setelah lewat GLTFLoader (three.js buang ':' dari nama node,
 * jadi "mixamorig:Head" di Blender → "mixamorigHead" di web).
 */
export const REQUIRED_BONES = [
  'mixamorigHips',
  'mixamorigSpine',
  'mixamorigSpine2',
  'mixamorigNeck',
  'mixamorigHead',
  'mixamorigLeftArm',
  'mixamorigLeftHand',
  'mixamorigRightArm',
  'mixamorigRightHand',
  'mixamorigLeftUpLeg',
  'mixamorigLeftFoot',
  'mixamorigRightUpLeg',
  'mixamorigRightFoot',
] as const;

/** Soket item 3D. Utamakan empty `socket_<nama>` di Blender; kalau nggak ada, tempel ke tulang ini. */
export const SOCKET_BONE: Readonly<Record<Socket, string>> = {
  head: 'mixamorigHead',
  face: 'mixamorigHead',
  back: 'mixamorigSpine2',
  handL: 'mixamorigLeftHand',
  handR: 'mixamorigRightHand',
  feet: 'mixamorigHips',
  aura: 'mixamorigHips',
};

export const SOCKETS = Object.keys(SOCKET_BONE) as Socket[];

export function socketNodeName(socket: Socket): string {
  return `socket_${socket}`;
}

/** Varian yang diganti lewat props: mesh bernama `hair_<id>` / `outfit_<id>`. */
export const VARIANT_PREFIX = { hair: 'hair_', outfit: 'outfit_' } as const;
export type VariantKind = keyof typeof VARIANT_PREFIX;

/** Material yang diwarnai signatureColor / warna kulit. Nama material di Blender diawali ini. */
export const TINT_MATERIAL = /^Mat_Outfit/i;
export const SKIN_MATERIAL = /^Mat_Skin/i;

/**
 * Nama klip (docs/moments.md). Klip berpasangan diekspor dari satu adegan Blender berisi dua rig:
 * `<klip>__a` buat karakter kiri, `<klip>__b` buat kanan, panjang & frame awal sama.
 */
export const SOLO_CLIPS = ['idle', 'walk', 'sit'] as const;
export const PAIR_CLIPS = [
  'hug',
  'high-five-popcorn',
  'fist-bump',
  'handshake',
  'popcorn-fight',
  'cheek-kiss',
  'shoulder-lean',
] as const;
export type SoloClip = (typeof SOLO_CLIPS)[number];
export type PairClip = (typeof PAIR_CLIPS)[number];

export function pairClipName(clip: PairClip, side: 'a' | 'b'): string {
  return `${clip}__${side}`;
}

/**
 * Mesh mana yang tampil buat satu jenis varian. Aturan:
 * - nama yang dipilih ada → cuma itu yang tampil;
 * - nggak dipilih / nggak ada → `<prefix>default` kalau ada, kalau nggak varian pertama (urut abjad);
 * - mesh tanpa prefix itu nggak diatur (selalu tampil).
 */
export function visibleVariant(meshNames: readonly string[], kind: VariantKind, selected?: string): string | undefined {
  const prefix = VARIANT_PREFIX[kind];
  const variants = meshNames.filter((n) => n.startsWith(prefix)).sort();
  if (variants.length === 0) return undefined;
  if (selected && variants.includes(prefix + selected)) return prefix + selected;
  return variants.includes(`${prefix}default`) ? `${prefix}default` : variants[0];
}

/** Ringkasan isi GLB, diisi scripts/optimize-glb.ts. */
export interface ModelInfo {
  triangles: number;
  meshNames: string[];
  materialNames: string[];
  nodeNames: string[];
  jointNames: string[];
  animationNames: string[];
}

export interface ContractIssue {
  level: 'error' | 'warn';
  message: string;
}

/** Cek GLB karakter terhadap kontrak. `error` = Character.tsx bakal rusak; `warn` = fitur nggak jalan penuh. */
export function checkCharacterContract(info: ModelInfo): ContractIssue[] {
  const issues: ContractIssue[] = [];
  const joints = new Set(info.jointNames.map(stripColon));
  const nodes = new Set(info.nodeNames.map(stripColon));

  const missingBones = REQUIRED_BONES.filter((b) => !joints.has(b));
  if (missingBones.length) {
    issues.push({ level: 'error', message: `Tulang rig Mixamo nggak lengkap: ${missingBones.join(', ')}` });
  }

  if (info.triangles > TRIANGLE_HARD_LIMIT) {
    issues.push({
      level: 'error',
      message: `${info.triangles} segitiga, batas keras ${TRIANGLE_HARD_LIMIT}. Pakai --simplify atau kurangin di Blender.`,
    });
  } else if (info.triangles > TRIANGLE_BUDGET) {
    issues.push({ level: 'warn', message: `${info.triangles} segitiga, anggaran ${TRIANGLE_BUDGET}.` });
  }

  const missingSockets = SOCKETS.filter((s) => !nodes.has(socketNodeName(s)));
  if (missingSockets.length) {
    issues.push({
      level: 'warn',
      message: `Empty soket nggak ada (pakai tulang cadangan): ${missingSockets.map(socketNodeName).join(', ')}`,
    });
  }

  for (const kind of Object.keys(VARIANT_PREFIX) as VariantKind[]) {
    if (!info.meshNames.some((n) => n.startsWith(VARIANT_PREFIX[kind]))) {
      issues.push({ level: 'warn', message: `Nggak ada mesh varian ${VARIANT_PREFIX[kind]}<id>: ${kind} nggak bisa diganti.` });
    }
  }

  if (!info.materialNames.some((m) => TINT_MATERIAL.test(m))) {
    issues.push({ level: 'warn', message: 'Nggak ada material Mat_Outfit*: signatureColor nggak nempel di outfit.' });
  }

  return issues;
}

/** Cek nama klip yang ada vs daftar v1. */
export function missingClips(animationNames: readonly string[]): string[] {
  const have = new Set(animationNames);
  const want = [...SOLO_CLIPS, ...PAIR_CLIPS.flatMap((c) => [pairClipName(c, 'a'), pairClipName(c, 'b')])];
  return want.filter((n) => !have.has(n));
}

function stripColon(name: string): string {
  return name.replaceAll(':', '');
}
