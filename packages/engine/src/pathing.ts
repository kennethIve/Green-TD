import { WAYPOINTS } from "./mapData";
import type { SeededRng } from "./prng";
import type { CreepEntity, LoopDir, Vec2 } from "./types";

const OUTER_RING = WAYPOINTS.outerRing; // CW order: TL, Top, TR, Right, BR, Bottom, BL, Left
const INNER_RING = WAYPOINTS.innerRing; // CW order: TL, Top, TR, Right, BR, Bottom, BL, Left
const BRIDGES = WAYPOINTS.bridges;
const CORNER_ENTRY = WAYPOINTS.cornerEntry;
const INNER_ENTERS = WAYPOINTS.innerEnters;

const MIDPOINTS = new Set([
  "OutsideTop",
  "OutsideRight",
  "OutsideBottom",
  "OutsideLeft",
  "InsideTop",
  "InsideRight",
  "InsideBottom",
  "InsideLeft",
]);

function nextInRing(ring: string[], current: string, cw: boolean): string {
  const idx = ring.indexOf(current);
  if (idx === -1) return ring[0];
  const n = ring.length;
  return ring[(idx + (cw ? 1 : n - 1)) % n];
}

export function getNodePos(name: string): Vec2 {
  return WAYPOINTS.nodes[name] ?? { x: 0, y: 0 };
}

/**
 * Exact war3map.j creep loop state machine.
 * Advances a creep's targetNode & loopDir upon reaching its current target waypoint.
 */
export function advanceCreepWaypoint(creep: CreepEntity, rng: SeededRng): void {
  const node = creep.targetNode;

  // 1. Exiting spawn chamber corner
  if (creep.loopDir === "entering_corner") {
    const next = CORNER_ENTRY[node];
    if (next) {
      creep.targetNode = next;
      creep.loopDir = "entering_node";
      return;
    }
  }

  // 2. Entering main outer or inner ring
  if (creep.loopDir === "entering_node") {
    if (node in INNER_ENTERS) {
      const [ccwTarget, cwTarget] = INNER_ENTERS[node];
      if (rng.next() > 0.5) {
        creep.loopDir = "inside_ccw";
        creep.targetNode = ccwTarget;
      } else {
        creep.loopDir = "inside_cw";
        creep.targetNode = cwTarget;
      }
      return;
    }
    if (OUTER_RING.includes(node)) {
      const cw = rng.next() > 0.5;
      creep.loopDir = cw ? "outside_cw" : "outside_ccw";
      creep.targetNode = nextInRing(OUTER_RING, node, cw);
      return;
    }
  }

  // 3. Reached a midpoint bridge junction -> 50% chance to keep looping or cross bridge
  if (MIDPOINTS.has(node)) {
    const isOuter = node.startsWith("Outside");
    if (isOuter) {
      if (creep.loopDir === "inside_to_outside") {
        const cw = rng.next() > 0.5;
        creep.loopDir = cw ? "outside_cw" : "outside_ccw";
        creep.targetNode = nextInRing(OUTER_RING, node, cw);
      } else {
        if (rng.next() > 0.5) {
          // Cross to inner loop
          creep.loopDir = "outside_to_inside";
          creep.targetNode = BRIDGES[node];
        } else {
          const cw = creep.loopDir === "outside_cw";
          creep.targetNode = nextInRing(OUTER_RING, node, cw);
        }
      }
      return;
    } else {
      if (creep.loopDir === "outside_to_inside") {
        const cw = rng.next() > 0.5;
        creep.loopDir = cw ? "inside_cw" : "inside_ccw";
        creep.targetNode = nextInRing(INNER_RING, node, cw);
      } else {
        if (rng.next() > 0.5) {
          // Cross to outer loop
          creep.loopDir = "inside_to_outside";
          creep.targetNode = BRIDGES[node];
        } else {
          const cw = creep.loopDir === "inside_cw";
          creep.targetNode = nextInRing(INNER_RING, node, cw);
        }
      }
      return;
    }
  }

  // 4. Corner node on outer ring
  if (OUTER_RING.includes(node)) {
    const cw = creep.loopDir === "outside_cw";
    creep.loopDir = cw ? "outside_cw" : "outside_ccw";
    creep.targetNode = nextInRing(OUTER_RING, node, cw);
    return;
  }

  // 5. Corner node on inner ring
  if (INNER_RING.includes(node)) {
    const cw = creep.loopDir === "inside_cw";
    creep.loopDir = cw ? "inside_cw" : "inside_ccw";
    creep.targetNode = nextInRing(INNER_RING, node, cw);
    return;
  }

  // Fallback recovery
  creep.loopDir = "outside_cw" as LoopDir;
  creep.targetNode = OUTER_RING[0];
}
