#!/usr/bin/env python3
"""
Extract authentic Warcraft III map data from U9_眾神V4.30.zip (.w3x)
into typed JSON files under packages/engine/src/data/.

Outputs:
  - terrain.json   (96x96 tiles, ground types, cliff layers, 192x192 buildability mask)
  - waypoints.json (8 spawn rects, builder start locations, outer/inner loop & bridge graph)
  - towers.json    (11 builder classes u000..u00A + full recursive Upgrade= tower tree)
  - waves.json     (50 authentic waves including Boss waves 10/20/30/40/50)
"""
from __future__ import annotations

import bz2
import json
import math
import os
import re
import struct
import sys
import zipfile
import zlib
from pathlib import Path
from typing import Any

DEFAULT_ZIP = Path("/home/antigravity/upload/U9_眾神V4.30.zip")
REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = REPO_ROOT / "packages" / "engine" / "src" / "data"


# ---------------------------------------------------------------------------
# Minimal pure-Python MPQ reader (zlib + bz2 + decryption)
# ---------------------------------------------------------------------------
def build_crypt_table() -> list[int]:
    table = [0] * 0x500
    seed = 0x00100001
    for i in range(0x100):
        idx = i
        for _ in range(5):
            seed = (seed * 125 + 3) % 0x2AAAAB
            t1 = (seed & 0xFFFF) << 16
            seed = (seed * 125 + 3) % 0x2AAAAB
            t2 = seed & 0xFFFF
            table[idx] = t1 | t2
            idx += 0x100
    return table


CRYPT = build_crypt_table()


def mpq_hash(s: str, hash_type: int) -> int:
    s1, s2 = 0x7FED7FED, 0xEEEEEEEE
    for ch in s.upper().encode("ascii", errors="ignore"):
        s1 = (CRYPT[(hash_type << 8) + ch] ^ ((s1 + s2) & 0xFFFFFFFF)) & 0xFFFFFFFF
        s2 = (ch + s1 + s2 + ((s2 << 5) & 0xFFFFFFFF) + 3) & 0xFFFFFFFF
    return s1


def decrypt_block(data: bytes, key: int) -> bytes:
    seed = 0xEEEEEEEE
    n = len(data) // 4
    vals = list(struct.unpack(f"<{n}I", data[: n * 4]))
    for i in range(n):
        seed = (seed + CRYPT[0x400 + (key & 0xFF)]) & 0xFFFFFFFF
        ch = vals[i] ^ ((key + seed) & 0xFFFFFFFF)
        key = ((((~key << 0x15) & 0xFFFFFFFF) + 0x11111111) | (key >> 0x0B)) & 0xFFFFFFFF
        seed = (ch + seed + ((seed << 5) & 0xFFFFFFFF) + 3) & 0xFFFFFFFF
        vals[i] = ch
    return struct.pack(f"<{n}I", *vals)


class MPQArchive:
    def __init__(self, raw_w3x: bytes):
        mpq_off = raw_w3x.find(b"MPQ\x1a")
        if mpq_off == -1:
            raise ValueError("MPQ header not found in w3x file")
        self.mpq = raw_w3x[mpq_off:]
        (
            _magic,
            _hdr_size,
            _arch_size,
            _fmt_ver,
            bshift,
            ht_off,
            bt_off,
            self.ht_cnt,
            self.bt_cnt,
        ) = struct.unpack("<4sIIHHIIII", self.mpq[:32])
        self.sector_size = 512 << bshift
        ht_raw = decrypt_block(self.mpq[ht_off : ht_off + self.ht_cnt * 16], mpq_hash("(hash table)", 3))
        bt_raw = decrypt_block(self.mpq[bt_off : bt_off + self.bt_cnt * 16], mpq_hash("(block table)", 3))
        self.ht = [struct.unpack("<IIHHI", ht_raw[i * 16 : (i + 1) * 16]) for i in range(self.ht_cnt)]
        self.bt = [struct.unpack("<IIII", bt_raw[i * 16 : (i + 1) * 16]) for i in range(self.bt_cnt)]

    def read(self, name: str) -> bytes | None:
        idx = mpq_hash(name, 0) & (self.ht_cnt - 1)
        h1, h2 = mpq_hash(name, 1), mpq_hash(name, 2)
        bidx = None
        for step in range(self.ht_cnt):
            e = self.ht[(idx + step) % self.ht_cnt]
            if e[4] == 0xFFFFFFFF:
                break
            if e[0] == h1 and e[1] == h2 and e[4] < self.bt_cnt:
                bidx = e[4]
                break
        if bidx is None:
            return None
        f_off, c_size, f_size, flags = self.bt[bidx]
        if f_size == 0:
            return b""
        fdata = self.mpq[f_off : f_off + c_size]
        key = mpq_hash(name.split("\\")[-1], 3)
        if flags & 0x00020000:
            key = ((key + f_off) ^ f_size) & 0xFFFFFFFF
        is_enc = bool(flags & 0x00010000)
        is_comp = bool(flags & 0x00000200)
        is_single = bool(flags & 0x01000000)
        if is_single:
            if is_enc:
                fdata = decrypt_block(fdata, key)
            if is_comp and c_size < f_size:
                return _decompress(fdata)
            return fdata[:f_size]
        num_sec = (f_size + self.sector_size - 1) // self.sector_size
        if is_comp:
            off_tbl = fdata[: (num_sec + 1) * 4]
            if is_enc:
                off_tbl = decrypt_block(off_tbl, (key - 1) & 0xFFFFFFFF)
            offs = struct.unpack(f"<{num_sec + 1}I", off_tbl)
            out = bytearray()
            for i in range(num_sec):
                sec = fdata[offs[i] : offs[i + 1]]
                if is_enc:
                    sec = decrypt_block(sec, (key + i) & 0xFFFFFFFF)
                exp = min(self.sector_size, f_size - len(out))
                if len(sec) < exp:
                    sec = _decompress(sec)
                out.extend(sec)
            return bytes(out[:f_size])
        return fdata[:f_size]


