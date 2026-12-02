/** Arah visual Midnight Premiere (docs/design.md). Ganti default di sini setelah arahnya dipilih. */
export const DIRECTIONS = ['premiere', 'boxoffice'] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const DEFAULT_DIRECTION: Direction = 'premiere';
