import {
  applyDamageToCreep,
  fireTower,
  getEffectiveTowerCooldown,
  recomputeAuras,
} from "./combat";
import {
  BUILDERS,
  getBuilderDef,
  getTowerDef,
  getWaveDef,
  isFootprintBuildable,
  MAP_HALF_SIZE,
  TOWER_FOOTPRINT,
  WAYPOINTS,
  tileFootprintToWorld,
} from "./mapData";
import { advanceCreepWaypoint, getNodePos } from "./pathing";
import { SeededRng } from "./prng";
import type {
  CreepEntity,
  Difficulty,
  GameCommand,
  GameConfig,
  GameMessage,
  GameState,
  PlayerState,
  SimEvent,
  TowerEntity,
} from "./types";

export const TICK_RATE = 20;
export const DT = 1 / TICK_RATE;
export const LUMBER_TO_FOOD_COST = 12;

const DIFFICULTY_PARAMS: Record<
  Difficulty,
  { hpMult: number; creepLimitPerPlayer: number; goldStartBonus: number; label: string }
> = {
  easy: { hpMult: 0.75, creepLimitPerPlayer: 85, goldStartBonus: 300, label: "娱乐难度" },
  normal: { hpMult: 1.0, creepLimitPerPlayer: 65, goldStartBonus: 0, label: "常规难度" },
  hard: { hpMult: 1.35, creepLimitPerPlayer: 55, goldStartBonus: 0, label: "困难难度" },
  elite: { hpMult: 1.8, creepLimitPerPlayer: 45, goldStartBonus: 0, label: "精英难度" },
};

function occupiedSetFrom(tiles: string[]): Set<string> {
  return new Set(tiles);
}

export class GameEngine {
  public state: GameState;
  private rng: SeededRng;
  private pendingEvents: SimEvent[] = [];

  constructor(config: GameConfig) {
    this.rng = new SeededRng(config.seed);
    this.state = this.createInitialState(config);
  }

  private nextId = (): number => {
    const id = this.state.nextEntityId;
    this.state.nextEntityId += 1;
    return id;
  };

  private addMessage = (
    text: string,
    kind: GameMessage["kind"] = "system"
  ): void => {
    this.state.messages.push({
      id: this.state.nextMessageId++,
      tick: this.state.tick,
      text,
      kind,
    });
    if (this.state.messages.length > 40) {
      this.state.messages.shift();
    }
  };

  private createInitialState(config: GameConfig): GameState {
    const activeSet = new Set(config.activePlayerSlots.length > 0 ? config.activePlayerSlots : [0]);
    const diff = DIFFICULTY_PARAMS[config.difficulty];
    const startGold = (config.mode === "random" ? 2000 : 1200) + diff.goldStartBonus;

    const players: PlayerState[] = WAYPOINTS.spawns.map((sp) => {
      const active = activeSet.has(sp.slot);
      let builderId: string | null = null;
      if (active) {
        if (config.mode === "random") {
          builderId = this.rng.pick(BUILDERS).id;
        } else {
          builderId = config.builderChoices?.[sp.slot] ?? BUILDERS[0].id;
        }
      }
      return {
        slot: sp.slot,
        name: config.playerNames?.[sp.slot] ?? sp.name,
        color: sp.color,
        active,
        left: false,
        gold: active ? startGold : 0,
        lumber: active ? 5 : 0,
        foodUsed: 0,
        foodCap: 6,
        kills: 0,
        towersBuilt: 0,
        builderId,
        score: 0,
      };
    });

    const builders = players
      .filter((p) => p.active && p.builderId)
      .map((p) => {
        const sp = WAYPOINTS.spawns[p.slot];
        return {
          id: this.state?.nextEntityId ?? p.slot + 1,
          ownerSlot: p.slot,
          defId: p.builderId!,
          x: sp.builderStart.x,
          y: sp.builderStart.y,
          vx: 0,
          vy: 0,
          facing: -Math.PI / 2,
          targetX: null,
          targetY: null,
          moveSpeed: 522,
        };
      });

    const activeCount = Math.max(1, activeSet.size);
    const state: GameState = {
      tick: 0,
      phase: "playing",
      mode: config.mode,
      difficulty: config.difficulty,
      speed: 1,
      paused: false,
      endless: false,
      rngState: this.rng.getState(),
      nextEntityId: 100,
      nextMessageId: 1,
      waveNumber: 0,
      waveTimer: 22.0,
      bossTimer: null,
      creepLimit: diff.creepLimitPerPlayer * activeCount,
      perfectWaves: 0,
      incomeTimer: 2.0,
      auraTimer: 0,
      players,
      builders,
      towers: [],
      creeps: [],
      projectiles: [],
      lightningArcs: [],
      splashRings: [],
      pendingSpawns: [],
      messages: [],
      occupiedTiles: [],
      bonusBossKills: 0,
    };

    const modeLabel = config.mode === "random" ? "|cffff0303随机模式|r" : "|cff20c000常规模式|r";
    state.messages.push({
      id: state.nextMessageId++,
      tick: 0,
      kind: "system",
      text: `欢迎来到 |cffffcc00绿外海量众神 V4.30|r！模式：${modeLabel} · ${diff.label}`,
    });
    state.messages.push({
      id: state.nextMessageId++,
      tick: 0,
      kind: "system",
      text: `初始黄金 ${startGold}，木材 5，人口 6。按 |cffffcc00Q|r 建造防御塔，按 |cffffcc00空格/F|r 可提前出怪！`,
    });
    state.messages.push({
      id: state.nextMessageId++,
      tick: 0,
      kind: "wave",
      text: `22 秒后第一波怪物将进入循环圈。圈内怪物上限：${state.creepLimit}。`,
    });
    return state;
  }

