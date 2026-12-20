import { getTowerDef } from "./mapData";
import type { SeededRng } from "./prng";
import type {
  CreepEntity,
  GameState,
  ProjectileEntity,
  SimEvent,
  TowerDef,
  TowerEntity,
  Vec2,
} from "./types";

/**
 * Authentic Warcraft III Attack Type vs Armor Type damage multiplier matrix.
 */
const ARMOR_MATRIX: Record<string, Record<string, number>> = {
  normal: { unarmored: 1.0, light: 1.0, medium: 1.5, heavy: 1.0, fortified: 0.7, hero: 1.0 },
  pierce: { unarmored: 1.5, light: 2.0, medium: 0.75, heavy: 1.0, fortified: 0.35, hero: 0.5 },
  siege: { unarmored: 1.5, light: 1.0, medium: 0.5, heavy: 1.0, fortified: 1.5, hero: 0.5 },
  magic: { unarmored: 1.0, light: 1.25, medium: 0.75, heavy: 2.0, fortified: 0.35, hero: 0.5 },
  spells: { unarmored: 1.0, light: 1.0, medium: 1.0, heavy: 1.0, fortified: 1.0, hero: 0.7 },
  chaos: { unarmored: 1.0, light: 1.0, medium: 1.0, heavy: 1.0, fortified: 1.0, hero: 1.0 },
  hero: { unarmored: 1.0, light: 1.0, medium: 1.0, heavy: 1.0, fortified: 0.5, hero: 1.0 },
};

export const AURA_RADIUS = 1100;

export function calcArmorMultiplier(armor: number): number {
  if (armor >= 0) {
    return 1 - (0.06 * armor) / (1 + 0.06 * armor);
  }
  return Math.min(2.0, 2 - Math.pow(0.94, -armor));
}

export function calcDamage(
  rawDamage: number,
  attackType: string,
  targetArmor: number,
  targetArmorType: string
): number {
  const row = ARMOR_MATRIX[attackType] ?? ARMOR_MATRIX.chaos;
  const typeMult = row[targetArmorType] ?? 1.0;
  const armorMult = calcArmorMultiplier(targetArmor);
  return Math.max(1, rawDamage * typeMult * armorMult);
}

export function getEffectiveTowerDamage(tower: TowerEntity, def: TowerDef): number {
  const evolveMult = 1 + tower.evolveLevel * 0.45;
  return def.damage * evolveMult * (1 + tower.buffDamagePct);
}

export function getEffectiveTowerCooldown(tower: TowerEntity, def: TowerDef): number {
  return Math.max(0.14, def.cooldown / (1 + tower.buffSpeedPct));
}

export function recomputeAuras(state: GameState): void {
  // Reset
  for (const t of state.towers) {
    t.buffSpeedPct = 0;
    t.buffDamagePct = 0;
  }
  for (const c of state.creeps) {
    c.auraSlowPct = 0;
    c.auraArmorPenalty = 0;
  }

  for (const src of state.towers) {
    const def = getTowerDef(src.defId);
    if (!def) continue;
    const { auraSpeed, auraDamage, auraSlow, auraArmor } = def.traits;
    if (!auraSpeed && !auraDamage && !auraSlow && !auraArmor) continue;

    const rSq = AURA_RADIUS * AURA_RADIUS;
    if (auraSpeed || auraDamage) {
      for (const ally of state.towers) {
        if (ally.id === src.id) continue;
        const dx = ally.x - src.x;
        const dy = ally.y - src.y;
        if (dx * dx + dy * dy <= rSq) {
          if (auraSpeed) ally.buffSpeedPct = Math.max(ally.buffSpeedPct, auraSpeed);
          if (auraDamage) ally.buffDamagePct = Math.max(ally.buffDamagePct, auraDamage);
        }
      }
    }
    if (auraSlow || auraArmor) {
      for (const creep of state.creeps) {
        const dx = creep.x - src.x;
        const dy = creep.y - src.y;
        if (dx * dx + dy * dy <= rSq) {
          if (auraSlow) creep.auraSlowPct = Math.max(creep.auraSlowPct, auraSlow);
          if (auraArmor) creep.auraArmorPenalty = Math.min(creep.auraArmorPenalty, auraArmor);
        }
      }
    }
  }
}

