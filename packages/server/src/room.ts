import { DT, GameEngine, type Difficulty, type GameCommand, type GameMode, type SimEvent } from "@green-td/engine";
import type { WebSocket } from "ws";
import type { ServerMessage } from "./protocol";

interface ClientSlot {
  slot: number;
  name: string;
  builderId: string;
  ws: WebSocket;
}

export class GameRoom {
  public readonly roomId: string;
  private clients = new Map<number, ClientSlot>();
  private engine: GameEngine;
  private intervalId: NodeJS.Timeout | null = null;
  private mode: GameMode;
  private difficulty: Difficulty;

  constructor(roomId: string, mode: GameMode, difficulty: Difficulty) {
    this.roomId = roomId;
    this.mode = mode;
    this.difficulty = difficulty;
    this.engine = new GameEngine({
      seed: Math.floor(Math.random() * 0xffffffff),
      mode,
      difficulty,
      activePlayerSlots: [],
    });
  }

  public get size(): number {
    return this.clients.size;
  }

  public addClient(ws: WebSocket, name: string, builderId: string): number | null {
    // Find first free slot 0..7
    let freeSlot: number | null = null;
    for (let s = 0; s < 8; s++) {
      if (!this.clients.has(s)) {
        freeSlot = s;
        break;
      }
    }
    if (freeSlot === null) return null;

    this.clients.set(freeSlot, { slot: freeSlot, name, builderId, ws });

    // Rebuild or activate slot in engine
    const activeSlots = Array.from(this.clients.keys());
    const playerNames: Record<number, string> = {};
    const builderChoices: Record<number, string> = {};
    for (const c of this.clients.values()) {
      playerNames[c.slot] = c.name;
      builderChoices[c.slot] = c.builderId;
    }

    if (this.engine.state.waveNumber === 0 && this.engine.state.towers.length === 0) {
      this.engine = new GameEngine({
        seed: this.engine.state.rngState || 1337,
        mode: this.mode,
        difficulty: this.difficulty,
        activePlayerSlots: activeSlots,
        playerNames,
        builderChoices,
      });
    } else {
      const p = this.engine.state.players.find((pl) => pl.slot === freeSlot);
      if (p) {
        p.active = true;
        p.left = false;
        p.name = name;
        p.gold = Math.max(p.gold, 1200 + this.engine.state.waveNumber * 120);
        p.lumber = Math.max(p.lumber, 5);
        p.foodCap = Math.max(p.foodCap, 6);
        this.engine.applyCommand({ type: "PICK_BUILDER", slot: freeSlot, builderId });
      }
    }

    this.send(ws, {
      type: "ROOM_JOINED",
      roomId: this.roomId,
      slot: freeSlot,
      playerCount: this.clients.size,
    });
    this.broadcastSnapshot([]);

    if (!this.intervalId) {
      this.startLoop();
    }
    return freeSlot;
  }

  public removeClient(slot: number): void {
    if (!this.clients.has(slot)) return;
    this.clients.delete(slot);
    this.engine.applyCommand({ type: "PLAYER_LEAVE", slot });
    this.broadcast({ type: "PLAYER_LEFT", slot });
    if (this.clients.size === 0 && this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  public handleCommand(slot: number, cmd: GameCommand): void {
    // Enforce authoritative slot identity
    this.engine.applyCommand({ ...cmd, slot });
  }

  private startLoop(): void {
    let last = Date.now();
    let acc = 0;
    this.intervalId = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const mult = this.engine.state.paused ? 0 : this.engine.state.speed;
      acc += dt * mult;

      let events: SimEvent[] = [];
      let stepped = false;
      while (acc >= DT) {
        const ev = this.engine.step(DT);
        if (ev.length > 0) events = events.concat(ev);
        acc -= DT;
        stepped = true;
      }
      if (stepped) {
        this.broadcastSnapshot(events);
      }
    }, 50);
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcast(msg: ServerMessage): void {
    const payload = JSON.stringify(msg);
    for (const c of this.clients.values()) {
      if (c.ws.readyState === c.ws.OPEN) {
        c.ws.send(payload);
      }
    }
  }

  private broadcastSnapshot(events: SimEvent[]): void {
    this.broadcast({
      type: "SNAPSHOT",
      state: this.engine.state,
      events,
    });
  }
}
