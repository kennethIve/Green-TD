import React, { useState } from "react";
import { getWaveDef, type GameState } from "@green-td/engine";

interface MultiboardProps {
  state: GameState;
}

export const Multiboard: React.FC<MultiboardProps> = ({ state }) => {
  const [open, setOpen] = useState(true);
  const activePlayers = state.players.filter((p) => p.active || p.left);
  const nextWave = getWaveDef(state.waveNumber + 1);

  return (
    <aside className="multiboard" id="multiboard">
      <div className="multiboard-header" onClick={() => setOpen((o) => !o)}>
        <span>战绩排行 · Perfect {state.perfectWaves}</span>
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
            <div className="mb-row" key={p.slot} style={{ opacity: p.left ? 0.5 : 1 }}>
              <span className="mb-player">
                <span className="mb-dot" style={{ background: p.color }} />
                <span>{p.name}</span>
              </span>
              <span style={{ textAlign: "right" }}>{p.kills}</span>
              <span style={{ textAlign: "right" }}>{p.towersBuilt}</span>
              <span style={{ textAlign: "right", color: "#ffd447" }}>{Math.floor(p.gold)}</span>
            </div>
          ))}
          <div className="mb-wave-preview">
            <div style={{ color: "#f2cf78", fontWeight: 700 }}>
              下波预告：第 {nextWave.waveNumber} 波
              {nextWave.isBoss && <span className="wave-tag boss">BOSS</span>}
              {nextWave.isFlying && <span className="wave-tag fly">空军</span>}
            </div>
            <div>
              <strong>{nextWave.name}</strong> · 数量 {nextWave.countPerGate}/口
            </div>
            <div style={{ color: "#b2a88e" }}>
              血量 {nextWave.hp.toLocaleString()} · 护甲 {nextWave.armor} ({nextWave.armorType})
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
