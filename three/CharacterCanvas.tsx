'use client';

// ARSIP: pipeline 3D diparkir sejak 2 Des 2026 (karakter pindah ke 2D Rive, docs/characters.md).
// Disimpan kalau balik ke 3D; jangan dipakai di halaman baru.

import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useState } from 'react';
import { Character, type CharacterProps } from './Character';

export interface CharacterCanvasProps extends CharacterProps {
  /** Bisa diputer (Ruang Ganti). Zoom & geser dimatiin biar nggak nyasar. */
  controls?: boolean;
  /** Warna lampu rim, biasanya signatureColor. */
  rimColor?: string;
  className?: string;
}

/**
 * Panggung satu karakter. Selalu di-load lewat next/dynamic({ ssr: false }) (CLAUDE.md):
 * pakai components/character/CharacterStage.tsx, jangan import file ini langsung dari halaman.
 *
 * Hemat buat HP kelas menengah: DPR maks 1.75 dan turun ke 1 kalau FPS anjlok,
 * tanpa shadow map (bayangan = lingkaran palsu), 3 lampu murah.
 */
export default function CharacterCanvas({ controls = false, rimColor, className, ...character }: CharacterCanvasProps) {
  const [dpr, setDpr] = useState(1.75);
  const height = character.height ?? 1.6;

  return (
    <Canvas
      className={className}
      dpr={[1, dpr]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 30, position: [0, height * 0.62, height * 3.1], near: 0.1, far: 50 }}
      onCreated={({ camera }) => camera.lookAt(0, height * 0.52, 0)}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.75)} flipflops={3} />
      <hemisphereLight args={['#f0efed', '#212830', 1.1]} />
      <directionalLight position={[2.5, 4, 3]} intensity={1.6} />
      <directionalLight position={[-3, 2, -2.5]} intensity={1.4} color={rimColor ?? '#198294'} />

      <Suspense fallback={null}>
        <Character {...character} />
      </Suspense>

      {/* Bayangan palsu: jauh lebih murah dari shadow map / ContactShadows yang dirender tiap frame. */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
        <circleGeometry args={[height * 0.28, 32]} />
        <meshBasicMaterial color="#161b21" transparent opacity={0.45} depthWrite={false} />
      </mesh>

      {controls && (
        <OrbitControls
          target={[0, height * 0.52, 0]}
          enablePan={false}
          enableZoom={false}
          minPolarAngle={Math.PI * 0.32}
          maxPolarAngle={Math.PI * 0.55}
          enableDamping
        />
      )}
    </Canvas>
  );
}
