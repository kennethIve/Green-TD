import React, { useState } from "react";
import {
  getBuilderDef,
  getTowerDef,
  LUMBER_TO_FOOD_COST,
  type GameState,
  type PlayerState,
  type TowerDef,
} from "@green-td/engine";
import type { SelectionState } from "../render/ThreeScene";
import { ActionIcon, ArchetypeIcon, ResourceIcon, localizeAttackType } from "./GameIcons";
import { renderWar3Text } from "./war3Text";

export const CMD_HOTKEYS = ["Q", "W", "E", "R", "A", "S", "D", "F", "Z", "X", "C", "V"] as const;

export interface CommandSlotItem {
  key: string;
  hotkey: string;
  icon: React.ReactNode;
  label: string;
  costLabel?: string;
  unaffordable?: boolean;
  disabled?: boolean;
  active?: boolean;
  tooltip: {
    title: string;
    gold?: number;
    lumber?: number;
    food?: number;
    stats?: string[];
    desc?: string;
  };
  onClick: () => void;
}

interface CommandCardProps {
  state: GameState;
  player: PlayerState;
  selection: SelectionState;
  buildMenuOpen: boolean;
  activeBuildDefId: string | null;
  blinkMode: boolean;
  onOpenBuildMenu: () => void;
  onCloseBuildMenu: () => void;
  onPickBuildTower: (defId: string) => void;
  onToggleBlink: () => void;
  onExchangeLumber: () => void;
  onSendWave: () => void;
  onUpgradeTower: (towerId: number, targetDefId: string) => void;
  onSellTower: (towerId: number) => void;
  onCastAbility: (towerId: number) => void;
  onFocusBuilder: () => void;
}

function makeTowerTooltip(def: TowerDef): CommandSlotItem["tooltip"] {
  const stats: string[] = [];
  if (def.archetype !== "aura" && def.archetype !== "wish") {
    stats.push(`攻击 ${def.damage}`);
    stats.push(`攻速 ${def.cooldown}s`);
    stats.push(`类型 ${localizeAttackType(def.attackType)}`);
  }
  stats.push(`射程 ${def.range}`);
  if (def.splashRadius > 0) stats.push(`溅射 ${def.splashRadius}`);
  if (def.traits.chainTargets) stats.push(`弹射 ${def.traits.chainTargets}`);
  if (def.traits.slowPct) stats.push(`减速 ${Math.round(def.traits.slowPct * 100)}%`);
  if (def.traits.auraSpeed) stats.push(`攻速光环 +${Math.round(def.traits.auraSpeed * 100)}%`);
  if (def.traits.auraDamage) stats.push(`攻击光环 +${Math.round(def.traits.auraDamage * 100)}%`);
  if (def.traits.auraArmor) stats.push(`减防 ${def.traits.auraArmor}`);
  return {
    title: `${def.name} (T${def.tier})`,
    gold: def.goldCost,
    lumber: def.lumberCost,
    food: def.foodCost,
    stats,
    desc: def.ubertip || def.tip,
  };
}

