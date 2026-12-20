export type GameMode = "normal" | "random";
export type Difficulty = "easy" | "normal" | "hard" | "elite";
export type GamePhase = "lobby" | "playing" | "victory" | "defeat";

export type AttackType = "normal" | "pierce" | "magic" | "siege" | "chaos" | "hero" | "spells";
export type ArmorType = "unarmored" | "light" | "medium" | "heavy" | "fortified" | "hero";
export type TowerArchetype =
  | "archer"
  | "frost"
  | "lightning"
  | "flame"
  | "cannon"
  | "aura"
  | "hero"
  | "wish"
  | "magic"
  | "melee";

export interface Vec2 {
  x: number;
  y: number;
}

export interface TerrainData {
  width: number;
  height: number;
  tileSize: number;
  centerX: number;
  centerY: number;
  groundTilesets: string[];
  cliffTilesets: string[];
  ground: number[];
  cliff: number[];
  elevation: number[];
  flags: number[];
  buildGridSize: number;
  buildMask: string;
}

export interface SpawnRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  cx: number;
  cy: number;
}

export interface SpawnConfig {
  slot: number;
  name: string;
  color: string;
  loop: "outer" | "inner";
  spawnRect: SpawnRect;
  cornerNode: string;
  entryNode: string;
  builderStart: Vec2;
}

export interface WaypointsData {
  spawns: SpawnConfig[];
  nodes: Record<string, Vec2>;
  outerRing: string[];
  innerRing: string[];
  bridges: Record<string, string>;
  cornerEntry: Record<string, string>;
  innerEnters: Record<string, [string, string]>;
}

export interface BuilderDef {
  id: string;
  name: string;
  label: string;
  builds: string[];
  signature: string[];
}

export interface TowerTraits {
  wishAbility?: boolean;
  wishCooldown?: number;
  slowPct?: number;
  slowDuration?: number;
  auraSlow?: number;
  auraSpeed?: number;
  auraDamage?: number;
  auraArmor?: number;
  armorReduction?: number;
  armorDuration?: number;
  chainTargets?: number;
  multishot?: number;
  critChance?: number;
  critMult?: number;
  burnDps?: number;
  burnDuration?: number;
  heroEvolveKills?: number;
}

export interface TowerDef {
  id: string;
  name: string;
  tip: string;
  ubertip: string;
  goldCost: number;
  lumberCost: number;
  foodCost: number;
  damage: number;
  cooldown: number;
  range: number;
  attackType: string;
  weaponType: string;
  splashRadius: number;
  canTargetAir: boolean;
  canTargetGround: boolean;
  tier: number;
  archetype: TowerArchetype;
  upgradesTo: string[];
  abilities: string[];
  traits: TowerTraits;
}

export interface TowersData {
  builders: BuilderDef[];
  towers: Record<string, TowerDef>;
}

export interface WaveDef {
  waveNumber: number;
  title: string;
  unitId: string;
  name: string;
  hp: number;
  armor: number;
  armorType: string;
  speed: number;
  bountyGold: number;
  bountyLumber: number;
  isFlying: boolean;
  countPerGate: number;
  spawnInterval: number;
  waveDuration: number;
  isBoss: boolean;
  isBonusBoss: boolean;
  bossTimeLimit: number | null;
  variants: string[];
}

export interface GameConfig {
  seed: number;
  mode: GameMode;
  difficulty: Difficulty;
  activePlayerSlots: number[];
  playerNames?: Record<number, string>;
  builderChoices?: Record<number, string>;
}

export interface PlayerState {
  slot: number;
  name: string;
  color: string;
  active: boolean;
  left: boolean;
  gold: number;
  lumber: number;
  foodUsed: number;
  foodCap: number;
  kills: number;
  towersBuilt: number;
  builderId: string | null;
  score: number;
}

export interface BuilderEntity {
  id: number;
  ownerSlot: number;
  defId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  targetX: number | null;
  targetY: number | null;
  moveSpeed: number;
}

export interface TowerEntity {
  id: number;
  ownerSlot: number;
  defId: string;
  gx: number; // build grid x (tile index 0..95)
  gy: number; // build grid y (tile index 0..95)
  x: number;  // war3 world x
  y: number;  // war3 world y
  facing: number;
  totalGoldSpent: number;
  kills: number;
  evolveLevel: number;
  cooldownTimer: number;
  abilityCooldown: number;
  focusCreepId: number | null;
  // Computed aura buffs (updated periodically)
  buffSpeedPct: number;
  buffDamagePct: number;
  lastAttackTick: number;
}

export type LoopDir =
  | "entering_corner"
  | "entering_node"
  | "outside_cw"
  | "outside_ccw"
  | "inside_cw"
  | "inside_ccw"
  | "outside_to_inside"
  | "inside_to_outside";

