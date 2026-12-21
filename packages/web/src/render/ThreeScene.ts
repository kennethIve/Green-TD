import * as THREE from "three";
import {
  getTowerDef,
  isFootprintBuildable,
  TOWER_FOOTPRINT,
  tileFootprintToWorld,
  worldToTile,
  type GameState,
  type SimEvent,
  type TowerArchetype,
} from "@green-td/engine";
import { threeToWar3X, threeToWar3Y, war3DistToThree, war3ToThreeX, war3ToThreeZ } from "./coords";
import {
  createBuilderMesh,
  createCreepMesh,
  createProjectileMesh,
  createTowerGhostMesh,
  createTowerMesh,
  getRuneRingTexture,
} from "./MeshFactory";
import { buildTerrainGroup } from "./TerrainBuilder";

export interface SelectionState {
  builderSelected: boolean;
  towerIds: number[];
  creepId: number | null;
}

export interface OverlayHpItem {
  id: number;
  x: number;
  y: number;
  pct: number;
  isBoss: boolean;
}

export interface FloatTextItem {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

export interface SceneCallbacks {
  onSelect: (sel: SelectionState) => void;
  onPlaceTower: (defId: string, gx: number, gy: number) => void;
  onMoveBuilder: (wx: number, wy: number) => void;
  onBlinkBuilder: (wx: number, wy: number) => void;
  onFocusCreep: (creepId: number) => void;
  onCancelBuild: () => void;
  onOverlayUpdate: (
    hps: OverlayHpItem[],
    floats: FloatTextItem[],
    marquee: { x: number; y: number; w: number; h: number } | null
  ) => void;
}

interface ActiveFloat {
  id: number;
  wx: number;
  wy: number;
  text: string;
  color: string;
  born: number;
}

interface VfxParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface VfxRing {
  mesh: THREE.Mesh;
  startScale: number;
  endScale: number;
  riseSpeed: number;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 180;

export class ThreeScene {
  private container: HTMLElement;
  private cb: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private terrainGroup: THREE.Group;

  // Dynamic entity pools
  private builderMeshes = new Map<number, THREE.Group>();
  private towerMeshes = new Map<number, { mesh: THREE.Group; defId: string; lastAttackTick: number; recoil: number }>();
  private creepMeshes = new Map<number, { mesh: THREE.Group; tx: number; tz: number }>();
  private projMeshes = new Map<number, THREE.Mesh>();
  private lightningLines = new Map<number, THREE.Line>();
  private splashMeshes = new Map<number, THREE.Mesh>();

  // Ambient & ephemeral VFX
  private fireflies: THREE.Points;
  private fireflyBaseY: Float32Array;
  private particles: VfxParticle[] = [];
  private vfxRings: VfxRing[] = [];
  private particleGeo = new THREE.OctahedronGeometry(0.14, 0);
  private portalVortices: THREE.Object3D[] = [];
  private centerRingA: THREE.Object3D | null = null;
  private centerRingB: THREE.Object3D | null = null;
  private centerCrystal: THREE.Object3D | null = null;

  // Build ghost + range ring + hologram tower
  private ghostGroup: THREE.Group;
  private ghostPadMat: THREE.MeshBasicMaterial;
  private ghostRangeFill: THREE.Mesh;
  private ghostRangeRing: THREE.Mesh;
  private ghostTowerMesh: THREE.Group | null = null;
  private ghostDefId: string | null = null;
  private ghostTile: { gx: number; gy: number; legal: boolean } | null = null;

  // Selected single tower range indicator
  private selectedRangeRing: THREE.Group;
  private selectedRangeMesh: THREE.Mesh;
  private selectedRangeFill: THREE.Mesh;

  // Camera state (War3 pitch ~52 deg + optional scenic lobby orbit)
  private lobbyMode = true;
  private camTarget = new THREE.Vector3(-29, 0, -29);
  private camDesired = new THREE.Vector3(-29, 0, -29);
  private camDist = 30;
  private camDesiredDist = 30;
  private keysDown = new Set<string>();
  private pointerScreen = { x: -1, y: -1 };
  private isMiddleDragging = false;
  private lastDrag = { x: 0, y: 0 };
  private marqueeStart: { x: number; y: number } | null = null;
  private marqueeCur: { x: number; y: number } | null = null;
  private showAllHp = false;
  private blinkMode = false;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Synced state ref
  private latestState: GameState | null = null;
  private localSlot = 0;
  private selection: SelectionState = { builderSelected: true, towerIds: [], creepId: null };
  private floats: ActiveFloat[] = [];
  private nextFloatId = 1;
  private animId = 0;
  private clock = new THREE.Clock();
  private lastOverlayTime = 0;

  private splashGeo = new THREE.RingGeometry(0.84, 1.0, 32);
  private pingGeo = new THREE.RingGeometry(0.75, 1.0, 28);

