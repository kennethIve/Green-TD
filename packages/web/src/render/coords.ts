/**
 * Coordinate bridge between Warcraft III world units (+X East, +Y North, [-6144..+6144])
 * and Three.js world units (+X East, +Y Up, +Z South).
 */
export const WORLD_SCALE = 128; // 1 War3 tile (128 units) = 1.0 Three.js unit

export function war3ToThreeX(wx: number): number {
  return wx / WORLD_SCALE;
}

export function war3ToThreeZ(wy: number): number {
  return -wy / WORLD_SCALE;
}

export function threeToWar3X(tx: number): number {
  return tx * WORLD_SCALE;
}

export function threeToWar3Y(tz: number): number {
  return -tz * WORLD_SCALE;
}

export function war3DistToThree(d: number): number {
  return d / WORLD_SCALE;
}
