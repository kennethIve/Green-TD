import http from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import type { ClientMessage } from "./protocol";
import { GameRoom } from "./room";

const PORT = Number(process.env.PORT ?? 2567);
const rooms = new Map<string, GameRoom>();

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Green TD (绿外海量众神 V4.30) WebSocket Server");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws: WebSocket) => {
  let currentRoom: GameRoom | null = null;
  let currentSlot: number | null = null;

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(String(raw)) as ClientMessage;
      if (msg.type === "PING") {
        ws.send(JSON.stringify({ type: "PONG" }));
        return;
      }
      if (msg.type === "JOIN_ROOM") {
        const roomId = (msg.roomId || "default").trim().slice(0, 24);
        let room = rooms.get(roomId);
        if (!room) {
          room = new GameRoom(roomId, msg.mode ?? "normal", msg.difficulty ?? "normal");
          rooms.set(roomId, room);
        }
        const slot = room.addClient(ws, (msg.playerName || "守卫者").slice(0, 16), msg.builderId || "u000");
        if (slot === null) {
          ws.send(JSON.stringify({ type: "ERROR", message: "房间已满（最多8名玩家）。" }));
          return;
        }
        currentRoom = room;
        currentSlot = slot;
        return;
      }
      if (msg.type === "COMMAND" && currentRoom && currentSlot !== null) {
        currentRoom.handleCommand(currentSlot, msg.command);
      }
    } catch {
      ws.send(JSON.stringify({ type: "ERROR", message: "无效的消息格式。" }));
    }
  });

  ws.on("close", () => {
    if (currentRoom && currentSlot !== null) {
      currentRoom.removeClient(currentSlot);
      if (currentRoom.size === 0) {
        rooms.delete(currentRoom.roomId);
      }
    }
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[green-td/server] Listening on http://0.0.0.0:${PORT} (ws://localhost:${PORT})`);
});
