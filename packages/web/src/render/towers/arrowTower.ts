import * as THREE from "three";
import {
  getBasicMat,
  getGeo,
  getMat,
  getRuneRingTexture,
  getWar3HalfTimberTexture,
  getWar3HumanStoneTexture,
  getWar3WoodShingleTexture,
} from "./materials";

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Helper: connects two 3D points with a box beam aligned strictly via quaternion (zero Euler bugs).
 */
function addBeamBetween(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  thickness: number,
  depth: number,
  mat: THREE.Material,
  geoKey: string
): void {
  const len = a.distanceTo(b);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const dir = new THREE.Vector3().subVectors(b, a).normalize();
  const beam = new THREE.Mesh(
    getGeo(`${geoKey}_${len.toFixed(3)}`, () => new THREE.BoxGeometry(thickness, len, depth)),
    mat
  );
  beam.position.copy(mid);
  beam.quaternion.setFromUnitVectors(UP, dir);
  beam.castShadow = true;
  parent.add(beam);
}

/**
 * Medieval Warcraft III heraldic banner hanging flush against a flat stone face.
 */
function addHeraldicBanner(
  parent: THREE.Object3D,
  teamCol: number,
  goldMat: THREE.MeshStandardMaterial,
  distFromCenter: number,
  yTop: number,
  width: number,
  height: number,
  rotY: number,
  withGoldBorder: boolean
): void {
  const g = new THREE.Group();
  g.rotation.y = rotY;

  const bar = new THREE.Mesh(
    getGeo(`ht_bbar_${width}`, () => new THREE.CylinderGeometry(0.022, 0.022, width + 0.12, 6)),
    goldMat
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, yTop, distFromCenter);
  g.add(bar);

  if (withGoldBorder) {
    const border = new THREE.Mesh(
      getGeo(`ht_bbrd_${width}_${height}`, () => new THREE.BoxGeometry(width + 0.06, height + 0.04, 0.022)),
      goldMat
    );
    border.position.set(0, yTop - height / 2, distFromCenter - 0.004);
    g.add(border);
  }

  const cloth = new THREE.Mesh(
    getGeo(`ht_bcl_${width}_${height}`, () => new THREE.BoxGeometry(width, height, 0.028)),
    getMat(teamCol, 0.12, 0.62)
  );
  cloth.position.set(0, yTop - height / 2, distFromCenter);
  cloth.castShadow = true;
  g.add(cloth);

  const tail = new THREE.Mesh(
    getGeo(`ht_btail_${width}`, () => new THREE.ConeGeometry(width * 0.5, width * 0.42, 4)),
    withGoldBorder ? goldMat : getMat(teamCol, 0.12, 0.62)
  );
  tail.rotation.z = Math.PI;
  tail.rotation.y = Math.PI / 4;
  tail.scale.set(1, 1, 0.12);
  tail.position.set(0, yTop - height - width * 0.18, distFromCenter);
  g.add(tail);

  parent.add(g);
}

/**
 * Miniature pitched Warcraft III dormer gable protruding cleanly from a roof slope.
 */
