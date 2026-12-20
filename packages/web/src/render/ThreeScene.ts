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
import { createBuilderMesh, createCreepMesh, createTowerMesh, getArchetypeColor } from "./MeshFactory";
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
  onOverlayUpdate: (hps: OverlayHpItem[], floats: FloatTextItem[], marquee: { x: number; y: number; w: number; h: number } | null) => void;
}

interface ActiveFloat {
  id: number;
  wx: number;
  wy: number;
  text: string;
  color: string;
  born: number;
}

export class ThreeScene {
  private container: HTMLElement;
  private cb: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private terrainGroup: THREE.Group;

  // Dynamic entity pools
  private builderMeshes = new Map<number, THREE.Group>();
  private towerMeshes = new Map<number, { mesh: THREE.Group; defId: string }>();
  private creepMeshes = new Map<number, { mesh: THREE.Group; tx: number; tz: number }>();
  private projMeshes = new Map<number, THREE.Mesh>();
  private lightningLines = new Map<number, THREE.Line>();
  private splashMeshes = new Map<number, THREE.Mesh>();

  // Build ghost + range ring
  private ghostGroup: THREE.Group;
  private ghostGrid: THREE.Mesh;
  private rangeRing: THREE.Mesh;
  private ghostDefId: string | null = null;
  private ghostTile: { gx: number; gy: number; legal: boolean } | null = null;

  // Camera state (War3 pitch ~52 deg)
  private camTarget = new THREE.Vector3(-29, 0, -29); // P1 Red spawn corner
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

  // Shared projectile geometry
  private projGeo = new THREE.SphereGeometry(0.18, 8, 8);
  private splashGeo = new THREE.RingGeometry(0.85, 1.0, 28);