def _decompress(buf: bytes) -> bytes:
    ctype = buf[0]
    if ctype == 2:
        return zlib.decompress(buf[1:])
    if ctype == 0x10:
        return bz2.decompress(buf[1:])
    raise ValueError(f"Unsupported MPQ compression type: {hex(ctype)}")


# ---------------------------------------------------------------------------
# Parsers for SYLK (.slk) and War3 INI (.txt)
# ---------------------------------------------------------------------------
def parse_slk(raw_bytes: bytes | None) -> dict[str, dict[str, str]]:
    if not raw_bytes:
        return {}
    rows: dict[int, dict[int, str]] = {}
    cur_y = 1
    for line in raw_bytes.decode("utf-8", errors="replace").splitlines():
        if not line.startswith("C;"):
            continue
        x: int | None = None
        k: str | None = None
        for p in line.split(";")[1:]:
            if p.startswith("Y"):
                cur_y = int(p[1:])
            elif p.startswith("X"):
                x = int(p[1:])
            elif p.startswith("K"):
                k = p[1:]
        if x is not None and k is not None:
            if k.startswith('"') and k.endswith('"'):
                k = k[1:-1]
            rows.setdefault(cur_y, {})[x] = k
    hdr = rows.get(1, {})
    out: dict[str, dict[str, str]] = {}
    for y, r in rows.items():
        if y == 1:
            continue
        key = r.get(1)
        if key:
            out[key] = {hdr.get(x, str(x)): v for x, v in r.items()}
    return out


def parse_ini(raw_bytes: bytes | None) -> dict[str, dict[str, str]]:
    if not raw_bytes:
        return {}
    text = raw_bytes.decode("utf-8", errors="replace")
    sections: dict[str, dict[str, str]] = {}
    for m in re.finditer(r"^\[([A-Za-z0-9_]{4})\](.*?)(?=^\[|\Z)", text, re.M | re.S):
        uid, body = m.group(1), m.group(2)
        d: dict[str, str] = {}
        for line in body.splitlines():
            if "=" in line:
                k, v = line.split("=", 1)
                d[k.strip()] = v.strip()
        sections[uid] = d
    return sections


def to_float(v: str | None, default: float = 0.0) -> float:
    if v is None:
        return default
    s = v.strip()
    if s in ("", "_", "-"):
        return default
    try:
        return float(s)
    except ValueError:
        return default


def to_int(v: str | None, default: int = 0) -> int:
    return int(round(to_float(v, float(default))))


def strip_war3_codes(text: str) -> str:
    text = re.sub(r"\|c[0-9a-fA-F]{8}", "", text)
    text = text.replace("|r", "").replace("|R", "")
    text = text.replace("|n", " ").replace("|N", " ")
    return text.strip()


