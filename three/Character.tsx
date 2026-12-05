'use client';

// ARSIP: pipeline 3D diparkir sejak 2 Des 2026 (karakter pindah ke 2D Rive, docs/characters.md).
// Disimpan kalau balik ke 3D; jangan dipakai di halaman baru.

/*
 * Scene graph three.js (mesh, mixer, action) itu objek imperatif yang emang dimutasi di effect —
 * pola standar React Three Fiber. Aturan immutability React Compiler nggak cocok buat objek ini.
 */
/* eslint-disable react-hooks/immutability */

import { useAnimations, useGLTF } from '@react-three/drei';
import { createPortal } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Box3,
  LoopOnce,
  LoopRepeat,
  Vector3,
  type AnimationAction,
  type AnimationMixer,
  type Group,
  type Material,
  type Mesh,
  type Object3D,
  type SkinnedMesh,
} from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { Socket } from '@/lib/types';
import {
  MODEL_URL,
  SKIN_MATERIAL,
  SOCKET_BONE,
  TINT_MATERIAL,
  socketNodeName,
  visibleVariant,
} from './contract';

/** GLB dikompres meshopt (scripts/optimize-glb.ts). Decoder meshopt udah ikut bundle, nggak ambil CDN. */
const DRACO = false;
const MESHOPT = true;

export interface CharacterApi {
  mixer: AnimationMixer;
  actions: Record<string, AnimationAction | null>;
  root: Object3D;
}

export interface CharacterProps {
  /** GLB karakter (default: kontrak di three/contract.ts). */
  url?: string;
  /** GLB klip bersama (rig sama), mis. CLIPS_URL. Default `null` = cuma pakai klip di `url`. */
  clipsUrl?: string | null;
  /** id rambut → mesh `hair_<id>`. */
  hair?: string;
  /** id outfit → mesh `outfit_<id>`. */
  outfit?: string;
  /** Warna selera (hex), dipakai di material Mat_Outfit*. */
  signatureColor?: string;
  /** Warna kulit (hex), dipakai di material Mat_Skin*. */
  skinTone?: string;
  /** Item 3D per soket: URL GLB dari Item.mesh3d.glb. */
  attachments?: Partial<Record<Socket, string>>;
  /** Nama klip yang diputar. Klip yang nggak ada diabaikan (warning di dev). */
  clip?: string;
  loop?: boolean;
  /** Detik crossfade antar klip. Klip berpasangan (Reveal) pakai 0 biar mulai pas di frame 0. */
  fade?: number;
  /** Bekukan di detik ini (pose diam buat headshot / snapshot kartu share). */
  freezeAt?: number;
  paused?: boolean;
  /** Tinggi karakter di scene (unit three). Model dinormalisasi: kaki di y=0. */
  height?: number;
  onClipEnd?: (clip: string) => void;
  onReady?: (api: CharacterApi) => void;
}

/**
 * Karakter "Kru MovieBlend". Satu GLB dengan satu rig bersama; rambut/outfit diganti dengan
 * nyalain/matiin mesh varian, outfit diwarnai signatureColor, item 3D ditempel ke soket.
 * Wajib di dalam <Canvas> (lihat three/CharacterCanvas.tsx) dan dibungkus <Suspense>.
 */