function addDormerGable(
  parent: THREE.Object3D,
  rotY: number,
  plasterMat: THREE.MeshStandardMaterial,
  oakMat: THREE.MeshStandardMaterial,
  roofMat: THREE.MeshStandardMaterial,
  ridgeMat: THREE.MeshStandardMaterial,
  slitMat: THREE.MeshBasicMaterial,
  level: 1 | 2 | 3 | 4
): void {
  const d = new THREE.Group();
  d.rotation.y = rotY;

  // Box extends deeply inside roof (z = 0.24) out past slope surface (z = 0.72)
  const box = new THREE.Mesh(
    getGeo("ht_dm_box", () => new THREE.BoxGeometry(0.32, 0.28, 0.48)),
    plasterMat
  );
  box.position.set(0, 2.34, 0.48);
  box.castShadow = true;
  d.add(box);

  // Dark oak vertical corner trim framing the dormer face
  const trimGeo = getGeo("ht_dm_tr", () => new THREE.BoxGeometry(0.045, 0.3, 0.04));
  for (const sx of [-1, 1]) {
    const tr = new THREE.Mesh(trimGeo, level >= 4 ? ridgeMat : oakMat);
    tr.position.set(sx * 0.15, 2.34, 0.72);
    d.add(tr);
  }

  // Dark recessed attic arrow-slit window
  const slit = new THREE.Mesh(
    getGeo("ht_dm_slit", () => new THREE.BoxGeometry(0.075, 0.18, 0.04)),
    slitMat
  );
  slit.position.set(0, 2.36, 0.725);
  d.add(slit);

  // Triangular gable peak front plate
  const gableShape = new THREE.Mesh(
    getGeo("ht_dm_gbl", () => new THREE.ConeGeometry(0.22, 0.18, 3)),
    plasterMat
  );
  gableShape.rotation.y = -Math.PI / 6;
  gableShape.scale.set(1.0, 1.0, 0.18);
  gableShape.position.set(0, 2.52, 0.7);
  d.add(gableShape);

  // Two angled miniature roof slabs forming the pitched dormer saddle roof
  const slabGeo = getGeo("ht_dm_slab", () => new THREE.BoxGeometry(0.26, 0.045, 0.54));
  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(slabGeo, roofMat);
    slab.position.set(side * 0.11, 2.54, 0.5);
    slab.rotation.z = side * -0.68;
    slab.castShadow = true;
    d.add(slab);
  }

  // Dormer ridge cap beam
  const ridge = new THREE.Mesh(
    getGeo("ht_dm_rdg", () => new THREE.BoxGeometry(0.05, 0.05, 0.56)),
    ridgeMat
  );
  ridge.position.set(0, 2.61, 0.5);
  d.add(ridge);

  parent.add(d);
}

/**
 * Gently waving War3 apex swallowtail pennant pivoted cleanly at the flagpole top.
 */
function addApexPennant(
  parent: THREE.Object3D,
  yRoofApex: number,
  poleHeight: number,
  teamCol: number,
  ironMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  level: 1 | 2 | 3 | 4
): void {
  // Chunky apex finial collar capping the shingle point cleanly
  const collar = new THREE.Mesh(
    getGeo("ht_apx_col", () => new THREE.CylinderGeometry(0.09, 0.16, 0.14, 8)),
    level >= 3 ? goldMat : ironMat
  );
  collar.position.y = yRoofApex - 0.02;
  parent.add(collar);

  // Slim flagpole
  const pole = new THREE.Mesh(
    getGeo(`ht_pole_${level}`, () => new THREE.CylinderGeometry(0.024, 0.032, poleHeight, 6)),
    level >= 3 ? goldMat : ironMat
  );
  pole.position.y = yRoofApex + poleHeight / 2;
  pole.castShadow = true;
  parent.add(pole);

  // Finial orb tip
  const orb = new THREE.Mesh(
    getGeo("ht_pole_orb", () => new THREE.SphereGeometry(0.055, 8, 8)),
    goldMat
  );
  orb.position.y = yRoofApex + poleHeight + 0.03;
  parent.add(orb);

  // Waving pennant group pivoted directly at flagpole axis
  const flagPivot = new THREE.Group();
  flagPivot.name = "flagPart";
  flagPivot.position.set(0, yRoofApex + poleHeight - 0.14, 0);

  const flagLen = 0.52 + (level - 1) * 0.06;
  const flagH = 0.24 + (level - 1) * 0.02;
  const teamMat = getMat(teamCol, 0.12, 0.62);

  if (level >= 2) {
    const trim = new THREE.Mesh(
      getGeo(`ht_ftrim_${level}`, () => new THREE.BoxGeometry(flagLen, flagH + 0.04, 0.022)),
      goldMat
    );
    trim.position.set(flagLen / 2, 0, 0);
    flagPivot.add(trim);
  }

  const cloth = new THREE.Mesh(
    getGeo(`ht_fcl_${level}`, () => new THREE.BoxGeometry(flagLen - 0.02, flagH, 0.03)),
    teamMat
  );
  cloth.position.set(flagLen / 2, 0, 0);
  cloth.castShadow = true;
  flagPivot.add(cloth);

  // Swallowtail V-cut ends (two small triangular points extending right)
  for (const sy of [-1, 1]) {
    const tail = new THREE.Mesh(
      getGeo("ht_ftail", () => new THREE.ConeGeometry(0.075, 0.18, 4)),
      level >= 3 ? goldMat : teamMat
    );
    tail.rotation.z = -Math.PI / 2;
    tail.scale.set(1, 1, 0.22);
    tail.position.set(flagLen + 0.06, sy * (flagH * 0.26), 0);
    flagPivot.add(tail);
  }

  parent.add(flagPivot);
}

