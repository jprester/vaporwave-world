import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { MOTEL_LEVEL as level } from "../levels";
import { floorUnder, pushOutOfFootprint } from "../player/usePlayerController";
import * as C from "./constants";

// Where can a player get to on foot? Floods the motel from the arrival, a
// hand's breadth at a time, with the controller's own collision and floors.
const STEP = 0.15;
const R = level.playerRadius!;

function clear(x: number, z: number, feet: number) {
  const { minX, maxX, minZ, maxZ } = level.bounds;
  if (x < minX + R || x > maxX - R || z < minZ + R || z > maxZ - R) return false;
  return level.colliders.every((box) => {
    if (box.y0 !== undefined && feet + 1.9 <= box.y0) return true;
    if (box.y1 !== undefined && feet >= box.y1) return true;
    const at = { position: new Vector3(x, 0, z) };
    pushOutOfFootprint(at, new Vector3(), box, R);
    return at.position.x === x && at.position.z === z;
  });
}

function flood() {
  const start = level.arrivals.cave!;
  const seen: { x: number; z: number; y: number }[] = [];
  const keys = new Set<string>();
  const queue = [{ i: 0, j: 0, y: 0 }];
  while (queue.length) {
    const { i, j, y } = queue.pop()!;
    const x = start.x + i * STEP;
    const z = start.z + j * STEP;
    const floor = floorUnder(level, x, z, y);
    const key = `${i},${j},${floor > 3 ? 1 : 0}`;
    if (keys.has(key) || floor < y - 0.6 || !clear(x, z, floor)) continue;
    keys.add(key);
    seen.push({ x, z, y: floor });
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) queue.push({ i: i + a, j: j + b, y: floor });
  }
  return seen;
}

describe("the motel on foot", () => {
  const reached = flood();
  const near = (x: number, z: number, y = 0) =>
    reached.some((p) => Math.hypot(p.x - x, p.z - z) < 0.3 && Math.abs(p.y - y) < 0.3);

  it("climbs the stair and walks the whole balcony", () => {
    for (let x = -21; x <= 21; x += 1) expect(near(x, -12.8, C.STOREY_Y), `balcony x=${x}`).toBe(true);
  });

  it("has a wide way onto the stair", () => {
    const foot = reached.filter((p) => Math.abs(p.z - (C.STAIR_Z1 - 0.5)) < STEP / 2 + 0.001);
    const xs = foot.map((p) => p.x).filter((x) => x > C.STAIR_X0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1.5);
  });

  it("goes all round the table, its chairs and the statue", () => {
    for (const [cx, cz, r] of [[C.TABLE[0], C.TABLE[1], 3.3], [C.VENUS[0], C.VENUS[1], 1.7]])
      for (let a = 0; a < 16; a++) {
        const x = cx + Math.cos((a * Math.PI) / 8) * r;
        const z = Math.min(cz + Math.sin((a * Math.PI) / 8) * r, 15.2);
        expect(near(x, z), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
    // Between the table and the first lounger, the way in from the pool.
    const gap = reached.filter((p) => Math.abs(p.z - 11) < STEP / 2 + 0.001).map((p) => p.x);
    const open = gap.filter((x) => x > C.TABLE_CHAIRS[1].at[0] && x < C.UMBRELLAS[0][0]);
    expect(Math.max(...open) - Math.min(...open)).toBeGreaterThan(1);
  });

  it("passes between the loungers", () => {
    for (let i = 0; i < 3; i++)
      expect(near(C.LOUNGERS[i][0] + 1.1, 9.3), `lounger ${i}`).toBe(true);
  });
});
