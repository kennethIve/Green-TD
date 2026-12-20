import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BUILDERS,
  getBuilderDef,
  getTowerDef,
  getWaveDef,
  LocalTransport,
  WebSocketTransport,
  type Difficulty,
  type GameMode,
  type GameState,
  type GameTransport,
} from "@green-td/engine";
import { SoundEngine } from "./audio/SoundEngine";
import { ThreeScene, type FloatTextItem, type OverlayHpItem, type SelectionState } from "./render/ThreeScene";
import { CombatLog } from "./ui/CombatLog";
import { CMD_HOTKEYS, CommandCard } from "./ui/CommandCard";
import { GameOverOverlay } from "./ui/GameOverOverlay";
import { Minimap } from "./ui/Minimap";
import { Multiboard } from "./ui/Multiboard";
import { StartModal } from "./ui/StartModal";
import { TopBar } from "./ui/TopBar";
import { UnitInspector } from "./ui/UnitInspector";
import { WaveBanner, type WaveBannerData } from "./ui/WaveBanner";

const DEFAULT_CONFIG = {
  seed: 20261220,
  mode: "normal" as GameMode,
  difficulty: "normal" as Difficulty,
  activePlayerSlots: [0],
  builderChoices: { 0: BUILDERS[0].id },
};

export const App: React.FC = () => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ThreeScene | null>(null);
  const transportRef = useRef<GameTransport | null>(null);

  const [gameState, setGameState] = useState<GameState>(() => new LocalTransport(DEFAULT_CONFIG).engine.state);
  const [localSlot, setLocalSlot] = useState(0);
  const [started, setStarted] = useState(false);
  const [showLobby, setShowLobby] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [onlineStatus, setOnlineStatus] = useState<string | undefined>();
  const [muted, setMuted] = useState(false);
  const [waveBanner, setWaveBanner] = useState<WaveBannerData | null>(null);

  const [selection, setSelection] = useState<SelectionState>({
    builderSelected: true,
    towerIds: [],
    creepId: null,
  });
  const [buildMenuOpen, setBuildMenuOpen] = useState(false);
  const [activeBuildDefId, setActiveBuildDefId] = useState<string | null>(null);
  const [blinkMode, setBlinkMode] = useState(false);

  const [overlayHps, setOverlayHps] = useState<OverlayHpItem[]>([]);
  const [overlayFloats, setOverlayFloats] = useState<FloatTextItem[]>([]);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Refs for stable callbacks inside ThreeScene / key handlers
  const selectionRef = useRef(selection);
  const buildMenuOpenRef = useRef(buildMenuOpen);
  const activeBuildRef = useRef(activeBuildDefId);
  const controlGroupsRef = useRef<Record<string, number[]>>({});
  const lastPerfectRef = useRef(0);
  const bannerIdRef = useRef(1);
  const bannerTimerRef = useRef<number | null>(null);

  selectionRef.current = selection;
  buildMenuOpenRef.current = buildMenuOpen;
  activeBuildRef.current = activeBuildDefId;

  const pushBanner = useCallback((kind: WaveBannerData["kind"], title: string, subtitle: string) => {
    setWaveBanner({ id: bannerIdRef.current++, kind, title, subtitle });
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setWaveBanner(null);
      bannerTimerRef.current = null;
    }, 4000);
  }, []);

  const cancelBuild = useCallback(() => {
    setActiveBuildDefId(null);
    setBlinkMode(false);
    sceneRef.current?.setBuildGhost(null);
    sceneRef.current?.setBlinkMode(false);
  }, []);

  // Sync lobby scenic orbit camera mode
  useEffect(() => {
    sceneRef.current?.setLobbyMode(showLobby && !started);
  }, [showLobby, started]);

  // Mount ThreeScene once
  useEffect(() => {
    if (!canvasHostRef.current) return;
    const sc = new ThreeScene(canvasHostRef.current, {
      onSelect: (sel) => {
        setSelection(sel);
        sc.setSelection(sel);
        if (sel.towerIds.length > 0 || sel.creepId !== null) {
          setBuildMenuOpen(false);
          setActiveBuildDefId(null);
          sc.setBuildGhost(null);
        }
      },
      onPlaceTower: (defId, gx, gy) => {
        transportRef.current?.sendCommand({
          type: "BUILD_TOWER",
          slot: transportRef.current.localSlot,
          defId,
          gx,
          gy,
        });
      },
      onMoveBuilder: (wx, wy) => {
        transportRef.current?.sendCommand({
          type: "MOVE_BUILDER",
          slot: transportRef.current.localSlot,
          x: wx,
          y: wy,
        });
      },
      onBlinkBuilder: (wx, wy) => {
        setBlinkMode(false);
        transportRef.current?.sendCommand({
          type: "BLINK_BUILDER",
          slot: transportRef.current.localSlot,
          x: wx,
          y: wy,
        });
      },
      onFocusCreep: (creepId) => {
        const ids = selectionRef.current.towerIds;
        if (ids.length > 0) {
          transportRef.current?.sendCommand({
            type: "FOCUS_TARGET",
            slot: transportRef.current.localSlot,
            towerIds: ids,
            creepId,
          });
        }
      },
      onCancelBuild: () => {
        setActiveBuildDefId(null);
        setBlinkMode(false);
        sc.setBuildGhost(null);
      },
      onOverlayUpdate: (hps, floats, mq) => {
        setOverlayHps(hps);
        setOverlayFloats(floats);
        setMarquee(mq);
      },
    });
    sceneRef.current = sc;

    // Show scenic orbiting battlefield before pressing Start
    const preview = new LocalTransport(DEFAULT_CONFIG);
    transportRef.current = preview;
    sc.setLobbyMode(true);
    sc.syncState(preview.engine.state, []);
    setGameState({ ...preview.engine.state });

    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      preview.stop();
      sc.dispose();
      sceneRef.current = null;
    };
  }, []);

  const attachTransport = useCallback(
    (t: GameTransport) => {
      transportRef.current?.stop();
      transportRef.current = t;
      lastPerfectRef.current = 0;
      sceneRef.current?.setLocalSlot(t.localSlot);
      setLocalSlot(t.localSlot);

      t.onTick((st, events) => {
        sceneRef.current?.syncState(st, events);
        setGameState({ ...st });

        if (st.perfectWaves > lastPerfectRef.current) {
          lastPerfectRef.current = st.perfectWaves;
          pushBanner("perfect", "PERFECT 清场!", `累计达成 ${st.perfectWaves} 波完美守御，获得额外奖励`);
        }

        for (const ev of events) {
          if (ev.type === "SFX") SoundEngine.play(ev.name);
          if (ev.type === "WAVE_STARTED") {
            const wdef = getWaveDef(ev.waveNumber);
            if (ev.isBoss) {
              pushBanner(
                "boss",
                `BOSS 来袭 · 第 ${ev.waveNumber} 波`,
                `${wdef.name} — 生命 ${wdef.hp.toLocaleString()} · 限时击杀！`
              );
            } else {
              pushBanner(
                "wave",
                `第 ${ev.waveNumber} 波进攻`,
                `${wdef.name} · 每口 ${wdef.countPerGate} 只${wdef.isFlying ? " · 空军" : ""}`
              );
            }
          }
          if (ev.type === "TOWER_SOLD") {
            setSelection((cur) => ({
              ...cur,
              towerIds: cur.towerIds.filter((id) => id !== ev.towerId),
            }));
          }
        }
      });
      t.start();
    },
    [pushBanner]
  );

  const handleStartSolo = useCallback(
    (mode: GameMode, difficulty: Difficulty, builderId: string) => {
      SoundEngine.unlock();
      SoundEngine.play("click");
      const cfg = {
        seed: (Date.now() ^ 0x5a5a5a5a) >>> 0,
        mode,
        difficulty,
        activePlayerSlots: [0],
        builderChoices: { 0: builderId },
      };
      const local = new LocalTransport(cfg);
      attachTransport(local);
      setSelection({ builderSelected: true, towerIds: [], creepId: null });
      sceneRef.current?.setSelection({ builderSelected: true, towerIds: [], creepId: null });
      sceneRef.current?.setLobbyMode(false);
      sceneRef.current?.focusBuilder();
      setBuildMenuOpen(false);
      setWaveBanner(null);
      cancelBuild();
      setStarted(true);
      setShowLobby(false);
    },
    [attachTransport, cancelBuild]
  );

  const handleJoinOnline = useCallback(
    (opts: {
      url: string;
      roomId: string;
      playerName: string;
      mode: GameMode;
      difficulty: Difficulty;
      builderId: string;
    }) => {
      SoundEngine.unlock();
      const wsT = new WebSocketTransport({
        url: opts.url,
        roomId: opts.roomId,
        playerName: opts.playerName,
        builderId: opts.builderId,
        config: {
          seed: 1337,
          mode: opts.mode,
          difficulty: opts.difficulty,
          activePlayerSlots: [0],
          builderChoices: { 0: opts.builderId },
        },
      });
      wsT.onStatus?.((status, info) => {
        setOnlineStatus(info);
        if (status === "connected") {
          setLocalSlot(wsT.localSlot);
          sceneRef.current?.setLocalSlot(wsT.localSlot);
          sceneRef.current?.setLobbyMode(false);
          setStarted(true);
          setShowLobby(false);
          setTimeout(() => sceneRef.current?.focusBuilder(), 200);
        }
      });
      attachTransport(wsT);
    },
    [attachTransport]
  );

  const sendCmd = useCallback((cmd: Parameters<GameTransport["sendCommand"]>[0]) => {
    transportRef.current?.sendCommand(cmd);
  }, []);

  const handleSendWave = useCallback(() => {
    SoundEngine.unlock();
    sendCmd({ type: "SEND_NEXT_WAVE", slot: localSlot });
  }, [localSlot, sendCmd]);

  const handlePickBuildTower = useCallback((defId: string) => {
    setActiveBuildDefId(defId);
    setBlinkMode(false);
    sceneRef.current?.setBlinkMode(false);
    sceneRef.current?.setBuildGhost(defId);
    SoundEngine.play("click");
  }, []);

  const handleFocusBuilder = useCallback(() => {
    const sel: SelectionState = { builderSelected: true, towerIds: [], creepId: null };
    setSelection(sel);
    sceneRef.current?.setSelection(sel);
    sceneRef.current?.focusBuilder();
  }, []);

  // Authentic War3 Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "AltLeft" || e.code === "AltRight") {
        sceneRef.current?.setShowAllHp(true);
      }
      if (!started || showLobby) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === "Escape") {
        if (activeBuildRef.current || blinkMode) {
          cancelBuild();
        } else if (buildMenuOpenRef.current) {
          setBuildMenuOpen(false);
        } else if (showHelp) {
          setShowHelp(false);
        }
        return;
      }

      if (e.code === "F1") {
        e.preventDefault();
        handleFocusBuilder();
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        handleSendWave();
        return;
      }
      if (e.code === "KeyP") {
        sendCmd({ type: "TOGGLE_PAUSE", slot: localSlot });
        return;
      }

      // Control groups 1..9 & Ctrl+1..9
      if (e.code.startsWith("Digit") && e.code !== "Digit0") {
        const key = e.code.slice(5);
        if (e.ctrlKey) {
          e.preventDefault();
          controlGroupsRef.current[key] = selectionRef.current.towerIds;
        } else if (controlGroupsRef.current[key]?.length) {
          const sel: SelectionState = {
            builderSelected: false,
            towerIds: controlGroupsRef.current[key],
            creepId: null,
          };
          setSelection(sel);
          sceneRef.current?.setSelection(sel);
        }
        return;
      }

      const letter = e.key.toUpperCase();
      const idx = (CMD_HOTKEYS as readonly string[]).indexOf(letter);
      if (idx === -1) return;

      const sel = selectionRef.current;
      const curState = transportRef.current?.engine.state;
      if (!curState) return;
      const player = curState.players.find((p) => p.slot === localSlot);
      if (!player) return;

      if (sel.towerIds.length === 1) {
        const t = curState.towers.find((u) => u.id === sel.towerIds[0]);
        const def = t ? getTowerDef(t.defId) : undefined;
        if (!t || !def) return;
        if (idx < def.upgradesTo.length) {
          sendCmd({ type: "UPGRADE_TOWER", slot: localSlot, towerId: t.id, targetDefId: def.upgradesTo[idx] });
        } else if (letter === "R" && def.traits.wishAbility) {
          sendCmd({ type: "CAST_TOWER_ABILITY", slot: localSlot, towerId: t.id });
        } else if (letter === "X") {
          sendCmd({ type: "SELL_TOWER", slot: localSlot, towerId: t.id });
        } else if (letter === "V") {
          handleFocusBuilder();
        }
      } else if (buildMenuOpenRef.current) {
        const bdef = player.builderId ? getBuilderDef(player.builderId) : undefined;
        if (bdef && idx < bdef.builds.length) {
          handlePickBuildTower(bdef.builds[idx]);
        }
      } else {
        if (letter === "Q") {
          setBuildMenuOpen(true);
          SoundEngine.play("click");
        } else if (letter === "E") {
          setBlinkMode((b) => {
            sceneRef.current?.setBlinkMode(!b);
            return !b;
          });
        } else if (letter === "D") {
          sendCmd({ type: "EXCHANGE_LUMBER", slot: localSlot });
        } else if (letter === "F") {
          handleSendWave();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "AltLeft" || e.code === "AltRight") {
        sceneRef.current?.setShowAllHp(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [blinkMode, cancelBuild, handleFocusBuilder, handlePickBuildTower, handleSendWave, localSlot, sendCmd, showHelp, showLobby, started]);

  const player =
    gameState.players.find((p) => p.slot === localSlot) ?? gameState.players[0];
  const activeBuildDef = activeBuildDefId ? getTowerDef(activeBuildDefId) : undefined;

  return (
    <div className="app-root">
      {/* 3D WebGL Battlefield */}
      <div className="viewport-canvas" ref={canvasHostRef} />

      {/* Screen-projected overhead HP bars & floating combat numbers */}
      <div className="world-overlay">
        {overlayHps.map((hp) => (
          <div
            key={hp.id}
            className={`overhead-hp ${hp.isBoss ? "boss" : ""}`}
            style={{ left: hp.x, top: hp.y }}
          >
            <div
              className="overhead-hp-fill"
              style={{
                width: `${hp.pct}%`,
                background: hp.pct < 35 ? "#e83b3b" : hp.pct < 65 ? "#f2c037" : "#26d44b",
              }}
            />
          </div>
        ))}
        {overlayFloats.map((ft) => (
          <div
            key={ft.id}
            className="float-text"
            style={{ left: ft.x, top: ft.y, color: ft.color }}
          >
            {ft.text}
          </div>
        ))}
      </div>

      {/* RTS Marquee Drag Selection Box */}
      {marquee && marquee.w > 4 && marquee.h > 4 && (
        <div
          className="selection-box"
          style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }}
        />
      )}

      {/* Non-blocking Wave / Boss / Perfect Banner */}
      <WaveBanner banner={waveBanner} />

      {/* Active Build / Blink Mode Floating Hint */}
      {started && !showLobby && (activeBuildDef || blinkMode) && (
        <div className={`mode-hint-pill ${blinkMode ? "blink" : ""}`}>
          <span>
            {blinkMode
              ? "闪烁模式：左键点击地图任意位置传送守卫者（右键/Esc 取消）"
              : `建造中：${activeBuildDef?.name ?? ""} — 左键点击绿框空地放置（右键/Esc 取消）`}
          </span>
          <button className="war3-btn mode-hint-cancel" onClick={cancelBuild}>
            取消
          </button>
        </div>
      )}

      {/* Top Bar */}
      <TopBar
        state={gameState}
        player={player}
        muted={muted}
        onSendWave={handleSendWave}
        onToggleSpeed={() =>
          sendCmd({ type: "SET_GAME_SPEED", slot: localSlot, speed: gameState.speed === 1 ? 2 : 1 })
        }
        onTogglePause={() => sendCmd({ type: "TOGGLE_PAUSE", slot: localSlot })}
        onToggleMute={() => {
          SoundEngine.muted = !muted;
          setMuted(!muted);
        }}
        onOpenHelp={() => setShowHelp(true)}
        onOpenLobby={() => setShowLobby(true)}
      />

      {/* Top-Right Multiboard */}
      <Multiboard state={gameState} localSlot={localSlot} />

      {/* Left Combat Log */}
      <CombatLog messages={gameState.messages} />

      {/* Classic Bottom War3 Console */}
      <div className="hud-bottom">
        <Minimap
          state={gameState}
          getFrustum={() => sceneRef.current?.getCameraFrustumWorld() ?? []}
          onFocusWorld={(wx, wy) => sceneRef.current?.focusWorld(wx, wy)}
          onMoveBuilder={(wx, wy) => sendCmd({ type: "MOVE_BUILDER", slot: localSlot, x: wx, y: wy })}
        />

        <UnitInspector
          state={gameState}
          player={player}
          selection={selection}
          onSelectSingleTower={(towerId) => {
            const sel: SelectionState = { builderSelected: false, towerIds: [towerId], creepId: null };
            setSelection(sel);
            sceneRef.current?.setSelection(sel);
          }}
        />

        <CommandCard
          state={gameState}
          player={player}
          selection={selection}
          buildMenuOpen={buildMenuOpen}
          activeBuildDefId={activeBuildDefId}
          blinkMode={blinkMode}
          onOpenBuildMenu={() => {
            setBuildMenuOpen(true);
            SoundEngine.play("click");
          }}
          onCloseBuildMenu={() => {
            setBuildMenuOpen(false);
            cancelBuild();
          }}
          onPickBuildTower={handlePickBuildTower}
          onToggleBlink={() => {
            setBlinkMode((b) => {
              sceneRef.current?.setBlinkMode(!b);
              return !b;
            });
          }}
          onExchangeLumber={() => sendCmd({ type: "EXCHANGE_LUMBER", slot: localSlot })}
          onSendWave={handleSendWave}
          onUpgradeTower={(towerId, targetDefId) =>
            sendCmd({ type: "UPGRADE_TOWER", slot: localSlot, towerId, targetDefId })
          }
          onSellTower={(towerId) => sendCmd({ type: "SELL_TOWER", slot: localSlot, towerId })}
          onCastAbility={(towerId) => sendCmd({ type: "CAST_TOWER_ABILITY", slot: localSlot, towerId })}
          onFocusBuilder={handleFocusBuilder}
        />
      </div>

      {/* Start / Lobby Dialog */}
      {showLobby && (
        <StartModal
          onStartSolo={handleStartSolo}
          onJoinOnline={handleJoinOnline}
          onlineStatus={onlineStatus}
          onClose={started ? () => setShowLobby(false) : undefined}
        />
      )}

      {/* Hotkeys Help Modal */}
      {showHelp && (
        <div className="modal-backdrop" onClick={() => setShowHelp(false)}>
          <div className="help-box war3-panel" onClick={(e) => e.stopPropagation()}>
            <h3>操作与快捷键说明</h3>
            {[
              ["打开建造菜单", "Q"],
              ["选择建造塔位", "Q/W/E/R/A/S/D/F/Z/X/C"],
              ["升级选中防御塔", "Q / W / E"],
              ["出售防御塔 (返还75%)", "X"],
              ["神龙许愿 (许愿塔)", "R"],
              ["闪烁移动守卫者", "E"],
              ["12木材兑换 +1 人口", "D"],
              ["提前开始下一波", "F / Space"],
              ["定位循环圈守卫者", "F1"],
              ["编队 / 调用编队", "Ctrl+1..9 / 1..9"],
              ["显示所有单位血条", "按住 Alt"],
              ["移动视角", "方向键 / 鼠标中键拖拽 / 小地图"],
              ["缩放视角", "鼠标滚轮"],
              ["暂停游戏", "P"],
              ["取消建造 / 返回", "Esc / 鼠标右键"],
            ].map(([desc, k]) => (
              <div className="help-row" key={desc}>
                <span>{desc}</span>
                <span className="kbd">{k}</span>
              </div>
            ))}
            <button className="war3-btn primary" onClick={() => setShowHelp(false)}>
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Victory / Defeat Overlay */}
      {started && (gameState.phase === "victory" || gameState.phase === "defeat") && (
        <GameOverOverlay
          state={gameState}
          player={player}
          onRestart={() => {
            const b = player.builderId ?? BUILDERS[0].id;
            handleStartSolo(gameState.mode, gameState.difficulty, b);
          }}
          onContinueEndless={() => sendCmd({ type: "CONTINUE_ENDLESS", slot: localSlot })}
        />
      )}
    </div>
  );
};
