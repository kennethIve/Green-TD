import React from "react";
import type { GameState, PlayerState } from "@green-td/engine";
import { ActionIcon, HudIcon, ResourceIcon } from "./GameIcons";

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
  const bossActive = state.bossTimer !== null && state.creeps.some((c) => c.isBoss && !c.isBonusBoss);
  const nextWaveDisabled = state.phase !== "playing" || bossActive;
  const boardClearReady = state.phase === "playing" && state.creeps.length === 0 && !bossActive;

  return (
    <header className="top-bar" id="top-bar">
      <div className="top-bar-left">
        <span className="map-badge">
          <span className="map-badge-gem" aria-hidden="true" />
          <span className="map-badge-text">绿外海量众神 V4.30</span>
        </span>
        <div className="wave-pill">
          <span className="wave-num">
            {state.waveNumber === 0 ? "准备中" : `第 ${state.waveNumber} / 50 波`}
          </span>
          <span className={`wave-timer ${state.bossTimer !== null ? "boss" : ""}`}>
            {state.bossTimer !== null
              ? `BOSS倒计时 ${Math.ceil(state.bossTimer)}s`
              : `${Math.ceil(Math.max(0, state.waveTimer))}s`}
          </span>
        </div>
        <button
          id="btn-next-wave"
          className={`war3-btn primary ${boardClearReady ? "ready-pulse" : ""}`}
          onClick={onSendWave}
          disabled={nextWaveDisabled}
          title="提前出怪 (快捷键: F / 空格) — 清场时提前出怪可获 Perfect 奖励"
        >
          <ActionIcon name="wave" size={14} />
          <span>{state.waveNumber === 0 ? "开始第一波" : "立即出怪"}</span>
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

        <div className="toolbar-group">
          <button
            id="btn-speed"
            className={`war3-btn icon-btn ${state.speed === 2 ? "active" : ""}`}
            onClick={onToggleSpeed}
            title="切换游戏速度 (1x / 2x)"
          >
            <HudIcon name="speed" size={13} />
            <span>{state.speed}x</span>
          </button>
          <button
            id="btn-pause"
            className={`war3-btn icon-btn ${state.paused ? "active" : ""}`}
            onClick={onTogglePause}
            title="暂停 / 继续 (P)"
          >
            <HudIcon name={state.paused ? "play" : "pause"} size={13} />
            <span>{state.paused ? "继续" : "暂停"}</span>
          </button>
          <button
            id="btn-mute"
            className="war3-btn icon-btn"
            onClick={onToggleMute}
            title="切换音效静音"
          >
            <HudIcon name={muted ? "soundOff" : "soundOn"} size={13} />
            <span>{muted ? "静音" : "音效"}</span>
          </button>
          <button
            id="btn-help"
            className="war3-btn icon-btn"
            onClick={onOpenHelp}
            title="操作与快捷键说明"
          >
            <HudIcon name="help" size={13} />
            <span>快捷键</span>
          </button>
          <button
            id="btn-lobby"
            className="war3-btn icon-btn"
            onClick={onOpenLobby}
            title="返回大厅 / 联机房间"
          >
            <HudIcon name="lobby" size={13} />
            <span>大厅</span>
          </button>
        </div>
      </div>

      <div className="top-bar-right">
        <div className="res-item" title="黄金 (Gold)">
          <ResourceIcon name="gold" size={15} />
          <span className="res-val gold" id="res-gold">
            {Math.floor(player.gold).toLocaleString()}
          </span>
        </div>
        <div className="res-item" title="木材 (Lumber) — 12木材可兑换+1人口">
          <ResourceIcon name="lumber" size={15} />
          <span className="res-val lumber" id="res-lumber">
            {player.lumber}
          </span>
        </div>
        <div className="res-item" title="人口 (Food Used / Cap)">
          <ResourceIcon name="food" size={15} />
          <span className={`res-val food ${foodFull ? "full" : ""}`} id="res-food">
            {player.foodUsed}/{player.foodCap}
          </span>
        </div>
      </div>
    </header>
  );
};
