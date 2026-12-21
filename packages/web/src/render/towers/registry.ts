import * as THREE from "three";
import type { TowerArchetype } from "@green-td/engine";
import { buildArrowTower } from "./arrowTower";
import { createSelectionRing } from "./materials";

export interface TowerModelContext {
  defId: string;
  archetype: TowerArchetype;
  tier: number;
  teamColorHex: string;
}

export interface CustomTowerFamily {
  number: number;
  id: string;
  name: string;
  ids: string[];
}

export const CUSTOM_TOWER_FAMILIES: CustomTowerFamily[] = [
  {
    number: 1,
    id: "n019",
    name: "箭塔",
    ids: ["n019", "n01E", "n01F", "n01G"],
  },
];

type TowerBuilderFn = (ctx: TowerModelContext) => THREE.Group;

const CUSTOM_TOWER_BUILDERS: Record<string, TowerBuilderFn> = {
  // #1 箭塔 (4-tier Warcraft III Watchtower -> Celestial Volley Citadel)
  n019: (ctx) => buildArrowTower(1, ctx.teamColorHex),
  n01E: (ctx) => buildArrowTower(2, ctx.teamColorHex),
  n01F: (ctx) => buildArrowTower(3, ctx.teamColorHex),
  n01G: (ctx) => buildArrowTower(4, ctx.teamColorHex),
};

/**
 * Returns a custom handcrafted 3D tower group (with standard `selRing` attached)
 * if `ctx.defId` has a bespoke model, otherwise `null` to fall back to archetype geometry.
 */
export function createCustomTowerMesh(ctx: TowerModelContext): THREE.Group | null {
  const builder = CUSTOM_TOWER_BUILDERS[ctx.defId];
  if (!builder) return null;
  const g = builder(ctx);
  if (!g.getObjectByName("selRing")) {
    g.add(createSelectionRing());
  }
  return g;
}