export const CommandCard: React.FC<CommandCardProps> = ({
  state,
  player,
  selection,
  buildMenuOpen,
  activeBuildDefId,
  blinkMode,
  onOpenBuildMenu,
  onCloseBuildMenu,
  onPickBuildTower,
  onToggleBlink,
  onExchangeLumber,
  onSendWave,
  onUpgradeTower,
  onSellTower,
  onCastAbility,
  onFocusBuilder,
}) => {
  const [hoverSlot, setHoverSlot] = useState<CommandSlotItem | null>(null);

  const slots: Array<CommandSlotItem | null> = new Array(12).fill(null);
  let headerTitle = "指令面板";

  // 1. Tower Command Card (single tower selected)
  if (selection.towerIds.length === 1) {
    const tower = state.towers.find((t) => t.id === selection.towerIds[0]);
    const def = tower ? getTowerDef(tower.defId) : undefined;
    if (tower && def && tower.ownerSlot === player.slot) {
      headerTitle = `防御塔 · ${def.name}`;
      def.upgradesTo.slice(0, 6).forEach((upId, i) => {
        const upDef = getTowerDef(upId);
        if (!upDef) return;
        const foodDelta = Math.max(0, upDef.foodCost - def.foodCost);
        const canAfford =
          player.gold >= upDef.goldCost &&
          player.lumber >= upDef.lumberCost &&
          player.foodUsed + foodDelta <= player.foodCap;
        slots[i] = {
          key: `up-${upId}`,
          hotkey: CMD_HOTKEYS[i],
          icon: <ActionIcon name="upgrade" size={22} />,
          label: upDef.name,
          costLabel: upDef.goldCost > 0 ? `${upDef.goldCost}` : undefined,
          unaffordable: !canAfford,
          disabled: !canAfford,
          tooltip: {
            ...makeTowerTooltip(upDef),
            title: `升级为：${upDef.name} (T${upDef.tier})`,
          },
          onClick: () => onUpgradeTower(tower.id, upId),
        };
      });

      if (def.traits.wishAbility) {
        const cd = Math.ceil(tower.abilityCooldown);
        slots[3] = {
          key: "wish",
          hotkey: CMD_HOTKEYS[3],
          icon: <ActionIcon name="wish" size={18} />,
          label: cd > 0 ? `冷却 ${cd}s` : "神龙许愿",
          disabled: cd > 0,
          tooltip: {
            title: "神龙许愿 (R)",
            desc: "向神龙许愿，随机获得大量黄金、木材或 +1 人口上限！冷却时间 45 秒。",
          },
          onClick: () => onCastAbility(tower.id),
        };
      }

      const refund = Math.floor(tower.totalGoldSpent * 0.75);
      slots[9] = {
        key: "sell",
        hotkey: CMD_HOTKEYS[9],
        icon: <ActionIcon name="sell" size={18} />,
        label: "出售",
        costLabel: `+${refund}`,
        tooltip: {
          title: "出售防御塔 (X)",
          desc: `拆除并返还总造价的 75%（+${refund} 黄金），同时释放占用的 ${def.foodCost} 人口。`,
        },
        onClick: () => onSellTower(tower.id),
      };
      slots[11] = {
        key: "back-builder",
        hotkey: CMD_HOTKEYS[11],
        icon: <ActionIcon name="back" size={20} />,
        label: "返回守卫",
        tooltip: { title: "选中守卫者 (F1 / V)", desc: "切换回循环圈守卫者以建造新塔。" },
        onClick: onFocusBuilder,
      };
    }
  } else if (buildMenuOpen) {
    // 2. Builder Build Sub-menu (11 towers + Cancel/Back)
    const bdef = player.builderId ? getBuilderDef(player.builderId) : undefined;
    headerTitle = `建造 · ${bdef?.label ?? ""}`;
    bdef?.builds.slice(0, 11).forEach((tid, i) => {
      const tdef = getTowerDef(tid);
      if (!tdef) return;
      const affordable =
        player.gold >= tdef.goldCost &&
        player.lumber >= tdef.lumberCost &&
        player.foodUsed + tdef.foodCost <= player.foodCap;
      slots[i] = {
        key: `build-${tid}`,
        hotkey: CMD_HOTKEYS[i],
        icon: <ArchetypeIcon archetype={tdef.archetype} size={18} />,
        label: tdef.name,
        costLabel: `${tdef.goldCost}`,
        unaffordable: !affordable,
        disabled: !affordable,
        active: activeBuildDefId === tid,
        tooltip: makeTowerTooltip(tdef),
        onClick: () => onPickBuildTower(tid),
      };
    });
    slots[11] = {
      key: "cancel",
      hotkey: "Esc",
      icon: <ActionIcon name="cancel" size={20} />,
      label: "返回",
      tooltip: { title: "返回 (Esc)", desc: "关闭建造菜单并取消建造预览。" },
      onClick: onCloseBuildMenu,
    };
  } else {
    // 3. Builder Idle Command Card
    headerTitle = "守卫者指令";
    slots[0] = {
      key: "build-menu",
      hotkey: "Q",
      icon: <ActionIcon name="build" size={18} />,
      label: "建造防御塔",
      tooltip: { title: "建造防御塔 (Q)", desc: "打开当前守卫者流派的 11 种防御塔建造菜单。" },
      onClick: onOpenBuildMenu,
    };
    slots[2] = {
      key: "blink",
      hotkey: "E",
      icon: <ActionIcon name="blink" size={18} />,
      label: "闪烁",
      active: blinkMode,
      tooltip: { title: "闪烁 (E)", desc: "点击地图任意位置让守卫者瞬间传送过去。" },
      onClick: onToggleBlink,
    };
    slots[6] = {
      key: "lumber-pop",
      hotkey: "D",
      icon: <ActionIcon name="lumber" size={18} />,
      label: "兑换人口",
      costLabel: `${LUMBER_TO_FOOD_COST}木`,
      unaffordable: player.lumber < LUMBER_TO_FOOD_COST,
      disabled: player.lumber < LUMBER_TO_FOOD_COST,
      tooltip: {
        title: "木材兑换人口 (D)",
        lumber: LUMBER_TO_FOOD_COST,
        desc: `消耗 ${LUMBER_TO_FOOD_COST} 木材兑换 +1 人口上限。`,
      },
      onClick: onExchangeLumber,
    };
    slots[7] = {
      key: "next-wave",
      hotkey: "F",
      icon: <ActionIcon name="wave" size={18} />,
      label: state.waveNumber === 0 ? "开始出怪" : "提前出怪",
      tooltip: { title: "提前出怪 (F / 空格)", desc: "立即开始下一波怪物；清场状态下可获得 Perfect 奖励！" },
      onClick: onSendWave,
    };
    slots[11] = {
      key: "center",
      hotkey: "F1",
      icon: <ActionIcon name="focus" size={18} />,
      label: "定位守卫",
      tooltip: { title: "定位守卫者 (F1 / 空格)", desc: "将镜头居中移动到你的循环圈守卫者。" },
      onClick: onFocusBuilder,
    };
  }

  return (
    <section className="command-card-wrap war3-panel" id="command-card">
      <div className="command-card-header">
        <span>{headerTitle}</span>
        <span style={{ color: "#b8ae95", fontWeight: 500 }}>4×3</span>
      </div>
      <div className="command-grid">
        {slots.map((item, idx) =>
          item ? (
            <button
              key={item.key}
              id={`cmd-${item.key}`}
              className={`cmd-slot ${item.active ? "active" : ""}`}
              disabled={item.disabled}
              onClick={item.onClick}
              onMouseEnter={() => setHoverSlot(item)}
              onMouseLeave={() => setHoverSlot((cur) => (cur?.key === item.key ? null : cur))}
            >
              <span className="cmd-hotkey">{item.hotkey}</span>
              <span className="cmd-icon">{item.icon}</span>
              <span className="cmd-label">{item.label}</span>
              {item.costLabel && (
                <span className={`cmd-cost ${item.unaffordable ? "unaffordable" : ""}`}>
                  {item.costLabel}
                </span>
              )}
            </button>
          ) : (
            <div key={`empty-${idx}`} className="cmd-slot empty" />
          )
        )}
      </div>

      {hoverSlot && (
        <div className="war3-tooltip">
          <div className="tt-title">{hoverSlot.tooltip.title}</div>
          {(hoverSlot.tooltip.gold !== undefined ||
            hoverSlot.tooltip.lumber !== undefined ||
            hoverSlot.tooltip.food !== undefined) && (
            <div className="tt-costs">
              {hoverSlot.tooltip.gold ? (
                <span className="tt-cost-item" style={{ color: "#ffd447" }}>
                  <ResourceIcon name="gold" size={12} /> {hoverSlot.tooltip.gold}
                </span>
              ) : null}
              {hoverSlot.tooltip.lumber ? (
                <span className="tt-cost-item" style={{ color: "#59e368" }}>
                  <ResourceIcon name="lumber" size={12} /> {hoverSlot.tooltip.lumber}
                </span>
              ) : null}
              {hoverSlot.tooltip.food ? (
                <span className="tt-cost-item" style={{ color: "#93c5fd" }}>
                  <ResourceIcon name="food" size={12} /> {hoverSlot.tooltip.food}
                </span>
              ) : null}
            </div>
          )}
          {hoverSlot.tooltip.stats && hoverSlot.tooltip.stats.length > 0 && (
            <div className="tt-stats">
              {hoverSlot.tooltip.stats.map((st) => (
                <span key={st}>{st}</span>
              ))}
            </div>
          )}
          {hoverSlot.tooltip.desc && (
            <div className="tt-desc">{renderWar3Text(hoverSlot.tooltip.desc)}</div>
          )}
        </div>
      )}
    </section>
  );
};
