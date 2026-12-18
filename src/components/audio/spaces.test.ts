import { describe, expect, it } from "vitest";
import {
  ATRIUM,
  CONCRETE_HALL,
  COURT,
  DOME,
  TILED_POOL,
  TURBINE_HALL,
  driveCurve,
  hallImpulse,
} from "./spaces";

// Minimal AudioContext mock for testing hallImpulse without a real Web Audio
// environment. Only the methods hallImpulse calls are implemented.
function createMockAudioContext(sampleRate = 44100) {
  return {
    sampleRate,
    createBuffer(channels: number, length: number, rate: number) {
      const data: Float32Array[] = [];
      for (let ch = 0; ch < channels; ch++) {
        data.push(new Float32Array(length));
      }
      return {
        numberOfChannels: channels,
        length,
        sampleRate: rate,
        duration: length / rate,
        getChannelData(ch: number) {
          return data[ch];
        },
      };
    },
  } as unknown as AudioContext;
}

describe("space definitions", () => {
  it("all spaces have positive seconds", () => {
    for (const space of [CONCRETE_HALL, COURT, TURBINE_HALL, TILED_POOL, DOME, ATRIUM]) {
      expect(space.seconds).toBeGreaterThan(0);
    }
  });

  it("all spaces have brightness in [0, 1]", () => {
    for (const space of [CONCRETE_HALL, COURT, TURBINE_HALL, TILED_POOL, DOME, ATRIUM]) {
      expect(space.brightness).toBeGreaterThanOrEqual(0);
      expect(space.brightness).toBeLessThanOrEqual(1);
    }
  });

  it("all spaces have at least one early reflection", () => {
    for (const space of [CONCRETE_HALL, COURT, TURBINE_HALL, TILED_POOL, DOME, ATRIUM]) {
      expect(space.reflections.length).toBeGreaterThan(0);
    }
  });

  it("turbine hall rings longer than the courtyard", () => {
    expect(TURBINE_HALL.seconds).toBeGreaterThan(COURT.seconds);
  });

  it("tiled pool is brighter than the turbine hall", () => {
    expect(TILED_POOL.brightness).toBeGreaterThan(TURBINE_HALL.brightness);
  });
});

describe("hallImpulse", () => {
  it("returns a stereo buffer of the correct duration", () => {
    const ctx = createMockAudioContext(44100);
    const buf = hallImpulse(ctx, CONCRETE_HALL);
    expect(buf.numberOfChannels).toBe(2);
    expect(buf.length).toBe(Math.floor(44100 * CONCRETE_HALL.seconds));
  });

  it("produces non-zero samples in the tail", () => {
    const ctx = createMockAudioContext(44100);
    const buf = hallImpulse(ctx, CONCRETE_HALL);
    const data = buf.getChannelData(0);
    // The tail should have non-zero values from the noise decay.
    let nonZero = 0;
    for (let i = 0; i < data.length; i++) {
      if (data[i] !== 0) nonZero++;
    }
    expect(nonZero).toBeGreaterThan(data.length * 0.5);
  });

  it("decays over time — earlier samples are louder on average", () => {
    const ctx = createMockAudioContext(44100);
    const buf = hallImpulse(ctx, CONCRETE_HALL);
    const data = buf.getChannelData(0);
    const quarter = Math.floor(data.length / 4);
    let earlySum = 0;
    let lateSum = 0;
    for (let i = 0; i < quarter; i++) earlySum += Math.abs(data[i]);
    for (let i = data.length - quarter; i < data.length; i++) {
      lateSum += Math.abs(data[i]);
    }
    expect(earlySum).toBeGreaterThan(lateSum);
  });

  it("places early reflections at the expected sample offsets", () => {
    const ctx = createMockAudioContext(44100);
    const space = {
      seconds: 1,
      brightness: 0.5,
      dulling: 0.5,
      decay: 2,
      reflections: [[100, 0.8]] as [number, number][],
    };
    const buf = hallImpulse(ctx, space);
    const data = buf.getChannelData(0);
    // The reflection at 100ms should land at sample 4410 (100/1000 * 44100).
    const at = Math.floor((100 / 1000) * 44100);
    // Channel 0 gets +gain, so there should be a spike here.
    expect(Math.abs(data[at])).toBeGreaterThan(0.1);
  });
});

describe("driveCurve", () => {
  it("returns a Float32Array of 1024 samples", () => {
    const curve = driveCurve(2.2);
    expect(curve).toBeInstanceOf(Float32Array);
    expect(curve.length).toBe(1024);
  });

  it("maps -1 to approximately -1 and +1 to approximately +1", () => {
    const curve = driveCurve(2.2);
    expect(curve[0]).toBeCloseTo(-1, 1);
    expect(curve[1023]).toBeCloseTo(1, 1);
  });

  it("is monotonically increasing", () => {
    const curve = driveCurve(2.2);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i]).toBeGreaterThanOrEqual(curve[i - 1]);
    }
  });

  it("higher drive amounts produce more saturation", () => {
    const soft = driveCurve(0.5);
    const hard = driveCurve(5);
    // At the midpoint (x=0), both should be ~0. But at x=0.5, the harder
    // drive should be closer to 1 (more saturated).
    const mid = Math.floor(1024 * 0.75); // x = 0.5
    expect(hard[mid]).toBeGreaterThan(soft[mid]);
  });
});
