export const AURORA_GEAR_SPEED = 0.2;
export const AURORA_GEAR_PHASE_STEP = Math.PI / 24;
// Clearances for the authored 17/14/11/8/5 m trapezoidal tooth profiles.
// Verified through a complete tooth cycle; the closest surfaces stay over 8 cm apart.
export const AURORA_GEAR_GAPS = [1.13, 1.17, 1.26, 1.5] as const;
export function auroraGearCenters(radii: readonly number[]): number[] {
  const centers = [0];
  for (let i = 1; i < radii.length; i++)
    centers.push(
      centers[i - 1] + radii[i - 1] + radii[i] + AURORA_GEAR_GAPS[i - 1],
    );
  return centers;
}