export function findTargets(
  tower: TowerEntity,
  def: TowerDef,
  creeps: CreepEntity[],
  maxCount: number
): CreepEntity[] {
  const rSq = def.range * def.range;
  const candidates: Array<{ creep: CreepEntity; distSq: number }> = [];

  for (const c of creeps) {
    if (c.hp <= 0) continue;
    if (c.isFlying && !def.canTargetAir) continue;
    if (!c.isFlying && !def.canTargetGround) continue;
    const dx = c.x - tower.x;
    const dy = c.y - tower.y;
    const dSq = dx * dx + dy * dy;
    if (dSq <= rSq) {
      candidates.push({ creep: c, distSq: dSq });
    }
  }
  if (candidates.length === 0) return [];

  // Prefer player's focus target if in range
  candidates.sort((a, b) => {
    if (tower.focusCreepId !== null) {
      if (a.creep.id === tower.focusCreepId) return -1;
      if (b.creep.id === tower.focusCreepId) return 1;
    }
    return a.distSq - b.distSq;
  });

  return candidates.slice(0, maxCount).map((c) => c.creep);
}

function buildLightningPoints(from: Vec2, to: Vec2, rng: SeededRng): Vec2[] {
  const pts: Vec2[] = [from];
  const segs = 4;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jitter = (rng.next() - 0.5) * 90;
    pts.push({ x: from.x + dx * t + nx * jitter, y: from.y + dy * t + ny * jitter });
  }
  pts.push(to);
  return pts;
}

export function applyDamageToCreep(
  state: GameState,
  creep: CreepEntity,
  rawDamage: number,
  attackType: string,
  sourceTowerId: number,
  sourceSlot: number,
  isCrit: boolean,
  events: SimEvent[],
  nextId: () => number,
  addMsg: (text: string, kind: "hero" | "boss" | "system") => void
): void {
  if (creep.hp <= 0) return;
  const effArmor = creep.baseArmor + creep.auraArmorPenalty - creep.armorPenalty;
  const dmg = calcDamage(rawDamage, attackType, effArmor, creep.armorType);
  creep.hp -= dmg;

  if (isCrit) {
    events.push({
      type: "FLOAT_TEXT",
      x: creep.x,
      y: creep.y,
      text: `${Math.round(dmg)}!`,
      color: "#ff4d4d",
    });
  }

  if (creep.hp <= 0) {
    creep.hp = 0;
    const player = state.players.find((p) => p.slot === sourceSlot);
    if (player) {
      player.gold += creep.bountyGold;
      player.lumber += creep.bountyLumber;
      player.kills += 1;
      player.score += creep.isBoss ? 500 : 10;
    }
    if (creep.isBonusBoss) {
      state.bonusBossKills += 1;
    }

    const tower = state.towers.find((t) => t.id === sourceTowerId);
    if (tower) {
      tower.kills += 1;
      const tdef = getTowerDef(tower.defId);
      const evolveEvery = tdef?.traits.heroEvolveKills;
      if (evolveEvery && tower.evolveLevel < 5 && tower.kills >= (tower.evolveLevel + 1) * evolveEvery) {
        tower.evolveLevel += 1;
        const ranks = ["青铜", "白银", "黄金", "铂金", "钻石", "最强王者"];
        const rankName = ranks[Math.min(ranks.length - 1, tower.evolveLevel)];
        addMsg(`|cffe55bb0${tdef.name} 进化为【${rankName}】阶段！(攻击力大幅提升)|r`, "hero");
        events.push({
          type: "FLOAT_TEXT",
          x: tower.x,
          y: tower.y,
          text: `进化! ${rankName}`,
          color: "#e55bb0",
        });
        events.push({ type: "SFX", name: "evolve" });
        state.splashRings.push({
          id: nextId(),
          x: tower.x,
          y: tower.y,
          radius: 420,
          color: "#e55bb0",
          ttl: 0.65,
          maxTtl: 0.65,
        });
      }
    }

    events.push({
      type: "CREEP_KILLED",
      creepId: creep.id,
      x: creep.x,
      y: creep.y,
      color: creep.isBoss ? "#ffaa00" : "#e8e8e8",
      isBoss: creep.isBoss,
    });
    if (creep.bountyGold >= 80 || creep.isBoss) {
      events.push({
        type: "FLOAT_TEXT",
        x: creep.x,
        y: creep.y,
        text: `+${creep.bountyGold}g`,
        color: "#ffd700",
      });
    }
  }
}

