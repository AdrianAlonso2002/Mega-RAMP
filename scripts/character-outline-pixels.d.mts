export function distanceToBackground(rgba: Buffer, width: number, height: number): Float64Array;

export function normalizeCharacterOutline(
  input: Buffer,
  width: number,
  height: number,
  lockThrough?: number,
): {pixels: Buffer; changed: number; recovered: number; stroke: null; band: number};
