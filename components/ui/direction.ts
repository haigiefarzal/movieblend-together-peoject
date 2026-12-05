/** Arah visual Midnight Premiere (docs/design.md). Dipakai: Premiere (2 Des 2026). Box Office disimpan buat dibandingin di /styleguide. */
export const DIRECTIONS = ['premiere', 'boxoffice'] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const DEFAULT_DIRECTION: Direction = 'premiere';