export function fireTower(
  state: GameState,
  tower: TowerEntity,
  def: TowerDef,
  rng: SeededRng,
  events: SimEvent[],
  nextId: () => number,
  addMsg: (text: string, kind: "hero" | "boss" | "system") => void
): void {
  const maxTargets = def.traits.multishot ?? 1;
  const targets = findTargets(tower, def, state.creeps, maxTargets);
  if (targets.length === 0) return;

  const primary = targets[0];
  tower.facing = Math.atan2(primary.y - tower.y, primary.x - tower.x);
  tower.lastAttackTick = state.tick;

  const baseDmg = getEffectiveTowerDamage(tower, def);
  const critChance = def.traits.critChance ?? 0;
  const isCrit = critChance > 0 && rng.next() < critChance;
  const finalDmg = isCrit ? baseDmg * (def.traits.critMult ?? 2.5) : baseDmg;

  // Chain lightning: instant multi-bounce hit + jagged arc VFX
  if (def.traits.chainTargets) {
    const visited = new Set<number>();
    let cur: CreepEntity | undefined = primary;
    let prevPos: Vec2 = { x: tower.x, y: tower.y };
    let dmg = finalDmg;
    const bounces = def.traits.chainTargets;

    for (let i = 0; i < bounces && cur; i++) {
      visited.add(cur.id);
      const pts = buildLightningPoints(prevPos, { x: cur.x, y: cur.y }, rng);
      state.lightningArcs.push({
        id: nextId(),
        points: pts,
        color: def.archetype === "frost" ? "#7dd3fc" : "#a5f3fc",
        ttl: 0.22,
        maxTtl: 0.22,
      });
      applyDamageToCreep(state, cur, dmg, def.attackType, tower.id, tower.ownerSlot, isCrit && i === 0, events, nextId, addMsg);
      prevPos = { x: cur.x, y: cur.y };
      dmg *= 0.85;

      // Find nearest unvisited creep within 520 units
      let best: CreepEntity | undefined;
      let bestDist = 520 * 520;
      for (const c of state.creeps) {
        if (c.hp <= 0 || visited.has(c.id)) continue;
        const dSq = (c.x - prevPos.x) ** 2 + (c.y - prevPos.y) ** 2;
        if (dSq < bestDist) {
          bestDist = dSq;
          best = c;
        }
      }
      cur = best;
    }
    events.push({ type: "SFX", name: "lightning" });
    return;
  }

  // Projectile / instant attacks (supports multishot)
  const speed = def.weaponType === "instant" ? 4200 : def.archetype === "cannon" ? 1450 : 2100;
  for (const tgt of targets) {
    const proj: ProjectileEntity = {
      id: nextId(),
      sourceTowerId: tower.id,
      sourceSlot: tower.ownerSlot,
      targetCreepId: tgt.id,
      archetype: def.archetype,
      x: tower.x,
      y: tower.y,
      targetX: tgt.x,
      targetY: tgt.y,
      speed,
      damage: finalDmg,
      attackType: def.attackType,
      splashRadius: def.splashRadius,
      slowPct: def.traits.slowPct ?? 0,
      slowDuration: def.traits.slowDuration ?? 0,
      armorReduction: def.traits.armorReduction ?? 0,
      armorDuration: def.traits.armorDuration ?? 0,
      burnDps: def.traits.burnDps ? baseDmg * def.traits.burnDps : 0,
      burnDuration: def.traits.burnDuration ?? 0,
      isCrit,
    };
    state.projectiles.push(proj);
  }

  if (def.archetype === "frost") events.push({ type: "SFX", name: "frost" });
  else if (def.archetype === "cannon" || def.archetype === "flame") events.push({ type: "SFX", name: "cannon" });
  else events.push({ type: "SFX", name: "arrow" });
}
