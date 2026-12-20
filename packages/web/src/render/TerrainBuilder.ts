import * as THREE from "three";
import { TERRAIN, WAYPOINTS } from "@green-td/engine";
import { war3ToThreeX, war3ToThreeZ } from "./coords";

/**
 * Generates an authentic Warcraft III Village-tileset 3D battlefield:
 *  - High-res procedural canvas ground texture (grass, road cobbles, trim, cross plaza)
 *  - Subtle carved stone walls around spawn chambers & central cross
 *  - 8 glowing player-colored arcane spawn portals
 *  - Low-poly pine trees framing the perimeter
 */
export function buildTerrainGroup(): THREE.Group {
  const group = new THREE.Group();
  const W = TERRAIN.width; // 96
  const H = TERRAIN.height; // 96

  // 1. Paint a rich procedural 1536x1536 ground texture (16px per tile)
  const pxPerTile = 16;
  const canvas = document.createElement("canvas");
  canvas.width = W * pxPerTile;
  canvas.height = H * pxPerTile;
  const ctx = canvas.getContext("2d")!;

  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  for (let ty = 0; ty < H; ty++) {
    // Canvas y=0 is North (War3 ty=95)
    const cy = (H - 1 - ty) * pxPerTile;
    for (let tx = 0; tx < W; tx++) {
      const cx = tx * pxPerTile;
      const gt = TERRAIN.ground[ty * W + tx];
      const n = hash(tx, ty);

      if (gt === 6) {
        // Arck: Cobblestone creep lane road (warm slate-tan stone)
        const baseL = 114 + Math.floor(n * 18);
        ctx.fillStyle = `rgb(${baseL}, ${baseL - 8}, ${baseL - 22})`;
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        // Subtle cobblestone joints
        ctx.fillStyle = "rgba(42, 36, 28, 0.28)";
        ctx.fillRect(cx, cy + 7, pxPerTile, 1);
        ctx.fillRect(cx, cy + 15, pxPerTile, 1);
        ctx.fillRect(cx + (ty % 2 === 0 ? 7 : 3), cy, 1, 8);
        ctx.fillRect(cx + (ty % 2 === 0 ? 15 : 11), cy + 8, 1, 8);
      } else if (gt === 4) {
        // cZc1: Ornate central cross plaza
        ctx.fillStyle = n > 0.5 ? "#5a5348" : "#4f483e";
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        ctx.strokeStyle = "rgba(210, 175, 95, 0.45)";
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 1.5, cy + 1.5, pxPerTile - 3, pxPerTile - 3);
      } else if (gt === 3) {
        // Crck: Spawn chamber stone wall base
        ctx.fillStyle = "#36383e";
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.fillRect(cx + 1, cy + 1, pxPerTile - 2, 3);
      } else if (gt === 2) {
        // Zvin: Road-edge mossy dark grass (buildable!)
        const g = 88 + Math.floor(n * 16);
        ctx.fillStyle = `rgb(${44 + Math.floor(n * 10)}, ${g}, ${38 + Math.floor(n * 8)})`;
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        // Subtle darker blades
        if (n > 0.55) {
          ctx.fillStyle = "rgba(18, 42, 18, 0.25)";
          ctx.fillRect(cx + 4, cy + 4, 3, 3);
        }
      } else if (gt === 1) {
        // Decorative emblem
        ctx.fillStyle = "#6e654e";
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
      } else {
        // Lgrd: Primary lush green War3 buildable grass
        const g = 108 + Math.floor(n * 22);
        const r = 54 + Math.floor(n * 14);
        const b = 42 + Math.floor(n * 10);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        // Subtle War3 grid dot texture for effortless placement readability
        ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
        ctx.fillRect(cx, cy, pxPerTile, 1);
        ctx.fillRect(cx, cy, 1, pxPerTile);
        if (n > 0.7) {
          ctx.fillStyle = "rgba(145, 190, 90, 0.16)";
          ctx.fillRect(cx + Math.floor(n * 10), cy + 5, 3, 3);
        }
      }
    }
  }

  // Draw subtle road curb borders wherever road (6) meets non-road
  ctx.fillStyle = "rgba(28, 22, 16, 0.45)";
  for (let ty = 1; ty < H - 1; ty++) {
    const cy = (H - 1 - ty) * pxPerTile;
    for (let tx = 1; tx < W - 1; tx++) {
      if (TERRAIN.ground[ty * W + tx] !== 6) continue;
      const cx = tx * pxPerTile;
      if (TERRAIN.ground[(ty + 1) * W + tx] !== 6) ctx.fillRect(cx, cy, pxPerTile, 2);
      if (TERRAIN.ground[(ty - 1) * W + tx] !== 6) ctx.fillRect(cx, cy + pxPerTile - 2, pxPerTile, 2);
      if (TERRAIN.ground[ty * W + (tx - 1)] !== 6) ctx.fillRect(cx, cy, 2, pxPerTile);
      if (TERRAIN.ground[ty * W + (tx + 1)] !== 6) ctx.fillRect(cx + pxPerTile - 2, cy, 2, pxPerTile);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const groundGeo = new THREE.PlaneGeometry(W, H, 1, 1);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.92,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // Outer cliff skirt so camera edges never reveal void
  const skirtGeo = new THREE.PlaneGeometry(W + 64, H + 64);
  skirtGeo.rotateX(-Math.PI / 2);
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x1b2318, roughness: 1 });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.y = -0.15;
  group.add(skirt);

  // 2. Instanced stone walls framing spawn chambers (gt === 3)
  const wallCoords: Array<{ x: number; z: number }> = [];
  for (let ty = 0; ty < H; ty++) {
    for (let tx = 0; tx < W; tx++) {
      if (TERRAIN.ground[ty * W + tx] === 3) {
        wallCoords.push({ x: tx - W / 2 + 0.5, z: H / 2 - ty - 0.5 });
      }
    }
  }
  if (wallCoords.length > 0) {
    const wallGeo = new THREE.BoxGeometry(0.98, 1.35, 0.98);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x4b4e57,
      roughness: 0.85,
      metalness: 0.1,
    });
    const inst = new THREE.InstancedMesh(wallGeo, wallMat, wallCoords.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    wallCoords.forEach((wc, i) => {
      dummy.position.set(wc.x, 0.675, wc.z);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    group.add(inst);
  }

  // 3. Central golden shrine monument
  const centerGroup = new THREE.Group();
  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 3.2, 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c5346, roughness: 0.7, metalness: 0.2 })
  );
  baseDisc.position.y = 0.22;
  centerGroup.add(baseDisc);
  const goldTrim = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.12, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xd4a446, emissive: 0x4a3108, metalness: 0.75, roughness: 0.25 })
  );
  goldTrim.rotation.x = Math.PI / 2;
  goldTrim.position.y = 0.45;
  centerGroup.add(goldTrim);
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.3,
    })
  );
  crystal.position.y = 2.4;
  crystal.name = "centerCrystal";
  centerGroup.add(crystal);
  group.add(centerGroup);

  // 4. Eight player-colored arcane spawn portals
  for (const sp of WAYPOINTS.spawns) {
    const px = war3ToThreeX(sp.spawnRect.cx);
    const pz = war3ToThreeZ(sp.spawnRect.cy);
    const portal = new THREE.Group();
    portal.position.set(px, 0.08, pz);

    const color = new THREE.Color(sp.color);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.18, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x4b4e57, metalness: 0.4, roughness: 0.5 })
    );
    ring.rotation.x = Math.PI / 2;
    portal.add(ring);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.58, 20),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.02;
    portal.add(disc);

    // Team banner pillar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 2.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.7 })
    );
    pillar.position.set(1.9, 1.4, 0);
    portal.add(pillar);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 })
    );
    orb.position.set(1.9, 2.95, 0);
    portal.add(orb);

    group.add(portal);
  }

  // 5. Framing low-poly pine trees along the outer border
  const treePositions: Array<{ x: number; z: number; s: number }> = [];
  for (let i = -46; i <= 46; i += 4) {
    treePositions.push({ x: i, z: -47.2, s: 0.9 + hash(i, 1) * 0.45 });
    treePositions.push({ x: i, z: 47.2, s: 0.9 + hash(i, 2) * 0.45 });
    treePositions.push({ x: -47.2, z: i, s: 0.9 + hash(3, i) * 0.45 });
    treePositions.push({ x: 47.2, z: i, s: 0.9 + hash(4, i) * 0.45 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.25, 0.9, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3520, roughness: 0.95 });
  const coneGeo = new THREE.ConeGeometry(1.15, 2.6, 7);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x204e28, roughness: 0.9 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, treePositions.length);
  const dummy = new THREE.Object3D();
  treePositions.forEach((tp, i) => {
    dummy.position.set(tp.x, 0.45 * tp.s, tp.z);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tp.x, 1.9 * tp.s, tp.z);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    cones.setMatrixAt(i, dummy.matrix);
  });
  group.add(trunks);
  group.add(cones);

  return group;
}
