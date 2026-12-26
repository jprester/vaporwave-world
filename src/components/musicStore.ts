// Music store: lives outside the R3F Canvas so play/pause/mute controls work
// reliably from the UI (no reconciler boundary to cross). The Canvas only
// writes the distance-based volume into the store; it never reads state.
//
// Acoustic mode definitions and mix levels live in audio/levels.ts; synthetic
// impulse responses in audio/spaces.ts.

import {
  AMBIENCE_LEVEL,
  BEDS,
  BED_LOOP_SECONDS,
  BED_PAD,
  COURT_DRY_LEVEL,
  COURT_WET_LEVEL,
  DOME_DRY_LEVEL,
  DOME_WET_LEVEL,
  LOBBY_DRY_LEVEL,
  LOBBY_WET_LEVEL,
  MALL_DRY_LEVEL,
  MALL_WET_LEVEL,
  PA_DRY_LEVEL,
  PA_WET_LEVEL,
  PLANT_DRY_LEVEL,
  PLANT_DRONE_LEVEL,
  PLANT_WET_LEVEL,
  POOL_DRY_LEVEL,
  POOL_WATER_LEVEL,
  POOL_WET_LEVEL,
  TV_LEVEL,
  type Acoustics,
} from "./audio/levels";
import {
  ATRIUM,
  CONCRETE_HALL,
  COURT,
  DOME,
  CARPETED,
  TILED_POOL,
  TURBINE_HALL,
  driveCurve,
  hallImpulse,
} from "./audio/spaces";

export type { Acoustics } from "./audio/levels";

const TRACKS = [
  "/sounds/music/Beach Condo.mp3",
  "/sounds/music/Osaka Lounge.mp3",
  "/sounds/music/Poolroom Afterimage.mp3",
  "/sounds/music/Seaside Resort.mp3",
  "/sounds/music/Classy Place.mp3",
  "/sounds/music/Travelogue.mp3",
];

const TRACK_LABELS = [
  "Beach Condo",
  "Osaka Lounge",
  "Poolroom Afterimage",
  "Seaside Resort",
  "Classy Place",
  "Travelogue",
];

interface Snapshot {
  isPlaying: boolean;
  isMuted: boolean;
  hasStarted: boolean;
  currentIndex: number;
  trackLabel: string;
  nearBoombox: boolean;
}

const FADE_IN_MS = 1500;

let audioElements: HTMLAudioElement[] = [];
let currentIndex = 0;
let isPlaying = false;
let isMuted = false;
let hasStarted = false;
let distanceVolume = 1;
let lastWrittenVolume = -1;
let nearBoombox = false;
// Multiplier ramped 0 -> 1 on the first start so playback fades in rather than
// hard-starting at full volume.
let fadeGain = 1;
let fadeRaf = 0;
let autoStartArmed = false;

// Web Audio graph, built on the first play (it needs a user gesture):
//
//   <audio> → musicGain ─┬─ directGain ──────────────────────────────┬→ master → out
//                        ├─ TV speaker (band-limit, drive) → panner ─┤   (mute)
//                        ├─ PA horn (band-limit) ─┬─ paDry ──────────┤
//                        │                        └─ reverb → paWet ─┤
//                        └─ ceiling speaker (mono, ─┬─ mallDry ──────┤
//                             band-limit)           └─ atrium → mallWet
//   room tone + fluorescent hum ────────────── ambienceGain ─────────┤
//   recorded bed per space (looped buffer) ──── bed gain ────────────┘
//
// On the island the music plays straight ("open"). In the cave it comes out of
// the video wall ("tv"): small, tinny and overdriven, placed in 3D so it gets
// louder and shifts as you walk and turn, over the empty room's air handling
// and hum. In the stockroom ("hall") it plays over the warehouse PA: thin
// horn speakers high up, mostly heard as a long wash of reverb off concrete.
// In the mall ("mall") it's muzak: summed to mono and played through cheap
// ceiling speakers all over a glass-roofed marble atrium, so it arrives from
// nowhere in particular as a bright, long reverb, over the air handling.
// In the powerhouse ("plant") it comes from the control gallery's radio, a
// small band-limited speaker heard mostly as a long, dark wash off a steel
// roof, over the generators: a low mains drone and a faint turbine whine.
// In the Lido ("pool") it plays through underwater speakers: muffled, and
// heard mostly as a long, bright wash off wet tile, over lapping water.
// In the planetarium ("dome") it comes from speakers behind the perforated
// dome: full and soft, in a smooth reverb with the focused echo a dome
// throws back at its centre, over the projector's fans.
// In the lift lobby ("lobby") it's lift music: one small ceiling speaker,
// close and dull, in a room of carpet and curtains.
// If Web Audio is unavailable, volume falls back to the elements' own volume
// and there are no effects.