  public reset(config: GameConfig): void {
    this.rng = new SeededRng(config.seed);
    this.state = this.createInitialState(config);
    this.pendingEvents = [{ type: "PHASE_CHANGED", phase: "playing" }];
  }

  public loadSnapshot(snapshot: GameState): void {
    this.state = structuredClone(snapshot);
    this.rng.setState(snapshot.rngState);
  }

  public applyCommand(cmd: GameCommand): boolean {
    const s = this.state;
    const player = s.players.find((p) => p.slot === cmd.slot);

    switch (cmd.type) {
      case "TOGGLE_PAUSE": {
        s.paused = !s.paused;
        this.pendingEvents.push({ type: "SFX", name: "click" });
        return true;
      }
      case "SET_GAME_SPEED": {
        s.speed = cmd.speed;
        this.pendingEvents.push({ type: "SFX", name: "click" });
        return true;
      }
      case "CONTINUE_ENDLESS": {
        if (s.phase === "victory") {
          s.phase = "playing";
          s.endless = true;
          s.waveTimer = 15;
          this.addMessage("|cffffcc00已开启无尽模式！挑战更强的混沌魔王吧！|r", "wave");
          this.pendingEvents.push({ type: "PHASE_CHANGED", phase: "playing" });
          return true;
        }
        return false;
      }
      case "CHAT_MESSAGE": {
        const clean = cmd.text.trim().slice(0, 120);
        if (!clean || !player) return false;
        this.addMessage(`[${player.name}]: ${clean}`, "chat");
        return true;
      }
      case "PLAYER_LEAVE": {
        if (!player || !player.active || player.left) return false;
        player.left = true;
        player.active = false;
        this.addMessage(`|c008000FF玩家【${player.name}】离开了游戏，同时关闭了该玩家出怪口！|r`, "system");
        return true;
      }
      case "SELECT_MODE": {
        s.mode = cmd.mode;
        s.difficulty = cmd.difficulty;
        return true;
      }
      case "PICK_BUILDER": {
        if (!player || !player.active) return false;
        const bdef = getBuilderDef(cmd.builderId);
        if (!bdef) return false;
        player.builderId = bdef.id;
        const builder = s.builders.find((b) => b.ownerSlot === cmd.slot);
        if (builder) builder.defId = bdef.id;
        return true;
      }
      case "MOVE_BUILDER": {
        const builder = s.builders.find((b) => b.ownerSlot === cmd.slot);
        if (!builder) return false;
        builder.targetX = Math.max(-MAP_HALF_SIZE + 256, Math.min(MAP_HALF_SIZE - 256, cmd.x));
        builder.targetY = Math.max(-MAP_HALF_SIZE + 256, Math.min(MAP_HALF_SIZE - 256, cmd.y));
        return true;
      }
      case "BLINK_BUILDER": {
        const builder = s.builders.find((b) => b.ownerSlot === cmd.slot);
        if (!builder) return false;
        builder.x = Math.max(-MAP_HALF_SIZE + 256, Math.min(MAP_HALF_SIZE - 256, cmd.x));
        builder.y = Math.max(-MAP_HALF_SIZE + 256, Math.min(MAP_HALF_SIZE - 256, cmd.y));
        builder.targetX = null;
        builder.targetY = null;
        s.splashRings.push({
          id: this.nextId(),
          x: builder.x,
          y: builder.y,
          radius: 260,
          color: "#60a5fa",
          ttl: 0.35,
          maxTtl: 0.35,
        });
        this.pendingEvents.push({ type: "SFX", name: "wish" });
        return true;
      }
      case "BUILD_TOWER": {
        if (s.phase !== "playing" || !player || !player.active) return false;
        const def = getTowerDef(cmd.defId);
        if (!def) return false;
        const occ = occupiedSetFrom(s.occupiedTiles);
        if (!isFootprintBuildable(cmd.gx, cmd.gy, occ)) {
          this.pendingEvents.push({ type: "SFX", name: "error" });
          this.addMessage("无法在此处建造（道路或已被占用）！", "error");
          return false;
        }
        if (player.gold < def.goldCost) {
          this.pendingEvents.push({ type: "SFX", name: "error" });
          this.addMessage(`黄金不足！需要 ${def.goldCost} 黄金。`, "error");
          return false;
        }
        if (player.lumber < def.lumberCost) {
          this.pendingEvents.push({ type: "SFX", name: "error" });
          this.addMessage(`木材不足！需要 ${def.lumberCost} 木材。`, "error");
          return false;
        }
        if (def.foodCost > 0 && player.foodUsed + def.foodCost > player.foodCap) {
          this.pendingEvents.push({ type: "SFX", name: "error" });
          this.addMessage(`人口不足！需要 ${def.foodCost} 人口（可用12木材兑换+1人口）。`, "error");
          return false;
        }

        player.gold -= def.goldCost;
        player.lumber -= def.lumberCost;
        player.foodUsed += def.foodCost;
        player.towersBuilt += 1;

        for (let dy = 0; dy < TOWER_FOOTPRINT; dy++) {
          for (let dx = 0; dx < TOWER_FOOTPRINT; dx++) {
            s.occupiedTiles.push(`${cmd.gx + dx},${cmd.gy + dy}`);
          }
        }
        const pos = tileFootprintToWorld(cmd.gx, cmd.gy);
        const tower: TowerEntity = {
          id: this.nextId(),
          ownerSlot: player.slot,
          defId: def.id,
          gx: cmd.gx,
          gy: cmd.gy,
          x: pos.x,
          y: pos.y,
          facing: -Math.PI / 2,
          totalGoldSpent: def.goldCost,
          kills: 0,
          evolveLevel: 0,
          cooldownTimer: 0.1,
          abilityCooldown: 0,
          focusCreepId: null,
          buffSpeedPct: 0,
          buffDamagePct: 0,
          lastAttackTick: -100,
        };
        s.towers.push(tower);

        // Move builder smoothly toward construction site
        const builder = s.builders.find((b) => b.ownerSlot === player.slot);
        if (builder) {
          builder.targetX = pos.x + 190;
          builder.targetY = pos.y - 190;
        }

        s.splashRings.push({
          id: this.nextId(),
          x: pos.x,
          y: pos.y,
          radius: 260,
          color: "#eab308",
          ttl: 0.35,
          maxTtl: 0.35,
        });
        recomputeAuras(s);
        this.pendingEvents.push({ type: "TOWER_BUILT", towerId: tower.id, ownerSlot: player.slot, defId: def.id });
        this.pendingEvents.push({ type: "SFX", name: "build" });
        return true;
      }
      case "UPGRADE_TOWER": {
        if (s.phase !== "playing" || !player || !player.active) return false;
        const tower = s.towers.find((t) => t.id === cmd.towerId && t.ownerSlot === cmd.slot);
        if (!tower) return false;
        const curDef = getTowerDef(tower.defId);
        const nextDef = getTowerDef(cmd.targetDefId);
        if (!curDef || !nextDef || !curDef.upgradesTo.includes(nextDef.id)) return false;

        const goldCost = Math.max(0, nextDef.goldCost);
        const lumberCost = Math.max(0, nextDef.lumberCost);
        const foodDelta = Math.max(0, nextDef.foodCost - curDef.foodCost);

        if (player.gold < goldCost) {
          this.pendingEvents.push({ type: "SFX", name: "error" });
          this.addMessage(`黄金不足！升级需要 ${goldCost} 黄金。`, "error");
          return false;
        }
        if (player.lumber < lumberCost) {
          this.pendingEvents.push({ type: "SFX", name: "error" });
          this.addMessage(`木材不足！升级需要 ${lumberCost} 木材。`, "error");
          return false;
        }
        if (foodDelta > 0 && player.foodUsed + foodDelta > player.foodCap) {
          this.pendingEvents.push({ type: "SFX", name: "error" });
          this.addMessage(`人口不足！升级需要额外 ${foodDelta} 人口。`, "error");
          return false;
        }

        player.gold -= goldCost;
        player.lumber -= lumberCost;
        player.foodUsed += foodDelta;
        tower.totalGoldSpent += goldCost;
        tower.defId = nextDef.id;
        tower.cooldownTimer = Math.min(tower.cooldownTimer, 0.15);

        s.splashRings.push({
          id: this.nextId(),
          x: tower.x,
          y: tower.y,
          radius: 320,
          color: "#38bdf8",
          ttl: 0.45,
          maxTtl: 0.45,
        });
        recomputeAuras(s);
        this.pendingEvents.push({ type: "TOWER_UPGRADED", towerId: tower.id, ownerSlot: player.slot, defId: nextDef.id });
        this.pendingEvents.push({ type: "SFX", name: "upgrade" });
        this.pendingEvents.push({ type: "FLOAT_TEXT", x: tower.x, y: tower.y, text: "升级!", color: "#67e8f9" });
        return true;
      }
      case "SELL_TOWER": {
        if (!player || !player.active) return false;
        const idx = s.towers.findIndex((t) => t.id === cmd.towerId && t.ownerSlot === cmd.slot);
        if (idx === -1) return false;
        const tower = s.towers[idx];
        const def = getTowerDef(tower.defId);
        const refund = Math.floor(tower.totalGoldSpent * 0.75);
        player.gold += refund;
        if (def) {
          player.foodUsed = Math.max(0, player.foodUsed - def.foodCost);
        }
        // Free occupied tiles
        const removed = new Set<string>();
        for (let dy = 0; dy < TOWER_FOOTPRINT; dy++) {
          for (let dx = 0; dx < TOWER_FOOTPRINT; dx++) {
            removed.add(`${tower.gx + dx},${tower.gy + dy}`);
          }
        }
        s.occupiedTiles = s.occupiedTiles.filter((k) => !removed.has(k));
        s.towers.splice(idx, 1);
        recomputeAuras(s);
        this.pendingEvents.push({ type: "TOWER_SOLD", towerId: tower.id, ownerSlot: player.slot });
        this.pendingEvents.push({ type: "FLOAT_TEXT", x: tower.x, y: tower.y, text: `+${refund}g`, color: "#ffd700" });
        this.pendingEvents.push({ type: "SFX", name: "sell" });
        return true;
      }
      case "EXCHANGE_LUMBER": {
        if (!player || !player.active) return false;
        if (player.lumber < LUMBER_TO_FOOD_COST) {
          this.pendingEvents.push({ type: "SFX", name: "error" });
          this.addMessage(`木材不足！需要 ${LUMBER_TO_FOOD_COST} 木材兑换 1 人口。`, "error");
          return false;
        }
        player.lumber -= LUMBER_TO_FOOD_COST;
        player.foodCap += 1;
        this.addMessage(`${player.name} 用 ${LUMBER_TO_FOOD_COST} 木材兑换了 1 个人口！`, "system");
        this.pendingEvents.push({ type: "SFX", name: "upgrade" });
        return true;
      }
      case "CAST_TOWER_ABILITY": {
        if (s.phase !== "playing" || !player || !player.active) return false;
        const tower = s.towers.find((t) => t.id === cmd.towerId && t.ownerSlot === cmd.slot);
        if (!tower) return false;
        const def = getTowerDef(tower.defId);
        if (!def?.traits.wishAbility || tower.abilityCooldown > 0) return false;

        tower.abilityCooldown = def.traits.wishCooldown ?? 45;
        const roll = this.rng.next();
        if (roll < 0.5) {
          const reward = 1800 + s.waveNumber * 120;
          player.gold += reward;
          this.addMessage(`|cffff0000神龙许愿成功！获得奖励 ${reward} 黄金！|r`, "hero");
          this.pendingEvents.push({ type: "FLOAT_TEXT", x: tower.x, y: tower.y, text: `许愿 +${reward}g`, color: "#ffd700" });
        } else if (roll < 0.85) {
          const wood = 4;
          player.lumber += wood;
          this.addMessage(`|cffff0000神龙许愿成功！获得奖励 ${wood} 木材！|r`, "hero");
          this.pendingEvents.push({ type: "FLOAT_TEXT", x: tower.x, y: tower.y, text: `许愿 +${wood}木`, color: "#4ade80" });
        } else {
          player.foodCap += 1;
          this.addMessage(`|cffff0000神龙许愿成功！获得额外 +1 人口！|r`, "hero");
          this.pendingEvents.push({ type: "FLOAT_TEXT", x: tower.x, y: tower.y, text: `许愿 +1人口`, color: "#38bdf8" });
        }
        s.splashRings.push({
          id: this.nextId(),
          x: tower.x,
          y: tower.y,
          radius: 480,
          color: "#22c55e",
          ttl: 0.7,
          maxTtl: 0.7,
        });
        this.pendingEvents.push({ type: "SFX", name: "wish" });
        return true;
      }
      case "FOCUS_TARGET": {
        for (const tid of cmd.towerIds) {
          const tower = s.towers.find((t) => t.id === tid && t.ownerSlot === cmd.slot);
          if (tower) tower.focusCreepId = cmd.creepId;
        }
        return true;
      }
      case "SEND_NEXT_WAVE": {
        if (s.phase !== "playing") return false;
        if (s.waveNumber >= 50 && !s.endless) return false;
        // Don't skip while a mandatory boss timer is active
        if (s.bossTimer !== null && s.creeps.some((c) => c.isBoss && !c.isBonusBoss)) return false;
        this.startNextWave();
        return true;
      }
    }
  }

