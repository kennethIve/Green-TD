import * as THREE from "three";
import type { TowerArchetype } from "@green-td/engine";

const ARCHETYPE_COLORS: Record<TowerArchetype, number> = {
  archer: 0xe69528,
  frost: 0x38bdf8,
  lightning: 0x6366f1,
  flame: 0xf97316,
  cannon: 0x7c8798,
  aura: 0x2dd4bf,
  hero: 0xfacc15,
  wish: 0x34d399,
  magic: 0x38b2ac,
  melee: 0xe11d48,
};

export function getArchetypeColor(arch: TowerArchetype): number {
  return ARCHETYPE_COLORS[arch] ?? 0xc8a45c;
}

// ============================================================================
// Procedural Texture, Material & Geometry Caches (zero GPU leaks at runtime)
// ============================================================================

const texCache = new Map<string, THREE.CanvasTexture>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();
const basicMatCache = new Map<string, THREE.MeshBasicMaterial>();
const geoCache = new Map<string, THREE.BufferGeometry>();

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function getStoneMasonryTexture(): THREE.CanvasTexture {
  const key = "stone_masonry";
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#3c3e45";
  ctx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW / 2;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const n = hash2D(c + 10, r + 5);
      const base = 78 + Math.floor(n * 24);
      ctx.fillStyle = `rgb(${base + 4}, ${base + 2}, ${base - 4})`;
      ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
      // Top bevel highlight
      ctx.fillStyle = `rgba(255, 245, 220, ${0.12 + n * 0.08})`;
      ctx.fillRect(bx + 2, by + 2, colW - 4, 3);
      // Bottom shadow
      ctx.fillStyle = "rgba(10, 12, 16, 0.35)";
      ctx.fillRect(bx + 2, by + rowH - 5, colW - 4, 3);
    }
  }
  // Subtle speckles
  for (let i = 0; i < 160; i++) {
    const sx = Math.floor(hash2D(i, 1) * size);
    const sy = Math.floor(hash2D(i, 2) * size);
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.09)";
    ctx.fillRect(sx, sy, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  texCache.set(key, tex);
  return tex;
}

export function getGoldMetalTexture(): THREE.CanvasTexture {
  const key = "gold_metal";
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#b8892e");
  grad.addColorStop(0.5, "#f0cd70");
  grad.addColorStop(1, "#8f651b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = hash2D(i, 7) * size;
    const y = hash2D(i, 11) * size;
    const r = 1 + hash2D(i, 13) * 3;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,248,210,0.14)" : "rgba(70,45,10,0.14)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  texCache.set(key, tex);
  return tex;
}

export function getTimberTexture(): THREE.CanvasTexture {
  const key = "timber_planks";
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#5c3d22";
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    const n = hash2D(y, 3);
    ctx.fillStyle = `rgb(${84 + Math.floor(n * 22)}, ${56 + Math.floor(n * 14)}, ${32 + Math.floor(n * 10)})`;
    ctx.fillRect(0, y + 1, size, 6);
    ctx.fillStyle = "rgba(20,10,4,0.35)";
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  texCache.set(key, tex);
  return tex;
}

