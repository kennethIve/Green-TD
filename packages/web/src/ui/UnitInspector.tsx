import React from "react";
import {
  getBuilderDef,
  getEffectiveTowerCooldown,
  getEffectiveTowerDamage,
  getTowerDef,
  type GameState,
  type PlayerState,
  type TowerArchetype,
} from "@green-td/engine";
import type { SelectionState } from "../render/ThreeScene";
import { ArchetypeIcon, localizeArmorType, localizeAttackType } from "./GameIcons";
import { UnitPortrait } from "./UnitPortrait";

interface UnitInspectorProps {
  state: GameState;
  player: PlayerState;
  selection: SelectionState;
  onSelectSingleTower: (towerId: number) => void;
}

const ARCH_COLORS: Record<TowerArchetype, string> = {
  archer: "#f59e0b",
  frost: "#38bdf8",
  lightning: "#60a5fa",
  flame: "#fb923c",
  cannon: "#94a3b8",
  aura: "#2dd4bf",
  hero: "#facc15",
  wish: "#4ade80",
  magic: "#2dd4bf",
  melee: "#f87171",
};

export const UnitInspector: React.FC<UnitInspectorProps> = ({
  state,
  player,
  selection,
  onSelectSingleTower,
}) => {
  // Multi-select (2-12 towers)
  if (selection.towerIds.length > 1) {
    return (
      <section className="inspector war3-panel" id="unit-inspector">
        <div className="multi-select-grid">
          {selection.towerIds.slice(0, 12).map((tid) => {
            const t = state.towers.find((u) => u.id === tid);
            const def = t ? getTowerDef(t.defId) : undefined;
            if (!t || !def) return null;
            return (
              <button
                key={tid}
                className="multi-slot"
                onClick={() => onSelectSingleTower(tid)}
                title={`${def.name} (T${def.tier} · 击杀: ${t.kills})`}
              >
                <ArchetypeIcon archetype={def.archetype} size={22} />
                <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {def.name}
                </span>
                <span style={{ color: "#94a3b8", fontSize: 9.5 }}>杀:{t.kills}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  // Single tower selected
  if (selection.towerIds.length === 1) {
    const t = state.towers.find((u) => u.id === selection.towerIds[0]);
    const def = t ? getTowerDef(t.defId) : undefined;
    if (t && def) {
      const dmg = Math.round(getEffectiveTowerDamage(t, def));
      const cd = getEffectiveTowerCooldown(t, def);
      const isSupport = def.archetype === "aura" || def.archetype === "wish";
      const dps = isSupport ? 0 : Math.round(dmg / Math.max(0.05, cd));
      const color = ARCH_COLORS[def.archetype];
      const traits: string[] = [];
      if (def.splashRadius > 0) traits.push(`溅射 ${def.splashRadius}`);
      if (def.traits.chainTargets) traits.push(`闪电链 ×${def.traits.chainTargets}`);
      if (def.traits.multishot) traits.push(`多重 ×${def.traits.multishot}`);
      if (def.traits.slowPct) traits.push(`减速 ${Math.round(def.traits.slowPct * 100)}%`);
      if (def.traits.critChance) traits.push(`暴击 ${Math.round(def.traits.critChance * 100)}%`);
      if (def.traits.auraSpeed) traits.push(`攻速光环 +${Math.round(def.traits.auraSpeed * 100)}%`);
      if (def.traits.auraDamage) traits.push(`攻击光环 +${Math.round(def.traits.auraDamage * 100)}%`);
      if (def.traits.auraSlow) traits.push(`减速光环 ${Math.round(def.traits.auraSlow * 100)}%`);
      if (def.traits.auraArmor) traits.push(`减防光环 ${def.traits.auraArmor}`);
      if (def.traits.burnDps) traits.push("灼烧持续");
      if (def.traits.wishAbility) traits.push("神龙许愿");

      return (
        <section className="inspector war3-panel" id="unit-inspector">
          <div className="portrait-col">
            <UnitPortrait kind="tower" archetype={def.archetype} color={color} tier={def.tier} label={`T${def.tier}`} />
            <div className="portrait-hp">
              <div className="portrait-hp-fill" style={{ width: "100%" }} />
            </div>
            <span className="portrait-hp-text">击杀 {t.kills}</span>
          </div>
          <div className="inspector-body">
            <div className="inspector-title">
              <span className="inspector-name">{def.name}</span>
              <span className="inspector-sub">
                {t.evolveLevel > 0 ? `进化 Lv.${t.evolveLevel} · ` : ""}总值 {t.totalGoldSpent}g
              </span>
            </div>
            <div className="stats-grid">
              <div className="stat-row">
                <span className="stat-label">攻击力</span>
                <span className={`stat-val ${t.buffDamagePct > 0 || t.evolveLevel > 0 ? "buff" : ""}`}>
                  {isSupport ? "辅助光环" : dmg.toLocaleString()}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">秒伤 (DPS)</span>
                <span className="stat-val gold">{isSupport ? "-" : dps.toLocaleString()}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">攻速间隔</span>
                <span className={`stat-val ${t.buffSpeedPct > 0 ? "buff" : ""}`}>
                  {isSupport ? "-" : `${cd.toFixed(2)}s`}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">射程 / 类型</span>
                <span className="stat-val">
                  {def.range} · {localizeAttackType(def.attackType)}
                </span>
              </div>
            </div>
            {traits.length > 0 && (
              <div className="trait-chips">
                {traits.map((tr) => (
                  <span key={tr} className="trait-chip">
                    {tr}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      );
    }
  }

  // Creep selected
  if (selection.creepId !== null) {
    const c = state.creeps.find((u) => u.id === selection.creepId);
    if (c) {
      const hpPct = Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100));
      const effArmor = c.baseArmor + c.auraArmorPenalty - c.armorPenalty;
      const slowAmt = Math.max(c.slowPct, c.auraSlowPct);
      const isBurning = c.burnTimer > 0;
      const isArmorBroken = effArmor < c.baseArmor;

      return (
        <section className="inspector war3-panel" id="unit-inspector">
          <div className="portrait-col">
            <UnitPortrait
              kind={c.isBoss ? "boss" : "creep"}
              color={c.isBoss ? "#dc2626" : "#a16207"}
              isFlying={c.isFlying}
              label={`W${c.waveNumber}`}
            />
            <div className="portrait-hp">
              <div
                className="portrait-hp-fill"
                style={{ width: `${hpPct}%`, background: hpPct < 35 ? "#ef4444" : hpPct < 65 ? "#f59e0b" : "#22c55e" }}
              />
            </div>
            <span className="portrait-hp-text">{Math.ceil(c.hp).toLocaleString()}</span>
          </div>
          <div className="inspector-body">
            <div className="inspector-title">
              <span className="inspector-name">{c.name}</span>
              <span className="inspector-sub">
                第 {c.waveNumber} 波 · {c.isFlying ? "空军单位" : "地面单位"}
              </span>
            </div>
            <div className="stats-grid">
              <div className="stat-row">
                <span className="stat-label">生命值</span>
                <span className="stat-val">
                  {Math.ceil(c.hp).toLocaleString()} / {c.maxHp.toLocaleString()}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">护甲 ({localizeArmorType(c.armorType)})</span>
                <span className={`stat-val ${isArmorBroken ? "danger" : ""}`}>
                  {effArmor.toFixed(1)}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">移动速度</span>
                <span className="stat-val">{Math.round(c.baseSpeed * (1 - slowAmt))}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">击杀赏金</span>
                <span className="stat-val gold">{c.bountyGold}g</span>
              </div>
            </div>
            {(slowAmt > 0 || isBurning || isArmorBroken) && (
              <div className="trait-chips">
                {slowAmt > 0 && (
                  <span className="trait-chip debuff-slow">减速 {Math.round(slowAmt * 100)}%</span>
                )}
                {isBurning && <span className="trait-chip debuff-burn">灼烧中</span>}
                {isArmorBroken && (
                  <span className="trait-chip debuff-armor">破甲 {effArmor - c.baseArmor > 0 ? `+` : ""}{(effArmor - c.baseArmor).toFixed(1)}</span>
                )}
              </div>
            )}
          </div>
        </section>
      );
    }
  }

  // Default: Builder selected
  const bdef = player.builderId ? getBuilderDef(player.builderId) : undefined;
  return (
    <section className="inspector war3-panel" id="unit-inspector">
      <div className="portrait-col">
        <UnitPortrait kind="builder" color={player.color} label={`P${player.slot + 1}`} />
        <div className="portrait-hp">
          <div className="portrait-hp-fill" style={{ width: "100%" }} />
        </div>
        <span className="portrait-hp-text">无敌</span>
      </div>
      <div className="inspector-body">
        <div className="inspector-title">
          <span className="inspector-name">{bdef?.name ?? "循环圈守卫者"}</span>
          <span className="inspector-sub">{bdef?.label ?? ""}</span>
        </div>
        <div className="stats-grid">
          <div className="stat-row">
            <span className="stat-label">已建防御塔</span>
            <span className="stat-val">{player.towersBuilt} 座</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">总击杀</span>
            <span className="stat-val">{player.kills}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">人口占用</span>
            <span className="stat-val">
              {player.foodUsed} / {player.foodCap}
            </span>
          </div>
          <div className="stat-row">
            <span className="stat-label">移动速度</span>
            <span className="stat-val">522</span>
          </div>
        </div>
        <div className="trait-chips">
          <span className="trait-chip">按 Q 展开建造</span>
          <span className="trait-chip">右键移动 / 集火</span>
          <span className="trait-chip">左键拖拽框选</span>
        </div>
      </div>
    </section>
  );
};