  private startNextWave(): void {
    const s = this.state;

    // Clean up bonus boss wave (Wave 10) rewards before starting Wave 11
    if (s.waveNumber === 10 && s.bonusBossKills >= 0) {
      const bonus = s.bonusBossKills * 600;
      if (bonus > 0) {
        for (const p of s.players) {
          if (p.active) p.gold += bonus;
        }
        this.addMessage(`|cffff0303大红牛奖励结算：击杀 ${s.bonusBossKills} 只，每位玩家获得 +${bonus} 黄金！|r`, "boss");
      }
      s.creeps = s.creeps.filter((c) => !c.isBonusBoss);
      s.bonusBossKills = 0;
    }

    // Perfect wave bonus if field was cleared before next wave
    if (s.waveNumber > 0 && s.creeps.length === 0) {
      s.perfectWaves += 1;
      const bonusGold = 120 + s.waveNumber * 25;
      for (const p of s.players) {
        if (p.active) {
          p.gold += bonusGold;
          p.lumber += 1;
          p.score += 100;
        }
      }
      this.addMessage(`|cff38bdf8PERFECT！清场奖励：+${bonusGold} 黄金，+1 木材！(Perfect: ${s.perfectWaves})|r`, "system");
    }

    s.waveNumber += 1;
    const wave = getWaveDef(s.waveNumber);
    s.waveTimer = wave.waveDuration;
    s.bossTimer = wave.bossTimeLimit;

    // Enqueue spawns for every active (non-left) player slot
    const activeSlots = s.players.filter((p) => p.active && !p.left).map((p) => p.slot);
    const spawnSlots = activeSlots.length > 0 ? activeSlots : [0];
    for (const slot of spawnSlots) {
      s.pendingSpawns.push({
        waveNumber: wave.waveNumber,
        slot,
        remaining: wave.countPerGate,
        interval: wave.spawnInterval,
        timer: 0.05,
      });
    }

    this.addMessage(`|c00a855f7${wave.title}|r 正在进入循环圈！`, wave.isBoss ? "boss" : "wave");
    if (wave.isBoss) {
      if (wave.isBonusBoss) {
        this.addMessage("|cffff0303奖励BOSS：120秒内击杀越多黄金越多，未杀完不会失败！|r", "boss");
      } else {
        this.addMessage(`|cffff0303警告：必须在 ${wave.bossTimeLimit} 秒内击杀所有BOSS，否则失败！|r`, "boss");
      }
      this.pendingEvents.push({ type: "SFX", name: "boss" });
    } else {
      this.pendingEvents.push({ type: "SFX", name: "wave" });
    }
    this.pendingEvents.push({ type: "WAVE_STARTED", waveNumber: wave.waveNumber, isBoss: wave.isBoss });
  }

