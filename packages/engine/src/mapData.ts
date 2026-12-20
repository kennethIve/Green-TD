import terrainRaw from "./data/terrain.json";
import waypointsRaw from "./data/waypoints.json";
import towersRaw from "./data/towers.json";
import wavesRaw from "./data/waves.json";
import type {
  BuilderDef,
  TerrainData,
  TowerDef,
  TowersData,
  WaveDef,
  WaypointsData,
} from "./types";

export const TERRAIN: TerrainData = terrainRaw as unknown as TerrainData;
export const WAYPOINTS: WaypointsData = waypointsRaw as unknown as WaypointsData;
export const TOWERS_DATA: TowersData = towersRaw as unknown as TowersData;
export const WAVES: WaveDef[] = wavesRaw as unknown as WaveDef[];

export const BUILDERS: BuilderDef[] = TOWERS_DATA.builders;
export const TOWER_DEFS: Record<string, TowerDef> = TOWERS_DATA.towers;

/** Half-size of the War3 map in world units (96 * 128 / 2 = 6144). */
export const MAP_HALF_SIZE = (TERRAIN.width * TERRAIN.tileSize) / 2;
/** Tower footprint in tiles (War3 2x2 standard tower = 2x2 tiles -> snapped to tile center). */
export const TOWER_FOOTPRINT = 2;

/** Convert War3 world coordinates to integer tile coordinates (0..95). */
export function worldToTile(wx: number, wy: number): { gx: number; gy: number } {
  const gx = Math.floor((wx - TERRAIN.centerX) / TERRAIN.tileSize);
  const gy = Math.floor((wy - TERRAIN.centerY) / TERRAIN.tileSize);
  return {
    gx: Math.max(0, Math.min(TERRAIN.width - 1, gx)),
    gy: Math.max(0, Math.min(TERRAIN.height - 1, gy)),
  };
}

/** Convert tile coordinate (top-left/anchor of a 2x2 tower footprint) to War3 world center. */
export function tileFootprintToWorld(gx: number, gy: number): { x: number; y: number } {
  return {
    x: TERRAIN.centerX + (gx + TOWER_FOOTPRINT / 2) * TERRAIN.tileSize,
    y: TERRAIN.centerY + (gy + TOWER_FOOTPRINT / 2) * TERRAIN.tileSize,
  };
}

/** Convert single tile index to War3 world center. */
export function tileToWorld(gx: number, gy: number): { x: number; y: number } {
  return {
    x: TERRAIN.centerX + (gx + 0.5) * TERRAIN.tileSize,
    y: TERRAIN.centerY + (gy + 0.5) * TERRAIN.tileSize,
  };
}

/** Check if a single terrain tile is marked buildable. */
export function isTileBuildable(gx: number, gy: number): boolean {
  if (gx < 0 || gy < 0 || gx >= TERRAIN.width || gy >= TERRAIN.height) return false;
  const flag = TERRAIN.flags[gy * TERRAIN.width + gx];
  if ((flag & 2) === 0) return false; // not buildable ground (road, wall, center cross)
  // Verify the 2x2 half-tile build mask cells are clear
  const bSize = TERRAIN.buildGridSize;
  const hx0 = gx * 2;
  const hy0 = gy * 2;
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const idx = (hy0 + dy) * bSize + (hx0 + dx);
      if (TERRAIN.buildMask[idx] !== "1") return false;
    }
  }
  return true;
}

/** Check if a 2x2 tower footprint anchored at (gx, gy) can be placed. */
export function isFootprintBuildable(
  gx: number,
  gy: number,
  occupiedSet: ReadonlySet<string>
): boolean {
  if (gx < 1 || gy < 1 || gx + TOWER_FOOTPRINT > TERRAIN.width - 1 || gy + TOWER_FOOTPRINT > TERRAIN.height - 1) {
    return false;
  }
  for (let dy = 0; dy < TOWER_FOOTPRINT; dy++) {
    for (let dx = 0; dx < TOWER_FOOTPRINT; dx++) {
      const tx = gx + dx;
      const ty = gy + dy;
      if (!isTileBuildable(tx, ty)) return false;
      if (occupiedSet.has(`${tx},${ty}`)) return false;
    }
  }
  return true;
}

export function getTowerDef(defId: string): TowerDef | undefined {
  return TOWER_DEFS[defId];
}

export function getBuilderDef(builderId: string): BuilderDef | undefined {
  return BUILDERS.find((b) => b.id === builderId);
}

export function getWaveDef(waveNumber: number): WaveDef {
  if (waveNumber <= WAVES.length) {
    return WAVES[Math.max(0, waveNumber - 1)];
  }
  // Endless scaling beyond wave 50
  const base = WAVES[48]; // Wave 49 template
  const extra = waveNumber - 50;
  const isBoss = waveNumber % 10 === 0;
  return {
    ...base,
    waveNumber,
    title: isBoss ? `无尽BOSS · 第${waveNumber}波` : `无尽模式 · 第${waveNumber}波`,
    name: isBoss ? `混沌魔王 Lv.${extra}` : `${base.name} +${extra}`,
    hp: Math.round(WAVES[49].hp * Math.pow(1.22, extra) * (isBoss ? 1.8 : 0.35)),
    armor: Math.round(42 + extra * 1.5),
    bountyGold: Math.round(140 + extra * 15),
    bountyLumber: isBoss ? 5 : 0,
    countPerGate: isBoss ? 1 : 15,
    isBoss,
    isBonusBoss: false,
    bossTimeLimit: isBoss ? 180 : null,
  };
}