export interface CreepEntity {
  id: number;
  waveNumber: number;
  spawnSlot: number;
  name: string;
  unitId: string;
  isBoss: boolean;
  isBonusBoss: boolean;
  isFlying: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  maxHp: number;
  baseArmor: number;
  armorType: string;
  baseSpeed: number;
  bountyGold: number;
  bountyLumber: number;
  loopDir: LoopDir;
  targetNode: string;
  // Debuffs
  slowPct: number;
  slowTimer: number;
  auraSlowPct: number;
  armorPenalty: number;
  armorTimer: number;
  auraArmorPenalty: number;
  burnDps: number;
  burnTimer: number;
  burnSourceTowerId: number | null;
  burnSourceSlot: number;
}

export interface ProjectileEntity {
  id: number;
  sourceTowerId: number;
  sourceSlot: number;
  targetCreepId: number;
  archetype: TowerArchetype;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  attackType: string;
  splashRadius: number;
  slowPct: number;
  slowDuration: number;
  armorReduction: number;
  armorDuration: number;
  burnDps: number;
  burnDuration: number;
  isCrit: boolean;
}

export interface LightningArc {
  id: number;
  points: Vec2[];
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface SplashRing {
  id: number;
  x: number;
  y: number;
  radius: number;
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface GameMessage {
  id: number;
  tick: number;
  text: string;
  kind: "system" | "wave" | "boss" | "hero" | "error" | "chat";
}

export interface PendingSpawn {
  waveNumber: number;
  slot: number;
  remaining: number;
  interval: number;
  timer: number;
}

export interface GameState {
  tick: number;
  phase: GamePhase;
  mode: GameMode;
  difficulty: Difficulty;
  speed: 1 | 2;
  paused: boolean;
  endless: boolean;
  rngState: number;
  nextEntityId: number;
  nextMessageId: number;
  waveNumber: number;
  waveTimer: number;
  bossTimer: number | null;
  creepLimit: number;
  perfectWaves: number;
  incomeTimer: number;
  auraTimer: number;
  players: PlayerState[];
  builders: BuilderEntity[];
  towers: TowerEntity[];
  creeps: CreepEntity[];
  projectiles: ProjectileEntity[];
  lightningArcs: LightningArc[];
  splashRings: SplashRing[];
  pendingSpawns: PendingSpawn[];
  messages: GameMessage[];
  occupiedTiles: string[]; // "gx,gy"
  bonusBossKills: number;
}

export type GameCommand =
  | { type: "SELECT_MODE"; slot: number; mode: GameMode; difficulty: Difficulty }
  | { type: "PICK_BUILDER"; slot: number; builderId: string }
  | { type: "MOVE_BUILDER"; slot: number; x: number; y: number }
  | { type: "BLINK_BUILDER"; slot: number; x: number; y: number }
  | { type: "BUILD_TOWER"; slot: number; defId: string; gx: number; gy: number }
  | { type: "UPGRADE_TOWER"; slot: number; towerId: number; targetDefId: string }
  | { type: "SELL_TOWER"; slot: number; towerId: number }
  | { type: "EXCHANGE_LUMBER"; slot: number }
  | { type: "CAST_TOWER_ABILITY"; slot: number; towerId: number }
  | { type: "FOCUS_TARGET"; slot: number; towerIds: number[]; creepId: number | null }
  | { type: "SEND_NEXT_WAVE"; slot: number }
  | { type: "SET_GAME_SPEED"; slot: number; speed: 1 | 2 }
  | { type: "TOGGLE_PAUSE"; slot: number }
  | { type: "CONTINUE_ENDLESS"; slot: number }
  | { type: "CHAT_MESSAGE"; slot: number; text: string }
  | { type: "PLAYER_LEAVE"; slot: number };

export type SimEvent =
  | { type: "SFX"; name: "build" | "upgrade" | "sell" | "coin" | "arrow" | "frost" | "lightning" | "cannon" | "wave" | "boss" | "click" | "error" | "wish" | "evolve" }
  | { type: "FLOAT_TEXT"; x: number; y: number; text: string; color: string }
  | { type: "TOWER_BUILT"; towerId: number; ownerSlot: number; defId: string }
  | { type: "TOWER_UPGRADED"; towerId: number; ownerSlot: number; defId: string }
  | { type: "TOWER_SOLD"; towerId: number; ownerSlot: number }
  | { type: "CREEP_KILLED"; creepId: number; x: number; y: number; color: string; isBoss: boolean }
  | { type: "WAVE_STARTED"; waveNumber: number; isBoss: boolean }
  | { type: "PHASE_CHANGED"; phase: GamePhase };

export interface WorldSnapshot {
  state: GameState;
}