  private spawnCreep(waveNumber: number, slot: number): void {
    const s = this.state;
    const wave = getWaveDef(waveNumber);
    const sp = WAYPOINTS.spawns[slot];
    const diff = DIFFICULTY_PARAMS[s.difficulty];
    const sr = sp.spawnRect;
    const sx = sr.minX + this.rng.next() * (sr.maxX - sr.minX);
    const sy = sr.minY + this.rng.next() * (sr.maxY - sr.minY);
    const hp = Math.round(wave.hp * diff.hpMult);

    const creep: CreepEntity = {
      id: this.nextId(),
      waveNumber,
      spawnSlot: slot,
      name: wave.name,
      unitId: wave.unitId,
      isBoss: wave.isBoss,
      isBonusBoss: wave.isBonusBoss,
      isFlying: wave.isFlying,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      facing: 0,
      hp,
      maxHp: hp,
      baseArmor: wave.armor,
      armorType: wave.armorType,
      baseSpeed: wave.speed,
      bountyGold: wave.bountyGold,
      bountyLumber: wave.bountyLumber,
      loopDir: "entering_corner",
      targetNode: sp.cornerNode,
      slowPct: 0,
      slowTimer: 0,
      auraSlowPct: 0,
      armorPenalty: 0,
      armorTimer: 0,
      auraArmorPenalty: 0,
      burnDps: 0,
      burnTimer: 0,
      burnSourceTowerId: null,
      burnSourceSlot: 0,
    };
    s.creeps.push(creep);
  }