/**
 * Authentic Warcraft III Human Guard Tower (`buildings\human\HumanTower\HumanTower.mdl`,
 * `Animprops: upgrade,first`) for `#1 箭塔` (`n019` / `n01E` / `n01F` / `n01G`).
 * Fits inside 2×2 tile footprint (plinth <= 1.84).
 * Uses `name = "towerBody"` at y=0.40 for ThreeScene attack recoil.
 */
export function buildArrowTower(level: 1 | 2 | 3 | 4, teamColorHex: string): THREE.Group {
  const g = new THREE.Group();
  const teamCol = new THREE.Color(teamColorHex).getHex();

  // Authentic warm Lordaeron palette
  const limestoneTex = getWar3HumanStoneTexture();
  const halfTimberTex = getWar3HalfTimberTexture();
  const shingleTex = getWar3WoodShingleTexture(
    level >= 4 ? "#163366" : level === 3 ? "#1b3d74" : "#234b86",
    level >= 3 ? "#f2cf78" : "#679be0"
  );

  const stoneMat = getMat(0xffffff, 0.08, 0.84, 0, 0, limestoneTex);
  const quoinMat = getMat(0x8e8677, 0.1, 0.86, 0, 0, limestoneTex);
  const plasterMat = getMat(0xffffff, 0.05, 0.88, 0, 0, halfTimberTex);
  const plainPlasterMat = getMat(0xdcd0b6, 0.04, 0.9);
  const oakMat = getMat(0x6b4524, 0.08, 0.84, 0, 0, "timber");
  const darkOakMat = getMat(0x4a2f17, 0.08, 0.88, 0, 0, "timber");
  const roofMat = getMat(0xffffff, level >= 3 ? 0.22 : 0.12, level >= 3 ? 0.48 : 0.66, 0, 0, shingleTex);
  const ironMat = getMat(0x3a414c, 0.72, 0.38);
  const steelMat = getMat(0xb0bac8, 0.8, 0.28);
  const goldMat = getMat(0xecc25c, 0.82, 0.24, 0x5c3e08, 0.18, "gold");
  const slitMat = getBasicMat(0x14110f, 1);
  const torchGlow = getMat(0xfde68a, 0.1, 0.2, 0xf97316, 1.85);
  const teamMat = getMat(teamCol, 0.16, 0.58);

  const cornerDirs: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  // Subtle Warcraft III golden ground aura ring ONLY on Lv.4 MAX (no floating sci-fi rings)
  if (level === 4) {
    const aura = new THREE.Mesh(
      getGeo("ht_lv4_aura", () => new THREE.PlaneGeometry(2.55, 2.55)),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture("#facc15"),
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.055;
    g.add(aura);
  }

  // ========================================================================
  // 1. Stepped Lordaeron Limestone Plinth (y = 0 .. 0.40)
  // ========================================================================
  const pSize = level === 1 ? 1.68 : level === 2 ? 1.72 : level === 3 ? 1.78 : 1.82;
  const baseBlock = new THREE.Mesh(
    getGeo(`ht_pl_${level}`, () => new THREE.BoxGeometry(pSize, 0.3, pSize)),
    stoneMat
  );
  baseBlock.position.y = 0.15;
  baseBlock.castShadow = true;
  baseBlock.receiveShadow = true;
  g.add(baseBlock);

  const capSize = pSize - 0.14;
  const capBlock = new THREE.Mesh(
    getGeo(`ht_pcap_${level}`, () => new THREE.BoxGeometry(capSize, 0.1, capSize)),
    level >= 4 ? goldMat : quoinMat
  );
  capBlock.position.y = 0.35;
  capBlock.receiveShadow = true;
  g.add(capBlock);

  // Corner masonry quoins (Lv.3-4 upgrade to armored heraldic shield plinths)
  const qOff = pSize / 2 - 0.09;
  for (const [sx, sz] of cornerDirs) {
    const qH = level >= 3 ? 0.48 : 0.38;
    const quoin = new THREE.Mesh(
      getGeo(`ht_q_${level}`, () => new THREE.BoxGeometry(0.28, qH, 0.28)),
      level >= 4 ? stoneMat : quoinMat
    );
    quoin.position.set(sx * qOff, qH / 2, sz * qOff);
    quoin.castShadow = true;
    g.add(quoin);

    if (level >= 3) {
      const cap = new THREE.Mesh(
        getGeo("ht_qcap", () => new THREE.BoxGeometry(0.32, 0.07, 0.32)),
        goldMat
      );
      cap.position.set(sx * qOff, qH + 0.035, sz * qOff);
      g.add(cap);

      // Small team-color heraldry crest facing outward
      const crest = new THREE.Mesh(
        getGeo("ht_qcr", () => new THREE.BoxGeometry(0.14, 0.2, 0.04)),
        teamMat
      );
      crest.position.set(sx * qOff, qH * 0.56, sz * (qOff + 0.14));
      g.add(crest);
    }
  }

  // ========================================================================
  // 2. Superstructure (`towerBody` starts at y = 0.40, scales with U9 modelScale)
  // ========================================================================
  const body = new THREE.Group();
  body.name = "towerBody";
  body.position.y = 0.4;
  // Mirrors U9_眾神V4.30 HumanTower modelScale progression (0.60 -> 0.66 -> 0.73 -> 0.85)
  const tierScale = level === 1 ? 0.9 : level === 2 ? 0.98 : level === 3 ? 1.06 : 1.14;
  body.scale.setScalar(tierScale);

  // ── Tapered Square Limestone Watchtower Shaft (y = 0 .. 1.18) ──
  const shaft = new THREE.Mesh(
    getGeo("ht_shaft", () => new THREE.CylinderGeometry(0.56, 0.72, 1.18, 4)),
    stoneMat
  );
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = 0.59;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  body.add(shaft);

  // Alternating protruding corner stone quoins up all 4 diagonal corners
  const quoinLevels = [0.18, 0.44, 0.7, 0.96];
  for (let qi = 0; qi < quoinLevels.length; qi++) {
    const qy = quoinLevels[qi];
    const r = 0.72 - (qy / 1.18) * 0.16;
    const d = r * Math.SQRT1_2;
    const qSize = qi % 2 === 0 ? 0.17 : 0.13;
    const qBlockGeo = getGeo(`ht_sq_${qi % 2}`, () => new THREE.BoxGeometry(qSize, 0.14, qSize));
    for (const [sx, sz] of cornerDirs) {
      const qb = new THREE.Mesh(qBlockGeo, level >= 4 && qi % 2 === 1 ? goldMat : quoinMat);
      qb.position.set(sx * d, qy, sz * d);
      qb.castShadow = true;
      body.add(qb);
    }
  }

  // Horizontal limestone belt molding near top of shaft
  const belt = new THREE.Mesh(
    getGeo("ht_belt", () => new THREE.BoxGeometry(0.92, 0.09, 0.92)),
    level >= 3 ? goldMat : quoinMat
  );
  belt.position.y = 1.1;
  body.add(belt);

  // Front (+Z) Arched Oak Doorway framed in warm stone + iron straps
  const doorSurround = new THREE.Mesh(
    getGeo("ht_dsur", () => new THREE.BoxGeometry(0.46, 0.58, 0.14)),
    quoinMat
  );
  doorSurround.position.set(0, 0.27, 0.45);
  body.add(doorSurround);

  const archKey = new THREE.Mesh(
    getGeo("ht_dkey", () => new THREE.BoxGeometry(0.14, 0.14, 0.18)),
    level >= 3 ? goldMat : stoneMat
  );
  archKey.position.set(0, 0.58, 0.46);
  body.add(archKey);

  const oakDoor = new THREE.Mesh(
    getGeo("ht_door", () => new THREE.BoxGeometry(0.28, 0.48, 0.08)),
    darkOakMat
  );
  oakDoor.position.set(0, 0.22, 0.51);
  body.add(oakDoor);

  // Iron hinge straps across oak door
  for (const hy of [0.14, 0.34]) {
    const strap = new THREE.Mesh(
      getGeo("ht_dstrap", () => new THREE.BoxGeometry(0.26, 0.035, 0.025)),
      ironMat
    );
    strap.position.set(0, hy, 0.555);
    body.add(strap);
  }

  // Lv.2-4 warm torch sconces flanking doorway
  if (level >= 2) {
    for (const sx of [-1, 1]) {
      const stick = new THREE.Mesh(
        getGeo("ht_tstick", () => new THREE.CylinderGeometry(0.022, 0.018, 0.24, 5)),
        ironMat
      );
      stick.position.set(sx * 0.3, 0.42, 0.55);
      stick.rotation.x = 0.26;
      body.add(stick);

      const flame = new THREE.Mesh(
        getGeo("ht_tflm", () => new THREE.OctahedronGeometry(0.06, 0)),
        torchGlow
      );
      flame.position.set(sx * 0.3, 0.56, 0.6);
      body.add(flame);
    }
  }

  // Dark recessed vertical arrow-slit loopholes on stone walls (skipping front door side)
  const slitFrameGeo = getGeo("ht_sl_fr", () => new THREE.BoxGeometry(0.18, 0.38, 0.05));
  const slitHoleGeo = getGeo("ht_sl_hl", () => new THREE.BoxGeometry(0.075, 0.28, 0.07));
  for (let i = 1; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const grp = new THREE.Group();
    grp.rotation.y = a;
    const fr = new THREE.Mesh(slitFrameGeo, quoinMat);
    fr.position.set(0, 0.68, 0.44);
    fr.rotation.x = -0.1;
    const hl = new THREE.Mesh(slitHoleGeo, slitMat);
    hl.position.set(0, 0.68, 0.445);
    hl.rotation.x = -0.1;
    grp.add(fr, hl);
    body.add(grp);
  }

  // Team-colored medieval heraldic banners mounted cleanly against the stone shaft
  if (level === 1) {
    addHeraldicBanner(body, teamCol, goldMat, 0.48, 0.98, 0.26, 0.26, Math.PI, false);
  } else if (level === 2) {
    addHeraldicBanner(body, teamCol, goldMat, 0.49, 1.0, 0.28, 0.3, Math.PI, true);
    addHeraldicBanner(body, teamCol, goldMat, 0.49, 1.0, 0.26, 0.24, Math.PI / 2, false);
    addHeraldicBanner(body, teamCol, goldMat, 0.49, 1.0, 0.26, 0.24, -Math.PI / 2, false);
  } else {
    for (let i = 1; i < 4; i++) {
      addHeraldicBanner(body, teamCol, goldMat, 0.49, 1.02, 0.3, 0.34, (i * Math.PI) / 2, true);
    }
    // Front header crest above doorway
    addHeraldicBanner(body, teamCol, goldMat, 0.48, 1.04, 0.3, 0.24, 0, true);
  }

  // ── 3. Iconic Overhanging Half-Timbered Guardhouse / Hoarding (y = 1.18 .. 1.94) ──
  const sill = new THREE.Mesh(
    getGeo("ht_sill", () => new THREE.BoxGeometry(1.28, 0.12, 1.28)),
    darkOakMat
  );
  sill.position.y = 1.24;
  sill.castShadow = true;
  sill.receiveShadow = true;
  body.add(sill);

  // 12 chunky angled wooden corbel brackets supporting overhang (3 per side)
  const corbelMat = level >= 4 ? goldMat : oakMat;
  for (let side = 0; side < 4; side++) {
    const cg = new THREE.Group();
    cg.rotation.y = (side * Math.PI) / 2;
    for (const ox of [-0.36, 0, 0.36]) {
      addBeamBetween(
        cg,
        new THREE.Vector3(ox, 0.94, 0.4),
        new THREE.Vector3(ox, 1.2, 0.6),
        0.085,
        0.085,
        corbelMat,
        "ht_crb"
      );
    }
    body.add(cg);
  }

  // Enclosed half-timbered guardroom with authentic cream plaster & dark-oak X-braces
  const guardroom = new THREE.Mesh(
    getGeo("ht_groom", () => new THREE.BoxGeometry(1.18, 0.56, 1.18)),
    plasterMat
  );
  guardroom.position.y = 1.58;
  guardroom.castShadow = true;
  guardroom.receiveShadow = true;
  body.add(guardroom);

  // Thick dark-oak corner vertical beams (gold-clad on Lv.4)
  const beamGeo = getGeo("ht_cbeam", () => new THREE.BoxGeometry(0.12, 0.6, 0.12));
  for (const [sx, sz] of cornerDirs) {
    const cb = new THREE.Mesh(beamGeo, level >= 4 ? goldMat : darkOakMat);
    cb.position.set(sx * 0.56, 1.58, sz * 0.56);
    cb.castShadow = true;
    body.add(cb);
  }

  // Top cornice fascia beneath roof eaves
  const cornice = new THREE.Mesh(
    getGeo("ht_corn", () => new THREE.BoxGeometry(1.32, 0.08, 1.32)),
    darkOakMat
  );
  cornice.position.y = 1.9;
  body.add(cornice);

  // 3 recessed archer embrasure ports on every side + subtle arrow tips peeking out
  const portFrameGeo = getGeo("ht_pfr", () => new THREE.BoxGeometry(0.22, 0.24, 0.045));
  const portHoleGeo = getGeo("ht_phl", () => new THREE.BoxGeometry(0.14, 0.17, 0.06));
  const awningGeo = getGeo("ht_awn", () => new THREE.BoxGeometry(0.24, 0.04, 0.11));
  const tipGeo = getGeo("ht_atip", () => {
    const cg = new THREE.ConeGeometry(0.025, 0.16, 4);
    cg.rotateX(Math.PI / 2);
    return cg;
  });

  for (let side = 0; side < 4; side++) {
    const sg = new THREE.Group();
    sg.rotation.y = (side * Math.PI) / 2;

    const offsets = level === 1 ? [-0.28, 0.28] : [-0.32, 0, 0.32];
    for (const ox of offsets) {
      const pf = new THREE.Mesh(portFrameGeo, level >= 3 ? goldMat : oakMat);
      pf.position.set(ox, 1.6, 0.59);
      const ph = new THREE.Mesh(portHoleGeo, slitMat);
      ph.position.set(ox, 1.6, 0.595);
      const awn = new THREE.Mesh(awningGeo, level >= 3 ? goldMat : darkOakMat);
      awn.position.set(ox, 1.72, 0.62);
      awn.rotation.x = 0.25;
      sg.add(pf, ph, awn);

      // Subtle iron/steel arrow bolt tips peeking ready from loopholes
      if (level >= 2 || ox > 0) {
        const tip = new THREE.Mesh(tipGeo, level >= 3 ? goldMat : steelMat);
        tip.position.set(ox, 1.59, 0.67);
        sg.add(tip);
      }
    }
    body.add(sg);
  }

  // ── 4. Steep War3 Shingled Pyramid Roof + Dormer Gables + Waving Pennant ──
  const eavesTrim = new THREE.Mesh(
    getGeo("ht_eaves", () => new THREE.BoxGeometry(1.48, 0.08, 1.48)),
    level >= 3 ? goldMat : darkOakMat
  );
  eavesTrim.position.y = 1.98;
  eavesTrim.castShadow = true;
  body.add(eavesTrim);

  // Classic steep Alliance royal-blue shingled pyramid roof (2.00 .. 3.24)
  const roof = new THREE.Mesh(
    getGeo("ht_roof", () => new THREE.ConeGeometry(1.16, 1.24, 4)),
    roofMat
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.62;
  roof.castShadow = true;
  roof.receiveShadow = true;
  body.add(roof);

  // Flush diagonal hip ridge beams aligned strictly apex -> 4 eave corners
  const apex = new THREE.Vector3(0, 3.24, 0);
  const cornerR = 1.16 * Math.SQRT1_2;
  const ridgeMat = level >= 3 ? goldMat : darkOakMat;
  for (const [sx, sz] of cornerDirs) {
    addBeamBetween(
      body,
      new THREE.Vector3(sx * cornerR, 2.0, sz * cornerR),
      apex,
      0.068,
      0.068,
      ridgeMat,
      "ht_hip"
    );
  }

  // Pitched Dormer Gables protruding from lower-mid roof slopes (front/back on Lv.1, all 4 on Lv.2-4)
  const dormerAngles = level === 1 ? [0, Math.PI] : [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  for (const a of dormerAngles) {
    addDormerGable(body, a, plainPlasterMat, darkOakMat, roofMat, ridgeMat, slitMat, level);
  }

  // Apex collar + flagpole + gently waving swallowtail pennant
  const poleH = 0.56 + (level - 1) * 0.08;
  addApexPennant(body, 3.24, poleH, teamCol, ironMat, goldMat, level);

  g.add(body);
  return g;
}