  constructor(container: HTMLElement, cb: SceneCallbacks) {
    this.container = container;
    this.cb = cb;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f1712);
    this.scene.fog = new THREE.FogExp2(0x111a14, 0.0045);

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.5, 240);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // Three-point warm sunlit Warcraft III valley lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x263822, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffecc2, 1.75);
    sun.position.set(38, 66, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.camera.left = -56;
    sun.shadow.camera.right = 56;
    sun.shadow.camera.top = 56;
    sun.shadow.camera.bottom = -56;
    sun.shadow.camera.near = 12;
    sun.shadow.camera.far = 160;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.45);
    rim.position.set(-42, 28, -36);
    this.scene.add(rim);

    // Terrain & cached animated landmarks
    this.terrainGroup = buildTerrainGroup();
    this.scene.add(this.terrainGroup);
    this.centerCrystal = this.terrainGroup.getObjectByName("centerCrystal") ?? null;
    this.centerRingA = this.terrainGroup.getObjectByName("centerRingA") ?? null;
    this.centerRingB = this.terrainGroup.getObjectByName("centerRingB") ?? null;
    this.terrainGroup.traverse((obj) => {
      if (obj.name === "portalVortex") this.portalVortices.push(obj);
    });

    // Subtle floating emerald-gold valley fireflies
    const flyCount = 90;
    const flyPos = new Float32Array(flyCount * 3);
    const flyCol = new Float32Array(flyCount * 3);
    this.fireflyBaseY = new Float32Array(flyCount);
    const cEmerald = new THREE.Color(0x6ee7b7);
    const cGold = new THREE.Color(0xfde68a);
    for (let i = 0; i < flyCount; i++) {
      flyPos[i * 3] = (Math.random() - 0.5) * 84;
      const by = 1.6 + Math.random() * 5.2;
      this.fireflyBaseY[i] = by;
      flyPos[i * 3 + 1] = by;
      flyPos[i * 3 + 2] = (Math.random() - 0.5) * 84;
      const col = i % 3 === 0 ? cGold : cEmerald;
      flyCol[i * 3] = col.r;
      flyCol[i * 3 + 1] = col.g;
      flyCol[i * 3 + 2] = col.b;
    }
    const flyGeo = new THREE.BufferGeometry();
    flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
    flyGeo.setAttribute("color", new THREE.BufferAttribute(flyCol, 3));
    const flyMat = new THREE.PointsMaterial({
      size: 0.34,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireflies = new THREE.Points(flyGeo, flyMat);
    this.scene.add(this.fireflies);

    // Build placement ghost (corner-bracket pad + hologram tower + range ring/fill)
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.visible = false;
    this.ghostPadMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ghostPad = new THREE.Mesh(new THREE.PlaneGeometry(TOWER_FOOTPRINT, TOWER_FOOTPRINT), this.ghostPadMat);
    ghostPad.rotation.x = -Math.PI / 2;
    ghostPad.position.y = 0.08;
    this.ghostGroup.add(ghostPad);

    // 4 crisp corner brackets framing the 2x2 footprint
    const brkGeo = new THREE.BoxGeometry(0.42, 0.06, 0.08);
    const brkZGeo = new THREE.BoxGeometry(0.08, 0.06, 0.42);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = new THREE.Mesh(brkGeo, this.ghostPadMat);
        bx.position.set(sx * 0.82, 0.11, sz * 0.99);
        const bz = new THREE.Mesh(brkZGeo, this.ghostPadMat);
        bz.position.set(sx * 0.99, 0.11, sz * 0.82);
        this.ghostGroup.add(bx, bz);
      }
    }

    this.ghostRangeFill = new THREE.Mesh(
      new THREE.CircleGeometry(1, 56),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ghostRangeFill.rotation.x = -Math.PI / 2;
    this.ghostRangeFill.position.y = 0.07;
    this.ghostGroup.add(this.ghostRangeFill);

    this.ghostRangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.975, 1.0, 56),
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ghostRangeRing.rotation.x = -Math.PI / 2;
    this.ghostRangeRing.position.y = 0.1;
    this.ghostGroup.add(this.ghostRangeRing);
    this.scene.add(this.ghostGroup);

