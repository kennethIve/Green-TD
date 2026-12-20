import React from "react";
import type { GameState, PlayerState } from "@green-td/engine";

interface TopBarProps {
  state: GameState;
  player: PlayerState;
  muted: boolean;
  onSendWave: () => void;
  onToggleSpeed: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onOpenLobby: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  state,
  player,
  muted,
  onSendWave,
  onToggleSpeed,
  onTogglePause,
  onToggleMute,
  onOpenHelp,
  onOpenLobby,
}) => {
  const ratio = state.creeps.length / Math.max(1, state.creepLimit);
  const gaugeClass = ratio >= 0.85 ? "danger" : ratio >= 0.65 ? "warn" : "";
  const barColor = ratio >= 0.85 ? "#ef4444" : ratio >= 0.65 ? "#f59e0b" : "#22c55e";
  const foodFull = player.foodUsed >= player.foodCap;

  return (
    <header className="top-bar" id="top-bar">
      <div className="top-bar-left">
        <span className="map-badge">绿外海量众神 V4.30</span>
        <div className="wave-pill">
          <span className="wave-num">
            {state.waveNumber === 0 ? "准备中" : `第 ${state.waveNumber} / 50 波`}
          </span>
          <span className="wave-timer">
            {state.bossTimer !== null
              ? `BOSS倒计时 ${Math.ceil(state.bossTimer)}s`
              : `${Math.ceil(Math.max(0, state.waveTimer))}s`}
          </span>
        </div>
        <button
          id="btn-next-wave"
          className="war3-btn primary"
          onClick={onSendWave}
          disabled={state.phase !== "playing" || (state.bossTimer !== null && state.creeps.some((c) => c.isBoss && !c.isBonusBoss))}
          title="提前出怪 (快捷键: F / 空格)"
        >
          {state.waveNumber === 0 ? "开始第一波" : "立即出怪"}
        </button>
      </div>

      <div className="top-bar-center">
        <div className={`creep-gauge ${gaugeClass}`} title="圈内同时存活怪物上限">
          <span>圈内怪物</span>
          <div className="creep-bar-track">
            <div
              className="creep-bar-fill"
              style={{ width: `${Math.min(100, ratio * 100)}%`, background: barColor }}
            />
          </div>
          <strong>
            {state.creeps.length} / {state.creepLimit}
          </strong>
        </div>
        <button
          id="btn-speed"
          className={`war3-btn ${state.speed === 2 ? "active" : ""}`}
          onClick={onToggleSpeed}
        >
          {state.speed}x 速度
        </button>
        <button id="btn-pause" className="war3-btn" onClick={onTogglePause}>
          {state.paused ? "继续" : "暂停"}
        </button>
        <button id="btn-mute" className="war3-btn" onClick={onToggleMute}>
          {muted ? "静音" : "音效"}
        </button>
        <button id="btn-help" className="war3-btn" onClick={onOpenHelp}>
          快捷键
        </button>
        <button id="btn-lobby" className="war3-btn" onClick={onOpenLobby}>
          大厅/联机
        </button>
      </div>

      <div className="top-bar-right">
        <div className="res-item" title="黄金 (Gold)">
          <span className="res-icon gold" />
          <span className="res-val gold" id="res-gold">
            {Math.floor(player.gold)}
          </span>
        </div>
        <div className="res-item" title="木材 (Lumber) — 12木材可兑换+1人口">
          <span className="res-icon lumber" />
          <span className="res-val lumber" id="res-lumber">
            {player.lumber}
          </span>
        </div>
        <div className="res-item" title="人口 (Food Used / Cap)">
          <span className="res-icon food" />
          <span className={`res-val food ${foodFull ? "full" : ""}`} id="res-food">
            {player.foodUsed}/{player.foodCap}
          </span>
        </div>
      </div>
    </header>
  );
};
