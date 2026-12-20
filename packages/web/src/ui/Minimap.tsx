import React, { useEffect, useRef } from "react";
import { MAP_HALF_SIZE, TERRAIN, WAYPOINTS, type GameState } from "@green-td/engine";

interface MinimapProps {
  state: GameState;
  getFrustum: () => Array<{ x: number; y: number }>;
  onFocusWorld: (wx: number, wy: number) => void;
  onMoveBuilder: (wx: number, wy: number) => void;
}

export const Minimap: React.FC<MinimapProps> = ({
  state,
  getFrustum,
  onFocusWorld,
  onMoveBuilder,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  // Pre-render static terrain bitmap once with crisp road contrast & spawn portals
  useEffect(() => {
    const bg = document.createElement("canvas");
    bg.width = 192;
    bg.height = 192;
    const ctx = bg.getContext("2d")!;
    const W = TERRAIN.width;
    const H = TERRAIN.height;
    const scale = 2;
    for (let ty = 0; ty < H; ty++) {
      const cy = (H - 1 - ty) * scale;
      for (let tx = 0; tx < W; tx++) {
        const gt = TERRAIN.ground[ty * W + tx];
        ctx.fillStyle =
          gt === 6
            ? "#a89b82"
            : gt === 3
              ? "#3b4049"
              : gt === 4
                ? "#7a6d53"
                : gt === 2
                  ? "#28502b"
                  : "#366634";
        ctx.fillRect(tx * scale, cy, scale, scale);
      }
    }
    // Central sanctuary diamond dot
    ctx.fillStyle = "#5eead4";
    ctx.beginPath();
    ctx.arc(96, 96, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Spawn portal markers with crisp outline
    for (const sp of WAYPOINTS.spawns) {
      const px = ((sp.spawnRect.cx + MAP_HALF_SIZE) / (MAP_HALF_SIZE * 2)) * 192;
      const py = ((MAP_HALF_SIZE - sp.spawnRect.cy) / (MAP_HALF_SIZE * 2)) * 192;
      ctx.fillStyle = "#000";
      ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = sp.color;
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }
    bgCanvasRef.current = bg;
  }, []);

  // Draw live entities & camera frustum
  useEffect(() => {
    const canvas = canvasRef.current;
    const bg = bgCanvasRef.current;
    if (!canvas || !bg) return;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bg, 0, 0);

    const toMini = (wx: number, wy: number) => ({
      x: ((wx + MAP_HALF_SIZE) / (MAP_HALF_SIZE * 2)) * 192,
      y: ((MAP_HALF_SIZE - wy) / (MAP_HALF_SIZE * 2)) * 192,
    });

    // Towers
    for (const t of state.towers) {
      const p = state.players.find((pl) => pl.slot === t.ownerSlot);
      const pt = toMini(t.x, t.y);
      ctx.fillStyle = p?.color ?? "#facc15";
      ctx.fillRect(pt.x - 1.6, pt.y - 1.6, 3.2, 3.2);
    }

    // Creeps
    for (const c of state.creeps) {
      const pt = toMini(c.x, c.y);
      ctx.fillStyle = c.isBoss ? "#ff2e2e" : c.isFlying ? "#7dd3fc" : "#f8fafc";
      const sz = c.isBoss ? 5 : 2.2;
      ctx.fillRect(pt.x - sz / 2, pt.y - sz / 2, sz, sz);
    }

    // Builders
    for (const b of state.builders) {
      const pt = toMini(b.x, b.y);
      ctx.fillStyle = "#35ff4f";
      ctx.strokeStyle = "#064e3b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // White camera frustum trapezoid
    const quad = getFrustum();
    if (quad.length === 4) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      quad.forEach((pt, idx) => {
        const m = toMini(pt.x, pt.y);
        if (idx === 0) ctx.moveTo(m.x, m.y);
        else ctx.lineTo(m.x, m.y);
      });
      ctx.closePath();
      ctx.stroke();
    }
  }, [state, getFrustum]);

  const toWorld = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    return {
      x: nx * (MAP_HALF_SIZE * 2) - MAP_HALF_SIZE,
      y: MAP_HALF_SIZE - ny * (MAP_HALF_SIZE * 2),
    };
  };

  return (
    <div className="minimap-wrap war3-panel" id="minimap">
      <canvas
        ref={canvasRef}
        width={192}
        height={192}
        className="minimap-canvas"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          const w = toWorld(e);
          if (e.button === 2) {
            onMoveBuilder(w.x, w.y);
          } else {
            draggingRef.current = true;
            onFocusWorld(w.x, w.y);
          }
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) {
            const w = toWorld(e);
            onFocusWorld(w.x, w.y);
          }
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerLeave={() => {
          draggingRef.current = false;
        }}
      />
      <span className="minimap-label">绿外地图</span>
      <span className="minimap-compass n">N</span>
      <span className="minimap-compass s">S</span>
      <span className="minimap-compass w">W</span>
      <span className="minimap-compass e">E</span>
    </div>
  );
};