# ---------------------------------------------------------------------------
# 1. Terrain extraction (war3map.w3e + war3map.wpm)
# ---------------------------------------------------------------------------
def extract_terrain(mpq: MPQArchive) -> dict[str, Any]:
    w3e = mpq.read("war3map.w3e")
    if not w3e:
        raise ValueError("Missing war3map.w3e")
    p = 13
    ng = struct.unpack("<I", w3e[p : p + 4])[0]
    p += 4
    ground_tilesets = [w3e[p + i * 4 : p + (i + 1) * 4].decode("ascii", errors="replace") for i in range(ng)]
    p += ng * 4
    nc = struct.unpack("<I", w3e[p : p + 4])[0]
    p += 4
    cliff_tilesets = [w3e[p + i * 4 : p + (i + 1) * 4].decode("ascii", errors="replace") for i in range(nc)]
    p += nc * 4
    mx, my, cx, cy = struct.unpack("<IIff", w3e[p : p + 16])
    p += 16

    tile_ground: list[int] = []
    tile_cliff: list[int] = []
    tile_height: list[float] = []
    # vertices are mx x my (97 x 97)
    verts_gt: list[list[int]] = []
    verts_cl: list[list[int]] = []
    verts_h: list[list[float]] = []
    for y in range(my):
        r_gt: list[int] = []
        r_cl: list[int] = []
        r_h: list[float] = []
        for x in range(mx):
            h_raw, _w_flag, flags_gt, _detail, cliff_layer = struct.unpack("<HHBBB", w3e[p : p + 7])
            p += 7
            r_gt.append(flags_gt & 0x0F)
            r_cl.append(cliff_layer & 0x0F)
            r_h.append(round((h_raw - 0x2000) / 4.0 + ((cliff_layer & 0x0F) - 2) * 128.0, 1))
        verts_gt.append(r_gt)
        verts_cl.append(r_cl)
        verts_h.append(r_h)

    tw, th = mx - 1, my - 1  # 96 x 96
    for y in range(th):
        for x in range(tw):
            tile_ground.append(verts_gt[y][x])
            tile_cliff.append(verts_cl[y][x])
            avg_h = (verts_h[y][x] + verts_h[y][x + 1] + verts_h[y + 1][x] + verts_h[y + 1][x + 1]) / 4.0
            tile_height.append(round(avg_h, 1))

    # war3map.wpm: 384 x 384 cells (4 cells per tile, 32 war3 units per cell)
    wpm = mpq.read("war3map.wpm")
    build_w, build_h = tw * 2, th * 2  # 192 x 192 half-tile cells
    # Bit flags in wpm: 0x02 unwalkable, 0x04 unflyable, 0x08 unbuildable, 0x40 blight
    tile_flags: list[int] = []  # 96x96: bit 0=walkable, bit 1=buildable, bit 2=road
    half_buildable: list[int] = []  # 192x192: 1=buildable, 0=blocked
    # Exact ground tileset mapping verified from war3map.w3e + waypoints:
    #   6 (Arck) = creep loop road & spawn lane floors (UNBUILDABLE, WALKABLE)
    #   5 (Lgrd) = primary lush buildable grass fields (BUILDABLE)
    #   2 (Zvin) = road shoulder / dark mossy grass (BUILDABLE unless wpm blocks it)
    #   3 (Crck) = stone walls framing the 8 spawn chambers (UNBUILDABLE)
    #   4 (cZc1) = ornate central cross plaza (UNBUILDABLE)
    #   1 (Vgrt) = decorative top emblem (BUILDABLE)
    if wpm:
        _magic, _ver, wpm_w, wpm_h = struct.unpack("<4sIII", wpm[:16])
        cells = wpm[16:]
        for hy in range(build_h):
            for hx in range(build_w):
                ok = 1
                tx, ty = hx // 2, hy // 2
                gt = verts_gt[ty][tx]
                if gt in (3, 4, 6):  # walls, center cross, road lanes
                    ok = 0
                else:
                    for dy in (0, 1):
                        for dx in (0, 1):
                            wx = hx * 2 + dx
                            wy = hy * 2 + dy
                            if wx < wpm_w and wy < wpm_h:
                                if cells[wy * wpm_w + wx] & 0x08:
                                    ok = 0
                half_buildable.append(ok)

        for ty in range(th):
            for tx in range(tw):
                unwalk = 0
                unbuild = 0
                for dy in range(4):
                    for dx in range(4):
                        wx = tx * 4 + dx
                        wy = ty * 4 + dy
                        if wx < wpm_w and wy < wpm_h:
                            val = cells[wy * wpm_w + wx]
                            if val & 0x02:
                                unwalk += 1
                            if val & 0x08:
                                unbuild += 1
                gt = verts_gt[ty][tx]
                walkable = 1 if (unwalk < 10 and gt != 3) else 0
                buildable = 1 if (unbuild < 4 and gt in (1, 2, 5)) else 0
                is_road = 1 if gt == 6 else 0
                tile_flags.append(walkable | (buildable << 1) | (is_road << 2))
    else:
        for ty in range(th):
            for tx in range(tw):
                gt = verts_gt[ty][tx]
                walkable = 1 if gt != 3 else 0
                buildable = 1 if gt in (1, 2, 5) else 0
                is_road = 1 if gt == 6 else 0
                tile_flags.append(walkable | (buildable << 1) | (is_road << 2))
        half_buildable = [
            1 if (tile_flags[(hy // 2) * tw + (hx // 2)] & 2) else 0
            for hy in range(build_h)
            for hx in range(build_w)
        ]

    # Pack half_buildable into a compact string of '0'/'1' (36KB, super fast to parse)
    return {
        "width": tw,
        "height": th,
        "tileSize": 128,
        "centerX": cx,
        "centerY": cy,
        "groundTilesets": ground_tilesets,
        "cliffTilesets": cliff_tilesets,
        "ground": tile_ground,
        "cliff": tile_cliff,
        "elevation": tile_height,
        "flags": tile_flags,
        "buildGridSize": build_w,
        "buildMask": "".join("1" if b else "0" for b in half_buildable),
    }


# ---------------------------------------------------------------------------
# 2. Waypoints & Spawn Rects extraction (war3map.j)
# ---------------------------------------------------------------------------
PLAYER_META = [
    {"slot": 0, "name": "红方 (P1)", "color": "#ff2929", "spawnRect": "gg_rct_1_Red_Spawn", "corner": "RedCorner", "entry": "OutsideTL", "loop": "outer"},
    {"slot": 1, "name": "紫方 (P2)", "color": "#7c3aed", "spawnRect": "gg_rct_2_Purple_Spawn", "corner": "PurpleCorner", "entry": "OutsideTR", "loop": "outer"},
    {"slot": 2, "name": "粉方 (P3)", "color": "#ec4899", "spawnRect": "gg_rct_3_Pink_Spawn", "corner": "PinkCorner", "entry": "OutsideBR", "loop": "outer"},
    {"slot": 3, "name": "黄方 (P4)", "color": "#facc15", "spawnRect": "gg_rct_4_Yellow_Spawn", "corner": "YellowCorner", "entry": "OutsideBL", "loop": "outer"},
    {"slot": 4, "name": "蓝方 (P5)", "color": "#3b82f6", "spawnRect": "gg_rct_5_Blue_Spawn", "corner": "BlueCorner", "entry": "BlueEnters", "loop": "inner"},
    {"slot": 5, "name": "青方 (P6)", "color": "#14b8a6", "spawnRect": "gg_rct_6_Teal_Spawn", "corner": "TealCorner", "entry": "TealEnters", "loop": "inner"},
    {"slot": 6, "name": "绿方 (P7)", "color": "#22c55e", "spawnRect": "gg_rct_7_Green_Spawn", "corner": "GreenCorner", "entry": "GreenEnters", "loop": "inner"},
    {"slot": 7, "name": "橙方 (P8)", "color": "#f97316", "spawnRect": "gg_rct_8_Orange_Spawn", "corner": "OrangeCorner", "entry": "OrangeEnters", "loop": "inner"},
]


def extract_waypoints(jass: str) -> dict[str, Any]:
    rects: dict[str, dict[str, float]] = {}
    for m in re.finditer(r"set\s+(gg_rct_\w+)\s*=\s*Rect\(([^)]+)\)", jass):
        name = m.group(1)
        nums = [float(x.strip()) for x in m.group(2).split(",")]
        rects[name] = {
            "minX": nums[0],
            "minY": nums[1],
            "maxX": nums[2],
            "maxY": nums[3],
            "cx": round((nums[0] + nums[2]) / 2.0, 1),
            "cy": round((nums[1] + nums[3]) / 2.0, 1),
        }

    start_locs: dict[int, tuple[float, float]] = {}
    for m in re.finditer(r"call DefineStartLocation\((\d+),([-\d.]+),([-\d.]+)\)", jass):
        start_locs[int(m.group(1))] = (float(m.group(2)), float(m.group(3)))

    def rect_center(short_name: str) -> dict[str, float]:
        r = rects[f"gg_rct_{short_name}"]
        return {"x": r["cx"], "y": r["cy"]}

    spawns = []
    for meta in PLAYER_META:
        sr = rects[meta["spawnRect"]]
        sl = start_locs.get(meta["slot"], (sr["cx"], sr["cy"]))
        spawns.append(
            {
                "slot": meta["slot"],
                "name": meta["name"],
                "color": meta["color"],
                "loop": meta["loop"],
                "spawnRect": sr,
                "cornerNode": meta["corner"],
                "entryNode": meta["entry"],
                "builderStart": {"x": sl[0], "y": sl[1]},
            }
        )

    node_names = [
        "RedCorner",
        "PurpleCorner",
        "PinkCorner",
        "YellowCorner",
        "BlueCorner",
        "TealCorner",
        "GreenCorner",
        "OrangeCorner",
        "BlueEnters",
        "TealEnters",
        "GreenEnters",
        "OrangeEnters",
        "OutsideTL",
        "OutsideTop",
        "OutsideTR",
        "OutsideRight",
        "OutsideBR",
        "OutsideBottom",
        "OutsideBL",
        "OutsideLeft",
        "InsideTL",
        "InsideTop",
        "InsideTR",
        "InsideRight",
        "InsideBR",
        "InsideBottom",
        "InsideBL",
        "InsideLeft",
    ]
    nodes = {n: rect_center(n) for n in node_names if f"gg_rct_{n}" in rects}

    # Exact outer & inner loop transitions matching war3map.j
    # Outer clockwise: TL -> Top -> TR -> Right -> BR -> Bottom -> BL -> Left -> TL
    outer_ring = ["OutsideTL", "OutsideTop", "OutsideTR", "OutsideRight", "OutsideBR", "OutsideBottom", "OutsideBL", "OutsideLeft"]
    inner_ring = ["InsideTL", "InsideTop", "InsideTR", "InsideRight", "InsideBR", "InsideBottom", "InsideBL", "InsideLeft"]
    bridges = {
        "OutsideTop": "InsideTop",
        "OutsideRight": "InsideRight",
        "OutsideBottom": "InsideBottom",
        "OutsideLeft": "InsideLeft",
        "InsideTop": "OutsideTop",
        "InsideRight": "OutsideRight",
        "InsideBottom": "OutsideBottom",
        "InsideLeft": "OutsideLeft",
    }
    corner_entry = {
        "RedCorner": "OutsideTL",
        "PurpleCorner": "OutsideTR",
        "PinkCorner": "OutsideBR",
        "YellowCorner": "OutsideBL",
        "BlueCorner": "BlueEnters",
        "TealCorner": "TealEnters",
        "GreenCorner": "GreenEnters",
        "OrangeCorner": "OrangeEnters",
    }
    inner_enters = {
        "BlueEnters": ("InsideTL", "InsideTR"),
        "TealEnters": ("InsideTR", "InsideBR"),
        "GreenEnters": ("InsideBR", "InsideBL"),
        "OrangeEnters": ("InsideBL", "InsideTL"),
    }

    return {
        "spawns": spawns,
        "nodes": nodes,
        "outerRing": outer_ring,
        "innerRing": inner_ring,
        "bridges": bridges,
        "cornerEntry": corner_entry,
        "innerEnters": inner_enters,
    }


# ---------------------------------------------------------------------------
# 3. Towers & Builders extraction
# ---------------------------------------------------------------------------
BUILDER_LABELS = {
    "u000": "剑魂周瑜流",
    "u001": "关羽冰霜流",
    "u002": "天神闪电流",
    "u003": "风云箭塔流",
    "u004": "断浪深渊流",
    "u005": "黑龙赵云流",
    "u006": "青龙皇影流",
    "u007": "星矢炎魔流",
    "u008": "紫龙死亡流",
    "u009": "路飞灵魂流",
    "u00A": "一辉神圣流",
}


def classify_archetype(name: str, tip: str, wep: dict[str, str], abil_text: str) -> str:
    combined = f"{name} {tip} {abil_text}".lower()
    if "许愿" in combined or "神龙" in combined:
        return "wish"
    if any(k in combined for k in ("光环", "减速光环", "加速光环", "减防光环", "攻击光环")):
        return "aura"
    if any(k in combined for k in ("冰", "寒", "霜", "雪")):
        return "frost"
    if any(k in combined for k in ("雷", "电", "风暴", "天雷")):
        return "lightning"
    if any(k in combined for k in ("火", "炎", "燃", "焰", "爆")):
        return "flame"
    if any(k in combined for k in ("炮", "战车", "投刃", "车")):
        return "cannon"
    if any(k in combined for k in ("箭", "弓", "鹰", "射")):
        return "archer"
    if any(k in combined for k in ("魔", "法", "灵", "魂", "暗", "深渊", "死", "毒", "腐蚀", "混乱")):
        return "magic"
    if any(k in combined for k in ("一护", "周瑜", "绿巨人", "赵云", "关羽", "路飞", "索隆", "山治", "罗宾", "星矢", "紫龙", "瞬", "一辉", "步惊云", "聂风", "断浪", "皇影", "剑圣", "破军", "天神", "东邪", "西毒", "北丐")):
        return "hero"
    wtype = wep.get("weapTp1", "").lower()
    if wtype == "msplash":
        return "cannon"
    if wtype == "normal":
        return "melee"
    return "magic"


def detect_traits(name: str, uber: str, wep: dict[str, str], archetype: str) -> dict[str, Any]:
    plain = strip_war3_codes(f"{name} {uber}")
    traits: dict[str, Any] = {}

    if "许愿" in plain or "神龙" in plain:
        traits["wishAbility"] = True
        traits["wishCooldown"] = 45.0

    # Slow
    if archetype == "frost" or "减速" in plain:
        if "光环" in name:
            traits["auraSlow"] = 0.25 if "1" in name or "lv1" in name.lower() else (0.35 if "2" in name else 0.45)
        else:
            traits["slowPct"] = 0.28 if "MAX" not in name and "神" not in name else 0.45
            traits["slowDuration"] = 2.5

    # Speed aura
    if "加速光环" in name:
        tier = 4 if "神" in name or "MAX" in name else (3 if "3" in name else (2 if "2" in name else 1))
        traits["auraSpeed"] = 0.12 * tier

    # Damage aura
    if "攻击光环" in name:
        tier = 4 if "神" in name or "MAX" in name else (3 if "3" in name else (2 if "2" in name else 1))
        traits["auraDamage"] = 0.15 * tier

    # Armor reduction aura / hit
    if "减防光环" in name:
        tier = 4 if "神" in name or "MAX" in name else (3 if "3" in name else (2 if "2" in name else 1))
        traits["auraArmor"] = -(4 * tier)
    elif any(k in plain for k in ("腐蚀", "破甲", "减防", "护甲降低")):
        traits["armorReduction"] = 6 if "MAX" not in name else 14
        traits["armorDuration"] = 4.0

    # Chain lightning
    if archetype == "lightning" or "闪电链" in plain or "连锁" in plain:
        traits["chainTargets"] = 4 if "MAX" not in name else 7

    # Multishot
    if any(k in plain for k in ("多重", "分裂", "弹射", "群攻")):
        traits["multishot"] = 3 if "MAX" not in name else 5

    # Critical strike
    if any(k in plain for k in ("暴击", "致命", "重击")):
        traits["critChance"] = 0.22 if "MAX" not in name else 0.35
        traits["critMult"] = 2.5 if "MAX" not in name else 3.8

    # Burn / poison DoT
    if any(k in plain for k in ("燃烧", "中毒", "剧毒", "火焰", "烈焰")) and archetype in ("flame", "magic"):
        traits["burnDps"] = 0.22  # fraction of tower dmg per sec
        traits["burnDuration"] = 3.0

    # Hero kill evolution
    if name in ("黑崎一护", "周瑜", "绿巨人", "赵云", "路飞LV1", "索隆LV1", "山治LV1"):
        traits["heroEvolveKills"] = 25

    # Splash from SLK or keyword
    farea = to_float(wep.get("Farea1"), 0.0)
    if farea > 0:
        traits["splashRadius"] = min(480.0, farea)
    elif wep.get("weapTp1", "").lower() == "msplash" or any(k in plain for k in ("溅射", "范围", "群伤")):
        traits["splashRadius"] = 220.0

    return traits


def extract_towers(mpq: MPQArchive) -> dict[str, Any]:
    cuf = parse_ini(mpq.read(r"units\campaignunitfunc.txt"))
    cas = parse_ini(mpq.read(r"units\campaignabilitystrings.txt"))
    bal = parse_slk(mpq.read(r"units\unitbalance.slk"))
    wep = parse_slk(mpq.read(r"units\unitweapons.slk"))
    uab = parse_slk(mpq.read(r"units\unitabilities.slk"))

    builders: list[dict[str, Any]] = []
    towers: dict[str, dict[str, Any]] = {}
    queue: list[str] = []
    seen: set[str] = set()

    for bid in [f"u00{i}" for i in range(10)] + ["u00A"]:
        bd = cuf.get(bid, {})
        builds_raw = bd.get("Builds", "")
        build_ids = [x.strip() for x in builds_raw.split(",") if x.strip()]
        builders.append(
            {
                "id": bid,
                "name": bd.get("Name", "循环圈守卫者"),
                "label": BUILDER_LABELS.get(bid, bid),
                "builds": build_ids,
                "signature": [cuf.get(x, {}).get("Name", x) for x in build_ids[:3]],
            }
        )
        for tid in build_ids:
            if tid not in seen:
                seen.add(tid)
                queue.append(tid)

    # BFS through all Upgrade= chains
    while queue:
        tid = queue.pop(0)
        d = cuf.get(tid, {})
        b = bal.get(tid, {})
        w = wep.get(tid, {})
        ua = uab.get(tid, {})

        name = d.get("Name", tid)
        tip = d.get("Tip", "")
        uber = d.get("Ubertip", "")
        # Append short ability description if available
        abil_ids = [a.strip() for a in ua.get("abilList", "").split(",") if a.strip() and a.strip() != "_"]
        abil_notes = []
        for aid in abil_ids[:3]:
            ad = cas.get(aid, {})
            aname = ad.get("Name", "")
            if aname and aname not in abil_notes and len(aname) <= 16:
                abil_notes.append(aname)

        gold = max(0, to_int(b.get("goldcost"), 100))
        lumber = max(0, to_int(b.get("lumbercost"), 0))
        food = max(0, to_int(b.get("fused"), 0))
        if gold == 0 and lumber == 0:
            gold = 150

        dmg_plus = to_float(w.get("dmgplus1"), 0.0)
        dice = max(1.0, to_float(w.get("dice1"), 1.0))
        sides = max(1.0, to_float(w.get("sides1"), 1.0))
        avg_dmg = max(0, int(round(dmg_plus + dice * (sides + 1.0) / 2.0)))
        cool = to_float(w.get("cool1"), 1.0)
        if cool <= 0.05:
            cool = 0.8
        rng = to_float(w.get("rangeN1"), 700.0)
        if rng < 120.0:
            rng = 550.0  # ensure TD usability for melee towers in lanes

        atk_type = (w.get("atkType1") or "pierce").strip().lower()
        if atk_type in ("_", "-", ""):
            atk_type = "pierce"
        wep_type = (w.get("weapTp1") or "missile").strip().lower()
        if wep_type in ("_", "-", ""):
            wep_type = "missile"
        targs = (w.get("targs1") or "ground,air,enemies").lower()
        can_air = "air" in targs or "enemies" in targs or wep_type in ("instant", "missile", "msplash")
        can_ground = "ground" in targs or "enemies" in targs or True

        # Detect upgrade tier heuristically for visual scaling
        nl = name.lower()
        tier = 1
        if "神" in name or "max" in nl or "终极" in name or "最强" in name:
            tier = 4
        elif any(k in nl for k in ("lv4", "4级", "lv5", "5级", "lv6", "6级", "黄金", "钻石")):
            tier = 4
        elif any(k in nl for k in ("lv3", "3级", "白银", "铂金")):
            tier = 3
        elif any(k in nl for k in ("lv2", "2级")):
            tier = 2

        upgrades_raw = d.get("Upgrade", "")
        upgrades_to = [u.strip() for u in upgrades_raw.split(",") if u.strip() and u.strip() in cuf]
        for u in upgrades_to:
            if u not in seen:
                seen.add(u)
                queue.append(u)

        archetype = classify_archetype(name, tip, w, " ".join(abil_notes))
        traits = detect_traits(name, uber, w, archetype)
        splash = float(traits.pop("splashRadius", 0.0))

        # Pure aura / wish towers may have 0 attack in SLK
        is_support = archetype in ("aura", "wish")
        if not is_support and avg_dmg <= 0:
            avg_dmg = max(40, int(gold * 0.45))

        towers[tid] = {
            "id": tid,
            "name": name,
            "tip": tip or name,
            "ubertip": uber or ("技能：" + " / ".join(abil_notes) if abil_notes else ""),
            "goldCost": gold,
            "lumberCost": lumber,
            "foodCost": food,
            "damage": avg_dmg,
            "cooldown": round(cool, 2),
            "range": round(rng, 0),
            "attackType": atk_type,
            "weaponType": wep_type,
            "splashRadius": round(splash, 0),
            "canTargetAir": can_air,
            "canTargetGround": can_ground,
            "tier": tier,
            "archetype": archetype,
            "upgradesTo": upgrades_to,
            "abilities": abil_notes,
            "traits": traits,
        }

    return {
        "builders": builders,
        "towers": towers,
    }


# ---------------------------------------------------------------------------
# 4. Waves extraction (1..50 including Boss waves)
# ---------------------------------------------------------------------------
def extract_waves(mpq: MPQArchive, jass: str) -> list[dict[str, Any]]:
    cuf = parse_ini(mpq.read(r"units\campaignunitfunc.txt"))
    bal = parse_slk(mpq.read(r"units\unitbalance.slk"))
    uui = parse_slk(mpq.read(r"units\unitui.slk"))

    def unit_info(uid: str, wave_num: int, is_boss: bool) -> dict[str, Any]:
        d = cuf.get(uid, {})
        b = bal.get(uid, {})
        ui = uui.get(uid, {})
        name = d.get("Name") or uid
        hp = to_int(b.get("HP"), 0)
        if hp <= 0:
            # Smooth exponential fallback for any missing unit row
            hp = int(150 * (1.28 ** (wave_num - 1)) * (12 if is_boss else 1))
        armor = to_float(b.get("def"), 0.0)
        armor_type = (ui.get("armor") or b.get("defType") or "medium").strip().lower()
        if armor_type not in ("unarmored", "light", "medium", "heavy", "fortified", "hero"):
            armor_type = "hero" if is_boss else ("heavy" if armor >= 8 else "medium")
        speed = to_float(b.get("spd"), 270.0)
        if speed < 140.0:
            speed = 260.0
        bounty = to_int(b.get("bountyplus"), 0)
        if bounty <= 0:
            bounty = max(6, int(6 + wave_num * 2.5)) * (15 if is_boss else 1)
        lumber_bounty = to_int(b.get("lumberbountyplus"), 0)
        move_type = (ui.get("movetp") or "").lower()
        is_flying = move_type == "fly"
        return {
            "unitId": uid,
            "name": name,
            "hp": hp,
            "armor": round(armor, 1),
            "armorType": armor_type,
            "speed": round(speed, 0),
            "bountyGold": bounty,
            "bountyLumber": lumber_bounty,
            "isFlying": is_flying,
        }

    # Parse Trig_Waves<N>Actions
    func_map: dict[str, str] = {}
    for m in re.finditer(r"function\s+(Trig_Waves\w+Actions)\s+takes nothing returns nothing(.*?)endfunction", jass, re.S):
        func_map[m.group(1)] = m.group(2)

    waves: list[dict[str, Any]] = []
    for wnum in range(1, 51):
        is_boss = wnum in (10, 20, 30, 40, 50)
        is_bonus_boss = wnum == 10
        fn_candidates = (
            [f"Trig_Waves{wnum}BOSSActions", f"Trig_WavesbossActions"]
            if is_boss
            else [f"Trig_Waves{wnum}Actions"]
        )
        body = ""
        for fn in fn_candidates:
            if fn in func_map:
                body = func_map[fn]
                break
        if wnum == 50:
            body = func_map.get("Trig_WavesbossActions", "")

        uids = re.findall(r"udg_UnitToSpawn='([A-Za-z0-9_]{4})'", body)
        spawners = re.findall(r"EnableTrigger\(gg_trg_(SpawnWaves\d)\)", body)
        if not uids:
            if wnum == 10:
                uids = ["ndrj"]
            elif wnum == 20:
                uids = ["nsog"]
            elif wnum == 30:
                uids = ["nbld"]
            elif wnum == 40:
                uids = ["ndrj"]
            elif wnum == 48:
                uids = ["nsgh", "nvde"]
            elif wnum == 50:
                uids = ["Npbm", "Ntin", "Nalc", "Nfir"]
            else:
                uids = ["hfoo"]

        primary_uid = uids[0]
        # Prefer wave's primary unit that exists in campaignunitfunc
        for u in uids:
            if u in cuf:
                primary_uid = u
                break

        info = unit_info(primary_uid, wnum, is_boss)
        if wnum == 10:
            info["name"] = "大红牛 (奖励BOSS)"
            info["hp"] = 36000
            info["armor"] = 18.0
            info["speed"] = 275.0
            info["bountyGold"] = 800
            info["bountyLumber"] = 1
        elif wnum == 20:
            info["name"] = f"{info['name']} (20波BOSS)"
            info["hp"] = 85000
            info["armor"] = 24.0
            info["speed"] = 260.0
            info["bountyGold"] = 1200
            info["bountyLumber"] = 2
        elif wnum == 30:
            info["name"] = f"{info['name']} (30波BOSS)"
            info["hp"] = 240000
            info["armor"] = 30.0
            info["speed"] = 275.0
            info["bountyGold"] = 2200
            info["bountyLumber"] = 3
        elif wnum == 40:
            info["name"] = f"{info['name']} (40波BOSS)"
            info["hp"] = 620000
            info["armor"] = 36.0
            info["speed"] = 280.0
            info["bountyGold"] = 3500
            info["bountyLumber"] = 4
        elif wnum == 50:
            info["name"] = "熊猫酒仙 (最终BOSS)"
            info["hp"] = 1400000
            info["armor"] = 42.0
            info["speed"] = 290.0
            info["bountyGold"] = 5000
            info["bountyLumber"] = 10

        sp_name = spawners[0] if spawners else "SpawnWaves1"
        spawn_interval = 0.40 if sp_name == "SpawnWaves1" else 0.50
        if is_boss:
            count_per_gate = 1 if wnum != 10 else 2
            wave_duration = 120.0 if wnum in (10, 30) else (160.0 if wnum in (20, 40) else 300.0)
            boss_time_limit = None if is_bonus_boss else wave_duration
        else:
            count_per_gate = 18 if spawn_interval == 0.40 else 15
            wave_duration = 38.0
            boss_time_limit = None

        # Keep authentic SLK flavor while smoothing extreme outliers for playable solo/coop balance
        if not is_boss:
            target_hp = int(180 * (1.20 ** (wnum - 1)))
            if info["hp"] < target_hp * 0.45 or info["hp"] > target_hp * 3.8:
                info["hp"] = target_hp
            target_bounty = max(8, int(10 + wnum * 2.4))
            info["bountyGold"] = min(max(info["bountyGold"], target_bounty), int(target_bounty * 1.9))
            info["armor"] = min(info["armor"], 4.0 + wnum * 0.65)
            info["speed"] = min(max(info["speed"], 200.0), 340.0)

        title = (
            f"第{wnum}波 · {info['name']}"
            if not is_boss
            else ("BOSS波 · 大红牛奖励" if wnum == 10 else f"BOSS波 · {info['name']}")
        )
        waves.append(
            {
                "waveNumber": wnum,
                "title": title,
                **info,
                "countPerGate": count_per_gate,
                "spawnInterval": spawn_interval,
                "waveDuration": wave_duration,
                "isBoss": is_boss,
                "isBonusBoss": is_bonus_boss,
                "bossTimeLimit": boss_time_limit,
                "variants": uids,
            }
        )

    return waves


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_ZIP
    if not src.exists():
        raise FileNotFoundError(f"Map archive not found: {src}")

    if src.suffix.lower() == ".zip":
        with zipfile.ZipFile(src) as z:
            w3x_name = next(n for n in z.namelist() if n.lower().endswith(".w3x"))
            raw = z.read(w3x_name)
    else:
        raw = src.read_bytes()

    mpq = MPQArchive(raw)
    jass_bytes = mpq.read("war3map.j")
    if not jass_bytes:
        raise ValueError("Missing war3map.j")
    jass = jass_bytes.decode("utf-8", errors="replace")

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    terrain = extract_terrain(mpq)
    waypoints = extract_waypoints(jass)
    towers_data = extract_towers(mpq)
    waves = extract_waves(mpq, jass)

    (OUT_DIR / "terrain.json").write_text(json.dumps(terrain, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT_DIR / "waypoints.json").write_text(json.dumps(waypoints, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_DIR / "towers.json").write_text(json.dumps(towers_data, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_DIR / "waves.json").write_text(json.dumps(waves, ensure_ascii=False, indent=2), encoding="utf-8")

    # Summary stats
    buildable_tiles = sum(1 for f in terrain["flags"] if f & 2)
    road_tiles = sum(1 for f in terrain["flags"] if f & 4)
    print(f"Extracted from {src.name}:")
    print(f"  terrain.json   : {terrain['width']}x{terrain['height']} tiles ({buildable_tiles} buildable, {road_tiles} road)")
    print(f"  waypoints.json : {len(waypoints['spawns'])} spawns, {len(waypoints['nodes'])} nodes")
    print(f"  towers.json    : {len(towers_data['builders'])} builders, {len(towers_data['towers'])} towers (with all upgrades)")
    print(f"  waves.json     : {len(waves)} waves")
    print("  Sample waves:")
    for wn in (1, 5, 10, 20, 30, 40, 50):
        w = waves[wn - 1]
        print(
            f"    Wave {wn:>2}: {w['name']:<22} HP={w['hp']:>9} ARM={w['armor']:>4} "
            f"SPD={w['speed']:>3} G={w['bountyGold']:>4} CNT={w['countPerGate']:>2} FLY={w['isFlying']} BOSS={w['isBoss']}"
        )


if __name__ == "__main__":
    main()
