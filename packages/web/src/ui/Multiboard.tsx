import React, { useState } from "react";
import { getWaveDef, type GameState } from "@green-td/engine";
import { HudIcon, localizeArmorType } from "./GameIcons";

interface MultiboardProps {
  state: GameState;
  localSlot?: number;
}

export const Multiboard: React.FC<MultiboardProps> = ({ state, localSlot = 0 }) => {
  const [open, setOpen] = useState(true);
  const activePlayers = state.players.filter((p) => p.active || p.left);
  const nextWave = getWaveDef(state.waveNumber + 1);

  return (
    <aside className="multiboard" id="multiboard">
      <div className="multiboard-header" onClick={() => setOpen((o) => !o)}>
        <span style={{ display: "inline-flex", alignItems: "center" }}>
          战绩排行
          <span className="mb-perfect-badge">Perfect {state.perfectWaves}</span>
        </span>
        <span>{open ? "▾" : "▸"}</span>
      </div>
      {open && (
        <div className="multiboard-body">
          <div className="mb-row head">
            <span>玩家</span>
            <span style={{ textAlign: "right" }}>击杀</span>
            <span style={{ textAlign: "right" }}>塔数</span>
            <span style={{ textAlign: "right" }}>黄金</span>
          </div>
          {activePlayers.map((p) => (
            <div
              className={`mb-row ${p.slot === localSlot ? "local" : ""}`}
              key={p.slot}
              style={{ opacity: p.left ? 0.5 : 1 }}
            >
              <span className="mb-player">
                <span className="mb-dot" style={{ background: p.color }} />
                <span>{p.name}</span>
              </span>
              <span style={{ textAlign: "right" }}>{p.kills}</span>
              <span style={{ textAlign: "right" }}>{p.towersBuilt}</span>
              <span style={{ textAlign: "right", color: "#ffd447" }}>
                {Math.floor(p.gold).toLocaleString()}
              </span>
            </div>
          ))}
          <div className="mb-wave-preview">
            <div className="mb-wave-head">
              <span>下波预告 · 第 {nextWave.waveNumber} 波</span>
              <span className="mb-wave-tags">
                {nextWave.isBoss && (
                  <span className="wave-tag boss">
                    <HudIcon name="boss" size={10} />
                    BOSS
                  </span>
                )}
                {nextWave.isFlying && (
                  <span className="wave-tag fly">
                    <HudIcon name="air" size={10} />
                    空军
                  </span>
                )}
              </span>
            </div>
            <div>
              <strong>{nextWave.name}</strong> · 数量 {nextWave.countPerGate}/口
            </div>
            <div className="mb-wave-stats">
              <span>生命 {nextWave.hp.toLocaleString()}</span>
              <span>
                护甲 {nextWave.armor} ({localizeArmorType(nextWave.armorType)})
              </span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
