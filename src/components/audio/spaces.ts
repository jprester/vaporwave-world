// Synthetic impulse responses for the Web Audio convolver nodes. Each Space
// describes the acoustic character of a room: how long it rings, how bright
// the tail starts, how much high end it loses, and where the early reflections
// off the walls land. hallImpulse renders a Space into a stereo AudioBuffer.

export interface Space {
  seconds: number;
  brightness: number; // tail lowpass at the start (0..1)
  dulling: number; // how much of that it loses by the end
  decay: number; // envelope exponent
  reflections: [number, number][]; // [ms, gain]
}

// The stockroom's concrete hall (the default): rings for ~4 s and goes dull
// fast.
export const CONCRETE_HALL: Space = {
  seconds: 4.2,
  brightness: 0.85,
  dulling: 0.75,
  decay: 3.2,
  reflections: [
    [23, 0.5],
    [41, 0.35],
    [67, 0.3],
    [96, 0.22],
  ],
};

// A courtyard is a strange room: no ceiling, one long wall. Short, bright,
// and it dies away fast.
export const COURT: Space = {
  seconds: 2.6,
  brightness: 0.75,
  dulling: 0.55,
  decay: 3.4,
  reflections: [
    [14, 0.45],
    [29, 0.3],
    [52, 0.2],
  ],
};

// A turbine hall: steel roof, tiled walls, 17 m up. Very long, very dark,
// first reflections far off.
export const TURBINE_HALL: Space = {
  seconds: 7.5,
  brightness: 0.5,
  dulling: 0.42,
  decay: 2.4,
  reflections: [
    [52, 0.35],
    [97, 0.3],
    [151, 0.26],
    [233, 0.18],
  ],
};

// Wet tile and water: bright, long, with a fast flutter of early reflections
// between parallel tiled walls.
export const TILED_POOL: Space = {
  seconds: 5.2,
  brightness: 0.97,
  dulling: 0.5,
  decay: 2.3,
  reflections: [
    [9, 0.32],
    [18, 0.3],
    [27, 0.27],
    [36, 0.24],
    [47, 0.22],
    [71, 0.2],
    [104, 0.16],
  ],
};

// A 13 m hemisphere over soft seats: a smooth, warm tail, and the echo a dome
// focuses back on its middle (there and back from the wall, ~76 ms, and once
// more).
export const DOME: Space = {
  seconds: 3.8,
  brightness: 0.7,
  dulling: 0.6,
  decay: 2.9,
  reflections: [
    [76, 0.55],
    [152, 0.3],
    [228, 0.14],
  ],
};

// A low room of carpet, wood and curtains: hardly there at all.
export const CARPETED: Space = {
  seconds: 0.9,
  brightness: 0.45,
  dulling: 0.35,
  decay: 3.6,
  reflections: [
    [8, 0.3],
    [17, 0.18],
  ],
};

// The mall's glass-and-marble atrium: rings longer and brighter than the
// concrete hall, with its first reflections further off.
export const ATRIUM: Space = {
  seconds: 5.6,
  brightness: 0.95,
  dulling: 0.6,
  decay: 2.7,
  reflections: [
    [38, 0.4],
    [71, 0.32],
    [112, 0.28],
    [163, 0.2],
  ],
};

// A synthetic impulse response for a big empty space: a few discrete early
// reflections, then a dense noise tail that decays and loses its highs as it
// goes.
export function hallImpulse(ctx: AudioContext, space: Space = CONCRETE_HALL) {
  const { seconds } = space;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // One-pole lowpass whose cutoff falls over the tail.
      const k = space.brightness - space.dulling * t;
      lp += (Math.random() * 2 - 1 - lp) * k;
      data[i] = lp * Math.pow(1 - t, space.decay) * 0.6;
    }
    // Early reflections off the far walls (slightly different per ear).
    for (const [ms, gain] of space.reflections) {
      const at = Math.floor(((ms + ch * 7) / 1000) * ctx.sampleRate);
      data[at] += gain * (ch ? -1 : 1);
    }
  }
  return buffer;
}

// Gentle tanh-style saturation for the TV speaker.
export function driveCurve(amount: number) {
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(amount * x) / Math.tanh(amount);
  }
  return curve;
}
