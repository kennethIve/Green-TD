import { DT, GameEngine } from "./engine";
import type { GameCommand, GameConfig, GameState, SimEvent } from "./types";

export type TickListener = (state: GameState, events: SimEvent[]) => void;
export type StatusListener = (status: "connected" | "connecting" | "disconnected", info?: string) => void;

export interface GameTransport {
  readonly mode: "local" | "online";
  readonly localSlot: number;
  readonly engine: GameEngine;
  sendCommand(cmd: GameCommand): void;
  onTick(listener: TickListener): () => void;
  onStatus?(listener: StatusListener): () => void;
  start(): void;
  stop(): void;
  restart?(config: GameConfig): void;
}

/**
 * Single-player transport running GameEngine directly inside the browser.
 * Uses a fixed-timestep accumulator (20 Hz) for deterministic simulation.
 */
export class LocalTransport implements GameTransport {
  public readonly mode = "local" as const;
  public readonly localSlot = 0;
  public readonly engine: GameEngine;

  private listeners = new Set<TickListener>();
  private rafId: number | null = null;
  private lastTime = 0;
  private acc = 0;
  private running = false;

  constructor(config: GameConfig) {
    this.engine = new GameEngine(config);
  }

  sendCommand(cmd: GameCommand): void {
    const ok = this.engine.applyCommand(cmd);
    if (ok || cmd.type === "BUILD_TOWER" || cmd.type === "UPGRADE_TOWER" || cmd.type === "EXCHANGE_LUMBER") {
      // Emit immediate UI update & SFX feedback on player commands
      this.emit(this.engine.step(0));
    }
  }

  onTick(listener: TickListener): () => void {
    this.listeners.add(listener);
    listener(this.engine.state, []);
    return () => {
      this.listeners.delete(listener);
    };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const frameDt = Math.min(0.1, (now - this.lastTime) / 1000);
      this.lastTime = now;
      const mult = this.engine.state.paused ? 0 : this.engine.state.speed;
      this.acc += frameDt * mult;

      let events: SimEvent[] = [];
      let ticked = false;
      while (this.acc >= DT) {
        const ev = this.engine.step(DT);
        if (ev.length > 0) events = events.concat(ev);
        this.acc -= DT;
        ticked = true;
      }
      if (ticked) {
        this.emit(events);
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  restart(config: GameConfig): void {
    this.acc = 0;
    this.engine.reset(config);
    this.emit([{ type: "PHASE_CHANGED", phase: "playing" }]);
  }

  private emit(events: SimEvent[]): void {
    for (const l of this.listeners) {
      l(this.engine.state, events);
    }
  }
}

export interface WebSocketTransportOptions {
  url: string;
  roomId: string;
  playerName: string;
  builderId: string;
  config: GameConfig;
}

/**
 * Multiplayer WebSocket transport connecting to @green-td/server.
 * Sends player GameCommands to the authoritative room server and mirrors snapshots.
 */
export class WebSocketTransport implements GameTransport {
  public readonly mode = "online" as const;
  public localSlot = 0;
  public readonly engine: GameEngine;

  private ws: WebSocket | null = null;
  private listeners = new Set<TickListener>();
  private statusListeners = new Set<StatusListener>();
  private opts: WebSocketTransportOptions;

  constructor(opts: WebSocketTransportOptions) {
    this.opts = opts;
    this.engine = new GameEngine(opts.config);
  }

  onTick(listener: TickListener): () => void {
    this.listeners.add(listener);
    listener(this.engine.state, []);
    return () => this.listeners.delete(listener);
  }

  onStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  sendCommand(cmd: GameCommand): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "COMMAND", command: { ...cmd, slot: this.localSlot } }));
    }
  }

  start(): void {
    this.emitStatus("connecting", `正在连接 ${this.opts.url} ...`);
    try {
      const ws = new WebSocket(this.opts.url);
      this.ws = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "JOIN_ROOM",
            roomId: this.opts.roomId,
            playerName: this.opts.playerName,
            builderId: this.opts.builderId,
            difficulty: this.opts.config.difficulty,
            mode: this.opts.config.mode,
          })
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.type === "ROOM_JOINED") {
            this.localSlot = msg.slot ?? 0;
            this.emitStatus("connected", `已加入房间 ${msg.roomId} (玩家槽位 P${this.localSlot + 1})`);
          } else if (msg.type === "SNAPSHOT" && msg.state) {
            this.engine.loadSnapshot(msg.state);
            const events: SimEvent[] = Array.isArray(msg.events) ? msg.events : [];
            for (const l of this.listeners) l(this.engine.state, events);
          } else if (msg.type === "ERROR") {
            this.emitStatus("disconnected", msg.message ?? "服务器错误");
          }
        } catch {
          // ignore malformed packet
        }
      };

      ws.onerror = () => {
        this.emitStatus("disconnected", "无法连接到联机服务器，请确认 server 已启动。");
      };

      ws.onclose = () => {
        this.emitStatus("disconnected", "已与联机服务器断开连接。");
      };
    } catch {
      this.emitStatus("disconnected", "无效的服务器地址。");
    }
  }

  stop(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private emitStatus(status: "connected" | "connecting" | "disconnected", info?: string): void {
    for (const l of this.statusListeners) l(status, info);
  }
}