  constructor(container: HTMLElement, cb: SceneCallbacks) {
    this.container = container;
    this.cb = cb;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101613);
    this.scene.fog = new THREE.FogExp2(0x121914, 0.0065);

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.5, 220);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Three-point outdoor daylight War3 lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x2d3b26, 0.85);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d0, 1.65);
    sun.position.set(35, 62, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -56;
    sun.shadow.camera.right = 56;
    sun.shadow.camera.top = 56;
    sun.shadow.camera.bottom = -56;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 150;
    this.scene.add(sun);

    this.terrainGroup = buildTerrainGroup();
    this.scene.add(this.terrainGroup);

    // Build placement ghost
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.visible = false;
    this.ghostGrid = new THREE.Mesh(
      new THREE.PlaneGeometry(TOWER_FOOTPRINT, TOWER_FOOTPRINT),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    this.ghostGrid.rotation.x = -Math.PI / 2;
    this.ghostGrid.position.y = 0.08;
    this.ghostGroup.add(this.ghostGrid);

    this.rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.1;
    this.ghostGroup.add(this.rangeRing);
    this.scene.add(this.ghostGroup);

    this.bindEvents();
    this.updateCameraTransform();
    this.loop();
  }

  public setLocalSlot(slot: number): void {
    this.localSlot = slot;
  }

  public setBuildGhost(defId: string | null): void {
    this.ghostDefId = defId;
    this.ghostGroup.visible = defId !== null;
    this.renderer.domElement.classList.toggle("build-cursor", defId !== null || this.blinkMode);
    if (defId) {
      const def = getTowerDef(defId);
      if (def) {
        const r = war3DistToThree(def.range);
        this.rangeRing.scale.set(r, r, 1);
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
      }
    }
    this.reconcileEntities(state);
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
          p?.color ?? "#ff2929"
        );
        mesh.position.set(war3ToThreeX(t.x), 0, war3ToThreeZ(t.y));
        mesh.userData.towerId = t.id;
        this.scene.add(mesh);
        entry = { mesh, defId: t.defId };
        this.towerMeshes.set(t.id, entry);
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
        const tint = c.isBoss ? 0xdc2626 : c.isFlying ? 0x38bdf8 : 0xb45309 + ((c.waveNumber * 1733) % 0x444444);
        const mesh = createCreepMesh(c.isBoss, c.isFlying, tint);
        mesh.position.set(tx, 0, tz);
        this.scene.add(mesh);
        entry = { mesh, tx, tz };
        this.creepMeshes.set(c.id, entry);
      }
      entry.tx = tx;
      entry.tz = tz;
      entry.mesh.rotation.y = c.facing - Math.PI / 2;
    }
    for (const [id, entry] of this.creepMeshes) {
      if (!seenCreeps.has(id)) {
        this.scene.remove(entry.mesh);
        this.creepMeshes.delete(id);
      }
    }

    // 4. Projectiles
    const seenProj = new Set<number>();
    for (const p of state.projectiles) {
      seenProj.add(p.id);
      let mesh = this.projMeshes.get(p.id);
      if (!mesh) {
        const color = getArchetypeColor(p.archetype);
        mesh = new THREE.Mesh(
          this.projGeo,
          new THREE.MeshBasicMaterial({ color })
        );
        this.scene.add(mesh);
        this.projMeshes.set(p.id, mesh);
      }
      mesh.position.set(war3ToThreeX(p.x), 1.35, war3ToThreeZ(p.y));
    }
    for (const [id, mesh] of this.projMeshes) {
      if (!seenProj.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.projMeshes.delete(id);
      }
    }

    // 5. Chain lightning arcs
    const seenArcs = new Set<number>();
    for (const arc of state.lightningArcs) {
      seenArcs.add(arc.id);
      let line = this.lightningLines.get(arc.id);
      if (!line) {
        const pts = arc.points.map((pt) => new THREE.Vector3(war3ToThreeX(pt.x), 1.4, war3ToThreeZ(pt.y)));
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({ color: arc.color, transparent: true, opacity: 0.95 });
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
          new THREE.MeshBasicMaterial({ color: ring.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(war3ToThreeX(ring.x), 0.16, war3ToThreeZ(ring.y));
        this.scene.add(mesh);
        this.splashMeshes.set(ring.id, mesh);
      }
      const prog = 1 - ring.ttl / ring.maxTtl;
      const r = Math.max(0.2, war3DistToThree(ring.radius) * (0.25 + prog * 0.75));
      mesh.scale.set(r, r, 1);
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog) * 0.8);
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
    (this.ghostGrid.material as THREE.MeshBasicMaterial).color.setHex(legal ? 0x22c55e : 0xef4444);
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

    // Keyboard camera pan (Arrow keys — keeps Q/W/E/R/A/S/D/F free for War3 command card!)
    const panSpeed = this.camDist * 0.95 * dt;
    if (this.keysDown.has("ArrowUp")) this.camDesired.z -= panSpeed;
    if (this.keysDown.has("ArrowDown")) this.camDesired.z += panSpeed;
    if (this.keysDown.has("ArrowLeft")) this.camDesired.x -= panSpeed;
    if (this.keysDown.has("ArrowRight")) this.camDesired.x += panSpeed;
    this.camDesired.x = THREE.MathUtils.clamp(this.camDesired.x, -44, 44);
    this.camDesired.z = THREE.MathUtils.clamp(this.camDesired.z, -44, 44);

    // Smooth camera damping
    this.camTarget.lerp(this.camDesired, 0.18);
    this.camDist = THREE.MathUtils.lerp(this.camDist, this.camDesiredDist, 0.18);
    this.updateCameraTransform();

    // Animate center crystal
    const crystal = this.terrainGroup.getObjectByName("centerCrystal");
    if (crystal) {
      crystal.rotation.y = t * 0.8;
      crystal.position.y = 2.4 + Math.sin(t * 2.2) * 0.18;
    }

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
      }
    }

    // Spin tower crystals/halos
    for (const entry of this.towerMeshes.values()) {
      const spin = entry.mesh.getObjectByName("spinPart");
      if (spin) spin.rotation.y = t * 1.4;
    }

    // Interpolate creeps with subtle walk bob
    for (const [id, entry] of this.creepMeshes) {
      entry.mesh.position.x = THREE.MathUtils.lerp(entry.mesh.position.x, entry.tx, 0.3);
      entry.mesh.position.z = THREE.MathUtils.lerp(entry.mesh.position.z, entry.tz, 0.3);
      const body = entry.mesh.getObjectByName("body");
      if (body) {
        const wing = body.getObjectByName("wing");
        if (wing) {
          wing.rotation.z = Math.sin(t * 14 + id) * 0.25;
        } else {
          body.position.y = Math.abs(Math.sin(t * 9 + id)) * 0.16;
        }
      }
    }

    this.renderer.render(this.scene, this.camera);

    // Throttled HTML overlay update (~20 Hz) for overhead HP bars, floating text & marquee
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

    if (this.latestState) {
      for (const c of this.latestState.creeps) {
        if (!c.isBoss && !this.showAllHp && c.hp >= c.maxHp) continue;
        const entry = this.creepMeshes.get(c.id);
        if (!entry) continue;
        proj.set(entry.mesh.position.x, c.isBoss ? 2.8 : c.isFlying ? 2.9 : 1.5, entry.mesh.position.z);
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

    // Floating texts
    this.floats = this.floats.filter((f) => now - f.born < 1050);
    const floatsOut: FloatTextItem[] = [];
    for (const f of this.floats) {
      proj.set(war3ToThreeX(f.wx), 2.1, war3ToThreeZ(f.wy));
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

      // Right-click creep -> focus target if towers selected
      if (this.selection.towerIds.length > 0) {
        const creep = this.findCreepNear(wx, wy, 260);
        if (creep) {
          this.cb.onFocusCreep(creep.id);
          return;
        }
      }
      this.cb.onMoveBuilder(wx, wy);
      return;
    }

    if (e.button === 0) {
      if (this.blinkMode) {
        const hit = this.getPointerWorld();
        if (hit) {
          this.blinkMode = false;
          this.renderer.domElement.classList.remove("build-cursor");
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
        // Multi-select friendly towers inside screen-space box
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

    // Check towers first
    for (const t of this.latestState.towers) {
      if (Math.hypot(t.x - wx, t.y - wy) < 180) {
        this.cb.onSelect({ builderSelected: false, towerIds: [t.id], creepId: null });
        return;
      }
    }
    // Check own builder
    const b = this.latestState.builders.find((u) => u.ownerSlot === this.localSlot);
    if (b && Math.hypot(b.x - wx, b.y - wy) < 200) {
      this.cb.onSelect({ builderSelected: true, towerIds: [], creepId: null });
      return;
    }
    // Check creeps
    const c = this.findCreepNear(wx, wy, 200);
    if (c) {
      this.cb.onSelect({ builderSelected: false, towerIds: [], creepId: c.id });
      return;
    }
    // Empty click -> reselect builder for smooth TD flow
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
