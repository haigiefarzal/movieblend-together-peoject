/**
 * Arah visual (docs/design.md). Dipakai: **Pixel** ("Midnight Pixel", keputusan owner 4 Des 2026).
 * Premiere (pilihan Orang B/fadli 2 Des) dan Box Office disimpan buat dibandingin di /styleguide.
 */
export const DIRECTIONS = ['pixel', 'premiere', 'boxoffice'] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const DEFAULT_DIRECTION: Direction = 'pixel';
