import * as THREE from "three";
import type { TowerArchetype } from "@green-td/engine";

export const ARCHETYPE_COLORS: Record<TowerArchetype, number> = {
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

/**
 * Procedural Warcraft III scalloped roof shingle texture (128x128 tiled arcs
 * with sunlit top bevel highlights and dark overlap shadows).
 */
export function getRoofTileTexture(baseHex: string, rimHex: string): THREE.CanvasTexture {
  const key = `roof_tile_${baseHex}_${rimHex}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW / 2;
    const cy = r * rowH;
    for (let c = -1; c <= cols; c++) {
      const cx = c * colW + offset;
      const n = hash2D(c + 17, r + 23);

      // Dark overlap shadow below shingle
      ctx.fillStyle = "rgba(8, 10, 16, 0.42)";
      ctx.beginPath();
      ctx.arc(cx + colW / 2, cy + rowH * 0.58, colW * 0.54, 0, Math.PI);
      ctx.fill();

      // Main shingle face with subtle per-tile brightness variance
      ctx.fillStyle = baseHex;
      ctx.beginPath();
      ctx.rect(cx + 0.5, cy, colW - 1, rowH * 0.55);
      ctx.arc(cx + colW / 2, cy + rowH * 0.52, colW * 0.48, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = n > 0.5 ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.11)";
      ctx.beginPath();
      ctx.rect(cx + 1, cy + 1, colW - 2, rowH * 0.5);
      ctx.fill();

      // Sunlit rim highlight along bottom scallop edge
      ctx.strokeStyle = rimHex;
      ctx.globalAlpha = 0.5 + n * 0.25;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx + colW / 2, cy + rowH * 0.48, colW * 0.44, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  texCache.set(key, tex);
  return tex;
}

/**
 * Bright warm Lordaeron cream-gray limestone masonry (authentic War3 Human buildings).
 */
export function getWar3HumanStoneTexture(): THREE.CanvasTexture {
  const key = "war3_human_stone";
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Warm charcoal mortar base
  ctx.fillStyle = "#5c564a";
  ctx.fillRect(0, 0, size, size);

  const rows = 5;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const n = hash2D(c + 31, r + 19);

      // Warm cream-gray Lordaeron limestone (#b8b09e .. #cbc4b4)
      const rr = 180 + Math.floor(n * 24);
      const gg = 172 + Math.floor(n * 24);
      const bb = 152 + Math.floor(n * 24);
      ctx.fillStyle = `rgb(${rr}, ${gg}, ${bb})`;
      ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      // Chunky hand-painted top & left bevel highlight
      ctx.fillStyle = "rgba(255, 250, 232, 0.34)";
      ctx.fillRect(bx + 2, by + 2, colW - 4, 3);
      ctx.fillRect(bx + 2, by + 2, 2.5, rowH - 4);

      // Bottom & right beveled stone shadow
      ctx.fillStyle = "rgba(58, 52, 42, 0.35)";
      ctx.fillRect(bx + 2, by + rowH - 5, colW - 4, 3);
      ctx.fillRect(bx + colW - 4.5, by + 2, 2.5, rowH - 4);
    }
  }

  // Subtle weathered speckles & faint lower moss tint
  for (let i = 0; i < 190; i++) {
    const sx = Math.floor(hash2D(i, 41) * size);
    const sy = Math.floor(hash2D(i, 43) * size);
    const isMoss = sy > size * 0.72 && hash2D(i, 47) > 0.55;
    ctx.fillStyle = isMoss
      ? "rgba(86, 114, 62, 0.24)"
      : i % 2 === 0
        ? "rgba(255, 252, 240, 0.1)"
        : "rgba(70, 62, 48, 0.11)";
    ctx.fillRect(sx, sy, isMoss ? 3 : 2, isMoss ? 3 : 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  texCache.set(key, tex);
  return tex;
}

/**
 * Iconic Warcraft III Human half-timbered stucco/plaster wall with oak frame & X-braces.
 */
export function getWar3HalfTimberTexture(): THREE.CanvasTexture {
  const key = "war3_half_timber";
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Warm cream plaster infill (#ded3ba)
  ctx.fillStyle = "#ded3ba";
  ctx.fillRect(0, 0, size, size);

  // Subtle painterly plaster mottling
  for (let i = 0; i < 180; i++) {
    const x = hash2D(i, 53) * size;
    const y = hash2D(i, 59) * size;
    const r = 4 + hash2D(i, 61) * 10;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255, 250, 238, 0.18)" : "rgba(155, 138, 108, 0.14)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal oak cross-braces
  ctx.strokeStyle = "#4a3019";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(8, size - 8);
  ctx.lineTo(size / 2, 8);
  ctx.lineTo(size - 8, size - 8);
  ctx.stroke();

  // Warm highlight streak on diagonal beams
  ctx.strokeStyle = "#7a5230";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(8, size - 11);
  ctx.lineTo(size / 2, 5);
  ctx.lineTo(size - 8, size - 11);
  ctx.stroke();

  // Chunky dark-oak border frame & central vertical stud
  ctx.fillStyle = "#4a3019";
  ctx.fillRect(0, 0, size, 12);
  ctx.fillRect(0, size - 12, size, 12);
  ctx.fillRect(0, 0, 12, size);
  ctx.fillRect(size - 12, 0, 12, size);
  ctx.fillRect(size / 2 - 5, 0, 10, size);

  // Subtle wood top highlight on beams
  ctx.fillStyle = "#875c35";
  ctx.fillRect(0, 2, size, 2.5);
  ctx.fillRect(0, size - 10, size, 2.5);
  ctx.fillRect(size / 2 - 3, 12, 2.5, size - 24);

  // Slight AO shadow cast by beams onto plaster
  ctx.fillStyle = "rgba(38, 24, 12, 0.25)";
  ctx.fillRect(12, 12, size - 24, 4);
  ctx.fillRect(12, 12, 4, size - 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  texCache.set(key, tex);
  return tex;
}

/**
 * Chunky overlapping medieval Warcraft III wood/slate roof shingles with grain & highlights.
 */
export function getWar3WoodShingleTexture(
  baseHex: string,
  highlightHex: string
): THREE.CanvasTexture {
  const key = `war3_shingle_${baseHex}_${highlightHex}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#162134";
  ctx.fillRect(0, 0, size, size);

  const rows = 7;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    const cy = r * rowH;
    for (let c = -1; c <= cols; c++) {
      const cx = c * colW + offset;
      const n = hash2D(c + 71, r + 73);

      // Overlap drop shadow below row
      ctx.fillStyle = "rgba(5, 8, 16, 0.52)";
      ctx.fillRect(cx + 1, cy + rowH - 3.5, colW - 2, 4);

      // Main chunky shingle rectangle
      ctx.fillStyle = baseHex;
      ctx.fillRect(cx + 1.2, cy + 0.5, colW - 2.4, rowH - 2.8);

      // Slight per-shingle tone variation
      ctx.fillStyle =
        n > 0.55
          ? "rgba(255, 255, 255, 0.13)"
          : n < 0.3
            ? "rgba(0, 0, 0, 0.16)"
            : "rgba(255, 255, 255, 0.04)";
      ctx.fillRect(cx + 1.2, cy + 0.5, colW - 2.4, rowH - 2.8);

      // Vertical hand-painted wood/slate grain lines
      ctx.fillStyle = "rgba(8, 14, 26, 0.18)";
      ctx.fillRect(cx + colW * 0.35, cy + 2, 1.2, rowH - 5);
      ctx.fillRect(cx + colW * 0.72, cy + 2, 1.2, rowH - 5);

      // Sunlit bottom lip highlight (gives chunky stylized War3 depth)
      ctx.fillStyle = highlightHex;
      ctx.globalAlpha = 0.45 + n * 0.3;
      ctx.fillRect(cx + 1.5, cy + rowH - 4.8, colW - 3, 2.2);
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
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

export type MatTexKind = "stone" | "gold" | "timber" | THREE.CanvasTexture;

export function getMat(
  color: number,
  metalness = 0.25,
  roughness = 0.55,
  emissive = 0x000000,
  emissiveInt = 0,
  texKind?: MatTexKind
): THREE.MeshStandardMaterial {
  const texKey =
    texKind instanceof THREE.CanvasTexture ? texKind.uuid : (texKind ?? "");
  const key = `${color}_${metalness}_${roughness}_${emissive}_${emissiveInt}_${texKey}`;
  let m = matCache.get(key);
  if (!m) {
    const map =
      texKind instanceof THREE.CanvasTexture
        ? texKind
        : texKind === "stone"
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

export function getBasicMat(
  color: number,
  opacity = 1,
  doubleSide = false,
  additive = false
): THREE.MeshBasicMaterial {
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

export function getGeo<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
  const existing = geoCache.get(key);
  if (existing) return existing as T;
  const g = factory();
  geoCache.set(key, g);
  return g;
}

export function createSelectionRing(): THREE.Mesh {
  const selRing = new THREE.Mesh(
    getGeo("t_sel_ring", () => new THREE.RingGeometry(1.06, 1.28, 32)),
    getBasicMat(0x35ff4f, 0.92, true)
  );
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.07;
  selRing.visible = false;
  selRing.name = "selRing";
  return selRing;
}