  public step(dt: number = DT): SimEvent[] {
    const s = this.state;
    const out = this.pendingEvents;
    this.pendingEvents = [];

    if (s.phase !== "playing" || s.paused) {
      return out;
    }

    s.tick += 1;

    // 1. Passive income tick (like war3map.j MOshiTZ)
    s.incomeTimer -= dt;
    if (s.incomeTimer <= 0) {
      s.incomeTimer = 2.0;
      const gain = 2 + Math.floor(s.waveNumber * 0.8);
      for (const p of s.players) {
        if (p.active && !p.left) {
          p.gold += gain;
        }
      }
    }

    // 2. Wave timer & boss timer
    if (s.waveNumber < 50 || s.endless) {
      s.waveTimer -= dt;
      if (s.waveTimer <= 0) {
        this.startNextWave();
      }
    }

    if (s.bossTimer !== null) {
      s.bossTimer -= dt;
      const aliveMandatoryBoss =
        s.pendingSpawns.some((ps) => getWaveDef(ps.waveNumber).isBoss && !getWaveDef(ps.waveNumber).isBonusBoss) ||
        s.creeps.some((c) => c.isBoss && !c.isBonusBoss);
      if (!aliveMandatoryBoss && s.waveNumber === 50 && !s.endless) {
        s.phase = "victory";
        s.bossTimer = null;
        this.addMessage("|cffffcc00恭喜通关！熊猫酒仙已被击败，取得最终胜利！|r", "boss");
        out.push({ type: "PHASE_CHANGED", phase: "victory" });
        s.rngState = this.rng.getState();
        return out;
      }
      if (!aliveMandatoryBoss) {
        s.bossTimer = null;
        if (s.waveTimer > 12) s.waveTimer = 12;
      } else if (s.bossTimer <= 0) {
        s.phase = "defeat";
        this.addMessage("|cffff0303时间耗尽，未能击杀全部BOSS，游戏失败！|r", "boss");
        out.push({ type: "PHASE_CHANGED", phase: "defeat" });
        s.rngState = this.rng.getState();
        return out;
      }
    }

    // 3. Process spawn queue
    for (let i = s.pendingSpawns.length - 1; i >= 0; i--) {
      const ps = s.pendingSpawns[i];
      ps.timer -= dt;
      while (ps.timer <= 0 && ps.remaining > 0) {
        this.spawnCreep(ps.waveNumber, ps.slot);
        ps.remaining -= 1;
        ps.timer += ps.interval;
      }
      if (ps.remaining <= 0) {
        s.pendingSpawns.splice(i, 1);
      }
    }

    // 4. Move builders
    for (const b of s.builders) {
      if (b.targetX !== null && b.targetY !== null) {
        const dx = b.targetX - b.x;
        const dy = b.targetY - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 32) {
          b.x = b.targetX;
          b.y = b.targetY;
          b.vx = 0;
          b.vy = 0;
          b.targetX = null;
          b.targetY = null;
        } else {
          const stepDist = Math.min(dist, b.moveSpeed * dt);
          b.vx = (dx / dist) * b.moveSpeed;
          b.vy = (dy / dist) * b.moveSpeed;
          b.x += (dx / dist) * stepDist;
          b.y += (dy / dist) * stepDist;
          b.facing = Math.atan2(dy, dx);
        }
      }
    }