export function getRuneRingTexture(colorHex = "#34d399"): THREE.CanvasTexture {
  const key = `rune_ring_${colorHex}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = colorHex;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 10;

  // Outer & inner rings
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(c, c, 84, 0, Math.PI * 2);
  ctx.stroke();

  // Hexagram / rune tick marks
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 84, c + Math.sin(a) * 84);
    ctx.lineTo(c + Math.cos(a) * 108, c + Math.sin(a) * 108);
    ctx.stroke();
    if (i % 2 === 0) {
      const a2 = a + (Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * 96, c + Math.sin(a) * 96, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 84, c + Math.sin(a) * 84);
      ctx.lineTo(c + Math.cos(a2) * 84, c + Math.sin(a2) * 84);
      ctx.stroke();
      ctx.lineWidth = 3;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tex);
  return tex;
}

export function getPortalVortexTexture(colorHex: string): THREE.CanvasTexture {
  const key = `portal_vortex_${colorHex}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, 8, c, c, c);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.28, colorHex);
  grad.addColorStop(0.75, `${colorHex}99`);
  grad.addColorStop(1, `${colorHex}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  for (let arm = 0; arm < 5; arm++) {
    ctx.save();
    ctx.rotate((arm / 5) * Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let t = 0; t < 28; t++) {
      const r = t * 3.8;
      const a = t * 0.16;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tex);
  return tex;
}

function getMat(
  color: number,
  metalness = 0.25,
  roughness = 0.55,
  emissive = 0x000000,
  emissiveInt = 0,
  texKind?: "stone" | "gold" | "timber"
): THREE.MeshStandardMaterial {
  const key = `${color}_${metalness}_${roughness}_${emissive}_${emissiveInt}_${texKind ?? ""}`;
  let m = matCache.get(key);
  if (!m) {
    const map =
      texKind === "stone"
        ? getStoneMasonryTexture()
        : texKind === "gold"
          ? getGoldMetalTexture()
          : texKind === "timber"
            ? getTimberTexture()
            : undefined;
    m = new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive,
      emissiveIntensity: emissiveInt,
      map,
    });
    matCache.set(key, m);
  }
  return m;
}

function getBasicMat(color: number, opacity = 1, doubleSide = false, additive = false): THREE.MeshBasicMaterial {
  const key = `${color}_${opacity}_${doubleSide ? 1 : 0}_${additive ? 1 : 0}`;
  let m = basicMatCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color,
      transparent: opacity < 1 || additive,
      opacity,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: opacity >= 1 && !additive,
    });
    basicMatCache.set(key, m);
  }
  return m;
}

function getGeo<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
  const existing = geoCache.get(key);
  if (existing) return existing as T;
  const g = factory();
  geoCache.set(key, g);
  return g;
}

// ============================================================================
// Builder Mesh (`循环圈守卫者`)
// ============================================================================

export function createBuilderMesh(teamColorHex: string): THREE.Group {
  const g = new THREE.Group();
  const teamCol = new THREE.Color(teamColorHex).getHex();

  // Double concentric War3 selection ring
  const selGroup = new THREE.Group();
  selGroup.name = "selRing";
  const ringOuter = new THREE.Mesh(
    getGeo("b_sel_out", () => new THREE.RingGeometry(0.76, 0.9, 32)),
    getBasicMat(0x35ff4f, 0.85, true)
  );
  ringOuter.rotation.x = -Math.PI / 2;
  ringOuter.position.y = 0.06;
  const ringInner = new THREE.Mesh(
    getGeo("b_sel_in", () => new THREE.RingGeometry(0.56, 0.63, 24)),
    getBasicMat(0xa7f3d0, 0.55, true)
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.y = 0.07;
  selGroup.add(ringOuter, ringInner);
  g.add(selGroup);

  // Subtle drop shadow
  const shadow = new THREE.Mesh(
    getGeo("b_shadow", () => new THREE.CircleGeometry(0.58, 16)),
    getBasicMat(0x000000, 0.38, false)
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);

  // Lower flared robe + gold hem trim
  const robe = new THREE.Mesh(
    getGeo("b_robe", () => new THREE.ConeGeometry(0.48, 1.38, 10)),
    getMat(teamCol, 0.18, 0.52)
  );
  robe.position.y = 0.72;
  robe.castShadow = true;
  g.add(robe);

  const hem = new THREE.Mesh(
    getGeo("b_hem", () => new THREE.TorusGeometry(0.46, 0.045, 6, 16)),
    getMat(0xf2cf78, 0.75, 0.28, 0x7c5812, 0.2, "gold")
  );
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.12;
  g.add(hem);

  // Cape draped behind
  const cape = new THREE.Mesh(
    getGeo("b_cape", () => new THREE.BoxGeometry(0.58, 1.05, 0.1)),
    getMat(0x1f2937, 0.15, 0.65)
  );
  cape.position.set(0, 0.78, -0.32);
  cape.rotation.x = 0.22;
  cape.castShadow = true;
  g.add(cape);

  // Torso mantle & sculpted pauldrons
  const mantle = new THREE.Mesh(
    getGeo("b_mantle", () => new THREE.CylinderGeometry(0.42, 0.34, 0.34, 10)),
    getMat(0xebe2cb, 0.15, 0.55)
  );
  mantle.position.y = 1.24;
  g.add(mantle);

  const pauldronGeo = getGeo("b_pauldron", () => new THREE.SphereGeometry(0.2, 8, 8));
  const goldMat = getMat(0xe6b850, 0.8, 0.22, 0x6b4b0e, 0.15, "gold");
  const pL = new THREE.Mesh(pauldronGeo, goldMat);
  pL.scale.set(1.15, 0.75, 1.0);
  pL.position.set(-0.42, 1.32, 0);
  const pR = pL.clone();
  pR.position.x = 0.42;
  g.add(pL, pR);

  // Hooded head with glowing cyan eyes
  const head = new THREE.Mesh(
    getGeo("b_head", () => new THREE.SphereGeometry(0.25, 12, 10)),
    getMat(0x1a1e26, 0.1, 0.7)
  );
  head.position.y = 1.62;
  g.add(head);

  const hood = new THREE.Mesh(
    getGeo("b_hood", () => new THREE.ConeGeometry(0.32, 0.52, 8)),
    getMat(teamCol, 0.18, 0.5)
  );
  hood.position.set(0, 1.76, -0.04);
  hood.rotation.x = -0.18;
  g.add(hood);

  const eyeGeo = getGeo("b_eye", () => new THREE.SphereGeometry(0.045, 6, 6));
  const eyeMat = getBasicMat(0x67e8f9, 1);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.08, 1.62, 0.21);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  g.add(eyeL, eyeR);

  // Engraved floating golden rune halo
  const halo = new THREE.Mesh(
    getGeo("b_halo", () => new THREE.TorusGeometry(0.52, 0.038, 8, 24)),
    getMat(0xfde047, 0.82, 0.2, 0xd97706, 0.85, "gold")
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 2.08;
  halo.name = "spinPart";
  g.add(halo);

  // Carved arcane staff + luminous crystal orb
  const staff = new THREE.Mesh(
    getGeo("b_staff", () => new THREE.CylinderGeometry(0.04, 0.055, 1.85, 7)),
    getMat(0x6a4323, 0.1, 0.78, 0, 0, "timber")
  );
  staff.position.set(0.52, 0.96, 0.2);
  staff.rotation.z = -0.08;
  g.add(staff);

  const staffCrown = new THREE.Mesh(
    getGeo("b_staff_cr", () => new THREE.TorusGeometry(0.14, 0.03, 6, 12)),
    goldMat
  );
  staffCrown.position.set(0.58, 1.9, 0.2);
  g.add(staffCrown);

  const orb = new THREE.Mesh(
    getGeo("b_orb", () => new THREE.OctahedronGeometry(0.15, 0)),
    getMat(0x67e8f9, 0.15, 0.1, 0x06b6d4, 1.4)
  );
  orb.position.set(0.58, 1.96, 0.2);
  g.add(orb);

  // Orbiting mana wisp
  const orbitPivot = new THREE.Group();
  orbitPivot.name = "orbitPart";
  orbitPivot.position.y = 1.45;
  const wisp = new THREE.Mesh(
    getGeo("b_wisp", () => new THREE.SphereGeometry(0.09, 8, 8)),
    getMat(0x6ee7b7, 0.1, 0.1, 0x10b981, 1.6)
  );
  wisp.position.set(0.75, 0.15, 0);
  orbitPivot.add(wisp);
  g.add(orbitPivot);

  return g;
}

// ============================================================================
// Tower Meshes (10 Archetypes × Tiers 1–4)
// ============================================================================

export function createTowerMesh(
  archetype: TowerArchetype,
  tier: number,
  teamColorHex: string,
  variantKey?: string
): THREE.Group {
  const g = new THREE.Group();
  const clampedTier = Math.max(1, Math.min(4, tier));
  const scale = 0.88 + clampedTier * 0.13;
  const accent = getArchetypeColor(archetype);
  const teamCol = new THREE.Color(teamColorHex).getHex();
  const stoneMat = getMat(0xcfd4dc, 0.12, 0.82, 0, 0, "stone");
  const darkStoneMat = getMat(0x4b515c, 0.2, 0.78, 0, 0, "stone");
  const goldMat = getMat(0xecc25c, 0.8, 0.24, 0x5c3e08, 0.18, "gold");
  const timberMat = getMat(0x9a6d42, 0.08, 0.85, 0, 0, "timber");

  let magicVariant = 0;
  if (variantKey) {
    let h = 0;
    for (let i = 0; i < variantKey.length; i++) {
      h = (h * 31 + variantKey.charCodeAt(i)) >>> 0;
    }
    magicVariant = h % 4;
  }

  // 1. Carved-stone plinth + 4 corner buttresses (2x2 footprint feel)
  const plinth = new THREE.Mesh(
    getGeo("t_plinth", () => new THREE.BoxGeometry(1.76, 0.34, 1.76)),
    stoneMat
  );
  plinth.position.y = 0.17;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const buttressGeo = getGeo("t_butt", () => new THREE.BoxGeometry(0.32, 0.44, 0.32));
  const bOffsets = [
    [-0.78, -0.78],
    [0.78, -0.78],
    [-0.78, 0.78],
    [0.78, 0.78],
  ];
  for (const [bx, bz] of bOffsets) {
    const butt = new THREE.Mesh(buttressGeo, clampedTier >= 2 ? goldMat : darkStoneMat);
    butt.position.set(bx, 0.22, bz);
    butt.castShadow = true;
    g.add(butt);
  }

  // Team-color trim band
  const trim = new THREE.Mesh(
    getGeo("t_trim", () => new THREE.BoxGeometry(1.5, 0.13, 1.5)),
    getMat(teamCol, 0.35, 0.42)
  );
  trim.position.y = 0.36;
  g.add(trim);

  const body = new THREE.Group();
  body.name = "towerBody";
  body.scale.setScalar(scale);
  body.position.y = 0.4;

  if (archetype === "archer") {
    // Watchtower with crenelations, timber roof & crossbow turret
    const shaft = new THREE.Mesh(
      getGeo("ta_shaft", () => new THREE.BoxGeometry(0.84, 1.52, 0.84)),
      stoneMat
    );
    shaft.position.y = 0.76;
    shaft.castShadow = true;
    body.add(shaft);

    const deck = new THREE.Mesh(
      getGeo("ta_deck", () => new THREE.BoxGeometry(1.16, 0.2, 1.16)),
      timberMat
    );
    deck.position.y = 1.56;
    body.add(deck);

    // 4 timber corner posts
    const postGeo = getGeo("ta_post", () => new THREE.BoxGeometry(0.11, 0.6, 0.11));
    for (const [px, pz] of [
      [-0.48, -0.48],
      [0.48, -0.48],
      [-0.48, 0.48],
      [0.48, 0.48],
    ]) {
      const post = new THREE.Mesh(postGeo, timberMat);
      post.position.set(px, 1.88, pz);
      body.add(post);
    }

    const roof = new THREE.Mesh(
      getGeo("ta_roof", () => new THREE.ConeGeometry(0.95, 0.72, 4)),
      getMat(accent, 0.2, 0.55)
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.48;
    roof.castShadow = true;
    body.add(roof);

    // Rotating crossbow mount
    const turret = new THREE.Group();
    turret.name = "turretPart";
    turret.position.y = 1.82;
    const bow = new THREE.Mesh(
      getGeo("ta_bow", () => new THREE.BoxGeometry(0.08, 0.08, 0.92)),
      goldMat
    );
    bow.position.x = 0.28;
    const rail = new THREE.Mesh(
      getGeo("ta_rail", () => new THREE.BoxGeometry(0.68, 0.08, 0.12)),
      timberMat
    );
    rail.position.x = 0.12;
    turret.add(bow, rail);
    body.add(turret);
  } else if (archetype === "frost") {
    const base = new THREE.Mesh(
      getGeo("tf_base", () => new THREE.CylinderGeometry(0.46, 0.68, 0.95, 6)),
      darkStoneMat
    );
    base.position.y = 0.48;
    base.castShadow = true;
    body.add(base);

    const collar = new THREE.Mesh(
      getGeo("tf_collar", () => new THREE.CylinderGeometry(0.6, 0.48, 0.22, 6)),
      getMat(0xbae6fd, 0.35, 0.25, 0x0284c7, 0.35)
    );
    collar.position.y = 1.02;
    body.add(collar);

    const spire = new THREE.Mesh(
      getGeo("tf_spire", () => new THREE.OctahedronGeometry(0.5, 0)),
      getMat(accent, 0.25, 0.12, 0x0284c7, 1.0)
    );
    spire.scale.set(0.82, 1.75, 0.82);
    spire.position.y = 1.75;
    spire.name = "spinPart";
    body.add(spire);

    // Orbiting ice shards
    const orbit = new THREE.Group();
    orbit.name = "orbitPart";
    orbit.position.y = 1.65;
    const shardGeo = getGeo("tf_shard", () => new THREE.OctahedronGeometry(0.16, 0));
    const shardMat = getMat(0xe0f2fe, 0.2, 0.15, 0x38bdf8, 1.1);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const sh = new THREE.Mesh(shardGeo, shardMat);
      sh.scale.set(0.6, 1.4, 0.6);
      sh.position.set(Math.cos(a) * 0.66, (i - 1) * 0.18, Math.sin(a) * 0.66);
      orbit.add(sh);
    }
    body.add(orbit);
  } else if (archetype === "lightning") {
    const base = new THREE.Mesh(
      getGeo("tl_base", () => new THREE.CylinderGeometry(0.24, 0.6, 2.05, 8)),
      getMat(0x525d73, 0.68, 0.32, 0, 0, "stone")
    );
    base.position.y = 1.02;
    base.castShadow = true;
    body.add(base);

    const coilGroup = new THREE.Group();
    coilGroup.name = "spinPart";
    const coil1 = new THREE.Mesh(
      getGeo("tl_c1", () => new THREE.TorusGeometry(0.52, 0.065, 8, 20)),
      goldMat
    );
    coil1.rotation.x = Math.PI / 2;
    coil1.position.y = 1.32;
    const coil2 = new THREE.Mesh(
      getGeo("tl_c2", () => new THREE.TorusGeometry(0.38, 0.055, 8, 20)),
      getMat(accent, 0.72, 0.18, 0x4f46e5, 1.2)
    );
    coil2.rotation.x = Math.PI / 2;
    coil2.position.y = 1.75;
    coilGroup.add(coil1, coil2);
    body.add(coilGroup);

    const orb = new THREE.Mesh(
      getGeo("tl_orb", () => new THREE.SphereGeometry(0.27, 12, 12)),
      getMat(0xe0f2fe, 0.2, 0.08, 0x60a5fa, 1.65)
    );
    orb.position.y = 2.28;
    body.add(orb);
  } else if (archetype === "flame") {
    const pillar = new THREE.Mesh(
      getGeo("tfl_pil", () => new THREE.CylinderGeometry(0.5, 0.68, 1.35, 8)),
      darkStoneMat
    );
    pillar.position.y = 0.68;
    pillar.castShadow = true;
    body.add(pillar);

    // 4 iron dragon ribs around brazier
    const ribGeo = getGeo("tfl_rib", () => new THREE.BoxGeometry(0.12, 0.68, 0.12));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const rib = new THREE.Mesh(ribGeo, goldMat);
      rib.position.set(Math.cos(a) * 0.56, 1.32, Math.sin(a) * 0.56);
      rib.rotation.z = -Math.cos(a) * 0.25;
      rib.rotation.x = Math.sin(a) * 0.25;
      body.add(rib);
    }

    const bowl = new THREE.Mesh(
      getGeo("tfl_bowl", () => new THREE.CylinderGeometry(0.7, 0.44, 0.34, 8)),
      getMat(0x27272a, 0.72, 0.35)
    );
    bowl.position.y = 1.48;
    body.add(bowl);

    // Layered flame cones
    const flameGroup = new THREE.Group();
    flameGroup.name = "spinPart";
    flameGroup.position.y = 1.72;
    const outerFlame = new THREE.Mesh(
      getGeo("tfl_out", () => new THREE.ConeGeometry(0.45, 0.98, 7)),
      getMat(0xf97316, 0, 0.3, 0xea580c, 1.25)
    );
    outerFlame.position.y = 0.42;
    const innerFlame = new THREE.Mesh(
      getGeo("tfl_in", () => new THREE.ConeGeometry(0.24, 0.68, 6)),
      getMat(0xfef08a, 0, 0.2, 0xfacc15, 1.8)
    );
    innerFlame.position.y = 0.34;
    flameGroup.add(outerFlame, innerFlame);
    body.add(flameGroup);
  } else if (archetype === "cannon") {
    const bunker = new THREE.Mesh(
      getGeo("tc_bunk", () => new THREE.CylinderGeometry(0.7, 0.82, 0.95, 8)),
      stoneMat
    );
    bunker.position.y = 0.48;
    bunker.castShadow = true;
    body.add(bunker);

    const turret = new THREE.Group();
    turret.name = "turretPart";
    turret.position.y = 1.06;

    const dome = new THREE.Mesh(
      getGeo("tc_dome", () => new THREE.SphereGeometry(0.5, 12, 8)),
      getMat(0x3f4959, 0.72, 0.36)
    );
    dome.castShadow = true;
    turret.add(dome);

    const barrel = new THREE.Mesh(
      getGeo("tc_bar", () => new THREE.CylinderGeometry(0.15, 0.2, 1.06, 10)),
      getMat(0x1e2530, 0.88, 0.25)
    );
    barrel.rotation.z = Math.PI / 2 - 0.14;
    barrel.position.set(0.56, 0.12, 0);
    turret.add(barrel);

    const muzzle = new THREE.Mesh(
      getGeo("tc_muz", () => new THREE.TorusGeometry(0.16, 0.04, 8, 14)),
      goldMat
    );
    muzzle.rotation.y = Math.PI / 2;
    muzzle.position.set(1.06, 0.19, 0);
    turret.add(muzzle);

    body.add(turret);
  } else if (archetype === "aura") {
    const obelisk = new THREE.Mesh(
      getGeo("tau_ob", () => new THREE.CylinderGeometry(0.16, 0.48, 1.9, 4)),
      getMat(0x2d4a46, 0.35, 0.42, 0x0f766e, 0.3, "stone")
    );
    obelisk.position.y = 0.95;
    obelisk.castShadow = true;
    body.add(obelisk);

    const floorRune = new THREE.Mesh(
      getGeo("tau_rune", () => new THREE.PlaneGeometry(2.5, 2.5)),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture("#2dd4bf"),
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    floorRune.rotation.x = -Math.PI / 2;
    floorRune.position.y = -0.26;
    floorRune.name = "spinPart";
    body.add(floorRune);

    const crystal = new THREE.Mesh(
      getGeo("tau_cry", () => new THREE.OctahedronGeometry(0.28, 0)),
      getMat(accent, 0.2, 0.12, 0x14b8a6, 1.45)
    );
    crystal.position.y = 2.15;
    body.add(crystal);
  } else if (archetype === "wish") {
    const altar = new THREE.Mesh(
      getGeo("tw_altar", () => new THREE.CylinderGeometry(0.7, 0.84, 0.68, 6)),
      getMat(0x2f5e3b, 0.3, 0.55, 0x14532d, 0.25, "stone")
    );
    altar.position.y = 0.34;
    altar.castShadow = true;
    body.add(altar);

    const dragonRing = new THREE.Mesh(
      getGeo("tw_ring", () => new THREE.TorusGeometry(0.68, 0.08, 8, 24)),
      goldMat
    );
    dragonRing.position.y = 1.42;
    dragonRing.name = "spinPart";
    body.add(dragonRing);

    const pearl = new THREE.Mesh(
      getGeo("tw_orb", () => new THREE.SphereGeometry(0.42, 16, 16)),
      getMat(0x6ee7b7, 0.15, 0.1, 0x10b981, 1.5)
    );
    pearl.position.y = 1.42;
    body.add(pearl);
  } else if (archetype === "hero") {
    const ped = new THREE.Mesh(
      getGeo("th_ped", () => new THREE.CylinderGeometry(0.55, 0.72, 0.58, 8)),
      stoneMat
    );
    ped.position.y = 0.29;
    ped.castShadow = true;
    body.add(ped);

    const torso = new THREE.Mesh(
      getGeo("th_tor", () => new THREE.CylinderGeometry(0.32, 0.42, 1.1, 8)),
      getMat(teamCol, 0.55, 0.32)
    );
    torso.position.y = 1.08;
    torso.castShadow = true;
    body.add(torso);

    const chestGold = new THREE.Mesh(
      getGeo("th_ch", () => new THREE.BoxGeometry(0.58, 0.48, 0.44)),
      goldMat
    );
    chestGold.position.y = 1.32;
    body.add(chestGold);

    const head = new THREE.Mesh(
      getGeo("th_hd", () => new THREE.SphereGeometry(0.24, 10, 10)),
      getMat(0xfde68a, 0.35, 0.32)
    );
    head.position.y = 1.88;
    body.add(head);

    // Hero weapon blade
    const blade = new THREE.Mesh(
      getGeo("th_bl", () => new THREE.BoxGeometry(0.08, 1.15, 0.16)),
      getMat(0xfef08a, 0.9, 0.18, 0xf59e0b, 0.7)
    );
    blade.position.set(0.52, 1.65, 0.18);
    blade.rotation.z = -0.25;
    body.add(blade);

    const halo = new THREE.Mesh(
      getGeo("th_hl", () => new THREE.TorusGeometry(0.54, 0.055, 8, 24)),
      goldMat
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.3;
    halo.name = "spinPart";
    body.add(halo);
  } else if (archetype === "melee") {
    const base = new THREE.Mesh(
      getGeo("tm_base", () => new THREE.BoxGeometry(0.95, 0.9, 0.95)),
      darkStoneMat
    );
    base.position.y = 0.45;
    base.castShadow = true;
    body.add(base);

    const bladeGeo = getGeo("tm_bl", () => new THREE.BoxGeometry(0.14, 1.55, 0.24));
    const bladeMat = getMat(0xf1f5f9, 0.85, 0.2, accent, 0.4);
    const b1 = new THREE.Mesh(bladeGeo, bladeMat);
    b1.position.y = 1.45;
    b1.rotation.z = 0.45;
    const b2 = b1.clone();
    b2.rotation.z = -0.45;
    body.add(b1, b2);

    const banner = new THREE.Mesh(
      getGeo("tm_bn", () => new THREE.OctahedronGeometry(0.32, 0)),
      getMat(accent, 0.3, 0.3, 0x9f1239, 0.9)
    );
    banner.position.y = 2.08;
    banner.name = "spinPart";
    body.add(banner);
  } else {
    // magic — 4 distinct stylized silhouettes keyed by defId so towers read uniquely
    if (magicVariant === 0) {
      // Crystal Spire
      const base = new THREE.Mesh(
        getGeo("tmg_base", () => new THREE.CylinderGeometry(0.36, 0.62, 0.95, 6)),
        stoneMat
      );
      base.position.y = 0.48;
      base.castShadow = true;
      body.add(base);

      const spire = new THREE.Mesh(
        getGeo("tmg_sp", () => new THREE.ConeGeometry(0.46, 1.55, 6)),
        getMat(accent, 0.35, 0.28, 0x0d9488, 0.55)
      );
      spire.position.y = 1.42;
      spire.castShadow = true;
      body.add(spire);

      const gem = new THREE.Mesh(
        getGeo("tmg_gm", () => new THREE.OctahedronGeometry(0.28, 0)),
        getMat(0xe0f7fa, 0.15, 0.08, 0x2dd4bf, 1.45)
      );
      gem.position.y = 2.42;
      gem.name = "spinPart";
      body.add(gem);
    } else if (magicVariant === 1) {
      // Floating Astrolabe Obelisk
      const ped = new THREE.Mesh(
        getGeo("tmg1_ped", () => new THREE.CylinderGeometry(0.42, 0.64, 1.15, 8)),
        stoneMat
      );
      ped.position.y = 0.58;
      ped.castShadow = true;
      body.add(ped);

      const ringOuter = new THREE.Mesh(
        getGeo("tmg1_ro", () => new THREE.TorusGeometry(0.56, 0.06, 8, 20)),
        goldMat
      );
      ringOuter.position.y = 1.65;
      ringOuter.name = "spinPart";
      body.add(ringOuter);

      const core = new THREE.Mesh(
        getGeo("tmg1_cr", () => new THREE.OctahedronGeometry(0.3, 0)),
        getMat(0x7dd3fc, 0.2, 0.1, 0x0284c7, 1.5)
      );
      core.position.y = 1.65;
      body.add(core);
    } else if (magicVariant === 2) {
      // Twin-Pronged Arcane Pylon
      const base = new THREE.Mesh(
        getGeo("tmg2_base", () => new THREE.BoxGeometry(1.12, 0.56, 0.86)),
        stoneMat
      );
      base.position.y = 0.28;
      base.castShadow = true;
      body.add(base);

      const prongGeo = getGeo("tmg2_pr", () => new THREE.BoxGeometry(0.26, 1.75, 0.34));
      const pL = new THREE.Mesh(prongGeo, stoneMat);
      pL.position.set(-0.38, 1.25, 0);
      pL.rotation.z = 0.08;
      pL.castShadow = true;
      const pR = pL.clone();
      pR.position.x = 0.38;
      pR.rotation.z = -0.08;
      body.add(pL, pR);

      const prism = new THREE.Mesh(
        getGeo("tmg2_ps", () => new THREE.OctahedronGeometry(0.34, 0)),
        getMat(0xfde68a, 0.25, 0.12, 0xf59e0b, 1.35)
      );
      prism.scale.set(0.75, 1.35, 0.75);
      prism.position.y = 1.75;
      prism.name = "spinPart";
      body.add(prism);
    } else {
      // Stepped Eastern Shrine Pagoda
      const base = new THREE.Mesh(
        getGeo("tmg3_b", () => new THREE.BoxGeometry(0.96, 0.82, 0.96)),
        getMat(0x8c2d19, 0.2, 0.55)
      );
      base.position.y = 0.41;
      base.castShadow = true;
      body.add(base);

      const eave1 = new THREE.Mesh(
        getGeo("tmg3_e1", () => new THREE.ConeGeometry(1.06, 0.36, 4)),
        getMat(0x27333e, 0.3, 0.6)
      );
      eave1.rotation.y = Math.PI / 4;
      eave1.position.y = 0.98;
      eave1.castShadow = true;
      body.add(eave1);

      const upper = new THREE.Mesh(
        getGeo("tmg3_u", () => new THREE.BoxGeometry(0.62, 0.68, 0.62)),
        timberMat
      );
      upper.position.y = 1.4;
      body.add(upper);

      const eave2 = new THREE.Mesh(
        getGeo("tmg3_e2", () => new THREE.ConeGeometry(0.8, 0.42, 4)),
        goldMat
      );
      eave2.rotation.y = Math.PI / 4;
      eave2.position.y = 1.9;
      eave2.castShadow = true;
      body.add(eave2);

      const lantern = new THREE.Mesh(
        getGeo("tmg3_lt", () => new THREE.SphereGeometry(0.2, 10, 10)),
        getMat(0xfef08a, 0.1, 0.1, 0xf59e0b, 1.55)
      );
      lantern.position.y = 2.28;
      lantern.name = "spinPart";
      body.add(lantern);
    }
  }

  // Tier progression accents (T2 metallic trim, T3 rune ring, T4 golden crown)
  if (clampedTier >= 2) {
    const collar = new THREE.Mesh(
      getGeo("t_t2_col", () => new THREE.TorusGeometry(0.66, 0.04, 6, 20)),
      clampedTier >= 4 ? goldMat : getMat(0xcbd5e1, 0.78, 0.25)
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.06;
    body.add(collar);
  }
  if (clampedTier >= 3) {
    const rune = new THREE.Mesh(
      getGeo("t_t3_rune", () => new THREE.PlaneGeometry(2.15, 2.15)),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture(clampedTier >= 4 ? "#facc15" : "#38bdf8"),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = -0.28;
    body.add(rune);
  }
  if (clampedTier >= 4) {
    const crown = new THREE.Mesh(
      getGeo("t_t4_cr", () => new THREE.TorusGeometry(0.76, 0.055, 8, 24)),
      getMat(0xfde047, 0.88, 0.18, 0xd97706, 1.1, "gold")
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.35;
    body.add(crown);
  }

  g.add(body);

  // Selection ring (hidden unless selected)
  const selRing = new THREE.Mesh(
    getGeo("t_sel_ring", () => new THREE.RingGeometry(1.06, 1.28, 32)),
    getBasicMat(0x35ff4f, 0.92, true)
  );
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.07;
  selRing.visible = false;
  selRing.name = "selRing";
  g.add(selRing);

  return g;
}

/**
 * Returns a clean translucent hologram tower mesh for build placement preview.
 */
export function createTowerGhostMesh(
  archetype: TowerArchetype,
  tier: number,
  variantKey?: string
): THREE.Group {
  const ghost = createTowerMesh(archetype, tier, "#22c55e", variantKey);
  const holoMat = new THREE.MeshBasicMaterial({
    color: 0x35ff4f,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  ghost.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      if (obj.name === "selRing") {
        obj.visible = false;
      } else {
        obj.material = holoMat;
      }
    }
  });
  ghost.userData.holoMat = holoMat;
  return ghost;
}

// ============================================================================
// Creep & Boss Meshes
// ============================================================================

export function createCreepMesh(
  isBoss: boolean,
  isFlying: boolean,
  waveNumber: number,
  tintHex: number
): THREE.Group {
  const g = new THREE.Group();

  // Ground shadow
  const shadow = new THREE.Mesh(
    getGeo(isBoss ? "c_sh_boss" : "c_sh_norm", () => new THREE.CircleGeometry(isBoss ? 1.25 : 0.48, 16)),
    getBasicMat(0x000000, isBoss ? 0.48 : 0.36, false)
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);

  // Debuff status ring (hidden unless slowed / burning / armor-broken)
  const statusGlow = new THREE.Mesh(
    getGeo(isBoss ? "c_st_boss" : "c_st_norm", () =>
      new THREE.RingGeometry(isBoss ? 1.0 : 0.46, isBoss ? 1.18 : 0.6, 18)
    ),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  statusGlow.rotation.x = -Math.PI / 2;
  statusGlow.position.y = 0.07;
  statusGlow.visible = false;
  statusGlow.name = "statusGlow";
  g.add(statusGlow);

  const body = new THREE.Group();
  body.name = "body";
  body.position.y = isFlying ? 2.15 : 0;

  const goldMat = getMat(0xf0c95f, 0.8, 0.25, 0x6b4b0e, 0.2, "gold");

  if (isBoss) {
    // Pulsing double crimson-gold boss aura
    const bossRingGroup = new THREE.Group();
    bossRingGroup.name = "bossRing";
    const auraOuter = new THREE.Mesh(
      getGeo("cb_aura_out", () => new THREE.RingGeometry(1.18, 1.48, 28)),
      getBasicMat(0xef4444, 0.82, true)
    );
    auraOuter.rotation.x = -Math.PI / 2;
    auraOuter.position.y = 0.08;
    const auraInner = new THREE.Mesh(
      getGeo("cb_aura_in", () => new THREE.RingGeometry(0.92, 1.06, 24)),
      getBasicMat(0xfacc15, 0.72, true)
    );
    auraInner.rotation.x = -Math.PI / 2;
    auraInner.position.y = 0.09;
    bossRingGroup.add(auraOuter, auraInner);
    g.add(bossRingGroup);

    const wave = waveNumber;
    if (wave === 10) {
      // Wave 10: Red Bull / Tauren Chieftain
      const torso = new THREE.Mesh(
        getGeo("cb10_tor", () => new THREE.BoxGeometry(1.25, 1.25, 0.92)),
        getMat(0xb91c1c, 0.25, 0.55, 0x450a0a, 0.25)
      );
      torso.position.y = 0.9;
      torso.castShadow = true;
      const head = new THREE.Mesh(
        getGeo("cb10_hd", () => new THREE.BoxGeometry(0.72, 0.65, 0.78)),
        getMat(0x7f1d1d, 0.2, 0.6)
      );
      head.position.set(0, 1.72, 0.14);
      const hornGeo = getGeo("cb10_hrn", () => new THREE.ConeGeometry(0.16, 0.85, 7));
      const hornL = new THREE.Mesh(hornGeo, getMat(0xfef3c7, 0.15, 0.4));
      hornL.position.set(-0.56, 2.02, 0.22);
      hornL.rotation.z = 0.72;
      const hornR = hornL.clone();
      hornR.position.x = 0.56;
      hornR.rotation.z = -0.72;
      const totem = new THREE.Mesh(
        getGeo("cb10_tot", () => new THREE.CylinderGeometry(0.18, 0.22, 2.1, 7)),
        getMat(0x5c3d22, 0.1, 0.8, 0, 0, "timber")
      );
      totem.position.set(0.88, 1.35, -0.15);
      totem.rotation.z = -0.22;
      body.add(torso, head, hornL, hornR, totem);
    } else if (wave === 20) {
      // Wave 20: Skeleton King
      const ribcage = new THREE.Mesh(
        getGeo("cb20_rib", () => new THREE.CylinderGeometry(0.56, 0.36, 1.25, 8)),
        getMat(0xe5e7eb, 0.2, 0.55)
      );
      ribcage.position.y = 0.92;
      ribcage.castShadow = true;
      const skull = new THREE.Mesh(
        getGeo("cb20_sk", () => new THREE.SphereGeometry(0.42, 10, 10)),
        getMat(0xf3f4f6, 0.15, 0.5)
      );
      skull.position.y = 1.78;
      const crown = new THREE.Mesh(
        getGeo("cb20_cr", () => new THREE.CylinderGeometry(0.44, 0.38, 0.34, 6)),
        goldMat
      );
      crown.position.y = 2.16;
      const scytheShaft = new THREE.Mesh(
        getGeo("cb20_ss", () => new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6)),
        getMat(0x1f2937, 0.5, 0.4)
      );
      scytheShaft.position.set(0.76, 1.3, 0.15);
      scytheShaft.rotation.z = -0.12;
      const blade = new THREE.Mesh(
        getGeo("cb20_sb", () => new THREE.BoxGeometry(0.95, 0.22, 0.08)),
        getMat(0x7dd3fc, 0.7, 0.2, 0x0284c7, 0.9)
      );
      blade.position.set(0.48, 2.4, 0.15);
      blade.rotation.z = 0.22;
      body.add(ribcage, skull, crown, scytheShaft, blade);
    } else if (wave === 30) {
      // Wave 30: Bandit Lord
      const cloak = new THREE.Mesh(
        getGeo("cb30_cl", () => new THREE.ConeGeometry(0.78, 1.68, 8)),
        getMat(0x1f2430, 0.25, 0.6)
      );
      cloak.position.y = 0.88;
      cloak.castShadow = true;
      const mantle = new THREE.Mesh(
        getGeo("cb30_mt", () => new THREE.BoxGeometry(1.18, 0.36, 0.78)),
        getMat(0x7c2d12, 0.4, 0.45)
      );
      mantle.position.y = 1.48;
      const head = new THREE.Mesh(
        getGeo("cb30_hd", () => new THREE.SphereGeometry(0.36, 10, 10)),
        getMat(0x0f172a, 0.15, 0.6)
      );
      head.position.y = 1.86;
      const bladeGeo = getGeo("cb30_bl", () => new THREE.BoxGeometry(0.12, 1.15, 0.18));
      const bladeMat = getMat(0xe2e8f0, 0.88, 0.18, 0xef4444, 0.45);
      const bL = new THREE.Mesh(bladeGeo, bladeMat);
      bL.position.set(-0.76, 1.25, 0.28);
      bL.rotation.z = 0.48;
      const bR = bL.clone();
      bR.position.x = 0.76;
      bR.rotation.z = -0.48;
      body.add(cloak, mantle, head, bL, bR);
    } else if (wave === 40) {
      // Wave 40: Demon Siege Chariot
      const hull = new THREE.Mesh(
        getGeo("cb40_hull", () => new THREE.BoxGeometry(1.25, 0.82, 1.75)),
        getMat(0x27272a, 0.7, 0.35, 0x7f1d1d, 0.35)
      );
      hull.position.y = 0.78;
      hull.castShadow = true;
      const wheelGeo = getGeo("cb40_wh", () => new THREE.CylinderGeometry(0.48, 0.48, 0.22, 12));
      const wheelMat = getMat(0xef4444, 0.5, 0.3, 0x991b1b, 0.8);
      for (const [wx, wz] of [
        [-0.75, -0.58],
        [0.75, -0.58],
        [-0.75, 0.58],
        [0.75, 0.58],
      ]) {
        const wh = new THREE.Mesh(wheelGeo, wheelMat);
        wh.rotation.z = Math.PI / 2;
        wh.position.set(wx, 0.48, wz);
        body.add(wh);
      }
      const cannon = new THREE.Mesh(
        getGeo("cb40_can", () => new THREE.CylinderGeometry(0.22, 0.32, 1.35, 8)),
        getMat(0x18181b, 0.85, 0.25)
      );
      cannon.rotation.x = Math.PI / 2 - 0.18;
      cannon.position.set(0, 1.32, 0.4);
      const spikes = new THREE.Mesh(
        getGeo("cb40_sp", () => new THREE.ConeGeometry(0.22, 0.65, 5)),
        getMat(0xf97316, 0.3, 0.3, 0xea580c, 1.2)
      );
      spikes.position.set(0, 1.45, -0.55);
      body.add(hull, cannon, spikes);
    } else {
      // Wave 50 (or fallback): Brewmaster Panda Final Boss
      const belly = new THREE.Mesh(
        getGeo("cb50_bel", () => new THREE.SphereGeometry(0.76, 12, 12)),
        getMat(0xf8fafc, 0.1, 0.65)
      );
      belly.scale.set(1.05, 1.0, 0.92);
      belly.position.y = 0.85;
      belly.castShadow = true;
      const vest = new THREE.Mesh(
        getGeo("cb50_vest", () => new THREE.CylinderGeometry(0.72, 0.78, 0.55, 10)),
        getMat(0x991b1b, 0.25, 0.55)
      );
      vest.position.y = 1.08;
      const head = new THREE.Mesh(
        getGeo("cb50_hd", () => new THREE.SphereGeometry(0.46, 12, 10)),
        getMat(0xf8fafc, 0.1, 0.65)
      );
      head.position.y = 1.72;
      const earGeo = getGeo("cb50_ear", () => new THREE.SphereGeometry(0.14, 8, 8));
      const earMat = getMat(0x111827, 0.1, 0.7);
      const eL = new THREE.Mesh(earGeo, earMat);
      eL.position.set(-0.34, 2.08, 0);
      const eR = eL.clone();
      eR.position.x = 0.34;
      const hat = new THREE.Mesh(
        getGeo("cb50_hat", () => new THREE.ConeGeometry(0.95, 0.44, 12)),
        getMat(0xd9a441, 0.2, 0.65)
      );
      hat.position.y = 2.24;
      const qiHalo = new THREE.Mesh(
        getGeo("cb50_qi", () => new THREE.TorusGeometry(1.12, 0.06, 8, 28)),
        getMat(0xfde047, 0.8, 0.18, 0xf59e0b, 1.25)
      );
      qiHalo.position.set(0, 1.75, -0.35);
      qiHalo.name = "spinPart";
      const keg = new THREE.Mesh(
        getGeo("cb50_keg", () => new THREE.CylinderGeometry(0.32, 0.32, 0.72, 10)),
        getMat(0x7c4a1f, 0.15, 0.78, 0, 0, "timber")
      );
      keg.position.set(-0.78, 1.28, -0.2);
      keg.rotation.z = 0.25;
      body.add(belly, vest, head, eL, eR, hat, qiHalo, keg);
    }
  } else if (isFlying) {
    // Winged wyvern / drake with symmetric articulated wingL & wingR
    const hull = new THREE.Mesh(
      getGeo("cf_hull", () => new THREE.OctahedronGeometry(0.36, 0)),
      getMat(tintHex, 0.3, 0.4)
    );
    hull.scale.set(0.82, 0.72, 1.55);
    body.add(hull);

    const crest = new THREE.Mesh(
      getGeo("cf_cr", () => new THREE.ConeGeometry(0.18, 0.42, 5)),
      getMat(0xbae6fd, 0.3, 0.35, 0x0284c7, 0.4)
    );
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0, 0.14, 0.56);
    body.add(crest);

    const tail = new THREE.Mesh(
      getGeo("cf_tl", () => new THREE.ConeGeometry(0.12, 0.65, 5)),
      getMat(tintHex, 0.25, 0.45)
    );
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.02, -0.68);
    body.add(tail);

    const wingGeo = getGeo("cf_wing", () => new THREE.BoxGeometry(0.78, 0.06, 0.42));
    const wingMat = getMat(0xbae6fd, 0.2, 0.4, 0x0284c7, 0.25);

    const wingL = new THREE.Group();
    wingL.name = "wingL";
    wingL.position.set(-0.22, 0.08, 0.05);
    const wlMesh = new THREE.Mesh(wingGeo, wingMat);
    wlMesh.position.x = -0.36;
    wingL.add(wlMesh);

    const wingR = new THREE.Group();
    wingR.name = "wingR";
    wingR.position.set(0.22, 0.08, 0.05);
    const wrMesh = new THREE.Mesh(wingGeo, wingMat);
    wrMesh.position.x = 0.36;
    wingR.add(wrMesh);

    body.add(wingL, wingR);
  } else {
    // 3 distinct ground creep silhouettes by waveNumber % 3
    const variant = waveNumber % 3;
    if (variant === 0) {
      // Armored Footman with shield & helm
      const torso = new THREE.Mesh(
        getGeo("cg0_tor", () => new THREE.CapsuleGeometry(0.28, 0.42, 4, 8)),
        getMat(tintHex, 0.35, 0.5)
      );
      torso.position.y = 0.48;
      torso.castShadow = true;
      const helm = new THREE.Mesh(
        getGeo("cg0_hlm", () => new THREE.ConeGeometry(0.25, 0.36, 7)),
        getMat(0x94a3b8, 0.65, 0.32)
      );
      helm.position.y = 1.02;
      const shield = new THREE.Mesh(
        getGeo("cg0_sh", () => new THREE.BoxGeometry(0.1, 0.48, 0.36)),
        getMat(0xd4a446, 0.65, 0.32)
      );
      shield.position.set(-0.32, 0.52, 0.14);
      body.add(torso, helm, shield);
    } else if (variant === 1) {
      // Broad-shouldered Brute / Golem with horns
      const torso = new THREE.Mesh(
        getGeo("cg1_tor", () => new THREE.BoxGeometry(0.68, 0.68, 0.48)),
        getMat(tintHex, 0.18, 0.72)
      );
      torso.position.y = 0.5;
      torso.castShadow = true;
      const head = new THREE.Mesh(
        getGeo("cg1_hd", () => new THREE.BoxGeometry(0.36, 0.32, 0.34)),
        getMat(0xd6c7b2, 0.1, 0.7)
      );
      head.position.y = 0.96;
      const hGeo = getGeo("cg1_hrn", () => new THREE.ConeGeometry(0.08, 0.28, 5));
      const hL = new THREE.Mesh(hGeo, getMat(0xfef3c7, 0.1, 0.5));
      hL.position.set(-0.2, 1.12, 0.04);
      hL.rotation.z = 0.45;
      const hR = hL.clone();
      hR.position.x = 0.2;
      hR.rotation.z = -0.45;
      body.add(torso, head, hL, hR);
    } else {
      // Hooded Wraith / Cultist with staff
      const robe = new THREE.Mesh(
        getGeo("cg2_rb", () => new THREE.ConeGeometry(0.36, 0.96, 8)),
        getMat(tintHex, 0.15, 0.65)
      );
      robe.position.y = 0.5;
      robe.castShadow = true;
      const head = new THREE.Mesh(
        getGeo("cg2_hd", () => new THREE.SphereGeometry(0.2, 8, 8)),
        getMat(0x1f2937, 0.1, 0.7)
      );
      head.position.y = 0.96;
      const staff = new THREE.Mesh(
        getGeo("cg2_st", () => new THREE.CylinderGeometry(0.03, 0.035, 1.05, 5)),
        getMat(0x4b3621, 0.1, 0.85)
      );
      staff.position.set(0.32, 0.58, 0.12);
      body.add(robe, head, staff);
    }
  }

  g.add(body);
  return g;
}

// ============================================================================
// Archetype Projectiles
// ============================================================================

export function createProjectileMesh(archetype: TowerArchetype, isCrit: boolean): THREE.Mesh {
  const accent = isCrit ? 0xfef08a : getArchetypeColor(archetype);
  let geo: THREE.BufferGeometry;
  if (archetype === "archer") {
    geo = getGeo("p_arrow", () => {
      const g = new THREE.ConeGeometry(0.09, 0.58, 5);
      g.rotateX(Math.PI / 2);
      return g;
    });
  } else if (archetype === "frost") {
    geo = getGeo("p_frost", () => {
      const g = new THREE.OctahedronGeometry(0.18, 0);
      g.scale(0.65, 0.65, 1.65);
      return g;
    });
  } else if (archetype === "cannon") {
    geo = getGeo("p_cannon", () => new THREE.SphereGeometry(0.24, 10, 10));
  } else if (archetype === "flame") {
    geo = getGeo("p_flame", () => new THREE.IcosahedronGeometry(0.22, 0));
  } else if (archetype === "lightning") {
    geo = getGeo("p_light", () => {
      const g = new THREE.CylinderGeometry(0.06, 0.06, 0.52, 6);
      g.rotateX(Math.PI / 2);
      return g;
    });
  } else {
    geo = getGeo("p_arcane", () => new THREE.OctahedronGeometry(0.19, 0));
  }
  const mesh = new THREE.Mesh(
    geo,
    getBasicMat(archetype === "cannon" && !isCrit ? 0x262930 : accent, 1)
  );
  if (isCrit) {
    mesh.scale.setScalar(1.38);
  }
  return mesh;
}
