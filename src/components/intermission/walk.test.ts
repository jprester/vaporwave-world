import { afterEach, describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { INTERMISSION_LEVEL as level } from "../levels";
import { pushOutOfFootprint } from "../player/usePlayerController";
import * as C from "./constants";

const STEP = 0.1;
const R = level.playerRadius!;

function clear(x: number, z: number) {
  const { minX, maxX, minZ, maxZ } = level.bounds;
  if (x < minX + R || x > maxX - R || z < minZ + R || z > maxZ - R) return false;
  return level.colliders.every((box) => {
    const at = { position: new Vector3(x, 0, z) };
    pushOutOfFootprint(at, new Vector3(), box, R);
    return at.position.x === x && at.position.z === z;
  });
}

// Everywhere that can be walked to from a point, up to where step() moves you.
function flood(x0: number, z0: number) {
  const seen = new Set<string>();
  const out: [number, number][] = [];
  const queue: [number, number][] = [[0, 0]];
  while (queue.length) {
    const [i, j] = queue.pop()!;
    const key = `${i},${j}`;
    const [x, z] = [x0 + i * STEP, z0 + j * STEP];
    if (seen.has(key) || !clear(x, z)) continue;
    seen.add(key);
    out.push([x, z]);
    if (C.step({ room: 0, side: "front" }, x, z)) continue;
    queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return out;
}
const near = (reached: [number, number][], x: number, z: number) =>
  reached.some(([a, b]) => Math.hypot(a - x, b - z) < 0.25);

afterEach(() => C.placeRoom(0));

describe("the lobby on foot", () => {
  for (const side of ["front", "behind"] as const) {
    it(`leads from the ${side} lift through the curtain, and nowhere else`, () => {
      const sign = side === "front" ? 1 : -1;
      const reached = flood(0, sign * 11);
      const [bx, bz] = C.BAFFLES[side];
      expect(near(reached, bx - C.BAFFLE_D / 2, bz)).toBe(true);
      // Not through the mirror, and not out of the walls.
      expect(reached.every(([, z]) => z * sign > 0)).toBe(true);
      expect(reached.every(([x]) => x > bx - C.BAFFLE_D - 6)).toBe(true);
      // Between the table and the chairs, up to the mirror.
      expect(near(reached, 2, sign * 0.6)).toBe(true);
    });
  }
});

describe("the room on foot", () => {
  it("can be crossed, whatever is in it", () => {
    for (let room = 0; room < 14; room++) {
      C.placeRoom(room);
      const reached = flood(C.BAFFLES.in[0] - C.BAFFLE_D / 2, 0.1);
      const [bx, bz] = C.BAFFLES.on;
      expect(near(reached, bx - C.BAFFLE_D / 2, bz), `room ${room}`).toBe(true);
      expect(near(reached, C.ROOM_X + 3.5, -3.5), `room ${room}, far corner`).toBe(true);
    }
  });
});

describe("a baffle", () => {
  // The player is moved from the middle of one to the middle of another, so
  // nothing outside may be visible from there.
  it("shows neither end from its middle", () => {
    const [bx, bz] = C.BAFFLES.in;
    const walls = C.COLLIDERS;
    const blocked = (x0: number, z0: number, x1: number, z1: number) => {
      for (let i = 0; i <= 400; i++) {
        const x = x0 + ((x1 - x0) * i) / 400;
        const z = z0 + ((z1 - z0) * i) / 400;
        if (walls.some((w) => Math.abs(x - w.cx) < w.w / 2 && Math.abs(z - w.cz) < w.d / 2)) return true;
      }
      return false;
    };
    for (let x = bx - C.DRAPE / 2 - R; x >= bx - C.BAFFLE_D + C.DRAPE / 2 + R; x -= 0.05)
      for (const s of [-1, 1])
        for (let g = -C.GAP_W / 2; g <= C.GAP_W / 2; g += 0.05) {
          const end = s < 0 ? bx : bx - C.BAFFLE_D;
          expect(blocked(x, bz, end, bz + s * C.GAP + g), `from ${x.toFixed(2)}, gap ${s} ${g.toFixed(2)}`).toBe(true);
        }
  });
});

describe("going round", () => {
  // Walk through a baffle's middle, inward or back out.
  const cross = (walk: C.Walk, at: C.Baffle, way: 1 | -1) => {
    const [x, z] = [C.BAFFLES[at][0] - 1.5, C.BAFFLES[at][1] + way * 0.05];
    const moved = C.step(walk, x, z)!;
    // It must not move you straight on again.
    expect(C.step(moved.walk, x + moved.dx, z + moved.dz)).toBeNull();
    return { walk: moved.walk, at: C.baffleAt(x + moved.dx, z + moved.dz) };
  };

  it("goes on for ever, and turning back ends it behind the mirror", () => {
    let walk: C.Walk = cross({ room: 0, side: "front" }, "front", 1).walk;
    for (let n = 1; n <= 20; n++) {
      const next = cross(walk, "on", 1);
      expect(next.at).toBe("in");
      expect(next.walk.room).toBe(n);
      walk = next.walk;
    }
    const out = cross(walk, "in", -1);
    expect(out.at).toBe("behind");
    // Once more, and you're back on the right side.
    walk = cross(cross(out.walk, "behind", 1).walk, "on", 1).walk;
    expect(cross(walk, "in", -1).at).toBe("front");
  });

  it("lets you out the way you came from the first room", () => {
    for (const side of ["front", "behind"] as const)
      expect(cross(cross({ room: 0, side }, side, 1).walk, "in", -1).at).toBe(side);
  });
});
