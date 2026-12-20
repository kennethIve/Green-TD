import * as THREE from "three";
import type { TowerArchetype } from "@green-td/engine";

const ARCHETYPE_COLORS: Record<TowerArchetype, number> = {
  archer: 0xd97706,
  frost: 0x38bdf8,
  lightning: 0x818cf8,
  flame: 0xf97316,
  cannon: 0x64748b,
  aura: 0x2dd4bf,
  hero: 0xfacc15,
  wish: 0x22c55e,
  magic: 0xc084fc,
  melee: 0xef4444,
};

export function getArchetypeColor(arch: TowerArchetype): number {
  return ARCHETYPE_COLORS[arch] ?? 0xc8a45c;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function getMat(color: number, metalness = 0.25, roughness = 0.55, emissive = 0x000000, emissiveInt = 0): THREE.MeshStandardMaterial {
  const key = `${color}_${metalness}_${roughness}_${emissive}_${emissiveInt}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive,
      emissiveIntensity: emissiveInt,
    });
    matCache.set(key, m);
  }
  return m;
}

/**
 * Create a distinct, stylized low-poly 3D War3 Builder mesh (`循环圈守卫者`).
 */
export function createBuilderMesh(teamColorHex: string): THREE.Group {
  const g = new THREE.Group();
  const teamCol = new THREE.Color(teamColorHex).getHex();

  // Selection ring base
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.85, 24),
    new THREE.MeshBasicMaterial({ color: 0x35ff4f, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  ring.name = "selRing";
  g.add(ring);

  // Robed body
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 8), getMat(teamCol, 0.2, 0.5));
  robe.position.y = 0.85;
  robe.castShadow = true;
  g.add(robe);

  // Gold shoulders
  const pauldrons = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.3, 0.24, 8),
    getMat(0xd4a446, 0.75, 0.25)
  );
  pauldrons.position.y = 1.25;
  g.add(pauldrons);

  // Hooded head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), getMat(0xf5e8c8, 0.1, 0.6));
  head.position.y = 1.58;
  g.add(head);

  // Floating arcane halo
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.04, 6, 18),
    getMat(0xfde047, 0.8, 0.2, 0xeab308, 0.7)
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.98;
  halo.name = "spinPart";
  g.add(halo);

  // Arcane staff
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 6), getMat(0x5c3a1e, 0.1, 0.8));
  staff.position.set(0.48, 1.0, 0.2);
  g.add(staff);
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    getMat(0x67e8f9, 0.2, 0.2, 0x06b6d4, 1.2)
  );
  orb.position.set(0.48, 1.92, 0.2);
  g.add(orb);

  return g;
}

/**
 * Create a distinct, tier-scaled 3D War3 tower mesh for any of the 10 archetypes.
 */
export function createTowerMesh(
  archetype: TowerArchetype,
  tier: number,
  teamColorHex: string
): THREE.Group {
  const g = new THREE.Group();
  const scale = 0.88 + Math.min(tier, 4) * 0.14;
  const accent = getArchetypeColor(archetype);
  const teamCol = new THREE.Color(teamColorHex).getHex();

  // Foundation plinth (2x2 footprint feel)
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.34, 1.78),
    getMat(0x4b4e57, 0.15, 0.85)
  );
  plinth.position.y = 0.17;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Team color trim band
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.14, 1.52),
    getMat(teamCol, 0.35, 0.45)
  );
  trim.position.y = 0.36;
  g.add(trim);

  const body = new THREE.Group();
  body.scale.setScalar(scale);
  body.position.y = 0.38;

  if (archetype === "archer") {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.65, 0.88), getMat(0x6b5344, 0.1, 0.85));
    shaft.position.y = 0.82;
    shaft.castShadow = true;
    body.add(shaft);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.85, 4), getMat(accent, 0.25, 0.55));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.05;
    roof.castShadow = true;
    body.add(roof);
  } else if (archetype === "frost") {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.0, 6), getMat(0x334155, 0.3, 0.6));
    base.position.y = 0.5;
    body.add(base);
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.52, 0),
      getMat(accent, 0.3, 0.15, 0x0284c7, 0.9)
    );
    crystal.scale.set(0.85, 1.55, 0.85);
    crystal.position.y = 1.65;
    crystal.name = "spinPart";
    body.add(crystal);
  } else if (archetype === "lightning") {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.56, 2.0, 8), getMat(0x3b4252, 0.65, 0.35));
    spire.position.y = 1.0;
    body.add(spire);
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.08, 8, 16),
      getMat(accent, 0.7, 0.2, 0x6366f1, 1.0)
    );
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 1.55;
    coil.name = "spinPart";
    body.add(coil);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 10),
      getMat(0xe0f2fe, 0.2, 0.1, 0x38bdf8, 1.3)
    );
    orb.position.y = 2.2;
    body.add(orb);
  } else if (archetype === "flame") {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.66, 1.35, 8), getMat(0x3f2e2b, 0.35, 0.75));
    pillar.position.y = 0.68;
    body.add(pillar);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 0.32, 8), getMat(0x1f2937, 0.7, 0.35));
    bowl.position.y = 1.48;
    body.add(bowl);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.95, 7),
      getMat(accent, 0.0, 0.3, 0xea580c, 1.2)
    );
    flame.position.y = 2.02;
    flame.name = "spinPart";
    body.add(flame);
  } else if (archetype === "cannon") {
    const bunker = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.95, 8), getMat(0x475569, 0.55, 0.55));
    bunker.position.y = 0.48;
    body.add(bunker);
    const turret = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), getMat(0x334155, 0.75, 0.35));
    turret.position.y = 1.05;
    turret.name = "turretPart";
    body.add(turret);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.95, 8), getMat(0x1e293b, 0.85, 0.25));
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.55, 1.08, 0);
    turret.add(barrel);
  } else if (archetype === "aura") {
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 1.85, 4), getMat(0x334155, 0.4, 0.45));
    obelisk.position.y = 0.92;
    body.add(obelisk);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.06, 8, 24),
      getMat(accent, 0.4, 0.2, accent, 1.0)
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.2;
    ring.name = "spinPart";
    body.add(ring);
  } else if (archetype === "wish") {
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.7, 6), getMat(0x3f6212, 0.3, 0.6));
    altar.position.y = 0.35;
    body.add(altar);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 14, 14),
      getMat(0x4ade80, 0.2, 0.15, 0x16a34a, 1.25)
    );
    orb.position.y = 1.38;
    orb.name = "spinPart";
    body.add(orb);
  } else if (archetype === "hero") {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 0.55, 8), getMat(0x57534e, 0.3, 0.65));
    ped.position.y = 0.28;
    body.add(ped);
    const armor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.1, 8), getMat(teamCol, 0.55, 0.35));
    armor.position.y = 1.08;
    body.add(armor);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), getMat(0xfde68a, 0.4, 0.3));
    head.position.y = 1.85;
    body.add(head);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.05, 8, 24),
      getMat(0xfacc15, 0.85, 0.2, 0xeab308, 1.1)
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.25;
    halo.name = "spinPart";
    body.add(halo);
  } else {
    // magic / melee
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.52, 2.0, 6), getMat(accent, 0.35, 0.45, accent, 0.35));
    spire.position.y = 1.0;
    spire.castShadow = true;
    body.add(spire);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      getMat(0xffffff, 0.2, 0.1, accent, 1.1)
    );
    gem.position.y = 2.22;
    gem.name = "spinPart";
    body.add(gem);
  }

  // Tier stars/crown for upgraded towers
  if (tier >= 3) {
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.74, 0.05, 6, 24),
      getMat(tier >= 4 ? 0xfde047 : 0x7dd3fc, 0.8, 0.2, tier >= 4 ? 0xeab308 : 0x0ea5e9, 0.9)
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.08;
    body.add(crown);
  }

  g.add(body);

  // Selection ring (hidden unless selected)
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.24, 28),
    new THREE.MeshBasicMaterial({ color: 0x35ff4f, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.07;
  selRing.visible = false;
  selRing.name = "selRing";
  g.add(selRing);

  return g;
}

/**
 * Create a readable War3 creep mesh distinguishing ground, flying, and Boss silhouettes.
 */
export function createCreepMesh(isBoss: boolean, isFlying: boolean, tintHex: number): THREE.Group {
  const g = new THREE.Group();
  const s = isBoss ? 1.85 : 0.78;

  // Ground shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(isBoss ? 1.1 : 0.45, 12),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);

  const body = new THREE.Group();
  body.name = "body";
  body.position.y = isFlying ? 2.1 : 0;

  if (isBoss) {
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.28, 24),
      new THREE.MeshBasicMaterial({ color: 0xff3b3b, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.08;
    g.add(aura);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0 * s * 0.65, 1.2 * s * 0.65, 0.8 * s * 0.65), getMat(tintHex, 0.3, 0.45, 0x7f1d1d, 0.35));
    torso.position.y = 0.9;
    torso.castShadow = true;
    body.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), getMat(0xfef08a, 0.2, 0.5));
    head.position.y = 1.65;
    body.add(head);
    // Boss horns
    const hornGeo = new THREE.ConeGeometry(0.14, 0.55, 6);
    const hornL = new THREE.Mesh(hornGeo, getMat(0x1f2937, 0.5, 0.4));
    hornL.position.set(-0.32, 1.98, 0);
    hornL.rotation.z = 0.4;
    const hornR = hornL.clone();
    hornR.position.x = 0.32;
    hornR.rotation.z = -0.4;
    body.add(hornL, hornR);
  } else if (isFlying) {
    const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), getMat(tintHex, 0.3, 0.4));
    body.add(hull);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.36), getMat(0xbae6fd, 0.2, 0.4));
    wing.name = "wing";
    body.add(wing);
  } else {
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28 * s + 0.08, 0.48, 4, 8), getMat(tintHex, 0.15, 0.65));
    torso.position.y = 0.46;
    torso.castShadow = true;
    body.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), getMat(0xe5d5c5, 0.1, 0.7));
    head.position.y = 0.92;
    body.add(head);
  }

  g.add(body);
  return g;
}
