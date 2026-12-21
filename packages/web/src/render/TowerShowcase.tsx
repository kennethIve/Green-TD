import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { getTowerDef, type TowerArchetype } from "@green-td/engine";
import { createTowerMesh } from "./MeshFactory";
import { getGoldMetalTexture, getStoneMasonryTexture } from "./towers/materials";
import { CUSTOM_TOWER_FAMILIES, type CustomTowerFamily } from "./towers/registry";

type CameraPreset = "hero" | "rts" | "side";

const TEAM_COLORS = [
  { name: "紅方", hex: "#dc2626" },
  { name: "藍方", hex: "#2563eb" },
  { name: "青玉", hex: "#0d9488" },
  { name: "金輝", hex: "#d97706" },
];

const PRESET_CONFIG: Record<CameraPreset, { yaw: number; pitch: number; dist: number; targetY: number }> = {
  hero: { yaw: 0.36, pitch: 0.3, dist: 16.4, targetY: 2.15 },
  rts: { yaw: 0, pitch: THREE.MathUtils.degToRad(52), dist: 19.2, targetY: 1.2 },
  side: { yaw: Math.PI / 2 - 0.16, pitch: 0.16, dist: 17.5, targetY: 2.15 },
};

function getInitialFamily(): CustomTowerFamily {
  const param = new URLSearchParams(window.location.search).get("showcase");
  if (param) {
    const found = CUSTOM_TOWER_FAMILIES.find(
      (f) => f.id === param || f.ids.includes(param) || String(f.number) === param
    );
    if (found) return found;
  }
  return CUSTOM_TOWER_FAMILIES[0];
}

