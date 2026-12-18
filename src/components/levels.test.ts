import { describe, expect, it } from "vitest";
import {
  doorFootprint,
  inFrontOf,
  patchHeight,
  type DoorSpot,
  type FloorPatch,
} from "./levels";

describe("patchHeight", () => {
  it("returns the flat height for a flat patch", () => {
    const patch: FloorPatch = { x0: 0, x1: 10, z0: 0, z1: 10, y: 3 };
    expect(patchHeight(patch, 5, 5)).toBe(3);
    expect(patchHeight(patch, 0, 0)).toBe(3);
    expect(patchHeight(patch, 10, 10)).toBe(3);
  });

  it("interpolates linearly along the x axis for a ramp", () => {
    const ramp: FloorPatch = {
      x0: 0,
      x1: 10,
      z0: 0,
      z1: 10,
      y: 0,
      y2: 5,
      axis: "x",
    };
    expect(patchHeight(ramp, 0, 5)).toBe(0);
    expect(patchHeight(ramp, 5, 5)).toBe(2.5);
    expect(patchHeight(ramp, 10, 5)).toBe(5);
  });

  it("interpolates linearly along the z axis for a ramp", () => {
    const ramp: FloorPatch = {
      x0: 0,
      x1: 10,
      z0: 0,
      z1: 10,
      y: 0,
      y2: 4,
      axis: "z",
    };
    expect(patchHeight(ramp, 5, 0)).toBe(0);
    expect(patchHeight(ramp, 5, 5)).toBe(2);
    expect(patchHeight(ramp, 5, 10)).toBe(4);
  });

  it("clamps t to [0, 1] for positions outside the patch", () => {
    const ramp: FloorPatch = {
      x0: 0,
      x1: 10,
      z0: 0,
      z1: 10,
      y: 0,
      y2: 5,
      axis: "x",
    };
    // Before the ramp starts.
    expect(patchHeight(ramp, -5, 5)).toBe(0);
    // After the ramp ends.
    expect(patchHeight(ramp, 15, 5)).toBe(5);
  });
});

describe("doorFootprint", () => {
  it("creates a footprint oriented along z for a door facing ±z", () => {
    const door: DoorSpot = { to: "cave", x: 0, z: 0, normal: [0, 1] };
    const fp = doorFootprint(door);
    expect(fp.w).toBe(1.9); // width along x
    expect(fp.d).toBe(0.55); // depth along z
    expect(fp.cx).toBe(0);
    expect(fp.cz).toBe(0);
  });

  it("creates a footprint oriented along x for a door facing ±x", () => {
    const door: DoorSpot = { to: "cave", x: 0, z: 0, normal: [1, 0] };
    const fp = doorFootprint(door);
    expect(fp.w).toBe(0.55); // width along x (turned)
    expect(fp.d).toBe(1.9); // depth along z (turned)
  });

  it("adds a vertical extent when the door has a floor height", () => {
    const door: DoorSpot = { to: "cave", x: 0, z: 0, y: 3, normal: [0, 1] };
    const fp = doorFootprint(door);
    expect(fp.y0).toBe(2); // y - 1
    expect(fp.y1).toBe(7.5); // y + 4.5
  });

  it("omits the vertical extent when the door has no floor height", () => {
    const door: DoorSpot = { to: "cave", x: 0, z: 0, normal: [0, 1] };
    const fp = doorFootprint(door);
    expect(fp.y0).toBeUndefined();
    expect(fp.y1).toBeUndefined();
  });
});

describe("inFrontOf", () => {
  it("places the spawn point `out` metres in front of the door", () => {
    const door: DoorSpot = { to: "cave", x: 10, z: 20, normal: [0, 1] };
    const spawn = inFrontOf(door, 3);
    expect(spawn.x).toBeCloseTo(10);
    expect(spawn.z).toBeCloseTo(23); // 20 + 1*3
  });

  it("computes the correct yaw to face away from the door", () => {
    // Door facing +z: player should face +z (yaw = π, since yaw 0 looks toward -z).
    const doorNorth: DoorSpot = { to: "cave", x: 0, z: 0, normal: [0, 1] };
    const spawnNorth = inFrontOf(doorNorth, 3);
    expect(spawnNorth.yaw).toBeCloseTo(Math.PI);

    // Door facing -z: player should face -z (yaw = 0).
    const doorSouth: DoorSpot = { to: "cave", x: 0, z: 0, normal: [0, -1] };
    const spawnSouth = inFrontOf(doorSouth, 3);
    expect(spawnSouth.yaw).toBeCloseTo(0);

    // Door facing +x: player should face +x.
    const doorEast: DoorSpot = { to: "cave", x: 0, z: 0, normal: [1, 0] };
    const spawnEast = inFrontOf(doorEast, 3);
    expect(spawnEast.yaw).toBeCloseTo(Math.atan2(-1, 0));

    // Door facing -x: player should face -x.
    const doorWest: DoorSpot = { to: "cave", x: 0, z: 0, normal: [-1, 0] };
    const spawnWest = inFrontOf(doorWest, 3);
    expect(spawnWest.yaw).toBeCloseTo(Math.atan2(1, 0));
  });

  it("includes the floor height when the door has one", () => {
    const door: DoorSpot = { to: "cave", x: 0, z: 0, y: 4.5, normal: [0, 1] };
    const spawn = inFrontOf(door, 3);
    expect(spawn.y).toBe(4.5);
  });

  it("omits the floor height when the door has none", () => {
    const door: DoorSpot = { to: "cave", x: 0, z: 0, normal: [0, 1] };
    const spawn = inFrontOf(door, 3);
    expect(spawn.y).toBeUndefined();
  });
});
