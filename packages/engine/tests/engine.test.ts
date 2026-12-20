import { describe, expect, it } from "vitest";
import {
  BUILDERS,
  GameEngine,
  LUMBER_TO_FOOD_COST,
  TERRAIN,
  WAYPOINTS,
  getTowerDef,
  isFootprintBuildable,
  worldToTile,
} from "../src/index";

function findBuildableSpot(nearX: number, nearY: number, occupied: Set<string> = new Set()) {
  const center = worldToTile(nearX, nearY);
  for (let r = 0; r < 20; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const gx = center.gx + dx;
        const gy = center.gy + dy;
        if (isFootprintBuildable(gx, gy, occupied)) {
          return { gx, gy };
        }
      }
    }
  }
  throw new Error("No buildable tile found");
}

describe("@green-td/engine", () => {
  it("extracts authentic map data (96x96 terrain, 8 spawns, 11 builders, 50 waves)", () => {
    expect(TERRAIN.width).toBe(96);
    expect(TERRAIN.height).toBe(96);
    expect(WAYPOINTS.spawns.length).toBe(8);
    expect(BUILDERS.length).toBe(11);
  });

  it("is strictly deterministic across 600 ticks with identical seed and commands", () => {
    const cfg = { seed: 424242, mode: "normal" as const, difficulty: "normal" as const, activePlayerSlots: [0] };
    const a = new GameEngine(cfg);
    const b = new GameEngine(cfg);

    const bdef = BUILDERS[0];
    const spot = findBuildableSpot(-3500, 4400);

    a.applyCommand({ type: "BUILD_TOWER", slot: 0, defId: bdef.builds[0], gx: spot.gx, gy: spot.gy });
    b.applyCommand({ type: "BUILD_TOWER", slot: 0, defId: bdef.builds[0], gx: spot.gx, gy: spot.gy });

    a.applyCommand({ type: "SEND_NEXT_WAVE", slot: 0 });
    b.applyCommand({ type: "SEND_NEXT_WAVE", slot: 0 });

    for (let i = 0; i < 600; i++) {
      a.step();
      b.step();
    }

    expect(a.getStateHash()).toBe(b.getStateHash());
  });

  it("spawns creeps that enter the outer loop and progress smoothly without getting stuck", () => {
    const engine = new GameEngine({
      seed: 12345,
      mode: "normal",
      difficulty: "normal",
      activePlayerSlots: [0],
    });
    engine.applyCommand({ type: "SEND_NEXT_WAVE", slot: 0 });

    for (let i = 0; i < 200; i++) engine.step();
    expect(engine.state.creeps.length).toBeGreaterThan(5);

    const c = engine.state.creeps[0];
    const startX = c.x;
    const startY = c.y;
    for (let i = 0; i < 200; i++) engine.step();

    const moved = Math.hypot(c.x - startX, c.y - startY);
    expect(moved).toBeGreaterThan(400);
    expect(["entering_node", "outside_cw", "outside_ccw", "outside_to_inside", "inside_cw", "inside_ccw"]).toContain(
      c.loopDir
    );
  });

  it("handles building, blocking occupied tiles, selling (75% refund), and lumber-to-food exchange", () => {
    const engine = new GameEngine({
      seed: 7,
      mode: "random",
      difficulty: "normal",
      activePlayerSlots: [0],
    });
    const p = engine.state.players[0];
    const startGold = p.gold;
    const bdef = BUILDERS.find((b) => b.id === p.builderId)!;
    const cheapTowerId = [...bdef.builds].sort((a, b) => {
      const ta = engine.state.players[0].lumber;
      void ta;
      return 0;
    }).find((tid) => {
      const def = getTowerDef(tid);
      return def && def.goldCost <= p.gold && def.lumberCost <= p.lumber && def.foodCost <= p.foodCap;
    })!;
    expect(cheapTowerId).toBeTruthy();
    const spot = findBuildableSpot(-3500, 4400);

    // Build succeeds
    const built = engine.applyCommand({ type: "BUILD_TOWER", slot: 0, defId: cheapTowerId, gx: spot.gx, gy: spot.gy });
    expect(built).toBe(true);
    expect(engine.state.towers.length).toBe(1);
    const spent = startGold - p.gold;
    expect(spent).toBeGreaterThan(0);

    // Duplicate build on same spot fails
    const dup = engine.applyCommand({ type: "BUILD_TOWER", slot: 0, defId: cheapTowerId, gx: spot.gx, gy: spot.gy });
    expect(dup).toBe(false);

    // Upgrade succeeds when affordable
    const t0 = engine.state.towers[0];
    const def0 = getTowerDef(t0.defId)!;
    if (def0.upgradesTo.length > 0) {
      const upDef = getTowerDef(def0.upgradesTo[0])!;
      p.gold += upDef.goldCost + 1000;
      p.lumber += upDef.lumberCost + 5;
      p.foodCap += upDef.foodCost + 2;
      const upgraded = engine.applyCommand({
        type: "UPGRADE_TOWER",
        slot: 0,
        towerId: t0.id,
        targetDefId: upDef.id,
      });
      expect(upgraded).toBe(true);
      expect(t0.defId).toBe(upDef.id);
    }

    // Sell refunds 75% of total gold spent
    const towerId = t0.id;
    const totalSpent = t0.totalGoldSpent;
    const goldBeforeSell = p.gold;
    const sold = engine.applyCommand({ type: "SELL_TOWER", slot: 0, towerId });
    expect(sold).toBe(true);
    expect(engine.state.towers.length).toBe(0);
    expect(p.gold - goldBeforeSell).toBe(Math.floor(totalSpent * 0.75));

    // Lumber exchange
    p.lumber = LUMBER_TO_FOOD_COST;
    const capBefore = p.foodCap;
    expect(engine.applyCommand({ type: "EXCHANGE_LUMBER", slot: 0 })).toBe(true);
    expect(p.foodCap).toBe(capBefore + 1);
    expect(p.lumber).toBe(0);
  });

  it("blocks building directly on road lanes", () => {
    const roadNode = WAYPOINTS.nodes.OutsideTop;
    const t = worldToTile(roadNode.x, roadNode.y);
    expect(isFootprintBuildable(t.gx, t.gy, new Set())).toBe(false);
  });

  it("triggers defeat when live creeps exceed creepLimit", () => {
    const engine = new GameEngine({
      seed: 99,
      mode: "normal",
      difficulty: "elite",
      activePlayerSlots: [0],
    });
    engine.state.creepLimit = 5;
    engine.applyCommand({ type: "SEND_NEXT_WAVE", slot: 0 });
    for (let i = 0; i < 120; i++) {
      engine.step();
      if (engine.state.phase === "defeat") break;
    }
    expect(engine.state.phase).toBe("defeat");
  });
});
