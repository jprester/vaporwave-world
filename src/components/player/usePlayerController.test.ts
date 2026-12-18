import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { floorUnder, pushOutOfFootprint, PLAYER_RADIUS } from "./usePlayerController";
import type { Footprint, Level } from "../levels";

function makeLevel(overrides: Partial<Level> = {}): Level {
  return {
    floorY: 0,
    bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 },
    colliders: [],
    spawn: { x: 0, z: 0, yaw: 0 },
    arrivals: {},
    doors: [],
    ...overrides,
  };
}

describe("floorUnder", () => {
  it("returns the base floor when there are no floor patches", () => {
    const level = makeLevel({ floorY: 5.2 });
    expect(floorUnder(level, 0, 0, 10)).toBe(5.2);
  });

  it("returns the base floor when no patch covers the position", () => {
    const level = makeLevel({
      floorY: 0,
      floors: [{ x0: 10, x1: 20, z0: 10, z1: 20, y: 3 }],
    });
    expect(floorUnder(level, 0, 0, 10)).toBe(0);
  });

  it("returns the patch height when the patch is under the player", () => {
    const level = makeLevel({
      floorY: 0,
      floors: [{ x0: -5, x1: 5, z0: -5, z1: 5, y: 3 }],
    });
    expect(floorUnder(level, 0, 0, 10)).toBe(3);
  });

  it("ignores patches more than STEP_UP above the feet", () => {
    const level = makeLevel({
      floorY: 0,
      floors: [{ x0: -5, x1: 5, z0: -5, z1: 5, y: 3 }],
    });
    // Feet at 0, patch at 3 — more than 0.6 above, so ignored.
    expect(floorUnder(level, 0, 0, 0)).toBe(0);
  });

  it("steps up onto a patch within STEP_UP of the feet", () => {
    const level = makeLevel({
      floorY: 0,
      floors: [{ x0: -5, x1: 5, z0: -5, z1: 5, y: 0.5 }],
    });
    // Feet at 0, patch at 0.5 — within 0.6, so stepped onto.
    expect(floorUnder(level, 0, 0, 0)).toBe(0.5);
  });

  it("returns the highest applicable patch when patches overlap", () => {
    const level = makeLevel({
      floorY: 0,
      floors: [
        { x0: -5, x1: 5, z0: -5, z1: 5, y: 2 },
        { x0: -5, x1: 5, z0: -5, z1: 5, y: 4 },
      ],
    });
    // Both patches cover (0,0), feet at 10 — the higher one (4) wins.
    expect(floorUnder(level, 0, 0, 10)).toBe(4);
  });

  it("handles ramps via patchHeight", () => {
    const level = makeLevel({
      floorY: 0,
      floors: [
        { x0: 0, x1: 10, z0: 0, z1: 10, y: 0, y2: 5, axis: "x" },
      ],
    });
    // At x=5 on the ramp, height should be 2.5.
    expect(floorUnder(level, 5, 5, 10)).toBe(2.5);
  });
});

describe("pushOutOfFootprint", () => {
  function makeCamera(x: number, z: number) {
    return { position: new Vector3(x, 0, z) };
  }

  it("does nothing when the camera is outside the expanded footprint", () => {
    const box: Footprint = { cx: 0, cz: 0, w: 2, d: 2 };
    const cam = makeCamera(10, 10);
    const vel = new Vector3(1, 0, 1);
    pushOutOfFootprint(cam, vel, box);
    expect(cam.position.x).toBe(10);
    expect(cam.position.z).toBe(10);
  });

  it("pushes the camera out along x when x penetration is smaller", () => {
    const box: Footprint = { cx: 0, cz: 0, w: 2, d: 2 };
    // Player radius is 1.2, so halfX = 1 + 1.2 = 2.2, halfZ = 2.2.
    // Camera at (2.0, 0) — inside on x (penX = 0.2), outside on z.
    const cam = makeCamera(2.0, 0);
    const vel = new Vector3(1, 0, 0);
    pushOutOfFootprint(cam, vel, box);
    expect(cam.position.x).toBeCloseTo(2.2); // pushed to the edge
    expect(vel.x).toBe(0); // velocity zeroed
  });

  it("pushes the camera out along z when z penetration is smaller", () => {
    const box: Footprint = { cx: 0, cz: 0, w: 2, d: 2 };
    // Camera at (0, 2.0) — inside on z (penZ = 0.2), outside on x.
    const cam = makeCamera(0, 2.0);
    const vel = new Vector3(0, 0, 1);
    pushOutOfFootprint(cam, vel, box);
    expect(cam.position.z).toBeCloseTo(2.2);
    expect(vel.z).toBe(0);
  });

  it("pushes to the correct side based on camera position", () => {
    const box: Footprint = { cx: 0, cz: 0, w: 2, d: 2 };
    // Camera on the negative x side.
    const cam = makeCamera(-2.0, 0);
    const vel = new Vector3(-1, 0, 0);
    pushOutOfFootprint(cam, vel, box);
    expect(cam.position.x).toBeCloseTo(-2.2);
  });

  it("expands the footprint by the player radius", () => {
    const box: Footprint = { cx: 0, cz: 0, w: 2, d: 2 };
    const halfX = 2 / 2 + PLAYER_RADIUS; // 1 + 1.2 = 2.2
    // Camera just inside the expanded boundary.
    const cam = makeCamera(halfX - 0.01, 0);
    const vel = new Vector3(1, 0, 0);
    pushOutOfFootprint(cam, vel, box);
    expect(cam.position.x).toBeCloseTo(halfX);
  });

  it("handles a camera at the exact center of the footprint", () => {
    const box: Footprint = { cx: 0, cz: 0, w: 2, d: 2 };
    const cam = makeCamera(0, 0);
    const vel = new Vector3(0, 0, 0);
    pushOutOfFootprint(cam, vel, box);
    // At the exact center, penX == penZ, so it pushes along x (penX < penZ is false,
    // so it goes to the z branch). Either way, the camera ends up at an edge.
    const halfX = 1 + PLAYER_RADIUS;
    const halfZ = 1 + PLAYER_RADIUS;
    const atEdge =
      Math.abs(cam.position.x) === halfX || Math.abs(cam.position.z) === halfZ;
    expect(atEdge).toBe(true);
  });
});
