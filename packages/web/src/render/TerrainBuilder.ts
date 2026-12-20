import * as THREE from "three";
import { TERRAIN, WAYPOINTS } from "@green-td/engine";
import { war3ToThreeX, war3ToThreeZ } from "./coords";
import {
  getGoldMetalTexture,
  getPortalVortexTexture,
  getRuneRingTexture,
  getStoneMasonryTexture,
} from "./MeshFactory";

/**
 * Painterly Warcraft III Lordaeron Summer / Green Circle battlefield:
 *  - Crisp 1536x1536 (16px/tile exact integer alignment) procedural canvas ground texture
 *  - Battlemented stone masonry spawn walls with coping caps
 *  - Green Circle Arcane Sanctuary centerpiece with astrolabe rings & light pillar
 *  - 8 Arcane Waygate spawn portals with swirling vortex discs & twin orb braziers
 *  - 3-tier varied pine trees + low-poly boulders framing the valley perimeter
 */
export function buildTerrainGroup(): THREE.Group {
  const group = new THREE.Group();
  const W = TERRAIN.width; // 96
  const H = TERRAIN.height; // 96

  // 1. Crisp 1536x1536 painterly procedural ground texture (exact 16px per tile)
  const pxPerTile = 16;
  const canvas = document.createElement("canvas");
  canvas.width = W * pxPerTile;
  canvas.height = H * pxPerTile;
  const ctx = canvas.getContext("2d")!;

  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  // Smooth value noise for organic grass mottling across tiles
  const vnoise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1);
    const d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };

  for (let ty = 0; ty < H; ty++) {
    const cy = (H - 1 - ty) * pxPerTile;
    for (let tx = 0; tx < W; tx++) {
      const cx = tx * pxPerTile;
      const gt = TERRAIN.ground[ty * W + tx];
      const n = hash(tx, ty);
      const patch = vnoise(tx * 0.22, ty * 0.22);

      if (gt === 6) {
        // Warm slate-tan cobblestone creep lane road with individual beveled pavers
        ctx.fillStyle = "#524a3f";
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);

        const rows = 2;
        for (let ry = 0; ry < rows; ry++) {
          const offset = (ty + ry) % 2 === 0 ? 0 : 4;
          for (let rx = -1; rx < 3; rx++) {
            const px = cx + rx * 8 + offset;
            const py = cy + ry * 8;
            const sx = Math.max(cx, px + 1);
            const ex = Math.min(cx + pxPerTile, px + 7);
            if (ex <= sx) continue;
            const sn = hash(tx * 7 + rx, ty * 13 + ry);
            const lum = 122 + Math.floor(sn * 24 + (patch - 0.5) * 14);
            ctx.fillStyle = `rgb(${lum + 4}, ${lum - 4}, ${lum - 18})`;
            ctx.fillRect(sx, py + 1, ex - sx, 6);
            // Warm sunlight top highlight
            ctx.fillStyle = "rgba(255, 244, 214, 0.16)";
            ctx.fillRect(sx, py + 1, ex - sx, 1);
          }
        }
      } else if (gt === 4) {
        // Ornate carved central cross plaza with golden rune inlay
        const lum = 78 + Math.floor(n * 14);
        ctx.fillStyle = `rgb(${lum + 10}, ${lum + 3}, ${lum - 8})`;
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        ctx.strokeStyle = "rgba(222, 184, 96, 0.52)";
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 1.5, cy + 1.5, pxPerTile - 3, pxPerTile - 3);
        if ((tx + ty) % 2 === 0) {
          ctx.fillStyle = "rgba(45, 212, 191, 0.16)";
          ctx.fillRect(cx + 6, cy + 6, 4, 4);
        }
      } else if (gt === 3) {
        // Spawn chamber stone wall base
        ctx.fillStyle = "#32353c";
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        ctx.fillStyle = "rgba(255,245,220,0.06)";
        ctx.fillRect(cx + 1, cy + 1, pxPerTile - 2, 2);
      } else if (gt === 2) {
        // Rich mossy road-edge buildable grass
        const g = 88 + Math.floor(n * 18 + (patch - 0.5) * 20);
        const r = 42 + Math.floor(n * 10 + (patch - 0.5) * 10);
        const b = 36 + Math.floor(n * 8);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        if (n > 0.45) {
          ctx.fillStyle = "rgba(18, 48, 22, 0.3)";
          ctx.fillRect(cx + Math.floor(n * 10), cy + 3, 3, 4);
        }
      } else if (gt === 1) {
        // Decorative emblem stone
        ctx.fillStyle = "#766a50";
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);
        ctx.strokeStyle = "rgba(242, 207, 120, 0.3)";
        ctx.strokeRect(cx + 2.5, cy + 2.5, pxPerTile - 5, pxPerTile - 5);
      } else {
        // Primary lush Lordaeron Summer buildable grass
        const g = 112 + Math.floor(n * 16 + (patch - 0.5) * 28);
        const r = 56 + Math.floor(n * 12 + (patch - 0.5) * 18);
        const b = 40 + Math.floor(n * 10 + (patch - 0.5) * 8);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(cx, cy, pxPerTile, pxPerTile);

        // Soft organic grass blade tufts
        if (n > 0.52) {
          ctx.fillStyle = "rgba(162, 212, 92, 0.16)";
          ctx.fillRect(cx + Math.floor(n * 11), cy + 4, 1, 3);
          ctx.fillRect(cx + Math.floor(n * 8) + 2, cy + 9, 1, 2);
        }
        // Occasional tiny wildflower speck
        if (n > 0.94) {
          ctx.fillStyle = n > 0.97 ? "rgba(255, 244, 180, 0.65)" : "rgba(245, 245, 255, 0.55)";
          ctx.fillRect(cx + 6, cy + 7, 2, 2);
        }
        // Ultra-subtle placement corner dot (every 2x2 footprint feel)
        if (tx % 2 === 0 && ty % 2 === 0) {
          ctx.fillStyle = "rgba(255, 250, 220, 0.085)";
          ctx.fillRect(cx, cy, 2, 2);
        }
      }
    }
  }

  // Crisp curb shadows & warm sunlight rims wherever road (6) meets non-road
  for (let ty = 1; ty < H - 1; ty++) {
    const cy = (H - 1 - ty) * pxPerTile;
    for (let tx = 1; tx < W - 1; tx++) {
      if (TERRAIN.ground[ty * W + tx] !== 6) continue;
      const cx = tx * pxPerTile;
      if (TERRAIN.ground[(ty + 1) * W + tx] !== 6) {
        ctx.fillStyle = "rgba(28, 22, 16, 0.55)";
        ctx.fillRect(cx, cy, pxPerTile, 2);
        ctx.fillStyle = "rgba(255, 238, 195, 0.2)";
        ctx.fillRect(cx, cy + 2, pxPerTile, 1);
      }
      if (TERRAIN.ground[(ty - 1) * W + tx] !== 6) {
        ctx.fillStyle = "rgba(28, 22, 16, 0.62)";
        ctx.fillRect(cx, cy + pxPerTile - 2, pxPerTile, 2);
      }
      if (TERRAIN.ground[ty * W + (tx - 1)] !== 6) {
        ctx.fillStyle = "rgba(28, 22, 16, 0.48)";
        ctx.fillRect(cx, cy, 2, pxPerTile);
      }
      if (TERRAIN.ground[ty * W + (tx + 1)] !== 6) {
        ctx.fillStyle = "rgba(28, 22, 16, 0.55)";
        ctx.fillRect(cx + pxPerTile - 2, cy, 2, pxPerTile);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const groundGeo = new THREE.PlaneGeometry(W, H, 1, 1);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.9,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // Lush forest valley skirt extending beyond the playable grid
  const skirtGeo = new THREE.PlaneGeometry(W + 96, H + 96);
  skirtGeo.rotateX(-Math.PI / 2);
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x1a2819, roughness: 1 });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.y = -0.18;
  group.add(skirt);

  // 2. Battlemented stone masonry spawn chamber walls (gt === 3) + coping caps
  const wallCoords: Array<{ x: number; z: number }> = [];
  for (let ty = 0; ty < H; ty++) {
    for (let tx = 0; tx < W; tx++) {
      if (TERRAIN.ground[ty * W + tx] === 3) {
        wallCoords.push({ x: tx - W / 2 + 0.5, z: H / 2 - ty - 0.5 });
      }
    }
  }
  if (wallCoords.length > 0) {
    const stoneTex = getStoneMasonryTexture();
    const wallGeo = new THREE.BoxGeometry(0.98, 1.32, 0.98);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xb6bbc4,
      map: stoneTex,
      roughness: 0.82,
      metalness: 0.1,
    });
    const capGeo = new THREE.BoxGeometry(1.06, 0.22, 1.06);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x8e8676,
      roughness: 0.72,
      metalness: 0.18,
    });

    const walls = new THREE.InstancedMesh(wallGeo, wallMat, wallCoords.length);
    const caps = new THREE.InstancedMesh(capGeo, capMat, wallCoords.length);
    walls.castShadow = true;
    walls.receiveShadow = true;
    caps.castShadow = true;
    caps.receiveShadow = true;

    const dummy = new THREE.Object3D();
    wallCoords.forEach((wc, i) => {
      dummy.position.set(wc.x, 0.66, wc.z);
      dummy.updateMatrix();
      walls.setMatrixAt(i, dummy.matrix);

      dummy.position.set(wc.x, 1.4, wc.z);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
    });
    group.add(walls, caps);
  }

  // 3. Central Green Circle Arcane Sanctuary
  const centerGroup = new THREE.Group();
  const goldTex = getGoldMetalTexture();
  const stoneTex = getStoneMasonryTexture();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf2cd6a,
    map: goldTex,
    metalness: 0.82,
    roughness: 0.24,
    emissive: 0x4a3108,
    emissiveIntensity: 0.25,
  });
  const daisMat = new THREE.MeshStandardMaterial({
    color: 0xa29988,
    map: stoneTex,
    roughness: 0.75,
    metalness: 0.15,
  });

  // Glowing jade floor rune circle
  const floorRune = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 8.8),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture("#34d399"),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  floorRune.rotation.x = -Math.PI / 2;
  floorRune.position.y = 0.05;
  centerGroup.add(floorRune);

  // Stepped octagonal dais
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.85, 0.34, 8), daisMat);
  step1.position.y = 0.17;
  step1.receiveShadow = true;
  step1.castShadow = true;
  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.9, 0.34, 8), daisMat);
  step2.position.y = 0.51;
  step2.castShadow = true;
  centerGroup.add(step1, step2);

  const goldRim = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.12, 8, 32), goldMat);
  goldRim.rotation.x = Math.PI / 2;
  goldRim.position.y = 0.68;
  centerGroup.add(goldRim);

  // 4 gilded sanctuary pillars with emerald lanterns
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(a) * 3.1;
    const pz = Math.sin(a) * 3.1;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.35, 8), daisMat);
    pil.position.set(px, 1.35, pz);
    pil.castShadow = true;
    centerGroup.add(pil);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.2, 8), goldMat);
    cap.position.set(px, 2.55, pz);
    centerGroup.add(cap);

    const lamp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({
        color: 0x6ee7b7,
        emissive: 0x10b981,
        emissiveIntensity: 1.5,
        roughness: 0.15,
      })
    );
    lamp.position.set(px, 2.86, pz);
    centerGroup.add(lamp);
  }

  // Dual counter-rotating golden astrolabe rings
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.075, 10, 36), goldMat);
  ringA.position.y = 2.65;
  ringA.name = "centerRingA";
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.06, 10, 36), goldMat);
  ringB.position.y = 2.65;
  ringB.rotation.x = Math.PI / 3;
  ringB.name = "centerRingB";
  centerGroup.add(ringA, ringB);

  // Faceted glowing cyan-emerald centerpiece crystal
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.92, 0),
    new THREE.MeshStandardMaterial({
      color: 0x99f6e4,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.25,
      roughness: 0.12,
      metalness: 0.25,
    })
  );
  crystal.scale.set(0.88, 1.48, 0.88);
  crystal.position.y = 2.65;
  crystal.name = "centerCrystal";
  centerGroup.add(crystal);

  // Subtle vertical translucent sanctuary light pillar
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.45, 11.5, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  beam.position.y = 6.2;
  centerGroup.add(beam);

  group.add(centerGroup);

  // 4. Eight Arcane Waygate Spawn Portals
  for (const sp of WAYPOINTS.spawns) {
    const px = war3ToThreeX(sp.spawnRect.cx);
    const pz = war3ToThreeZ(sp.spawnRect.cy);
    const portal = new THREE.Group();
    portal.position.set(px, 0.08, pz);

    const color = new THREE.Color(sp.color);

    // Base carved stone ring
    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.82, 0.22, 10, 28),
      daisMat
    );
    baseRing.rotation.x = Math.PI / 2;
    portal.add(baseRing);

    // Swirling vortex disc
    const vortex = new THREE.Mesh(
      new THREE.CircleGeometry(1.66, 28),
      new THREE.MeshBasicMaterial({
        map: getPortalVortexTexture(sp.color),
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    vortex.rotation.x = -Math.PI / 2;
    vortex.position.y = 0.04;
    vortex.name = "portalVortex";
    portal.add(vortex);

    // Stone archway pillars flanking the portal
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.75, 7), daisMat);
      pillar.position.set(side * 1.92, 1.35, 0);
      pillar.castShadow = true;
      portal.add(pillar);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.16, 7), goldMat);
      collar.position.set(side * 1.92, 2.75, 0);
      portal.add(collar);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 10, 10),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 1.3,
          roughness: 0.15,
        })
      );
      orb.position.set(side * 1.92, 3.08, 0);
      portal.add(orb);
    }

    // Archway lintel ring spanning over portal
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.16, 8, 20, Math.PI),
      goldMat
    );
    arch.position.y = 2.75;
    portal.add(arch);

    group.add(portal);
  }

  // 5. Framing 3-tier layered pine trees with per-instance forest color variation
  const treePositions: Array<{ x: number; z: number; s: number }> = [];
  for (let i = -46; i <= 46; i += 3.6) {
    const jitter = (a: number, b: number) => (hash(a, b) - 0.5) * 1.4;
    treePositions.push({ x: i + jitter(i, 11), z: -47.5 + jitter(i, 12), s: 0.85 + hash(i, 1) * 0.5 });
    treePositions.push({ x: i + jitter(i, 21), z: 47.5 + jitter(i, 22), s: 0.85 + hash(i, 2) * 0.5 });
    treePositions.push({ x: -47.5 + jitter(31, i), z: i + jitter(32, i), s: 0.85 + hash(3, i) * 0.5 });
    treePositions.push({ x: 47.5 + jitter(41, i), z: i + jitter(42, i), s: 0.85 + hash(4, i) * 0.5 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.0, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3520, roughness: 0.95 });
  const tier1Geo = new THREE.ConeGeometry(1.42, 1.65, 7);
  const tier2Geo = new THREE.ConeGeometry(1.08, 1.55, 7);
  const tier3Geo = new THREE.ConeGeometry(0.72, 1.35, 7);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, treePositions.length);
  const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, treePositions.length);
  const tier3 = new THREE.InstancedMesh(tier3Geo, foliageMat, treePositions.length);
  trunks.castShadow = true;
  tier1.castShadow = true;
  tier2.castShadow = true;

  const dummy = new THREE.Object3D();
  const greens = [0x1c4a26, 0x24592c, 0x2c6630, 0x183d20, 0x356e35];
  const col = new THREE.Color();

  treePositions.forEach((tp, i) => {
    dummy.rotation.y = hash(tp.x, tp.z) * Math.PI * 2;
    dummy.scale.setScalar(tp.s);

    dummy.position.set(tp.x, 0.5 * tp.s, tp.z);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tp.x, 1.45 * tp.s, tp.z);
    dummy.updateMatrix();
    tier1.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tp.x, 2.35 * tp.s, tp.z);
    dummy.updateMatrix();
    tier2.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tp.x, 3.18 * tp.s, tp.z);
    dummy.updateMatrix();
    tier3.setMatrixAt(i, dummy.matrix);

    col.setHex(greens[Math.floor(hash(i, 7) * greens.length)]);
    tier1.setColorAt(i, col);
    col.offsetHSL(0, 0.02, 0.03);
    tier2.setColorAt(i, col);
    col.offsetHSL(0, 0.02, 0.04);
    tier3.setColorAt(i, col);
  });
  group.add(trunks, tier1, tier2, tier3);

  // Scattered perimeter low-poly boulders
  const rockPositions: Array<{ x: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (let i = -44; i <= 44; i += 8) {
    if (hash(i, 99) > 0.35) {
      rockPositions.push({ x: i + 1.5, z: -46.2, sx: 0.7 + hash(i, 5) * 0.6, sy: 0.45 + hash(i, 6) * 0.35, sz: 0.7 });
      rockPositions.push({ x: i - 1.2, z: 46.2, sx: 0.65 + hash(i, 8) * 0.6, sy: 0.4 + hash(i, 9) * 0.35, sz: 0.75 });
    }
  }
  if (rockPositions.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(0.95, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x626770, roughness: 0.92, metalness: 0.08 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    rockPositions.forEach((rp, i) => {
      dummy.position.set(rp.x, rp.sy * 0.4, rp.z);
      dummy.rotation.set(hash(i, 1), hash(i, 2) * 3, hash(i, 3));
      dummy.scale.set(rp.sx, rp.sy, rp.sz);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    });
    group.add(rocks);
  }

  return group;
}