export const TowerShowcase: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [family, setFamily] = useState<CustomTowerFamily>(getInitialFamily);
  const [teamColor, setTeamColor] = useState(TEAM_COLORS[1].hex); // Classic War3 Alliance Blue contrasts beautifully with terracotta/gold
  const [preset, setPreset] = useState<CameraPreset>("hero");
  const [autoRotate, setAutoRotate] = useState(false);

  const camStateRef = useRef({
    yaw: PRESET_CONFIG.hero.yaw,
    pitch: PRESET_CONFIG.hero.pitch,
    dist: PRESET_CONFIG.hero.dist,
    targetY: PRESET_CONFIG.hero.targetY,
    desiredYaw: PRESET_CONFIG.hero.yaw,
    desiredPitch: PRESET_CONFIG.hero.pitch,
    desiredDist: PRESET_CONFIG.hero.dist,
    desiredTargetY: PRESET_CONFIG.hero.targetY,
    autoRotate: false,
  });

  const stageGroupRef = useRef<THREE.Group | null>(null);
  const towersRef = useRef<THREE.Group[]>([]);

  useEffect(() => {
    const p = PRESET_CONFIG[preset];
    camStateRef.current.desiredYaw = p.yaw;
    camStateRef.current.desiredPitch = p.pitch;
    camStateRef.current.desiredDist = p.dist;
    camStateRef.current.desiredTargetY = p.targetY;
  }, [preset]);

  useEffect(() => {
    camStateRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x16221c);
    scene.fog = new THREE.FogExp2(0x16221c, 0.018);

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.2, 120);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Three-point sunlit War3 studio lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x2a3b24, 1.0);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d4, 1.85);
    key.position.set(14, 24, 16);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    rim.position.set(-16, 12, -14);
    scene.add(rim);

    // Mossy green diorama pad
    const floorCanvas = document.createElement("canvas");
    floorCanvas.width = 256;
    floorCanvas.height = 256;
    const fctx = floorCanvas.getContext("2d")!;
    fctx.fillStyle = "#3a5f32";
    fctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const x = (s1 - Math.floor(s1)) * 256;
      const y = (s2 - Math.floor(s2)) * 256;
      fctx.fillStyle = i % 2 === 0 ? "rgba(130,190,85,0.16)" : "rgba(22,48,22,0.18)";
      fctx.fillRect(x, y, 6, 4);
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.colorSpace = THREE.SRGBColorSpace;
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(4, 2);

    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.55, 8.6),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.04 })
    );
    pad.position.y = -0.275;
    pad.receiveShadow = true;
    scene.add(pad);

    const borderTrim = new THREE.Mesh(
      new THREE.BoxGeometry(20.4, 0.45, 9.0),
      new THREE.MeshStandardMaterial({
        map: getStoneMasonryTexture(),
        color: 0x8d877a,
        roughness: 0.85,
      })
    );
    borderTrim.position.y = -0.35;
    scene.add(borderTrim);

    // Subtle extended dark ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: 0x111a15, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.58;
    scene.add(ground);

    const stageGroup = new THREE.Group();
    stageGroupRef.current = stageGroup;
    scene.add(stageGroup);

    // Pointer orbit & wheel zoom
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      camStateRef.current.desiredYaw -= dx * 0.008;
      camStateRef.current.desiredPitch = THREE.MathUtils.clamp(
        camStateRef.current.desiredPitch + dy * 0.006,
        0.08,
        1.25
      );
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camStateRef.current.desiredDist = THREE.MathUtils.clamp(
        camStateRef.current.desiredDist + e.deltaY * 0.015,
        7,
        32
      );
    };
    const onResize = () => {
      const nw = container.clientWidth || 1280;
      const nh = container.clientHeight || 720;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let animId = 0;

    const tick = () => {
      animId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      const cs = camStateRef.current;

      if (cs.autoRotate && !dragging) {
        cs.desiredYaw += dt * 0.38;
      }

      cs.yaw = THREE.MathUtils.lerp(cs.yaw, cs.desiredYaw, 0.14);
      cs.pitch = THREE.MathUtils.lerp(cs.pitch, cs.desiredPitch, 0.14);
      cs.dist = THREE.MathUtils.lerp(cs.dist, cs.desiredDist, 0.14);
      cs.targetY = THREE.MathUtils.lerp(cs.targetY, cs.desiredTargetY, 0.14);

      const cx = Math.sin(cs.yaw) * Math.cos(cs.pitch) * cs.dist;
      const cy = cs.targetY + Math.sin(cs.pitch) * cs.dist;
      const cz = Math.cos(cs.yaw) * Math.cos(cs.pitch) * cs.dist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(0, cs.targetY, 0);

      for (let i = 0; i < towersRef.current.length; i++) {
        const g = towersRef.current[i];
        const turret = g.getObjectByName("turretPart");
        if (turret) {
          turret.rotation.y = Math.sin(t * 0.9 + i * 0.7) * 0.55 - Math.PI / 3;
        }
        const spin = g.getObjectByName("spinPart");
        if (spin) {
          spin.rotation.y = t * 1.35;
        }
        const orbit = g.getObjectByName("orbitPart");
        if (orbit) {
          orbit.rotation.y = -t * 1.5;
        }
        const flag = g.getObjectByName("flagPart");
        if (flag) {
          flag.rotation.y = Math.sin(t * 3.4 + i * 0.9) * 0.22;
        }
      }

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      dom.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      if (dom.parentElement === container) container.removeChild(dom);
    };
  }, []);

  // Populate pedestals and tower tiers whenever family or teamColor changes
  useEffect(() => {
    const stage = stageGroupRef.current;
    if (!stage) return;

    while (stage.children.length > 0) {
      stage.remove(stage.children[0]);
    }
    towersRef.current = [];

    const count = family.ids.length;
    const spacing = 4.0;
    const startX = -((count - 1) * spacing) / 2;

    const stoneMat = new THREE.MeshStandardMaterial({
      map: getStoneMasonryTexture(),
      color: 0xaab0ba,
      roughness: 0.78,
      metalness: 0.12,
    });
    const goldRimMat = new THREE.MeshStandardMaterial({
      map: getGoldMetalTexture(),
      color: 0xf2cd6a,
      metalness: 0.82,
      roughness: 0.24,
    });

    family.ids.forEach((defId, idx) => {
      const def = getTowerDef(defId);
      const x = startX + idx * spacing;

      // Circular sculpted pedestal disc flush at y=0
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.58, 0.26, 20), stoneMat);
      disc.position.set(x, 0.13, 0);
      disc.receiveShadow = true;
      disc.castShadow = true;
      stage.add(disc);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.44, 0.05, 8, 32), goldRimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(x, 0.26, 0);
      stage.add(rim);

      const mesh = createTowerMesh(
        (def?.archetype ?? "archer") as TowerArchetype,
        def?.tier ?? idx + 1,
        teamColor,
        defId
      );
      mesh.position.set(x, 0.26, 0);
      stage.add(mesh);
      towersRef.current.push(mesh);
    });
  }, [family, teamColor]);

  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh", overflow: "hidden", background: "#111a15" }}>
      <div ref={hostRef} style={{ position: "absolute", inset: 0, cursor: "grab" }} />

      {/* Top War3 Showcase Header */}
      <div
        className="war3-panel"
        style={{
          position: "fixed",
          top: 12,
          left: 16,
          right: 16,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "8px 16px",
          zIndex: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 16,
              fontWeight: 800,
              color: "#f7da88",
              letterSpacing: "0.05em",
            }}
          >
            3D 模型檢視 · #{family.number} {family.name}
          </span>

          <div style={{ display: "flex", gap: 6 }}>
            {CUSTOM_TOWER_FAMILIES.map((f) => (
              <button
                key={f.id}
                className={`war3-btn ${f.id === family.id ? "active" : ""}`}
                onClick={() => setFamily(f)}
              >
                #{f.number} {f.name}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            className={`war3-btn ${preset === "hero" ? "active" : ""}`}
            onClick={() => setPreset("hero")}
          >
            3/4 特寫
          </button>
          <button
            className={`war3-btn ${preset === "rts" ? "active" : ""}`}
            onClick={() => setPreset("rts")}
          >
            RTS 52° 實戰視角
          </button>
          <button
            className={`war3-btn ${preset === "side" ? "active" : ""}`}
            onClick={() => setPreset("side")}
          >
            側面輪廓
          </button>
          <button
            className={`war3-btn ${autoRotate ? "active" : ""}`}
            onClick={() => setAutoRotate((r) => !r)}
          >
            {autoRotate ? "停止旋轉" : "自動旋轉"}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: 5, paddingLeft: 6, borderLeft: "1px solid rgba(200,155,68,0.35)" }}>
            {TEAM_COLORS.map((tc) => (
              <button
                key={tc.hex}
                title={`隊伍色：${tc.name}`}
                onClick={() => setTeamColor(tc.hex)}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  background: tc.hex,
                  border: teamColor === tc.hex ? "2px solid #fef08a" : "1px solid #090b0f",
                  boxShadow: teamColor === tc.hex ? "0 0 8px rgba(254,240,138,0.75)" : "none",
                  cursor: "pointer",
                  padding: 0,
                }}
              />
            ))}
          </div>

          <a href="./" className="war3-btn primary" style={{ textDecoration: "none" }}>
            返回遊戲
          </a>
        </div>
      </div>

      {/* Bottom Tier Stat Cards */}
      <div
        style={{
          position: "fixed",
          bottom: 16,
          left: "50%",
          transform: "translateX(-50%)",
          display: "grid",
          gridTemplateColumns: `repeat(${family.ids.length}, minmax(185px, 220px))`,
          gap: 12,
          zIndex: 20,
          maxWidth: "96vw",
        }}
      >
        {family.ids.map((id, idx) => {
          const def = getTowerDef(id);
          if (!def) return null;
          return (
            <div
              key={id}
              className="war3-panel"
              style={{ padding: "8px 12px", textAlign: "center", fontSize: 12 }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 4 }}>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    color: "#090b0f",
                    background: idx === 3 ? "#facc15" : idx === 2 ? "#38bdf8" : "#d4a446",
                    padding: "1px 5px",
                  }}
                >
                  T{idx + 1}
                </span>
                <strong style={{ color: "#f7da88", fontSize: 13 }}>{def.name}</strong>
              </div>
              <div style={{ color: "#b8ae95", fontSize: 11, display: "flex", justifyContent: "space-around" }}>
                <span>造價 <strong style={{ color: "#ffd447" }}>{def.goldCost}g</strong></span>
                <span>攻 <strong style={{ color: "#f5f0e1" }}>{def.damage.toLocaleString()}</strong></span>
              </div>
              <div style={{ color: "#b8ae95", fontSize: 11, display: "flex", justifyContent: "space-around", marginTop: 2 }}>
                <span>速 <strong style={{ color: "#93c5fd" }}>{def.cooldown}s</strong></span>
                <span>距 <strong style={{ color: "#6ee7b7" }}>{def.range}</strong></span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
