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

interface UnitInspectorProps {
  state: GameState;
  player: PlayerState;
  selection: SelectionState;
  onSelectSingleTower: (towerId: number) => void;
}

const ARCH_COLORS: Record<TowerArchetype, string> = {
  archer: "#f59e0b",
  frost: "#38bdf8",
  lightning: "#818cf8",
  flame: "#fb923c",
  cannon: "#94a3b8",
  aura: "#2dd4bf",
  hero: "#facc15",
  wish: "#4ade80",
  magic: "#c084fc",
  melee: "#f87171",
};

const PortraitSvg: React.FC<{ color: string; symbol: string }> = ({ color, symbol }) => (
  <svg viewBox="0 0 64 64" className="portrait-emblem">
    <defs>
      <radialGradient id={`pg-${symbol}`} cx="50%" cy="35%" r="60%">
        <stop offset="0%" stopColor={color} stopOpacity="0.95" />
        <stop offset="100%" stopColor="#141820" stopOpacity="1" />
      </radialGradient>
    </defs>
    <polygon points="32,4 58,19 58,45 32,60 6,45 6,19" fill={`url(#pg-${symbol})`} stroke="#c89d46" strokeWidth="2.5" />
    <text x="32" y="39" textAnchor="middle" fill="#fff7e2" fontSize="24" fontWeight="800" fontFamily="serif">
      {symbol}
    </text>
  </svg>
);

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
                title={`${def.name} (击杀: ${t.kills})`}
              >
                <span style={{ color: ARCH_COLORS[def.archetype], fontWeight: 700, fontSize: 14 }}>
                  {def.name.slice(0, 1)}
                </span>
                <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {def.name}
                </span>
                <span style={{ color: "#94a3b8" }}>杀:{t.kills}</span>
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
          <div className="portrait-box">
            <span className="portrait-tier">T{def.tier}</span>
            <PortraitSvg color={color} symbol={def.name.slice(0, 1)} />
            <div className="portrait-hp">
              <div className="portrait-hp-fill" style={{ width: "100%" }} />
            </div>
            <span className="portrait-hp-text">击杀 {t.kills}</span>
          </div>
          <div className="inspector-body">
            <div className="inspector-title">
              <span className="inspector-name">{def.name}</span>
              <span className="inspector-sub">
                {t.evolveLevel > 0 ? `进化 Lv.${t.evolveLevel} · ` : ""}总价值 {t.totalGoldSpent}g
              </span>
            </div>
            <div className="stats-grid">
              <div className="stat-row">
                <span className="stat-label">攻击力</span>
                <span className={`stat-val ${t.buffDamagePct > 0 || t.evolveLevel > 0 ? "buff" : ""}`}>
                  {def.archetype === "aura" || def.archetype === "wish" ? "辅助" : dmg.toLocaleString()}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">攻速间隔</span>
                <span className={`stat-val ${t.buffSpeedPct > 0 ? "buff" : ""}`}>
                  {def.archetype === "aura" || def.archetype === "wish" ? "-" : `${cd.toFixed(2)}s`}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">攻击范围</span>
                <span className="stat-val">{def.range}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">攻击类型</span>
                <span className="stat-val">{def.attackType}</span>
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
      return (
        <section className="inspector war3-panel" id="unit-inspector">
          <div className="portrait-box">
            <span className="portrait-tier">W{c.waveNumber}</span>
            <PortraitSvg color={c.isBoss ? "#dc2626" : "#a16207"} symbol={c.isBoss ? "王" : "怪"} />
            <div className="portrait-hp">
              <div
                className="portrait-hp-fill"
                style={{ width: `${hpPct}%`, background: hpPct < 35 ? "#ef4444" : "#22c55e" }}
              />
            </div>
            <span className="portrait-hp-text">{Math.ceil(c.hp).toLocaleString()}</span>
          </div>
          <div className="inspector-body">
            <div className="inspector-title">
              <span className="inspector-name">{c.name}</span>
              <span className="inspector-sub">{c.isFlying ? "空军" : "地面"}</span>
            </div>
            <div className="stats-grid">
              <div className="stat-row">
                <span className="stat-label">生命值</span>
                <span className="stat-val">
                  {Math.ceil(c.hp).toLocaleString()} / {c.maxHp.toLocaleString()}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">护甲 ({c.armorType})</span>
                <span className="stat-val" style={{ color: effArmor < c.baseArmor ? "#ff6b6b" : undefined }}>
                  {effArmor.toFixed(1)}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">移速</span>
                <span className="stat-val">{Math.round(c.baseSpeed * (1 - Math.max(c.slowPct, c.auraSlowPct)))}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">赏金</span>
                <span className="stat-val gold">{c.bountyGold}g</span>
              </div>
            </div>
          </div>
        </section>
      );
    }
  }

  // Default: Builder selected
  const bdef = player.builderId ? getBuilderDef(player.builderId) : undefined;
  return (
    <section className="inspector war3-panel" id="unit-inspector">
      <div className="portrait-box">
        <span className="portrait-tier">P{player.slot + 1}</span>
        <PortraitSvg color={player.color} symbol="守" />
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
            <span className="stat-label">人口上限</span>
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
          <span className="trait-chip">按 Q 展开建造菜单</span>
          <span className="trait-chip">右键移动/集火</span>
          <span className="trait-chip">左键拖拽框选</span>
        </div>
      </div>
    </section>
  );
};
