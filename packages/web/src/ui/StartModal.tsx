import React, { useState } from "react";
import { BUILDERS, getTowerDef, type Difficulty, type GameMode, type TowerArchetype } from "@green-td/engine";
import lobbyBanner from "../assets/lobby-banner.webp";
import { ArchetypeIcon } from "./GameIcons";

interface StartModalProps {
  onStartSolo: (mode: GameMode, difficulty: Difficulty, builderId: string) => void;
  onJoinOnline: (opts: {
    url: string;
    roomId: string;
    playerName: string;
    mode: GameMode;
    difficulty: Difficulty;
    builderId: string;
  }) => void;
  onlineStatus?: string;
  onClose?: () => void;
}

const DIFFS: Array<{ id: Difficulty; label: string; desc: string }> = [
  { id: "easy", label: "娱乐", desc: "怪血75% · 上限85 · +300G" },
  { id: "normal", label: "普通", desc: "原版数值 · 上限65" },
  { id: "hard", label: "困难", desc: "怪血135% · 上限55" },
  { id: "elite", label: "精英", desc: "怪血180% · 上限45" },
];

function getBuilderLeadArchetype(builderId: string): TowerArchetype {
  const b = BUILDERS.find((item) => item.id === builderId);
  if (!b || b.builds.length === 0) return "magic";
  for (const tid of b.builds) {
    const def = getTowerDef(tid);
    if (def && def.archetype !== "aura" && def.archetype !== "wish") {
      return def.archetype;
    }
  }
  return getTowerDef(b.builds[0])?.archetype ?? "magic";
}

export const StartModal: React.FC<StartModalProps> = ({
  onStartSolo,
  onJoinOnline,
  onlineStatus,
  onClose,
}) => {
  const [tab, setTab] = useState<"solo" | "multi">("solo");
  const [mode, setMode] = useState<GameMode>("normal");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [builderId, setBuilderId] = useState<string>(BUILDERS[0].id);
  const [serverUrl, setServerUrl] = useState("ws://localhost:2567");
  const [roomId, setRoomId] = useState("green-td-1");
  const [playerName, setPlayerName] = useState("守卫者");

  const selectedBuilder = BUILDERS.find((b) => b.id === builderId) ?? BUILDERS[0];

  return (
    <div className="modal-backdrop" id="start-modal">
      <div className="start-dialog war3-panel">
        <div className="dialog-hero">
          <img src={lobbyBanner} alt="Green Circle TD sanctuary valley" className="dialog-hero-bg" />
          <div className="dialog-hero-scrim" aria-hidden="true" />
          <div className="dialog-hero-content">
            <h1>绿外海量众神 V4.30</h1>
            <p className="dialog-subtitle">Warcraft III Green Circle TD · 3D 网页复刻版（含多人联机架构）</p>
          </div>
        </div>

        <div className="dialog-tabs">
          <button
            id="tab-solo"
            className={`dialog-tab ${tab === "solo" ? "active" : ""}`}
            onClick={() => setTab("solo")}
          >
            单人模式
          </button>
          <button
            id="tab-multi"
            className={`dialog-tab ${tab === "multi" ? "active" : ""}`}
            onClick={() => setTab("multi")}
          >
            多人联机 (1–8人房间)
          </button>
        </div>

        <div className="dialog-body">
          <div>
            <div className="option-group-label">游戏模式</div>
            <div className="option-row">
              <button
                className={`war3-btn ${mode === "normal" ? "active" : ""}`}
                onClick={() => setMode("normal")}
              >
                常规模式（自选守卫 · 1200G）
              </button>
              <button
                className={`war3-btn ${mode === "random" ? "active" : ""}`}
                onClick={() => setMode("random")}
              >
                随机模式（随机守卫 · 2000G）
              </button>
            </div>
          </div>

          <div>
            <div className="option-group-label">难度选择</div>
            <div className="option-row">
              {DIFFS.map((d) => (
                <button
                  key={d.id}
                  className={`war3-btn ${difficulty === d.id ? "active" : ""}`}
                  onClick={() => setDifficulty(d.id)}
                  title={d.desc}
                >
                  {d.label} · <span style={{ color: "#c4baa0", fontWeight: 400 }}>{d.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {mode === "normal" && (
            <div>
              <div className="option-group-label">选择循环圈守卫者流派（11套原版塔系）</div>
              <div className="builder-grid">
                {BUILDERS.map((b) => {
                  const arch = getBuilderLeadArchetype(b.id);
                  return (
                    <button
                      key={b.id}
                      id={`pick-builder-${b.id}`}
                      className={`builder-card ${builderId === b.id ? "selected" : ""}`}
                      onClick={() => setBuilderId(b.id)}
                    >
                      <div className="builder-card-icon">
                        <ArchetypeIcon archetype={arch} size={22} />
                      </div>
                      <div className="builder-card-text">
                        <div className="builder-card-title">{b.label}</div>
                        <div className="builder-card-sigs">{b.signature.join(" · ")}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="builder-preview-bar">
                <span>
                  当前选中：<strong style={{ color: "#f7da88" }}>{selectedBuilder.label}</strong>
                </span>
                <span className="builder-preview-sigs">
                  招牌塔系：{selectedBuilder.signature.join(" / ")} · 共 {selectedBuilder.builds.length} 座可建塔
                </span>
              </div>
            </div>
          )}

          {tab === "multi" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="option-row">
                <label className="form-field">
                  <span className="option-group-label">联机服务器地址</span>
                  <input value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} />
                </label>
                <label className="form-field">
                  <span className="option-group-label">房间号</span>
                  <input value={roomId} onChange={(e) => setRoomId(e.target.value)} />
                </label>
                <label className="form-field">
                  <span className="option-group-label">昵称</span>
                  <input value={playerName} onChange={(e) => setPlayerName(e.target.value)} />
                </label>
              </div>
              <div style={{ fontSize: 12, color: "#b8ae95" }}>
                启动本地联机服：<code>pnpm dev:server</code>（默认监听端口 2567，支持 1–8 人同步锁帧对战）
              </div>
              {onlineStatus && (
                <div style={{ fontSize: 12, color: "#fcd34d" }}>{onlineStatus}</div>
              )}
            </div>
          )}
        </div>

        <div className="dialog-footer">
          <div style={{ fontSize: 11, color: "#b8ae95" }}>
            提示：左键选择/拖拽框选 · 右键移动/集火 · 方向键/中键移动视角 · 滚轮缩放
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {onClose && (
              <button className="war3-btn" onClick={onClose}>
                返回游戏
              </button>
            )}
            {tab === "solo" ? (
              <button
                id="btn-start-solo"
                className="war3-btn primary start-cta"
                onClick={() => onStartSolo(mode, difficulty, builderId)}
              >
                开始游戏
              </button>
            ) : (
              <button
                id="btn-join-online"
                className="war3-btn primary start-cta"
                onClick={() =>
                  onJoinOnline({ url: serverUrl, roomId, playerName, mode, difficulty, builderId })
                }
              >
                创建 / 加入房间
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