const bedGains = new Map<Acoustics, GainNode>();
const bedRequested = new Set<Acoustics>();
let acoustics: Acoustics = "open";
let audioCtx: AudioContext | null = null;
let graphFailed = false;
let musicGain: GainNode | null = null;
let directGain: GainNode | null = null;
let tvGain: GainNode | null = null;
let tvPanner: PannerNode | null = null;
let paDry: GainNode | null = null;
let paWet: GainNode | null = null;
let mallDry: GainNode | null = null;
let mallWet: GainNode | null = null;
let courtDry: GainNode | null = null;
let courtWet: GainNode | null = null;
let plantDry: GainNode | null = null;
let plantWet: GainNode | null = null;
let plantDrone: GainNode | null = null;
let poolDry: GainNode | null = null;
let poolWet: GainNode | null = null;
let poolWater: GainNode | null = null;
let domeDry: GainNode | null = null;
let domeWet: GainNode | null = null;
let lobbyDry: GainNode | null = null;
let lobbyWet: GainNode | null = null;
let ambienceGain: GainNode | null = null;
let master: GainNode | null = null;

function buildAmbience(ctx: AudioContext, out: AudioNode) {
  // Room tone: looping noise, filtered down to a soft air-handling rumble.
  const seconds = 3;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    brown = (brown + (Math.random() * 2 - 1) * 0.02) / 1.02;
    data[i] = brown * 3.5;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const air = ctx.createBiquadFilter();
  air.type = "lowpass";
  air.frequency.value = 420;
  const airGain = ctx.createGain();
  airGain.gain.value = 0.05;
  noise.connect(air).connect(airGain).connect(out);
  noise.start();

  // Mains hum: a 60 Hz fundamental plus a filtered 120 Hz buzz.
  const hum = ctx.createOscillator();
  hum.frequency.value = 60;
  const humGain = ctx.createGain();
  humGain.gain.value = 0.02;
  const buzz = ctx.createOscillator();
  buzz.type = "sawtooth";
  buzz.frequency.value = 120;
  const buzzFilter = ctx.createBiquadFilter();
  buzzFilter.type = "lowpass";
  buzzFilter.frequency.value = 380;
  const buzzGain = ctx.createGain();
  buzzGain.gain.value = 0.008;
  hum.connect(humGain).connect(out);
  buzz.connect(buzzFilter).connect(buzzGain).connect(out);
  hum.start();
  buzz.start();
}

// The generators: a deep 50 Hz drone with its harmonics, beating slowly
// against a second set a fraction off (three machines, two running), and a
// faint high whine from the turbines. Always running; silent unless the
// powerhouse is the current world.
function buildTurbineDrone(ctx: AudioContext, out: AudioNode) {
  const tones: [number, OscillatorType, number][] = [
    [50, "sine", 0.05],
    [50.4, "sine", 0.035],
    [100, "triangle", 0.016],
    [150.6, "sine", 0.008],
  ];
  for (const [f, type, g] of tones) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = f;
    const gain = ctx.createGain();
    gain.gain.value = g;
    osc.connect(gain).connect(out);
    osc.start();
  }
  const whine = ctx.createOscillator();
  whine.frequency.value = 1480;
  const whineGain = ctx.createGain();
  whineGain.gain.value = 0.0025;
  // A slow wobble, as if the load changed a little now and then.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 9;
  lfo.connect(lfoGain).connect(whine.frequency);
  whine.connect(whineGain).connect(out);
  whine.start();
  lfo.start();
}

