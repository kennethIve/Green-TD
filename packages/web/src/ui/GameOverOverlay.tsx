import React from "react";
import type { GameState, PlayerState } from "@green-td/engine";
import { ArchetypeIcon, HudIcon } from "./GameIcons";

interface GameOverOverlayProps {
  state: GameState;
  player: PlayerState;
  onRestart: () => void;
  onContinueEndless: () => void;
}

export const GameOverOverlay: React.FC<GameOverOverlayProps> = ({
  state,
  player,
  onRestart,
  onContinueEndless,
}) => {
  const isVictory = state.phase === "victory";
  return (
    <div className="modal-backdrop" id="gameover-modal">
      <div className="gameover-box war3-panel">
        <div style={{ display: "flex", justifyContent: "center" }}>
          {isVictory ? (
            <ArchetypeIcon archetype="hero" size={48} />
          ) : (
            <HudIcon name="boss" size={44} />
          )}
        </div>
        <h2 className={`gameover-title ${isVictory ? "victory" : "defeat"}`}>
          {isVictory ? "通关胜利！" : "防守失败"}
        </h2>
        <p style={{ margin: 0, color: "#c4baa0", fontSize: 13, lineHeight: 1.5 }}>
          {isVictory
            ? "你成功击杀了第50波熊猫酒仙，守护了绿色循环圈圣殿！"
            : `圈内怪物超过上限（${state.creepLimit}），重整旗鼓再来一局！`}
        </p>
        <div className="summary-stats">
          <div className="stat-row">
            <span className="stat-label">到达波数</span>
            <span className="stat-val">{state.waveNumber} / 50</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Perfect 波数</span>
            <span className="stat-val gold">{state.perfectWaves}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">总击杀</span>
            <span className="stat-val">{player.kills.toLocaleString()}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">建造塔数</span>
            <span className="stat-val">{player.towersBuilt}</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {isVictory && (
            <button className="war3-btn active" onClick={onContinueEndless}>
              继续无尽模式
            </button>
          )}
          <button id="btn-restart" className="war3-btn primary" onClick={onRestart}>
            再来一局
          </button>
        </div>
      </div>
    </div>
  );
};