    // 5. Recompute auras every 5 ticks (4 Hz)
    s.auraTimer -= dt;
    if (s.auraTimer <= 0) {
      s.auraTimer = 0.25;
      recomputeAuras(s);
    }

    // 6. Move creeps & tick debuffs/DoTs
    for (let i = s.creeps.length - 1; i >= 0; i--) {
      const c = s.creeps[i];
      if (c.slowTimer > 0) {
        c.slowTimer -= dt;
        if (c.slowTimer <= 0) c.slowPct = 0;
      }
      if (c.armorTimer > 0) {
        c.armorTimer -= dt;
        if (c.armorTimer <= 0) c.armorPenalty = 0;
      }
      if (c.burnTimer > 0) {
        c.burnTimer -= dt;
        applyDamageToCreep(
          s,
          c,
          c.burnDps * dt,
          "spells",
          c.burnSourceTowerId ?? -1,
          c.burnSourceSlot,
          false,
          out,
          this.nextId,
          this.addMessage
        );
        if (c.hp <= 0) {
          s.creeps.splice(i, 1);
          continue;
        }
      }

      const slowFactor = Math.max(0.25, 1 - Math.max(c.slowPct, c.auraSlowPct));
      const spd = c.baseSpeed * slowFactor;
      const wp = getNodePos(c.targetNode);
      const dx = wp.x - c.x;
      const dy = wp.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 96) {
        advanceCreepWaypoint(c, this.rng);
      } else {
        const move = Math.min(dist, spd * dt);
        c.vx = (dx / dist) * spd;
        c.vy = (dy / dist) * spd;
        c.x += (dx / dist) * move;
        c.y += (dy / dist) * move;
        c.facing = Math.atan2(dy, dx);
      }
    }

    // 7. Tower cooldowns & firing
    for (const t of s.towers) {
      if (t.abilityCooldown > 0) t.abilityCooldown = Math.max(0, t.abilityCooldown - dt);
      const def = getTowerDef(t.defId);
      if (!def || def.archetype === "aura" || def.archetype === "wish") continue;
      t.cooldownTimer -= dt;
      if (t.cooldownTimer <= 0) {
        fireTower(s, t, def, this.rng, out, this.nextId, this.addMessage);
        t.cooldownTimer = getEffectiveTowerCooldown(t, def);
      }
    }

    // 8. Projectiles
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const p = s.projectiles[i];
      const target = s.creeps.find((c) => c.id === p.targetCreepId);
      if (target) {
        p.targetX = target.x;
        p.targetY = target.y;
      }
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const move = p.speed * dt;
      if (dist <= move + 24) {
        // Impact
        if (p.splashRadius > 0) {
          const rSq = p.splashRadius * p.splashRadius;
          for (const c of s.creeps) {
            if (c.hp <= 0) continue;
            const dSq = (c.x - p.targetX) ** 2 + (c.y - p.targetY) ** 2;
            if (dSq <= rSq) {
              const falloff = target && c.id === target.id ? 1.0 : 0.65;
              this.applyProjectileEffects(c, p, falloff, out);
            }
          }
          s.splashRings.push({
            id: this.nextId(),
            x: p.targetX,
            y: p.targetY,
            radius: p.splashRadius,
            color: p.archetype === "frost" ? "#38bdf8" : p.archetype === "flame" ? "#f97316" : "#fbbf24",
            ttl: 0.3,
            maxTtl: 0.3,
          });
        } else if (target && target.hp > 0) {
          this.applyProjectileEffects(target, p, 1.0, out);
        }
        s.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * move;
        p.y += (dy / dist) * move;
      }
    }

    // 9. Remove dead creeps
    if (s.creeps.some((c) => c.hp <= 0)) {
      s.creeps = s.creeps.filter((c) => c.hp > 0);
    }

    // 10. Decay VFX timers
    for (let i = s.lightningArcs.length - 1; i >= 0; i--) {
      s.lightningArcs[i].ttl -= dt;
      if (s.lightningArcs[i].ttl <= 0) s.lightningArcs.splice(i, 1);
    }
    for (let i = s.splashRings.length - 1; i >= 0; i--) {
      s.splashRings[i].ttl -= dt;
      if (s.splashRings[i].ttl <= 0) s.splashRings.splice(i, 1);
    }

    // 11. Defeat condition (creep limit exceeded)
    if (s.creeps.length >= s.creepLimit) {
      s.phase = "defeat";
      this.addMessage(`|cffff0303圈内同时超过 ${s.creepLimit} 个怪了,你失败了!! 重来吧!|r`, "boss");
      out.push({ type: "PHASE_CHANGED", phase: "defeat" });
    }

    s.rngState = this.rng.getState();
    return out;
  }

  private applyProjectileEffects(
    creep: CreepEntity,
    p: GameState["projectiles"][number],
    dmgMult: number,
    out: SimEvent[]
  ): void {
    if (p.slowPct > 0) {
      creep.slowPct = Math.max(creep.slowPct, p.slowPct);
      creep.slowTimer = Math.max(creep.slowTimer, p.slowDuration);
    }
    if (p.armorReduction > 0) {
      creep.armorPenalty = Math.max(creep.armorPenalty, p.armorReduction);
      creep.armorTimer = Math.max(creep.armorTimer, p.armorDuration);
    }
    if (p.burnDps > 0) {
      creep.burnDps = Math.max(creep.burnDps, p.burnDps);
      creep.burnTimer = Math.max(creep.burnTimer, p.burnDuration);
      creep.burnSourceTowerId = p.sourceTowerId;
      creep.burnSourceSlot = p.sourceSlot;
    }
    applyDamageToCreep(
      this.state,
      creep,
      p.damage * dmgMult,
      p.attackType,
      p.sourceTowerId,
      p.sourceSlot,
      p.isCrit && dmgMult === 1.0,
      out,
      this.nextId,
      this.addMessage
    );
  }

  /** Fast FNV-1a state hash for deterministic lockstep verification tests. */
  public getStateHash(): string {
    const s = this.state;
    const summary = JSON.stringify({
      tick: s.tick,
      rng: s.rngState,
      wave: s.waveNumber,
      phase: s.phase,
      players: s.players.map((p) => [p.slot, p.gold, p.lumber, p.foodUsed, p.foodCap, p.kills]),
      towers: s.towers.map((t) => [t.id, t.defId, t.gx, t.gy, t.kills, t.evolveLevel]),
      creeps: s.creeps.map((c) => [c.id, Math.round(c.x), Math.round(c.y), Math.round(c.hp), c.targetNode, c.loopDir]),
    });
    let h = 0x811c9dc5;
    for (let i = 0; i < summary.length; i++) {
      h ^= summary.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  }
}