// The poolrooms' own sound: water lapping at the tiles, slowly swelling and
// settling, a loop of filtered noise rendered once into a buffer. (It used to
// have drips too, falling pings that the tiled reverb turned into a chirp;
// they were removed.) Silent unless the Lido is the current world.
function buildPoolWater(ctx: AudioContext, out: AudioNode) {
  const rate = ctx.sampleRate;
  const lapLen = Math.floor(rate * 4);
  const lapBuf = ctx.createBuffer(1, lapLen, rate);
  const lap = lapBuf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < lapLen; i++) {
    b = (b + (Math.random() * 2 - 1) * 0.06) / 1.06;
    lap[i] = b * 2.4;
  }
  const lapSrc = ctx.createBufferSource();
  lapSrc.buffer = lapBuf;
  lapSrc.loop = true;
  const lapBand = ctx.createBiquadFilter();
  lapBand.type = "bandpass";
  lapBand.frequency.value = 520;
  lapBand.Q.value = 0.7;
  const lapGain = ctx.createGain();
  lapGain.gain.value = 0.035;
  const swell = ctx.createOscillator();
  swell.frequency.value = 0.23;
  const swellGain = ctx.createGain();
  swellGain.gain.value = 0.02;
  swell.connect(swellGain).connect(lapGain.gain);
  lapSrc.connect(lapBand).connect(lapGain);
  lapGain.connect(out);
  lapSrc.start();
  swell.start();
}