    // Selected tower range indicator
    this.selectedRangeRing = new THREE.Group();
    this.selectedRangeRing.visible = false;
    this.selectedRangeFill = new THREE.Mesh(
      new THREE.CircleGeometry(1, 56),
      new THREE.MeshBasicMaterial({
        color: 0x35ff4f,
        transparent: true,
        opacity: 0.06,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.selectedRangeFill.rotation.x = -Math.PI / 2;
    this.selectedRangeFill.position.y = 0.06;
    this.selectedRangeMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.98, 1.0, 56),
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.selectedRangeMesh.rotation.x = -Math.PI / 2;
    this.selectedRangeMesh.position.y = 0.08;
    this.selectedRangeRing.add(this.selectedRangeFill, this.selectedRangeMesh);
    this.scene.add(this.selectedRangeRing);

    this.bindEvents();
    this.updateCameraTransform();
    this.loop();
  }

  public setLocalSlot(slot: number): void {
    this.localSlot = slot;
  }

  public setLobbyMode(active: boolean): void {
    this.lobbyMode = active;
  }

  public setBuildGhost(defId: string | null): void {
    this.ghostDefId = defId;
    this.ghostGroup.visible = defId !== null;
    this.renderer.domElement.classList.toggle("build-cursor", defId !== null || this.blinkMode);

    if (this.ghostTowerMesh) {
      this.ghostGroup.remove(this.ghostTowerMesh);
      const hm = this.ghostTowerMesh.userData.holoMat as THREE.Material | undefined;
      hm?.dispose();
      this.ghostTowerMesh = null;
    }

    if (defId) {
      const def = getTowerDef(defId);
      if (def) {
        const r = war3DistToThree(def.range);
        this.ghostRangeRing.scale.set(r, r, 1);
        this.ghostRangeFill.scale.set(r, r, 1);
        this.ghostTowerMesh = createTowerGhostMesh(def.archetype as TowerArchetype, def.tier, defId);
        this.ghostGroup.add(this.ghostTowerMesh);
      }
      this.updateGhostFromPointer();
    }
  }

  public setBlinkMode(active: boolean): void {
    this.blinkMode = active;
    this.renderer.domElement.classList.toggle("build-cursor", active || this.ghostDefId !== null);
  }

  public setSelection(sel: SelectionState): void {
    this.selection = sel;
    this.updateSelectedRangeRing();
  }

  public setShowAllHp(show: boolean): void {
    this.showAllHp = show;
  }

  public focusWorld(wx: number, wy: number): void {
    this.camDesired.set(
      THREE.MathUtils.clamp(war3ToThreeX(wx), -44, 44),
      0,
      THREE.MathUtils.clamp(war3ToThreeZ(wy), -44, 44)
    );
  }

  public focusBuilder(): void {
    const b = this.latestState?.builders.find((u) => u.ownerSlot === this.localSlot);
    if (b) this.focusWorld(b.x, b.y);
  }

  public syncState(state: GameState, events: SimEvent[]): void {
    this.latestState = state;
    const now = performance.now();
    for (const ev of events) {
      if (ev.type === "FLOAT_TEXT") {
        this.floats.push({
          id: this.nextFloatId++,
          wx: ev.x,
          wy: ev.y,
          text: ev.text,
          color: ev.color,
          born: now,
        });
      } else if (ev.type === "TOWER_BUILT" || ev.type === "TOWER_UPGRADED") {
        const t = state.towers.find((u) => u.id === ev.towerId);
        if (t) {
          const x = war3ToThreeX(t.x);
          const z = war3ToThreeZ(t.y);
          const col = ev.type === "TOWER_UPGRADED" ? 0xfacc15 : 0x34d399;
          this.spawnRuneRing(x, z, col, 0.7, 2.8, 0.65, 2.1);
          this.spawnBurst(x, 0.8, z, col, ev.type === "TOWER_UPGRADED" ? 14 : 9, 3.2);
        }
      } else if (ev.type === "TOWER_SOLD") {
        const entry = this.towerMeshes.get(ev.towerId);
        if (entry) {
          this.spawnBurst(entry.mesh.position.x, 1.0, entry.mesh.position.z, 0xfacc15, 12, 3.0);
        }
      } else if (ev.type === "CREEP_KILLED") {
        const x = war3ToThreeX(ev.x);
        const z = war3ToThreeZ(ev.y);
        const cHex = new THREE.Color(ev.color || "#facc15").getHex();
        this.spawnBurst(x, ev.isBoss ? 1.4 : 0.75, z, ev.isBoss ? 0xfacc15 : cHex, ev.isBoss ? 24 : 5, ev.isBoss ? 5.6 : 2.6);
        if (ev.isBoss) {
          this.spawnRuneRing(x, z, 0xef4444, 1.0, 5.2, 0.85, 0.4);
        }
      }
    }
    this.reconcileEntities(state);
    this.updateSelectedRangeRing();
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count: number, speed: number): void {
    const allowed = Math.min(count, MAX_PARTICLES - this.particles.length);
    for (let i = 0; i < allowed; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.7) * speed;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * sp,
        vy: 1.8 + Math.random() * speed * 0.8,
        vz: Math.sin(a) * sp,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.28,
      });
    }
  }

  private spawnRuneRing(
    x: number,
    z: number,
    color: number,
    startScale: number,
    endScale: number,
    maxLife: number,
    riseSpeed: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      map: getRuneRingTexture("#" + color.toString(16).padStart(6, "0")),
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.14, z);
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.vfxRings.push({ mesh, startScale, endScale, riseSpeed, life: 0, maxLife });
  }

  private spawnMovePing(x: number, z: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x35ff4f,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.pingGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.12, z);
    this.scene.add(mesh);
    this.vfxRings.push({ mesh, startScale: 1.15, endScale: 0.15, riseSpeed: 0, life: 0, maxLife: 0.45 });
  }

  private updateSelectedRangeRing(): void {
    if (!this.latestState || this.selection.towerIds.length !== 1) {
      this.selectedRangeRing.visible = false;
      return;
    }
    const t = this.latestState.towers.find((u) => u.id === this.selection.towerIds[0]);
    const def = t ? getTowerDef(t.defId) : undefined;
    if (!t || !def) {
      this.selectedRangeRing.visible = false;
      return;
    }
    const r = war3DistToThree(def.range);
    this.selectedRangeRing.position.set(war3ToThreeX(t.x), 0, war3ToThreeZ(t.y));
    this.selectedRangeMesh.scale.set(r, r, 1);
    this.selectedRangeFill.scale.set(r, r, 1);
    this.selectedRangeRing.visible = true;
  }

  public getCameraFrustumWorld(): Array<{ x: number; y: number }> {
    const corners = [
      new THREE.Vector2(-1, -1),
      new THREE.Vector2(1, -1),
      new THREE.Vector2(1, 1),
      new THREE.Vector2(-1, 1),
    ];
    const out: Array<{ x: number; y: number }> = [];
    const hit = new THREE.Vector3();
    for (const c of corners) {
      this.raycaster.setFromCamera(c, this.camera);
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
        out.push({ x: threeToWar3X(hit.x), y: threeToWar3Y(hit.z) });
      }
    }
    return out;
  }

  private reconcileEntities(state: GameState): void {
    // 1. Builders
    const seenBuilders = new Set<number>();
    for (const b of state.builders) {
      seenBuilders.add(b.id);
      let mesh = this.builderMeshes.get(b.id);
      if (!mesh) {
        const p = state.players.find((pl) => pl.slot === b.ownerSlot);
        mesh = createBuilderMesh(p?.color ?? "#ff2929");
        mesh.position.set(war3ToThreeX(b.x), 0, war3ToThreeZ(b.y));
        this.scene.add(mesh);
        this.builderMeshes.set(b.id, mesh);
      }
      const selRing = mesh.getObjectByName("selRing");
      if (selRing) selRing.visible = this.selection.builderSelected && b.ownerSlot === this.localSlot;
    }
    for (const [id, mesh] of this.builderMeshes) {
      if (!seenBuilders.has(id)) {
        this.scene.remove(mesh);
        this.builderMeshes.delete(id);
      }
    }

    // 2. Towers
    const seenTowers = new Set<number>();
    for (const t of state.towers) {
      seenTowers.add(t.id);
      let entry = this.towerMeshes.get(t.id);
      if (!entry || entry.defId !== t.defId) {
        if (entry) this.scene.remove(entry.mesh);
        const def = getTowerDef(t.defId);
        const p = state.players.find((pl) => pl.slot === t.ownerSlot);
        const mesh = createTowerMesh(
          (def?.archetype ?? "archer") as TowerArchetype,
          def?.tier ?? 1,
          p?.color ?? "#ff2929",
          t.defId
        );
        mesh.position.set(war3ToThreeX(t.x), 0, war3ToThreeZ(t.y));
        mesh.userData.towerId = t.id;
        this.scene.add(mesh);
        entry = { mesh, defId: t.defId, lastAttackTick: t.lastAttackTick, recoil: 0 };
        this.towerMeshes.set(t.id, entry);
      } else if (t.lastAttackTick !== entry.lastAttackTick && t.lastAttackTick > 0) {
        entry.lastAttackTick = t.lastAttackTick;
        entry.recoil = 1.0;
      }
      const selRing = entry.mesh.getObjectByName("selRing");
      if (selRing) selRing.visible = this.selection.towerIds.includes(t.id);
      const turret = entry.mesh.getObjectByName("turretPart");
      if (turret) turret.rotation.y = t.facing;
    }
    for (const [id, entry] of this.towerMeshes) {
      if (!seenTowers.has(id)) {
        this.scene.remove(entry.mesh);
        this.towerMeshes.delete(id);
      }
    }

    // 3. Creeps
    const seenCreeps = new Set<number>();
    for (const c of state.creeps) {
      seenCreeps.add(c.id);
      let entry = this.creepMeshes.get(c.id);
      const tx = war3ToThreeX(c.x);
      const tz = war3ToThreeZ(c.y);
      if (!entry) {
        const tint = c.isBoss
          ? 0xdc2626
          : c.isFlying
            ? 0x38bdf8
            : 0x7c5a32 + ((c.waveNumber * 2971) % 0x3f3f3f);
        const mesh = createCreepMesh(c.isBoss, c.isFlying, c.waveNumber, tint);
        mesh.position.set(tx, 0, tz);
        this.scene.add(mesh);
        entry = { mesh, tx, tz };
        this.creepMeshes.set(c.id, entry);
      }
      entry.tx = tx;
      entry.tz = tz;
      entry.mesh.rotation.y = c.facing - Math.PI / 2;

      // Update debuff status ring
      const statusGlow = entry.mesh.getObjectByName("statusGlow") as THREE.Mesh | undefined;
      if (statusGlow) {
        const slowed = c.slowPct > 0 || c.auraSlowPct > 0;
        const burning = c.burnTimer > 0;
        const armorBroken = c.armorPenalty > 0 || c.auraArmorPenalty < 0;
        if (burning || slowed || armorBroken) {
          statusGlow.visible = true;
          const mat = statusGlow.material as THREE.MeshBasicMaterial;
          mat.color.setHex(burning ? 0xf97316 : slowed ? 0x38bdf8 : 0xc084fc);
        } else {
          statusGlow.visible = false;
        }
      }
    }
    for (const [id, entry] of this.creepMeshes) {
      if (!seenCreeps.has(id)) {
        this.scene.remove(entry.mesh);
        this.creepMeshes.delete(id);
      }
    }

    // 4. Projectiles (oriented along travel direction)
    const seenProj = new Set<number>();
    for (const p of state.projectiles) {
      seenProj.add(p.id);
      let mesh = this.projMeshes.get(p.id);
      if (!mesh) {
        mesh = createProjectileMesh(p.archetype, p.isCrit);
        this.scene.add(mesh);
        this.projMeshes.set(p.id, mesh);
      }
      const px = war3ToThreeX(p.x);
      const pz = war3ToThreeZ(p.y);
      const tx = war3ToThreeX(p.targetX);
      const tz = war3ToThreeZ(p.targetY);
      mesh.position.set(px, 1.45, pz);
      mesh.rotation.y = Math.atan2(tx - px, tz - pz);
    }
    for (const [id, mesh] of this.projMeshes) {
      if (!seenProj.has(id)) {
        this.scene.remove(mesh);
        this.projMeshes.delete(id);
      }
    }

    // 5. Jagged procedural chain lightning arcs
    const seenArcs = new Set<number>();
    for (const arc of state.lightningArcs) {
      seenArcs.add(arc.id);
      let line = this.lightningLines.get(arc.id);
      if (!line) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < arc.points.length - 1; i++) {
          const a = new THREE.Vector3(war3ToThreeX(arc.points[i].x), 1.5, war3ToThreeZ(arc.points[i].y));
          const b = new THREE.Vector3(war3ToThreeX(arc.points[i + 1].x), 1.4, war3ToThreeZ(arc.points[i + 1].y));
          pts.push(a);
          const segs = 4;
          for (let s = 1; s < segs; s++) {
            const frac = s / segs;
            const mid = new THREE.Vector3().lerpVectors(a, b, frac);
            const seed = arc.id * 31 + i * 17 + s * 7;
            mid.x += Math.sin(seed * 12.9) * 0.45;
            mid.y += Math.cos(seed * 7.3) * 0.32;
            mid.z += Math.sin(seed * 19.1) * 0.45;
            pts.push(mid);
          }
          if (i === arc.points.length - 2) pts.push(b);
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: arc.color,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
        });
        line = new THREE.Line(geo, mat);
        this.scene.add(line);
        this.lightningLines.set(arc.id, line);
      }
      (line.material as THREE.LineBasicMaterial).opacity = Math.max(0, arc.ttl / arc.maxTtl);
    }
    for (const [id, line] of this.lightningLines) {
      if (!seenArcs.has(id)) {
        this.scene.remove(line);
        line.geometry.dispose();
        (line.material as THREE.Material).dispose();
        this.lightningLines.delete(id);
      }
    }

    // 6. Splash rings
    const seenRings = new Set<number>();
    for (const ring of state.splashRings) {
      seenRings.add(ring.id);
      let mesh = this.splashMeshes.get(ring.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          this.splashGeo,
          new THREE.MeshBasicMaterial({
            color: ring.color,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(war3ToThreeX(ring.x), 0.16, war3ToThreeZ(ring.y));
        this.scene.add(mesh);
        this.splashMeshes.set(ring.id, mesh);
      }
      const prog = 1 - ring.ttl / ring.maxTtl;
      const r = Math.max(0.2, war3DistToThree(ring.radius) * (0.25 + prog * 0.75));
      mesh.scale.set(r, r, 1);
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog) * 0.82);
    }
    for (const [id, mesh] of this.splashMeshes) {
      if (!seenRings.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.splashMeshes.delete(id);
      }
    }
  }

  private getPointerWorld(): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (this.pointerScreen.x < 0) return null;
    const ndc = new THREE.Vector2(
      ((this.pointerScreen.x - rect.left) / rect.width) * 2 - 1,
      -((this.pointerScreen.y - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, hit) ? hit : null;
  }

  private updateGhostFromPointer(): void {
    if (!this.ghostDefId || !this.latestState) return;
    const hit = this.getPointerWorld();
    if (!hit) return;
    const wx = threeToWar3X(hit.x);
    const wy = threeToWar3Y(hit.z);
    const { gx, gy } = worldToTile(wx, wy);
    const anchorX = Math.max(1, Math.min(93, gx - 1));
    const anchorY = Math.max(1, Math.min(93, gy - 1));
    const occupied = new Set(this.latestState.occupiedTiles);
    const legal = isFootprintBuildable(anchorX, anchorY, occupied);
    const center = tileFootprintToWorld(anchorX, anchorY);

    this.ghostGroup.position.set(war3ToThreeX(center.x), 0, war3ToThreeZ(center.y));
    const hex = legal ? 0x22c55e : 0xef4444;
    this.ghostPadMat.color.setHex(hex);
    if (this.ghostTowerMesh) {
      const hm = this.ghostTowerMesh.userData.holoMat as THREE.MeshBasicMaterial | undefined;
      hm?.color.setHex(legal ? 0x35ff4f : 0xf87171);
    }
    this.ghostTile = { gx: anchorX, gy: anchorY, legal };
  }

  private updateCameraTransform(): void {
    const pitch = THREE.MathUtils.degToRad(52);
    const y = Math.sin(pitch) * this.camDist;
    const z = Math.cos(pitch) * this.camDist;
    this.camera.position.set(this.camTarget.x, y, this.camTarget.z + z);
    this.camera.lookAt(this.camTarget);
  }

  private loop = (): void => {
    this.animId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;

    if (this.lobbyMode) {
      // Gentle scenic orbit around the Arcane Sanctuary behind the start modal
      const angle = t * 0.14;
      const radius = 34;
      this.camera.position.set(Math.cos(angle) * radius, 25, Math.sin(angle) * radius);
      this.camera.lookAt(0, 1.2, 0);
    } else {
      // Keyboard camera pan (Arrow keys keep Q/W/E/R/A/S/D/F free for War3 command card)
      const panSpeed = this.camDist * 0.95 * dt;
      if (this.keysDown.has("ArrowUp")) this.camDesired.z -= panSpeed;
      if (this.keysDown.has("ArrowDown")) this.camDesired.z += panSpeed;
      if (this.keysDown.has("ArrowLeft")) this.camDesired.x -= panSpeed;
      if (this.keysDown.has("ArrowRight")) this.camDesired.x += panSpeed;
      this.camDesired.x = THREE.MathUtils.clamp(this.camDesired.x, -44, 44);
      this.camDesired.z = THREE.MathUtils.clamp(this.camDesired.z, -44, 44);

      this.camTarget.lerp(this.camDesired, 0.18);
      this.camDist = THREE.MathUtils.lerp(this.camDist, this.camDesiredDist, 0.18);
      this.updateCameraTransform();
    }

    // Animate central Arcane Sanctuary
    if (this.centerCrystal) {
      this.centerCrystal.rotation.y = t * 0.72;
      this.centerCrystal.position.y = 2.65 + Math.sin(t * 2.1) * 0.2;
    }
    if (this.centerRingA) {
      this.centerRingA.rotation.y = t * 0.45;
      this.centerRingA.rotation.x = Math.sin(t * 0.35) * 0.28;
    }
    if (this.centerRingB) {
      this.centerRingB.rotation.z = -t * 0.58;
      this.centerRingB.rotation.y = -t * 0.32;
    }

    // Spin portal vortices
    for (let i = 0; i < this.portalVortices.length; i++) {
      this.portalVortices[i].rotation.z = t * (0.9 + (i % 2) * 0.15);
    }

    // Drift fireflies gently
    const posAttr = this.fireflies.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < this.fireflyBaseY.length; i++) {
      posAttr.setY(i, this.fireflyBaseY[i] + Math.sin(t * 1.15 + i * 0.9) * 0.55);
    }
    posAttr.needsUpdate = true;

    // Interpolate builders smoothly
    if (this.latestState) {
      for (const b of this.latestState.builders) {
        const mesh = this.builderMeshes.get(b.id);
        if (!mesh) continue;
        mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, war3ToThreeX(b.x), 0.35);
        mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, war3ToThreeZ(b.y), 0.35);
        mesh.rotation.y = b.facing - Math.PI / 2;
        const spin = mesh.getObjectByName("spinPart");
        if (spin) spin.rotation.z = t * 2.1;
        const orbit = mesh.getObjectByName("orbitPart");
        if (orbit) orbit.rotation.y = t * 1.85;
      }
    }

    // Animate towers (spin parts + attack recoil pulse)
    for (const entry of this.towerMeshes.values()) {
      const spin = entry.mesh.getObjectByName("spinPart");
      if (spin) spin.rotation.y = t * 1.45;
      const orbit = entry.mesh.getObjectByName("orbitPart");
      if (orbit) orbit.rotation.y = -t * 1.65;
      const flag = entry.mesh.getObjectByName("flagPart");
      if (flag) flag.rotation.y = Math.sin(t * 3.6 + entry.mesh.position.x) * 0.22;
      if (entry.recoil > 0) {
        entry.recoil = Math.max(0, entry.recoil - dt * 5.2);
        const tb = entry.mesh.getObjectByName("towerBody");
        if (tb) {
          const bump = Math.sin(entry.recoil * Math.PI) * 0.08;
          tb.position.y = 0.4 + bump * 1.4;
        }
      }
    }

    // Interpolate creeps with walk bob, symmetric flapping & boss ring pulse
    for (const [id, entry] of this.creepMeshes) {
      entry.mesh.position.x = THREE.MathUtils.lerp(entry.mesh.position.x, entry.tx, 0.3);
      entry.mesh.position.z = THREE.MathUtils.lerp(entry.mesh.position.z, entry.tz, 0.3);
      const body = entry.mesh.getObjectByName("body");
      if (body) {
        const wingL = body.getObjectByName("wingL");
        const wingR = body.getObjectByName("wingR");
        if (wingL && wingR) {
          const flap = Math.sin(t * 13 + id) * 0.48;
          wingL.rotation.z = flap;
          wingR.rotation.z = -flap;
        } else {
          body.position.y = Math.abs(Math.sin(t * 9 + id)) * 0.14;
        }
        const spin = body.getObjectByName("spinPart");
        if (spin) spin.rotation.z = t * 1.5;
      }
      const bossRing = entry.mesh.getObjectByName("bossRing");
      if (bossRing) {
        const pulse = 1 + Math.sin(t * 4.5 + id) * 0.08;
        bossRing.scale.set(pulse, 1, pulse);
      }
    }

    // Update ephemeral particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 9.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const frac = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(0.5 + frac * 0.8);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = frac;
    }

    // Update ephemeral rings (build pulse, boss death, move ping)
    for (let i = this.vfxRings.length - 1; i >= 0; i--) {
      const r = this.vfxRings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.vfxRings.splice(i, 1);
        continue;
      }
      const prog = r.life / r.maxLife;
      const s = THREE.MathUtils.lerp(r.startScale, r.endScale, prog);
      r.mesh.scale.setScalar(s);
      r.mesh.position.y += r.riseSpeed * dt;
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.88;
    }

    this.renderer.render(this.scene, this.camera);

    // Throttled HTML overlay update (~20 Hz)
    const now = performance.now();
    if (now - this.lastOverlayTime >= 50) {
      this.lastOverlayTime = now;
      this.emitOverlay(now);
    }
  };

  private emitOverlay(now: number): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const proj = new THREE.Vector3();
    const hps: OverlayHpItem[] = [];

    if (this.latestState && !this.lobbyMode) {
      for (const c of this.latestState.creeps) {
        if (!c.isBoss && !this.showAllHp && c.hp >= c.maxHp) continue;
        const entry = this.creepMeshes.get(c.id);
        if (!entry) continue;
        proj.set(entry.mesh.position.x, c.isBoss ? 3.15 : c.isFlying ? 3.0 : 1.55, entry.mesh.position.z);
        proj.project(this.camera);
        if (proj.z < 1 && proj.x >= -1.05 && proj.x <= 1.05 && proj.y >= -1.05 && proj.y <= 1.05) {
          hps.push({
            id: c.id,
            x: (proj.x * 0.5 + 0.5) * w,
            y: (-proj.y * 0.5 + 0.5) * h,
            pct: Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100)),
            isBoss: c.isBoss,
          });
        }
      }
    }

    this.floats = this.floats.filter((f) => now - f.born < 1050);
    const floatsOut: FloatTextItem[] = [];
    if (!this.lobbyMode) {
      for (const f of this.floats) {
        proj.set(war3ToThreeX(f.wx), 2.15, war3ToThreeZ(f.wy));
        proj.project(this.camera);
        if (proj.z < 1) {
          floatsOut.push({
            id: f.id,
            x: (proj.x * 0.5 + 0.5) * w,
            y: (-proj.y * 0.5 + 0.5) * h,
            text: f.text,
            color: f.color,
          });
        }
      }
    }

    const marquee =
      this.marqueeStart && this.marqueeCur
        ? {
            x: Math.min(this.marqueeStart.x, this.marqueeCur.x),
            y: Math.min(this.marqueeStart.y, this.marqueeCur.y),
            w: Math.abs(this.marqueeCur.x - this.marqueeStart.x),
            h: Math.abs(this.marqueeCur.y - this.marqueeStart.y),
          }
        : null;

    this.cb.onOverlayUpdate(hps, floatsOut, marquee);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.lobbyMode) return;
    this.pointerScreen = { x: e.clientX, y: e.clientY };

    if (e.button === 1) {
      e.preventDefault();
      this.isMiddleDragging = true;
      this.lastDrag = { x: e.clientX, y: e.clientY };
      return;
    }

    if (e.button === 2) {
      e.preventDefault();
      if (this.ghostDefId || this.blinkMode) {
        this.blinkMode = false;
        this.cb.onCancelBuild();
        return;
      }
      const hit = this.getPointerWorld();
      if (!hit || !this.latestState) return;
      const wx = threeToWar3X(hit.x);
      const wy = threeToWar3Y(hit.z);

      if (this.selection.towerIds.length > 0) {
        const creep = this.findCreepNear(wx, wy, 260);
        if (creep) {
          this.cb.onFocusCreep(creep.id);
          return;
        }
      }
      this.spawnMovePing(hit.x, hit.z);
      this.cb.onMoveBuilder(wx, wy);
      return;
    }

    if (e.button === 0) {
      if (this.blinkMode) {
        const hit = this.getPointerWorld();
        if (hit) {
          this.blinkMode = false;
          this.renderer.domElement.classList.remove("build-cursor");
          this.spawnRuneRing(hit.x, hit.z, 0x67e8f9, 0.4, 2.2, 0.45, 0.5);
          this.cb.onBlinkBuilder(threeToWar3X(hit.x), threeToWar3Y(hit.z));
        }
        return;
      }
      if (this.ghostDefId) {
        this.updateGhostFromPointer();
        if (this.ghostTile && this.ghostTile.legal) {
          this.cb.onPlaceTower(this.ghostDefId, this.ghostTile.gx, this.ghostTile.gy);
        }
        return;
      }
      this.marqueeStart = { x: e.clientX, y: e.clientY };
      this.marqueeCur = { x: e.clientX, y: e.clientY };
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    this.pointerScreen = { x: e.clientX, y: e.clientY };
    if (this.lobbyMode) return;
    if (this.isMiddleDragging) {
      const dx = e.clientX - this.lastDrag.x;
      const dy = e.clientY - this.lastDrag.y;
      this.lastDrag = { x: e.clientX, y: e.clientY };
      const factor = this.camDist * 0.0018;
      this.camDesired.x -= dx * factor;
      this.camDesired.z -= dy * factor;
      return;
    }
    if (this.marqueeStart) {
      this.marqueeCur = { x: e.clientX, y: e.clientY };
    }
    if (this.ghostDefId) {
      this.updateGhostFromPointer();
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.button === 1) {
      this.isMiddleDragging = false;
      return;
    }
    if (e.button === 0 && this.marqueeStart && this.marqueeCur) {
      const dx = Math.abs(this.marqueeCur.x - this.marqueeStart.x);
      const dy = Math.abs(this.marqueeCur.y - this.marqueeStart.y);
      if (dx > 10 || dy > 10) {
        this.selectTowersInBox(
          Math.min(this.marqueeStart.x, this.marqueeCur.x),
          Math.min(this.marqueeStart.y, this.marqueeCur.y),
          Math.max(this.marqueeStart.x, this.marqueeCur.x),
          Math.max(this.marqueeStart.y, this.marqueeCur.y)
        );
      } else {
        this.selectSingleAtPointer();
      }
      this.marqueeStart = null;
      this.marqueeCur = null;
    }
  };

  private selectTowersInBox(x0: number, y0: number, x1: number, y1: number): void {
    if (!this.latestState) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const proj = new THREE.Vector3();
    const ids: number[] = [];
    for (const t of this.latestState.towers) {
      if (t.ownerSlot !== this.localSlot) continue;
      proj.set(war3ToThreeX(t.x), 0.8, war3ToThreeZ(t.y));
      proj.project(this.camera);
      const sx = rect.left + (proj.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-proj.y * 0.5 + 0.5) * rect.height;
      if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) {
        ids.push(t.id);
      }
    }
    if (ids.length > 0) {
      this.cb.onSelect({ builderSelected: false, towerIds: ids.slice(0, 12), creepId: null });
    }
  }

  private selectSingleAtPointer(): void {
    const hit = this.getPointerWorld();
    if (!hit || !this.latestState) return;
    const wx = threeToWar3X(hit.x);
    const wy = threeToWar3Y(hit.z);

    for (const t of this.latestState.towers) {
      if (Math.hypot(t.x - wx, t.y - wy) < 180) {
        this.cb.onSelect({ builderSelected: false, towerIds: [t.id], creepId: null });
        return;
      }
    }
    const b = this.latestState.builders.find((u) => u.ownerSlot === this.localSlot);
    if (b && Math.hypot(b.x - wx, b.y - wy) < 200) {
      this.cb.onSelect({ builderSelected: true, towerIds: [], creepId: null });
      return;
    }
    const c = this.findCreepNear(wx, wy, 200);
    if (c) {
      this.cb.onSelect({ builderSelected: false, towerIds: [], creepId: c.id });
      return;
    }
    this.cb.onSelect({ builderSelected: true, towerIds: [], creepId: null });
  }

  private findCreepNear(wx: number, wy: number, radius: number) {
    if (!this.latestState) return null;
    let best = null;
    let bestD = radius;
    for (const c of this.latestState.creeps) {
      const d = Math.hypot(c.x - wx, c.y - wy);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  private onWheel = (e: WheelEvent): void => {
    if (this.lobbyMode) return;
    e.preventDefault();
    this.camDesiredDist = THREE.MathUtils.clamp(this.camDesiredDist + e.deltaY * 0.03, 18, 68);
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keysDown.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private onContextMenu = (e: MouseEvent): void => e.preventDefault();

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    dom.addEventListener("wheel", this.onWheel, { passive: false });
    dom.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
  }

  public dispose(): void {
    cancelAnimationFrame(this.animId);
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    dom.removeEventListener("wheel", this.onWheel);
    dom.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