export function Character({
  url = MODEL_URL,
  clipsUrl = null,
  hair,
  outfit,
  signatureColor,
  skinTone,
  attachments,
  clip,
  loop = true,
  fade = 0.3,
  freezeAt,
  paused = false,
  height = 1.6,
  onClipEnd,
  onReady,
}: CharacterProps) {
  const gltf = useGLTF(url, DRACO, MESHOPT);
  // Hook nggak boleh kondisional: kalau nggak ada clipsUrl, muat ulang `url` (dari cache, gratis).
  const clipsGltf = useGLTF(clipsUrl ?? url, DRACO, MESHOPT);
  const group = useRef<Group>(null);

  // Clone per instance: dua karakter di satu scene (Reveal) butuh skeleton & material sendiri-sendiri.
  const { root, meshes, meshNames } = useMemo(() => {
    const cloned = cloneSkinned(gltf.scene);
    const list: Mesh[] = [];
    cloned.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
      m.frustumCulled = false; // skinned mesh: bounding box statis suka salah pas animasi
      list.push(m);
    });
    return { root: cloned, meshes: list, meshNames: list.map((m) => m.name) };
  }, [gltf.scene]);

  // Normalisasi ukuran: tinggi = `height`, kaki di lantai, tengah di x/z = 0.
  const fit = useMemo(() => {
    const box = bindPoseBounds(gltf.scene);
    const size = box.getSize(new Vector3());
    const scale = size.y > 0 ? height / size.y : 1;
    const center = box.getCenter(new Vector3());
    return { scale, offset: [-center.x * scale, -box.min.y * scale, -center.z * scale] as [number, number, number] };
  }, [gltf.scene, height]);

  // Varian rambut & outfit.
  useLayoutEffect(() => {
    const showHair = visibleVariant(meshNames, 'hair', hair);
    const showOutfit = visibleVariant(meshNames, 'outfit', outfit);
    for (const m of meshes) {
      if (m.name.startsWith('hair_')) m.visible = m.name === showHair;
      else if (m.name.startsWith('outfit_')) m.visible = m.name === showOutfit;
    }
  }, [meshes, meshNames, hair, outfit]);

  // Warna selera & warna kulit.
  useLayoutEffect(() => {
    for (const m of meshes) {
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        tint(mat, TINT_MATERIAL, signatureColor);
        tint(mat, SKIN_MATERIAL, skinTone);
      }
    }
  }, [meshes, signatureColor, skinTone]);

  const clips = useMemo(
    () => (clipsUrl ? dedupeByName([...gltf.animations, ...clipsGltf.animations]) : gltf.animations),
    [clipsUrl, gltf.animations, clipsGltf.animations],
  );
  const { actions, mixer } = useAnimations(clips, group);

  useEffect(() => {
    onReady?.({ mixer, actions, root });
  }, [mixer, actions, root, onReady]);

  // Putar klip by name.
  useEffect(() => {
    if (!clip) return;
    const action = actions[clip];
    if (!action) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(`[Character] klip "${clip}" nggak ada. Ada: ${Object.keys(actions).join(', ') || '(kosong)'}`);
      }
      return;
    }
    action.reset();
    action.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    if (freezeAt !== undefined) {
      action.play();
      action.time = Math.min(freezeAt, action.getClip().duration);
      mixer.update(0);
      action.paused = true;
      return () => {
        action.stop();
      };
    }
    action.fadeIn(fade).play();
    return () => {
      action.fadeOut(fade);
    };
  }, [actions, mixer, clip, loop, fade, freezeAt]);

  useEffect(() => {
    mixer.timeScale = paused ? 0 : 1;
  }, [mixer, paused]);

  useEffect(() => {
    if (!onClipEnd) return;
    const handler = (e: { action: AnimationAction }) => onClipEnd(e.action.getClip().name);
    mixer.addEventListener('finished', handler);
    return () => mixer.removeEventListener('finished', handler);
  }, [mixer, onClipEnd]);

  return (
    <group ref={group} dispose={null}>
      <group scale={fit.scale} position={fit.offset}>
        <primitive object={root} />
      </group>
      {attachments &&
        (Object.entries(attachments) as Array<[Socket, string | undefined]>).map(([socket, glb]) =>
          glb ? <Attachment key={`${socket}:${glb}`} url={glb} socket={socket} root={root} /> : null,
        )}
    </group>
  );
}

/** Item 3D (Item.mesh3d) yang ditempel ke soket. Skala dikompensasi biar ukuran item = ukuran di Blender. */
function Attachment({ url, socket, root }: { url: string; socket: Socket; root: Object3D }) {
  const gltf = useGLTF(url, DRACO, MESHOPT);
  const object = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const target = useMemo(
    () => root.getObjectByName(socketNodeName(socket)) ?? root.getObjectByName(SOCKET_BONE[socket]) ?? root,
    [root, socket],
  );
  const holder = useRef<Group>(null);

  useLayoutEffect(() => {
    if (!holder.current) return;
    // Rig Mixamo dari Blender sering skala 0.01 di armature; item jangan ikut mengecil.
    const targetScale = target.getWorldScale(new Vector3());
    const rootScale = root.getWorldScale(new Vector3());
    holder.current.scale.set(
      rootScale.x / (targetScale.x || 1),
      rootScale.y / (targetScale.y || 1),
      rootScale.z / (targetScale.z || 1),
    );
  }, [target, root]);

  return createPortal(
    <group ref={holder}>
      <primitive object={object} />
    </group>,
    target,
  );
}

/**
 * Kotak pembatas di pose bind, dalam koordinat scene.
 * Buat SkinnedMesh wajib pakai kotak hasil skinning (SkinnedMesh.computeBoundingBox): GLB hasil meshopt
 * nge-quantize posisi verteks dan nyimpen skalanya di inverse bind matrix, jadi kotak geometri mentah salah.
 */
function bindPoseBounds(scene: Object3D): Box3 {
  scene.updateMatrixWorld(true);
  const box = new Box3();
  scene.traverse((o) => {
    const m = o as SkinnedMesh;
    if (!m.isMesh || !m.geometry) return;
    let local: Box3 | null;
    if (m.isSkinnedMesh) {
      m.computeBoundingBox();
      local = m.boundingBox;
    } else {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      local = m.geometry.boundingBox;
    }
    if (local) box.union(local.clone().applyMatrix4(m.matrixWorld));
  });
  return box;
}

function tint(mat: Material, pattern: RegExp, hex: string | undefined) {
  if (!hex || !pattern.test(mat.name)) return;
  const colored = mat as Material & { color?: { set: (c: string) => void } };
  colored.color?.set(hex);
}

function dedupeByName<T extends { name: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((c) => (seen.has(c.name) ? false : (seen.add(c.name), true)));
}

/** Panaskan cache sebelum karakter tampil (mis. pas hover tombol "Lihat hasil"). */
export function preloadCharacter(url: string = MODEL_URL) {
  useGLTF.preload(url, DRACO, MESHOPT);
}