function loadBed(mode: Acoustics) {
  const ctx = audioCtx;
  if (!ctx || !master || bedRequested.has(mode)) return;
  bedRequested.add(mode);
  const out = master;
  fetch(BEDS[mode].url)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${r.url}`);
      return r.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(out);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = BED_PAD;
      src.loopEnd = Math.min(buffer.duration, BED_PAD + BED_LOOP_SECONDS);
      src.connect(gain);
      src.start(0, BED_PAD);
      bedGains.set(mode, gain);
      applyAcoustics();
    })
    .catch((err) => {
      // Allow the next entry into the space to try fetching it again.
      bedRequested.delete(mode);
      console.warn("Ambience bed failed to load:", err);
    });
}

function ensureGraph() {
  if (audioCtx || graphFailed || audioElements.length === 0) return;
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) throw new Error("no AudioContext");
    const ctx = new Ctx();
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    directGain = ctx.createGain();
    tvGain = ctx.createGain();
    ambienceGain = ctx.createGain();
    master = ctx.createGain();

    // TV speaker: no bass, no air, a honky midrange peak and some drive.
    const tvHigh = ctx.createBiquadFilter();
    tvHigh.type = "highpass";
    tvHigh.frequency.value = 380;
    const tvLow = ctx.createBiquadFilter();
    tvLow.type = "lowpass";
    tvLow.frequency.value = 3400;
    tvLow.Q.value = 1.4;
    const tvDrive = ctx.createWaveShaper();
    tvDrive.curve = driveCurve(2.2);
    tvPanner = ctx.createPanner();
    tvPanner.panningModel = "HRTF";
    tvPanner.distanceModel = "inverse";
    tvPanner.refDistance = 4;
    tvPanner.rolloffFactor = 0.6;

    // Warehouse PA: horn speakers, all mids, into the hall.
    const paHigh = ctx.createBiquadFilter();
    paHigh.type = "highpass";
    paHigh.frequency.value = 520;
    const paLow = ctx.createBiquadFilter();
    paLow.type = "lowpass";
    paLow.frequency.value = 4200;
    paLow.Q.value = 2.2;
    const reverb = ctx.createConvolver();
    reverb.buffer = hallImpulse(ctx, CONCRETE_HALL);
    paDry = ctx.createGain();
    paWet = ctx.createGain();
    musicGain.connect(paHigh).connect(paLow);
    paLow.connect(paDry).connect(master);
    paLow.connect(reverb).connect(paWet).connect(master);

    // Mall ceiling speakers: the track summed to mono (a one-channel node with
    // an explicit channel count downmixes), small cones with no real bass,
    // into the atrium.
    const mallMono = ctx.createGain();
    mallMono.channelCount = 1;
    mallMono.channelCountMode = "explicit";
    mallMono.channelInterpretation = "speakers";
    const mallHigh = ctx.createBiquadFilter();
    mallHigh.type = "highpass";
    mallHigh.frequency.value = 180;
    const mallLow = ctx.createBiquadFilter();
    mallLow.type = "lowpass";
    mallLow.frequency.value = 6500;
    mallLow.Q.value = 1.1;
    const atrium = ctx.createConvolver();
    atrium.buffer = hallImpulse(ctx, ATRIUM);
    mallDry = ctx.createGain();
    mallWet = ctx.createGain();
    musicGain.connect(mallMono).connect(mallHigh).connect(mallLow);
    mallLow.connect(mallDry).connect(master);
    mallLow.connect(atrium).connect(mallWet).connect(master);

    // Motel courtyard: a speaker by the office, band-limited and open.
    const courtHigh = ctx.createBiquadFilter();
    courtHigh.type = "highpass";
    courtHigh.frequency.value = 240;
    const courtLow = ctx.createBiquadFilter();
    courtLow.type = "lowpass";
    courtLow.frequency.value = 5600;
    courtLow.Q.value = 0.9;
    const courtyard = ctx.createConvolver();
    courtyard.buffer = hallImpulse(ctx, COURT);
    courtDry = ctx.createGain();
    courtWet = ctx.createGain();
    musicGain.connect(courtHigh).connect(courtLow);
    courtLow.connect(courtDry).connect(master);
    courtLow.connect(courtyard).connect(courtWet).connect(master);

    // Powerhouse: the radio on the control desk, into the turbine hall.
    const plantHigh = ctx.createBiquadFilter();
    plantHigh.type = "highpass";
    plantHigh.frequency.value = 300;
    const plantLow = ctx.createBiquadFilter();
    plantLow.type = "lowpass";
    plantLow.frequency.value = 2600;
    plantLow.Q.value = 1.6;
    const turbineHall = ctx.createConvolver();
    turbineHall.buffer = hallImpulse(ctx, TURBINE_HALL);
    plantDry = ctx.createGain();
    plantWet = ctx.createGain();
    musicGain.connect(plantHigh).connect(plantLow);
    plantLow.connect(plantDry).connect(master);
    plantLow.connect(turbineHall).connect(plantWet).connect(master);
    plantDrone = ctx.createGain();
    plantDrone.gain.value = 0;
    plantDrone.connect(master);
    buildTurbineDrone(ctx, plantDrone);

    // The Lido: underwater speakers (muffled, no top end), into wet tile.
    const poolHigh = ctx.createBiquadFilter();
    poolHigh.type = "highpass";
    poolHigh.frequency.value = 110;
    const poolLow = ctx.createBiquadFilter();
    poolLow.type = "lowpass";
    poolLow.frequency.value = 1250;
    poolLow.Q.value = 0.8;
    const tiles = ctx.createConvolver();
    tiles.buffer = hallImpulse(ctx, TILED_POOL);
    poolDry = ctx.createGain();
    poolWet = ctx.createGain();
    musicGain.connect(poolHigh).connect(poolLow);
    poolLow.connect(poolDry).connect(master);
    poolLow.connect(tiles).connect(poolWet).connect(master);
    // The water's own sounds, dry and with a send into the same tiles.
    poolWater = ctx.createGain();
    poolWater.gain.value = 0;
    poolWater.connect(master);
    const poolWaterSend = ctx.createGain();
    poolWaterSend.gain.value = 0.6;
    poolWater.connect(poolWaterSend).connect(tiles);
    buildPoolWater(ctx, poolWater);

    // The planetarium: full-range speakers behind the dome, into the dome.
    const domeHigh = ctx.createBiquadFilter();
    domeHigh.type = "highpass";
    domeHigh.frequency.value = 70;
    const domeLow = ctx.createBiquadFilter();
    domeLow.type = "lowpass";
    domeLow.frequency.value = 6000;
    domeLow.Q.value = 0.7;
    const domeVerb = ctx.createConvolver();
    domeVerb.buffer = hallImpulse(ctx, DOME);
    domeDry = ctx.createGain();
    domeWet = ctx.createGain();
    musicGain.connect(domeHigh).connect(domeLow);
    domeLow.connect(domeDry).connect(master);
    domeLow.connect(domeVerb).connect(domeWet).connect(master);

    // The lift lobby: a small ceiling speaker, into carpet and curtains.
    const lobbyHigh = ctx.createBiquadFilter();
    lobbyHigh.type = "highpass";
    lobbyHigh.frequency.value = 260;
    const lobbyLow = ctx.createBiquadFilter();
    lobbyLow.type = "lowpass";
    lobbyLow.frequency.value = 2600;
    lobbyLow.Q.value = 0.7;
    const lobbyVerb = ctx.createConvolver();
    lobbyVerb.buffer = hallImpulse(ctx, CARPETED);
    lobbyDry = ctx.createGain();
    lobbyWet = ctx.createGain();
    musicGain.connect(lobbyHigh).connect(lobbyLow);
    lobbyLow.connect(lobbyDry).connect(master);
    lobbyLow.connect(lobbyVerb).connect(lobbyWet).connect(master);

    musicGain.connect(directGain).connect(master);
    musicGain
      .connect(tvHigh)
      .connect(tvLow)
      .connect(tvDrive)
      .connect(tvPanner)
      .connect(tvGain)
      .connect(master);
    ambienceGain.connect(master);
    master.connect(ctx.destination);
    buildAmbience(ctx, ambienceGain);

    for (const a of audioElements) {
      ctx.createMediaElementSource(a).connect(musicGain);
      a.volume = 1;
    }

    audioCtx = ctx;
    if (tvSource) setTvSource(...tvSource);
    applyAcoustics(true);
  } catch (err) {
    console.warn("Web Audio unavailable, music won't be processed:", err);
    graphFailed = true;
  }
}

function applyAcoustics(immediate = false) {
  if (
    !audioCtx ||
    !directGain ||
    !tvGain ||
    !ambienceGain ||
    !paDry ||
    !paWet ||
    !mallDry ||
    !mallWet ||
    !courtDry ||
    !courtWet ||
    !plantDry ||
    !plantWet ||
    !plantDrone ||
    !poolDry ||
    !poolWet ||
    !poolWater ||
    !domeDry ||
    !domeWet ||
    !lobbyDry ||
    !lobbyWet
  )
    return;
  const tv = acoustics === "tv";
  const hall = acoustics === "hall";
  const mall = acoustics === "mall";
  const court = acoustics === "court";
  const plant = acoustics === "plant";
  const pool = acoustics === "pool";
  const dome = acoustics === "dome";
  const lobby = acoustics === "lobby";
  const targets: [AudioParam, number][] = [
    [directGain.gain, acoustics === "open" ? 1 : 0],
    [tvGain.gain, tv ? TV_LEVEL : 0],
    [paDry.gain, hall ? PA_DRY_LEVEL : 0],
    [paWet.gain, hall ? PA_WET_LEVEL : 0],
    [mallDry.gain, mall ? MALL_DRY_LEVEL : 0],
    [mallWet.gain, mall ? MALL_WET_LEVEL : 0],
    [courtDry.gain, court ? COURT_DRY_LEVEL : 0],
    [courtWet.gain, court ? COURT_WET_LEVEL : 0],
    [plantDry.gain, plant ? PLANT_DRY_LEVEL : 0],
    [plantWet.gain, plant ? PLANT_WET_LEVEL : 0],
    [plantDrone.gain, plant ? PLANT_DRONE_LEVEL : 0],
    [poolDry.gain, pool ? POOL_DRY_LEVEL : 0],
    [poolWet.gain, pool ? POOL_WET_LEVEL : 0],
    [poolWater.gain, pool ? POOL_WATER_LEVEL : 0],
    [domeDry.gain, dome ? DOME_DRY_LEVEL : 0],
    [domeWet.gain, dome ? DOME_WET_LEVEL : 0],
    [lobbyDry.gain, lobby ? LOBBY_DRY_LEVEL : 0],
    [lobbyWet.gain, lobby ? LOBBY_WET_LEVEL : 0],
    [ambienceGain.gain, AMBIENCE_LEVEL[acoustics]],
  ];
  loadBed(acoustics);
  for (const [mode, gain] of bedGains) {
    targets.push([gain.gain, mode === acoustics ? BEDS[mode].level : 0]);
  }
  const now = audioCtx.currentTime;
  for (const [param, value] of targets) {
    if (immediate) param.value = value;
    else param.setTargetAtTime(value, now, 0.4);
  }
}

export function setAcoustics(next: Acoustics) {
  if (next === acoustics) return;
  acoustics = next;
  applyAcoustics();
}

// Where the TV speaker sound comes from, in world units.
let tvSource: [number, number, number] | null = null;
export function setTvSource(x: number, y: number, z: number) {
  tvSource = [x, y, z];
  if (!tvPanner) return;
  if (tvPanner.positionX) {
    tvPanner.positionX.value = x;
    tvPanner.positionY.value = y;
    tvPanner.positionZ.value = z;
  } else {
    tvPanner.setPosition(x, y, z);
  }
}

// The listener is the player's head: position plus facing direction.
export function setListenerPose(
  px: number,
  py: number,
  pz: number,
  fx: number,
  fy: number,
  fz: number,
) {
  if (!audioCtx) return;
  const l = audioCtx.listener;
  if (l.positionX) {
    const t = audioCtx.currentTime;
    l.positionX.setTargetAtTime(px, t, 0.02);
    l.positionY.setTargetAtTime(py, t, 0.02);
    l.positionZ.setTargetAtTime(pz, t, 0.02);
    l.forwardX.setTargetAtTime(fx, t, 0.02);
    l.forwardY.setTargetAtTime(fy, t, 0.02);
    l.forwardZ.setTargetAtTime(fz, t, 0.02);
    l.upX.value = 0;
    l.upY.value = 1;
    l.upZ.value = 0;
  } else {
    l.setPosition(px, py, pz);
    l.setOrientation(fx, fy, fz, 0, 1, 0);
  }
}

let snapshot: Snapshot = {
  isPlaying: false,
  isMuted: false,
  hasStarted: false,
  currentIndex: 0,
  trackLabel: TRACK_LABELS[0],
  nearBoombox: false,
};

const listeners = new Set<() => void>();

function notify() {
  snapshot = {
    isPlaying,
    isMuted,
    hasStarted,
    currentIndex,
    trackLabel: TRACK_LABELS[currentIndex] ?? `Track ${currentIndex + 1}`,
    nearBoombox,
  };
  listeners.forEach((l) => l());
}

function ensureAudio() {
  if (audioElements.length > 0) return;
  audioElements = TRACKS.map((src, i) => {
    const a = new Audio();
    // Fetch only the track that is about to play; the other five wait until
    // they're switched to. All six together are about 30 MB. preload goes
    // before src so the browser doesn't start fetching it on assignment.
    a.preload = i === currentIndex ? "auto" : "none";
    a.src = src;
    a.volume = 0;
    return a;
  });
  audioElements.forEach((a, i) => {
    a.addEventListener("ended", () => {
      if (i === currentIndex && isPlaying) {
        nextTrack();
      }
    });
  });
}

function effectiveVolume() {
  return isMuted ? 0 : distanceVolume * fadeGain;
}

// Writes the volume to the gain node when the graph exists, else to the
// current element. Mute lives on the master gain so it silences the ambience
// too.
function setOutputVolume(v: number) {
  if (audioCtx && musicGain && master) {
    // Written directly (no automation): this runs every frame with small
    // steps, and stacking scheduled ramps per frame misbehaves.
    musicGain.gain.value = distanceVolume * fadeGain;
    master.gain.value = isMuted ? 0 : 1;
  } else {
    audioElements[currentIndex].volume = v;
  }
}

function startFadeIn() {
  if (fadeRaf) cancelAnimationFrame(fadeRaf);
  fadeGain = 0;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / FADE_IN_MS);
    fadeGain = t;
    writeVolume(true);
    fadeRaf = t < 1 ? requestAnimationFrame(step) : 0;
  };
  fadeRaf = requestAnimationFrame(step);
}

function writeVolume(force = false) {
  if (audioElements.length === 0) return;
  const v = effectiveVolume();
  if (!force && Math.abs(v - lastWrittenVolume) < 0.005) return;
  setOutputVolume(v);
  lastWrittenVolume = v;
}

export function play() {
  ensureAudio();
  ensureGraph();
  if (audioCtx?.state === "suspended") {
    audioCtx.resume().catch(() => undefined);
  }
  const a = audioElements[currentIndex];
  if (a.preload !== "auto") {
    // A track that wasn't the current one when the elements were made: start
    // fetching it now. load() resets the element, and play() starts it below.
    a.preload = "auto";
    a.load();
  }
  if (!hasStarted) {
    a.currentTime = 0;
    startFadeIn();
  } else {
    fadeGain = 1;
  }
  writeVolume(true);
  const result = a.play();
  if (result && typeof result.then === "function") {
    result.catch((err) => {
      console.warn("Music playback blocked by browser:", err);
    });
  }
  hasStarted = true;
  isPlaying = true;
  notify();
}

export function pause() {
  if (audioElements.length === 0) return;
  audioElements[currentIndex].pause();
  isPlaying = false;
  notify();
}

export function togglePlay() {
  if (isPlaying) pause();
  else play();
}

export function nextTrack() {
  ensureAudio();
  const wasPlaying = isPlaying;
  const prev = audioElements[currentIndex];
  prev.pause();
  prev.currentTime = 0;
  currentIndex = (currentIndex + 1) % TRACKS.length;
  lastWrittenVolume = -1;
  if (wasPlaying || !hasStarted) {
    play();
  } else {
    notify();
  }
}

export function toggleMute() {
  isMuted = !isMuted;
  writeVolume(true);
  notify();
}

export function setDistanceVolume(v: number) {
  distanceVolume = Math.max(0, Math.min(1, v));
  writeVolume();
}

export function setNearBoombox(v: boolean) {
  if (v === nearBoombox) return;
  nearBoombox = v;
  notify();
}

// Browsers block autoplay until a user gesture, so we can't start music on
// load. Arm a one-shot listener that starts the track (with fade-in) on the
// first click/keypress — typically the same click that captures the mouse.
export function armAutoStart() {
  if (autoStartArmed || typeof window === "undefined") return;
  autoStartArmed = true;
  const trigger = () => {
    window.removeEventListener("pointerdown", trigger);
    window.removeEventListener("keydown", trigger);
    if (!hasStarted) play();
  };
  window.addEventListener("pointerdown", trigger);
  window.addEventListener("keydown", trigger);
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): Snapshot {
  return snapshot;
}
