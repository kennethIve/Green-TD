# Green TD — 绿外海量众神 V4.30 (Web 3D Remake)

Warcraft III classic **Green Circle TD (`绿外海量众神 V4.30`)** rebuilt from scratch as a 3D WebGL browser game with an authoritative multiplayer architecture.

## Tech Stack

- **Monorepo**: `pnpm` workspaces + TypeScript 5 (strict)
- **`packages/engine`** (`@green-td/engine`): Pure deterministic fixed-timestep (`20 Hz`) simulation core (zero DOM/Three.js dependencies), seeded PRNG (`Mulberry32`), authentic War3 armor/attack matrix, aura & hero-evolution mechanics, `GameTransport` abstraction (`LocalTransport` + `WebSocketTransport`), and map data extracted directly from `U9_眾神V4.30.zip` (`96×96` terrain, `8` spawn gates, `11` builders, `315` towers with full upgrade trees, `50` waves including Boss waves 10/20/30/40/50).
- **`packages/web`** (`@green-td/web`): React 19 + Vite + **Three.js** (3D War3 perspective battlefield, instanced walls/trees, tier-scaled tower meshes, glowing spawn portals, lightning/splash VFX, `2×2` green/red build ghost, RTS drag-selection box) + Vanilla CSS (carved-stone & hammered-gold War3 HUD) + procedural Web Audio SFX.
- **`packages/server`** (`@green-td/server`): Node.js + `ws` authoritative 1–8 player room server running the exact same `GameEngine` from `@green-td/engine`.

## Quick Start

```bash
pnpm install

# Single-player / Web dev server (http://localhost:5173)
pnpm dev

# Multiplayer WebSocket room server (ws://localhost:2567)
pnpm dev:server

# Run deterministic engine tests
pnpm test

# Typecheck & build all packages
pnpm typecheck && pnpm build

# Re-extract map JSON from the original .w3x/.zip
pnpm extract-map
```

## Controls (Authentic War3 Style)

- **Q** — Open build menu (11 towers per builder class)
- **Q / W / E / R / A / S / D / F / Z / X / C** — 4×3 Command Card hotkeys
- **Left Click / Left Drag** — Select unit / RTS green marquee multi-select towers
- **Right Click** — Move builder / Focus-fire creep (when towers selected) / Cancel build
- **Arrow Keys / Middle Drag / Minimap** — Pan camera
- **Mouse Wheel** — Zoom camera
- **Space / F** — Send next wave early (Perfect bonus when board is clear)
- **F1** — Center & select builder (`循环圈守卫者`)
- **D** — Exchange 12 Lumber → +1 Food Cap
- **E** — Blink builder
- **X** — Sell selected tower (75% gold refund)
- **R** — Cast 神龙许愿 (Wish Dragon Altar)
- **Ctrl + 1..9 / 1..9** — Save & recall tower control groups
- **Hold Alt** — Show all unit HP bars
- **P** — Pause / Resume
- **Esc** — Cancel / Close menu

## License

See [LICENSE](LICENSE).
