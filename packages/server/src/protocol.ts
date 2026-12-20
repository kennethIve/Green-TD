import type { Difficulty, GameCommand, GameMode, GameState, SimEvent } from "@green-td/engine";

export type ClientMessage =
  | {
      type: "JOIN_ROOM";
      roomId: string;
      playerName: string;
      builderId: string;
      mode: GameMode;
      difficulty: Difficulty;
    }
  | {
      type: "COMMAND";
      command: GameCommand;
    }
  | {
      type: "PING";
    };

export type ServerMessage =
  | {
      type: "ROOM_JOINED";
      roomId: string;
      slot: number;
      playerCount: number;
    }
  | {
      type: "SNAPSHOT";
      state: GameState;
      events: SimEvent[];
    }
  | {
      type: "PLAYER_LEFT";
      slot: number;
    }
  | {
      type: "ERROR";
      message: string;
    }
  | {
      type: "PONG";
    };
