import { describe, expect, it } from "vitest";
import { ResolutionGovernor } from "./resolutionGovernor";

const FRAME = 1000 / 60;

// Runs `seconds` of frames; every `lateEvery`th takes two intervals.
function run(g: ResolutionGovernor, from: number, seconds: number, lateEvery = 0) {
  let t = from;
  for (let i = 1; t < from + seconds * 1000; i++) {
    t += lateEvery && i % lateEvery === 0 ? FRAME * 2 : FRAME;
    g.frame(t);
  }
  return t;
}

describe("ResolutionGovernor", () => {
  it("stays at full resolution while frames are on time", () => {
    const g = new ResolutionGovernor(FRAME);
    run(g, 0, 60);
    expect(g.dpr).toBe(1.5);
  });

  it("ignores the odd late frame and a single long hitch", () => {
    const g = new ResolutionGovernor(FRAME);
    let t = run(g, 0, 20, 40);
    g.frame((t += 900));
    run(g, t, 20, 40);
    expect(g.dpr).toBe(1.5);
  });

  it("steps down while frames keep coming late, to the lowest step", () => {
    const g = new ResolutionGovernor(FRAME);
    const t = run(g, 0, 5, 3);
    expect(g.dpr).toBe(1.25);
    run(g, t, 20, 3);
    expect(g.dpr).toBe(1);
  });

  it("steps back up after a smooth stretch", () => {
    const g = new ResolutionGovernor(FRAME);
    const t = run(g, 0, 5, 3);
    run(g, t, 30);
    expect(g.dpr).toBe(1.5);
  });

  it("waits longer each time a step up doesn't hold", () => {
    const g = new ResolutionGovernor(FRAME);
    let t = 0;
    let changes = 0;
    // A machine that manages 1.25 but not 1.5, for five minutes.
    for (let i = 1; t < 300_000; i++) {
      t += g.dpr === 1.5 && i % 3 === 0 ? FRAME * 2 : FRAME;
      if (g.frame(t)) changes++;
    }
    expect(changes).toBeLessThanOrEqual(9);
  });
});
